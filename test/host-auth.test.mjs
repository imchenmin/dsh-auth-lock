import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { apply } from '../lib/index.js'

class FakeContext {
  constructor() {
    this.effects = []
    this.listeners = new Map()
    this.webServer = {
      policyWaterfalls: true,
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

function request(url, { method = 'GET', cookie, origin = 'http://127.0.0.1:3080', body } = {}) {
  const payload = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
  return {
    url,
    method,
    headers: {
      host: '127.0.0.1:3080',
      ...(origin === undefined ? {} : { origin }),
      ...(cookie === undefined ? {} : { cookie }),
    },
    socket: { remoteAddress: '127.0.0.1', encrypted: false },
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

test('Host setup, login, HTTP policy, settings, and logout', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-auth-lock-'))
  const path = join(root, 'auth.json')
  const ctx = new FakeContext()
  try {
    await apply(ctx, { path })
    const status = await route(ctx, request('/auth-lock/status', { origin: undefined }))
    assert.equal(status.status, 200)
    assert.deepEqual(JSON.parse(status.body), { configured: false, authenticated: false, idleMinutes: 10 })

    const rejectedOrigin = await route(ctx, request('/auth-lock/setup', { method: 'POST', origin: 'https://evil.example', body: { password: '2468' } }))
    assert.equal(rejectedOrigin.status, 403)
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

    const settings = await route(ctx, request('/auth-lock/settings', { method: 'POST', cookie, body: { idleMinutes: 45 } }))
    assert.equal(settings.status, 200)
    assert.equal(JSON.parse((await readFile(path, 'utf8'))).idleMinutes, 45)

    const logout = await route(ctx, request('/auth-lock/logout', { method: 'POST', cookie, body: {} }))
    assert.equal(logout.status, 200)
    assert.match(logout.headers['set-cookie'], /Max-Age=0/)
    delegated = false
    await requestPolicy(request('/api/sessions', { origin: undefined, cookie }), response(), async () => { delegated = true })
    assert.equal(delegated, false)
  } finally {
    await ctx.dispose()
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
