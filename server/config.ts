import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// Optional .env in the project root (KEY=VALUE lines, # comments). Real
// environment variables win. This is where API keys for apps go.
function loadDotEnv(): void {
  const f = join(ROOT, '.env')
  if (!existsSync(f)) return
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!m || line.trim().startsWith('#')) continue
    let v = m[2]
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (process.env[m[1]] === undefined) process.env[m[1]] = v
  }
}
loadDotEnv()

export const DATA_DIR = resolve(process.env.OMNI_DATA_DIR || join(ROOT, 'data'))
export const APPS_DIR = resolve(process.env.OMNI_APPS_DIR || join(ROOT, 'apps'))
export const DEMO_DIR = join(ROOT, 'demo')
export const CLIENT_DIST = join(ROOT, 'client', 'dist')
export const PORT = Number(process.env.PORT || 7788)
export const HOST = process.env.HOST || '0.0.0.0'
export const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version

mkdirSync(DATA_DIR, { recursive: true })

// Token: env wins; otherwise generated once and persisted so restarts do not
// force re-pairing the phone. An empty OMNI_TOKEN (as in .env.example) counts as
// unset. A token that is blank after trimming would match a request carrying no
// token at all, so a blank or short one stops the server instead of disabling auth.
const MIN_TOKEN_LENGTH = 16
function checkedToken(t: string, source: string): string {
  if (t.length >= MIN_TOKEN_LENGTH) return t
  console.error(`Refusing to start: the token from ${source} is ${t.length ? `only ${t.length} characters` : 'blank'} (minimum ${MIN_TOKEN_LENGTH}). ` +
    `Set a longer OMNI_TOKEN, or leave it empty and delete ${join(DATA_DIR, 'token')} to generate a new one.`)
  process.exit(1)
}
function loadToken(): string {
  if (process.env.OMNI_TOKEN) return checkedToken(process.env.OMNI_TOKEN.trim(), 'OMNI_TOKEN')
  const f = join(DATA_DIR, 'token')
  if (existsSync(f)) return checkedToken(readFileSync(f, 'utf8').trim(), f)
  const t = randomBytes(12).toString('hex')
  writeFileSync(f, t + '\n', { mode: 0o600 })
  return t
}
export const TOKEN = loadToken()

// Public origin the phone reaches us at (behind a TLS proxy this differs from
// the bind address). Used for the QR code, the app.json whitelist and the
// default WebSocket URL baked into the client.
export const PUBLIC_URL = (process.env.PUBLIC_URL || `http://localhost:${PORT}`).replace(/\/+$/, '')

export function wsUrl(): string {
  const u = new URL(PUBLIC_URL)
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'
  u.pathname = '/ws'
  return u.toString()
}
