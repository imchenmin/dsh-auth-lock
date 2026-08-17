#!/usr/bin/env node
/** Reset dsh-auth-lock after the Host process has stopped. */
import { existsSync } from 'node:fs'
import { unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

function defaultPath() {
  const home = process.env.DSH_HOME?.trim() || join(homedir(), '.dsh')
  return join(home, 'auth-lock.json')
}

function usage() {
  console.log('Usage: dsh-auth-lock-reset [--path /absolute/path/auth-lock.json] [--yes]')
  console.log('Stop dsh web first. This removes the password verifier; restart DSH to set a new password.')
}

const args = process.argv.slice(2)
let filename = defaultPath()
let confirmed = false
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index]
  if (arg === '--help' || arg === '-h') { usage(); process.exit(0) }
  if (arg === '--') continue
  if (arg === '--yes' || arg === '-y') { confirmed = true; continue }
  if (arg === '--path') {
    const value = args[index + 1]
    if (!value) { console.error('Missing value after --path'); process.exit(2) }
    filename = resolve(value)
    index += 1
    continue
  }
  console.error(`Unknown argument: ${arg}`)
  usage()
  process.exit(2)
}

if (!confirmed) {
  console.error('Refusing to reset without --yes. Stop dsh web, then rerun with --yes.')
  console.error(`Target: ${filename}`)
  process.exit(2)
}

if (!existsSync(filename)) {
  console.log(`Auth Lock is already reset; no state file exists at ${filename}`)
  process.exit(0)
}

await unlink(filename)
console.log(`Removed Auth Lock state: ${filename}`)
console.log('Restart dsh web. The next browser visit will ask you to create a new password.')
