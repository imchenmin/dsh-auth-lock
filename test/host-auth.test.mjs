import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { test } from 'node:test'

const execFileAsync = promisify(execFile)
import { apply } from '../lib/index.js'

class FakeContext {
  constructor({ compatible = true } = {}) {
    this.effects = []
    this.listeners = new Map()
    this.logs = []
    this.logger = {
      error: message => { this.logs.push(String(message)) },
    }
    this.webServer = {
      policyWaterfalls: compatible,
      route: undefined,
      register: route => { this.webServer.route = route; return () => { this.webServer.route = undefined } },
    }
  }

  effect(factory) {
    const dispose = factory()
    if (typeof dispose === 'function') this.effects.push(dispose)
    return dispose
  }

  on(name, listener) {
    this.listeners.set(name, listener)
    return () => { this.listeners.delete(name) }
  }

  async dispose() {
    for (const dispose of this.effects.reverse()) await dispose()
  }
}

function request(url, { method = 'GET', cookie, origin = 'http://127.0.0.1:3080', accept, remoteAddress = '127.0.0.1', body } = {}) {
  const payload = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
  return {
    url,
    method,
    headers: {
      host: '127.0.0.1:3080',
      ...(origin === undefined ? {} : { origin }),
      ...(accept === undefined ? {} : { accept }),
      ...(cookie === undefined ? {} : { cookie }),
    },
    socket: { remoteAddress, encrypted: false },
    async *[Symbol.asyncIterator]() { yield* payload },
  }
}

function response() {
  return {
    status: undefined,
    headers: {},
    body: '',
    writeHead(status, headers = {}) { this.status = status; this.headers = headers },
    end(body = '') { this.body += String(body) },
  }
}

async function route(ctx, req) {
  const res = response()
  await ctx.webServer.route.handler(req, res)
  return res
}

function cookieFrom(res) {
  return res.headers['set-cookie'].split(';', 1)[0]
}

test('incompatible DSH stays available and exposes uninstall guidance', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-auth-lock-incompatible-'))
  const ctx = new FakeContext({ compatible: false })
  try {
    await apply(ctx, { path: join(root, 'auth.json') })
    assert.equal(ctx.listeners.has('webserver/request'), false)
    assert.equal(ctx.listeners.has('webserver/upgrade'), false)
    assert.match(ctx.logs.join('\n'), /dsh plugin --profile web remove dsh-auth-lock/)
    const status = await route(ctx, request('/auth-lock/status', { origin: undefined }))
    assert.equal(status.status, 200)
    assert.deepEqual(JSON.parse(status.body), {
      compatible: false,
      language: 'zh',
      configured: false,
      authenticated: false,
      idleMinutes: 10,
    })
    const setup = await route(ctx, request('/auth-lock/setup', { method: 'POST', body: { password: '2468' } }))
    assert.equal(setup.status, 503)
  } finally {
    await ctx.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('Host exposes configured English UI language', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-auth-lock-language-'))
  const ctx = new FakeContext()
  try {
    await apply(ctx, { path: join(root, 'auth.json'), language: 'en' })
    const status = await route(ctx, request('/auth-lock/status', { origin: undefined }))
    assert.equal(JSON.parse(status.body).language, 'en')
  } finally {
    await ctx.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('Host rejects an unsupported UI language', async () => {
  const ctx = new FakeContext()
  await assert.rejects(() => apply(ctx, { language: 'fr' }), /language must be zh or en/)
})

test('Host setup, login, HTTP policy, settings, and logout', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-auth-lock-'))
  const path = join(root, 'auth.json')
  const ctx = new FakeContext()
  try {
    await apply(ctx, { path })
    const status = await route(ctx, request('/auth-lock/status', { origin: undefined }))
    assert.equal(status.status, 200)
    assert.deepEqual(JSON.parse(status.body), { compatible: true, language: 'zh', configured: false, authenticated: false, idleMinutes: 10 })

    const rejectedOrigin = await route(ctx, request('/auth-lock/setup', { method: 'POST', origin: 'https://evil.example', body: { password: '2468' } }))
    assert.equal(rejectedOrigin.status, 403)
    const rejectedRemoteSetup = await route(ctx, request('/auth-lock/setup', { method: 'POST', remoteAddress: '100.64.0.2', body: { password: '2468' } }))
    assert.equal(rejectedRemoteSetup.status, 403)
    const tooShort = await route(ctx, request('/auth-lock/setup', { method: 'POST', body: { password: '123' } }))
    assert.equal(tooShort.status, 400)
    const tooLong = await route(ctx, request('/auth-lock/setup', { method: 'POST', body: { password: '12345678901234567' } }))
    assert.equal(tooLong.status, 400)

    const setup = await route(ctx, request('/auth-lock/setup', { method: 'POST', body: { password: '2468' } }))
    assert.equal(setup.status, 200)
    const cookie = cookieFrom(setup)
    assert.match(cookie, /^dsh_auth_lock=/)
    const stored = JSON.parse(await readFile(path, 'utf8'))
    assert.equal(stored.version, 1)
    assert.notEqual(stored.verifier, '2468')

    const requestPolicy = ctx.listeners.get('webserver/request')
    let delegated = false
    const denied = response()
    await requestPolicy(request('/api/sessions', { origin: undefined }), denied, async () => { delegated = true })
    assert.equal(denied.status, 401)
    assert.equal(delegated, false)

    const htmlDenied = response()
    await requestPolicy(request('/independent/page?view=mobile', { origin: undefined, accept: 'text/html' }), htmlDenied, async () => { delegated = true })
    assert.equal(htmlDenied.status, 302)
    assert.equal(htmlDenied.headers.location, '/?authReturn=%2Findependent%2Fpage%3Fview%3Dmobile')
    assert.equal(delegated, false)

    const allowed = response()
    await requestPolicy(request('/api/sessions', { origin: undefined, cookie }), allowed, async () => { delegated = true })
    assert.equal(delegated, true)

    // The policy is route-owner agnostic: any independently installed plugin
    // receives the same Host authentication without a package dependency.
    delegated = false
    await requestPolicy(request('/independent-plugin/data', { origin: undefined }), response(), async () => { delegated = true })
    assert.equal(delegated, false)
    await requestPolicy(request('/independent-plugin/data', { origin: undefined, cookie }), response(), async () => { delegated = true })
    assert.equal(delegated, true)

    const wrong = await route(ctx, request('/auth-lock/login', { method: 'POST', body: { password: 'definitely wrong' } }))
    assert.equal(wrong.status, 401)
    const login = await route(ctx, request('/auth-lock/login', { method: 'POST', body: { password: '2468' } }))
    assert.equal(login.status, 200)

    const tooShortChange = await route(ctx, request('/auth-lock/password', { method: 'POST', cookie, body: { currentPassword: '2468', newPassword: '123' } }))
    assert.equal(tooShortChange.status, 400)
    const wrongChange = await route(ctx, request('/auth-lock/password', { method: 'POST', cookie, body: { currentPassword: '0000', newPassword: '1357' } }))
    assert.equal(wrongChange.status, 401)
    const changed = await route(ctx, request('/auth-lock/password', { method: 'POST', cookie, body: { currentPassword: '2468', newPassword: '1357' } }))
    assert.equal(changed.status, 200)
    const changedCookie = cookieFrom(changed)
    const oldLogin = await route(ctx, request('/auth-lock/login', { method: 'POST', body: { password: '2468' } }))
    assert.equal(oldLogin.status, 401)
    const newLogin = await route(ctx, request('/auth-lock/login', { method: 'POST', body: { password: '1357' } }))
    assert.equal(newLogin.status, 200)

    const invalidLanguage = await route(ctx, request('/auth-lock/settings', { method: 'POST', cookie: changedCookie, body: { idleMinutes: 45, language: 'fr' } }))
    assert.equal(invalidLanguage.status, 400)
    const settings = await route(ctx, request('/auth-lock/settings', { method: 'POST', cookie: changedCookie, body: { idleMinutes: 45, language: 'en' } }))
    assert.equal(settings.status, 200)
    assert.deepEqual(JSON.parse(settings.body), { ok: true, idleMinutes: 45, language: 'en' })
    const persistedSettings = JSON.parse(await readFile(path, 'utf8'))
    assert.equal(persistedSettings.idleMinutes, 45)
    assert.equal(persistedSettings.language, 'en')
    const translatedStatus = await route(ctx, request('/auth-lock/status', { origin: undefined, cookie: changedCookie }))
    assert.equal(JSON.parse(translatedStatus.body).language, 'en')

    const logout = await route(ctx, request('/auth-lock/logout', { method: 'POST', cookie: changedCookie, body: {} }))
    assert.equal(logout.status, 200)
    assert.match(logout.headers['set-cookie'], /Max-Age=0/)
    delegated = false
    await requestPolicy(request('/api/sessions', { origin: undefined, cookie: changedCookie }), response(), async () => { delegated = true })
    assert.equal(delegated, false)
  } finally {
    await ctx.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('concurrent failed logins consume the shared failure budget', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-auth-lock-limit-'))
  const ctx = new FakeContext()
  try {
    await apply(ctx, { path: join(root, 'auth.json') })
    await route(ctx, request('/auth-lock/setup', { method: 'POST', body: { password: '2468' } }))
    const attempts = await Promise.all(Array.from({ length: 10 }, () =>
      route(ctx, request('/auth-lock/login', { method: 'POST', body: { password: '0000' } }))))
    const statuses = attempts.map(result => result.status)
    assert.equal(statuses.filter(status => status === 401).length, 8)
    assert.equal(statuses.filter(status => status === 429).length, 2)
  } finally {
    await ctx.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('public policy exposes only static client bundles under /plugins', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-auth-lock-public-'))
  const ctx = new FakeContext()
  try {
    await apply(ctx, { path: join(root, 'auth.json') })
    const middleware = ctx.listeners.get('webserver/request')
    for (const path of ['/plugins/pkg/client.js', '/plugins/@scope/pkg/client.js.map']) {
      let delegated = false
      await middleware(request(path, { origin: undefined }), response(), async () => { delegated = true })
      assert.equal(delegated, true)
    }
    for (const path of ['/plugins/events', '/plugins/pkg/private.json', '/plugins/pkg/other.js']) {
      let delegated = false
      const res = response()
      await middleware(request(path, { origin: undefined }), res, async () => { delegated = true })
      assert.equal(delegated, false)
      assert.equal(res.status, 401)
    }
  } finally {
    await ctx.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('CLI reset removes an explicit Auth Lock state file', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-auth-lock-reset-'))
  const path = join(root, 'auth.json')
  try {
    await writeFile(path, '{}', { mode: 0o600 })
    const { stdout } = await execFileAsync(process.execPath, [
      new URL('../bin/reset-password.js', import.meta.url).pathname,
      '--',
      '--path', path,
      '--yes',
    ])
    assert.match(stdout, /Removed Auth Lock state/)
    await assert.rejects(readFile(path, 'utf8'), error => error.code === 'ENOENT')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('Host policy rejects upgrades without a live session', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-auth-lock-'))
  const ctx = new FakeContext()
  try {
    await apply(ctx, { path: join(root, 'auth.json') })
    const middleware = ctx.listeners.get('webserver/upgrade')
    let delegated = false
    const socket = { output: '', end(value) { this.output += value } }
    await middleware(request('/api/events', { origin: undefined }), socket, Buffer.alloc(0), async () => { delegated = true })
    assert.equal(delegated, false)
    assert.match(socket.output, /401 Unauthorized/)
  } finally {
    await ctx.dispose()
    await rm(root, { recursive: true, force: true })
  }
})
