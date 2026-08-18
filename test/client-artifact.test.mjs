import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const client = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')

test('client artifact restarts transports and preserves protected page returns', () => {
  assert.match(client, /function authReturnPath\(\)/)
  assert.match(client, /window\.location\.replace\(target\)/)
  assert.match(client, /window\.location\.reload\(\)/)
  assert.match(client, /finishAuthentication\(\)/)
})

test('client artifact registers bilingual locale and a standalone settings section', () => {
  assert.match(client, /const dictionaries = \{/)
  assert.match(client, /zh: \{/)
  assert.match(client, /en: \{/)
  assert.match(client, /const language = initialStatus\.language === "en" \? "en" : "zh"/)
  assert.match(client, /ctx\.locale\.register\(LOCALE_NS, \{ \[language\]: dictionaries\[language\] \}\)/)
  assert.match(client, /ctx\.slots\.inject\("settings\.section"/)
  assert.match(client, /id: "auth-lock"/)
  assert.match(client, /nav: "访问锁"/)
  assert.match(client, /nav: "Access Lock"/)
  assert.match(client, /languageLabel: "界面语言"/)
  assert.match(client, /languageLabel: "Interface language"/)
  assert.match(client, /React\.createElement\("select"/)
  assert.match(client, /JSON\.stringify\(\{ idleMinutes: idle, language \}\)/)
  assert.match(client, /if \(next\.language !== language\) throw new Error\("language update requires Host restart"\)/)
  assert.equal(client.includes('onClick: close'), false)
  assert.equal(client.includes('}, "×"'), false)
})

test('client artifact exposes incompatible-version uninstall guidance', () => {
  assert.match(client, /Auth Lock 与当前 DSH 不兼容/)
  assert.match(client, /dsh plugin --profile web remove dsh-auth-lock/)
  assert.match(client, /继续使用 DSH（无认证）/)
})

test('client artifact exposes password recovery and 4–16 character UI bounds', () => {  assert.match(client, /dsh plugin --profile web exec dsh-auth-lock-reset --yes/)
  assert.match(client, /password\.input\.minLength = 4/)
  assert.match(client, /password\.input\.maxLength = 16/)
  assert.match(client, /新密码需要包含 4 到 16 个字符/)
})

test('client artifact remains independent from named remote-control plugins', () => {
  for (const forbidden of ['remote-web-ui', '@linxin', '/m/api', 'dsh_pair']) {
    assert.equal(client.includes(forbidden), false, `client artifact contains ${forbidden}`)
  }
})
