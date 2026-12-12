/**
 * 同步檔加密：PBKDF2-SHA256（60 萬次）→ AES-GCM 256，加密前先 gzip。
 * 全部用瀏覽器內建 WebCrypto，冇第三方加密庫。
 */

export const SYNC_FORMAT = 'meowmo-sync'
export const SYNC_VERSION = 1
const ITERATIONS = 600_000

export interface SyncEnvelope {
  format: typeof SYNC_FORMAT
  v: number
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }
  cipher: { name: 'AES-GCM'; iv: string }
  compression: 'gzip'
  data: string
}

export class SyncError extends Error {}

function toBase64(bytes: Uint8Array): string {
  let s = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(s)
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i)
  return out
}

async function pipe(data: Uint8Array<ArrayBuffer>, transform: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([data]).stream().pipeThrough(transform)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptJson(value: unknown, password: string, iterations = ITERATIONS): Promise<string> {
  if (!password) throw new SyncError('請填密碼')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt, iterations)
  const plain = await pipe(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream('gzip'))
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))
  const envelope: SyncEnvelope = {
    format: SYNC_FORMAT,
    v: SYNC_VERSION,
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: toBase64(salt) },
    cipher: { name: 'AES-GCM', iv: toBase64(iv) },
    compression: 'gzip',
    data: toBase64(cipher),
  }
  return JSON.stringify(envelope)
}

export function parseEnvelope(text: string): SyncEnvelope {
  let env: Partial<SyncEnvelope>
  try {
    env = JSON.parse(text) as Partial<SyncEnvelope>
  } catch {
    throw new SyncError('呢個唔係 MeowMo 同步檔')
  }
  if (env.format !== SYNC_FORMAT || typeof env.data !== 'string' || !env.kdf?.salt || !env.cipher?.iv) {
    throw new SyncError('呢個唔係 MeowMo 同步檔')
  }
  if ((env.v ?? 0) > SYNC_VERSION) throw new SyncError('呢個同步檔係新版 MeowMo 整嘅，請先更新 App')
  return env as SyncEnvelope
}

export async function decryptJson<T = unknown>(text: string, password: string): Promise<T> {
  const env = parseEnvelope(text)
  const key = await deriveKey(password, fromBase64(env.kdf.salt), env.kdf.iterations)
  let plain: Uint8Array<ArrayBuffer>
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(env.cipher.iv) }, key, fromBase64(env.data)))
  } catch {
    throw new SyncError('密碼唔啱，或者檔案損壞咗')
  }
  const json = new TextDecoder().decode(await pipe(plain, new DecompressionStream('gzip')))
  return JSON.parse(json) as T
}
