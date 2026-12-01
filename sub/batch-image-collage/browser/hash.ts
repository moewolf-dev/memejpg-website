/**
 * Content hashing for duplicate detection (C-13).
 *
 * Uses SubtleCrypto SHA-256 when available. The fallback is a 64-bit-ish FNV
 * variant — not cryptographic, but enough to merge byte-identical files without
 * a secure context (file:// or an insecure origin).
 */

export interface HashEnvironment {
  subtle?: { digest(algorithm: string, data: ArrayBuffer): Promise<ArrayBuffer> }
}

export async function contentHash(
  bytes: Uint8Array,
  env: HashEnvironment = (globalThis as unknown as HashEnvironment),
): Promise<string> {
  if (env.subtle && typeof env.subtle.digest === 'function') {
    try {
      // Copy into a fresh buffer: some engines reject views on detached memory.
      const buffer = bytes.slice().buffer
      const digest = await env.subtle.digest('SHA-256', buffer)
      return `sha256:${toHex(new Uint8Array(digest))}`
    } catch {
      // fall through to the non-cryptographic path
    }
  }
  return `fnv1a64:${fnv1a64(bytes)}`
}

function toHex(bytes: Uint8Array): string {
  let output = ''
  for (const byte of bytes) output += byte.toString(16).padStart(2, '0')
  return output
}

/**
 * FNV-1a with two independent 32-bit lanes, so unrelated files are unlikely to
 * collide. Deterministic and pure.
 */
export function fnv1a64(bytes: Uint8Array): string {
  let a = 0x811c9dc5
  let b = 0x01000193
  for (const byte of bytes) {
    a ^= byte
    a = Math.imul(a, 0x01000193) >>> 0
    b ^= byte + 0x9e3779b9
    b = Math.imul(b, 0x85ebca6b) >>> 0
  }
  return `${a.toString(16).padStart(8, '0')}${b.toString(16).padStart(8, '0')}`
}
