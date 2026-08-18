/** Host authentication service and Web policy for dsh-auth-lock. */
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
const ROUTE_PREFIX = '/auth-lock'
const COOKIE = 'dsh_auth_lock'
const MAX_BODY_BYTES = 16 * 1024
const DEFAULT_IDLE_MINUTES = 10
const DEFAULT_LANGUAGE = 'zh'
const SUPPORTED_LANGUAGES = new Set(['zh', 'en'])
const FAILURE_WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES = 8
const SESSION_ABSOLUTE_MS = 24 * 60 * 60 * 1000

export const name = 'dsh-auth-lock'
export const inject = ['webServer']

function authFile(config) {
  const home = process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
  return config?.path || join(home, 'auth-lock.json')
}

function configuredLanguage(config) {
  const language = config?.language || DEFAULT_LANGUAGE
  if (!SUPPORTED_LANGUAGES.has(language)) throw new Error('dsh-auth-lock language must be zh or en')
  return language
}

function json(res, status, value, headers = {}) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    ...headers,
  })
  res.end(body)
}

function cookieValue(req) {
  const header = req.headers.cookie || ''
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === COOKIE) return decodeURIComponent(rest.join('='))
  }
  return undefined
}

function tokenKey(token) {
  return createHash('sha256').update(token).digest('base64url')
}

function sessionCookie(token, maxAgeSeconds, secure) {
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`
}

function clearCookie(secure) {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`
}

function requestSecure(req, config) {
  if (config?.secureCookie === true) return true
  return req.socket.encrypted === true
}

function sameOrigin(req) {
  const origin = req.headers.origin
  if (origin === undefined) return false
  const host = req.headers.host
  if (host === undefined) return false
  try {
    const parsed = new URL(origin)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.host === host
  } catch {
    return false
  }
}

function setupAllowed(req) {
  if (req.socket.remoteAddress === '127.0.0.1' || req.socket.remoteAddress === '::1') return true
  return process.env.DSH_AUTH_LOCK_ALLOW_REMOTE_SETUP === '1'
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += bytes.length
    if (size > MAX_BODY_BYTES) throw new Error('request body too large')
    chunks.push(bytes)
  }
  if (size === 0) return {}
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('JSON object required')
  return value
}

async function derive(password, salt) {
  return Buffer.from(await scrypt(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }))
}

async function passwordMatches(password, state) {
  const candidate = await derive(password, Buffer.from(state.salt, 'base64'))
  const expected = Buffer.from(state.verifier, 'base64')
  return candidate.length === expected.length && timingSafeEqual(candidate, expected)
}

async function loadState(filename) {
  try {
    const parsed = JSON.parse(await readFile(filename, 'utf8'))
    if (parsed?.version !== 1) throw new Error('unsupported auth-lock state version')
    return {
      version: 1,
      salt: String(parsed.salt || ''),
      verifier: String(parsed.verifier || ''),
      idleMinutes: Number.isInteger(parsed.idleMinutes) ? Math.min(1440, Math.max(1, parsed.idleMinutes)) : DEFAULT_IDLE_MINUTES,
      language: SUPPORTED_LANGUAGES.has(parsed.language) ? parsed.language : undefined,
    }
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    throw error
  }
}

async function saveState(filename, state) {
  await mkdir(dirname(filename), { recursive: true, mode: 0o700 })
  const temporary = `${filename}.${process.pid}.${randomBytes(8).toString('hex')}.tmp`
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
  await rename(temporary, filename)
}

function publicClientBundle(pathname) {
  if (!pathname.startsWith('/plugins/') || pathname === '/plugins/events') return false
  return pathname.endsWith('/client.js') || pathname.endsWith('/client.js.map')
}

function publicRequest(pathname, req) {
  if (pathname === ROUTE_PREFIX || pathname.startsWith(`${ROUTE_PREFIX}/`)) return true
  if (req.method !== 'GET' && req.method !== 'HEAD') return false
  if (pathname === '/' || pathname === '/favicon.ico' || pathname === '/manifest.webmanifest') return true
  return pathname.startsWith('/assets/') || publicClientBundle(pathname)
}

function wantsHtml(req) {
  return req.method === 'GET' && String(req.headers.accept || '').split(',').some(value => value.trim().startsWith('text/html'))
}

function loginLocation(req) {
  const url = new URL(req.url || '/', 'http://x')
  return `/?authReturn=${encodeURIComponent(`${url.pathname}${url.search}`)}`
}

/** Register Host authentication routes and policy middleware. */
export async function apply(ctx, config = {}) {
  const compatible = ctx.webServer.policyWaterfalls === true
  if (!compatible) {
    ctx.logger.error('dsh-auth-lock is inactive: this DSH WebServer lacks policy waterfalls')
    ctx.logger.error('uninstall with: dsh plugin --profile web remove dsh-auth-lock')
  }
  const filename = authFile(config)
  const defaultLanguage = configuredLanguage(config)
  let state = await loadState(filename)
  const activeLanguage = () => state?.language || defaultLanguage
  const sessions = new Map()
  const failures = new Map()
  const passwordTails = new Map()

  const authenticated = (req, touch = true) => {
    const token = cookieValue(req)
    if (!token) return false
    const key = tokenKey(token)
    const session = sessions.get(key)
    if (!session) return false
    const now = Date.now()
    const idleMs = (state?.idleMinutes || DEFAULT_IDLE_MINUTES) * 60 * 1000
    if (now - session.lastSeen > idleMs || now - session.createdAt > SESSION_ABSOLUTE_MS) {
      sessions.delete(key)
      return false
    }
    if (touch) session.lastSeen = now
    return true
  }

  const limited = req => {
    const key = req.socket.remoteAddress || 'unknown'
    const now = Date.now()
    const entry = failures.get(key)
    if (!entry || now - entry.startedAt > FAILURE_WINDOW_MS) {
      failures.set(key, { startedAt: now, count: 0 })
      return false
    }
    return entry.count >= MAX_FAILURES
  }

  const failLogin = req => {
    const key = req.socket.remoteAddress || 'unknown'
    const now = Date.now()
    const entry = failures.get(key)
    if (!entry || now - entry.startedAt > FAILURE_WINDOW_MS) failures.set(key, { startedAt: now, count: 1 })
    else entry.count += 1
  }

  const resetFailures = req => { failures.delete(req.socket.remoteAddress || 'unknown') }

  const withPasswordSlot = (req, operation) => {
    const key = req.socket.remoteAddress || 'unknown'
    const previous = passwordTails.get(key) || Promise.resolve()
    const task = previous.then(operation, operation)
    const tail = task.then(() => undefined, () => undefined)
    passwordTails.set(key, tail)
    void tail.finally(() => { if (passwordTails.get(key) === tail) passwordTails.delete(key) })
    return task
  }

  const issueSession = req => {
    const token = randomBytes(32).toString('base64url')
    const now = Date.now()
    sessions.set(tokenKey(token), { createdAt: now, lastSeen: now })
    return sessionCookie(token, SESSION_ABSOLUTE_MS / 1000, requestSecure(req, config))
  }

  let setupPending = false
  const route = {
    kind: 'prefix',
    path: ROUTE_PREFIX,
    handler: async (req, res) => {
      const pathname = new URL(req.url || '/', 'http://x').pathname
      if (req.method === 'GET' && pathname === `${ROUTE_PREFIX}/status`) {
        json(res, 200, {
          compatible,
          language: activeLanguage(),
          configured: state !== null,
          authenticated: compatible && state !== null && authenticated(req, false),
          idleMinutes: state?.idleMinutes || DEFAULT_IDLE_MINUTES,
        })
        return
      }
      if (req.method === 'POST' && !compatible) {
        json(res, 503, { error: 'incompatible DSH WebServer; uninstall dsh-auth-lock' })
        return
      }
      if (req.method === 'POST' && !sameOrigin(req)) {
        json(res, 403, { error: 'origin rejected' })
        return
      }
      if (req.method === 'POST' && pathname === `${ROUTE_PREFIX}/setup`) {
        if (state !== null || setupPending) { json(res, 409, { error: 'already configured' }); return }
        if (!setupAllowed(req)) { json(res, 403, { error: 'initial setup requires loopback access' }); return }
        if (limited(req)) { json(res, 429, { error: 'too many attempts' }); return }
        setupPending = true
        try {
          const body = await readBody(req)
          const password = typeof body.password === 'string' ? body.password : ''
          if (password.length < 4 || password.length > 16) { json(res, 400, { error: 'password must contain 4 to 16 characters' }); return }
          const salt = randomBytes(16)
          const nextState = {
            version: 1,
            salt: salt.toString('base64'),
            verifier: (await derive(password, salt)).toString('base64'),
            idleMinutes: DEFAULT_IDLE_MINUTES,
            language: defaultLanguage,
          }
          await saveState(filename, nextState)
          state = nextState
          resetFailures(req)
          json(res, 200, { ok: true, idleMinutes: state.idleMinutes }, { 'set-cookie': issueSession(req) })
        } finally {
          setupPending = false
        }
        return
      }
      if (req.method === 'POST' && pathname === `${ROUTE_PREFIX}/login`) {
        if (state === null) { json(res, 409, { error: 'not configured' }); return }
        if (limited(req)) { json(res, 429, { error: 'too many attempts' }); return }
        const body = await readBody(req)
        const password = typeof body.password === 'string' ? body.password : ''
        await withPasswordSlot(req, async () => {
          if (limited(req)) { json(res, 429, { error: 'too many attempts' }); return }
          if (!await passwordMatches(password, state)) {
            failLogin(req)
            json(res, 401, { error: 'invalid credentials' })
            return
          }
          resetFailures(req)
          json(res, 200, { ok: true, idleMinutes: state.idleMinutes }, { 'set-cookie': issueSession(req) })
        })
        return
      }
      if (req.method === 'POST' && pathname === `${ROUTE_PREFIX}/logout`) {
        const token = cookieValue(req)
        if (token) sessions.delete(tokenKey(token))
        json(res, 200, { ok: true }, { 'set-cookie': clearCookie(requestSecure(req, config)) })
        return
      }
      if (req.method === 'POST' && pathname === `${ROUTE_PREFIX}/password`) {
        if (!authenticated(req)) { json(res, 401, { error: 'authentication required' }); return }
        if (limited(req)) { json(res, 429, { error: 'too many attempts' }); return }
        const body = await readBody(req)
        const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
        if (newPassword.length < 4 || newPassword.length > 16) {
          json(res, 400, { error: 'password must contain 4 to 16 characters' })
          return
        }
        await withPasswordSlot(req, async () => {
          if (limited(req)) { json(res, 429, { error: 'too many attempts' }); return }
          if (!await passwordMatches(currentPassword, state)) {
            failLogin(req)
            json(res, 401, { error: 'invalid credentials' })
            return
          }
          const salt = randomBytes(16)
          const nextState = {
            ...state,
            salt: salt.toString('base64'),
            verifier: (await derive(newPassword, salt)).toString('base64'),
          }
          await saveState(filename, nextState)
          state = nextState
          resetFailures(req)
          sessions.clear()
          json(res, 200, { ok: true }, { 'set-cookie': issueSession(req) })
        })
        return
      }
      if (req.method === 'POST' && pathname === `${ROUTE_PREFIX}/settings`) {
        if (!authenticated(req)) { json(res, 401, { error: 'authentication required' }); return }
        const body = await readBody(req)
        const idleMinutes = Number(body.idleMinutes)
        if (!Number.isInteger(idleMinutes) || idleMinutes < 1 || idleMinutes > 1440) {
          json(res, 400, { error: 'idleMinutes must be an integer from 1 to 1440' })
          return
        }
        const language = body.language === undefined ? activeLanguage() : body.language
        if (!SUPPORTED_LANGUAGES.has(language)) {
          json(res, 400, { error: 'language must be zh or en' })
          return
        }
        const nextState = { ...state, idleMinutes, language }
        await saveState(filename, nextState)
        state = nextState
        json(res, 200, { ok: true, idleMinutes, language })
        return
      }
      json(res, 404, { error: 'not found' })
    },
  }

  ctx.effect(() => ctx.webServer.register(route), 'auth-lock: routes')
  if (!compatible) return
  ctx.on('webserver/request', async (req, res, next) => {
    const pathname = new URL(req.url || '/', 'http://x').pathname
    if (publicRequest(pathname, req) || authenticated(req)) {
      await next()
      return
    }
    if (wantsHtml(req)) {
      res.writeHead(302, { location: loginLocation(req), 'cache-control': 'no-store' })
      res.end()
      return
    }
    json(res, 401, { error: 'authentication required' })
  }, { prepend: true })
  ctx.on('webserver/upgrade', async (req, socket, _head, next) => {
    if (authenticated(req)) {
      await next()
      return
    }
    socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
  }, { prepend: true })
  ctx.effect(() => () => {
    sessions.clear()
    failures.clear()
    passwordTails.clear()
  }, 'auth-lock: session cleanup')
}
