/**
 * Tiny but real image fixtures for the format regression matrix (C-17).
 *
 * - GIF: the canonical 35-byte 1x1 transparent GIF89a.
 * - Everything else is generated at test time from the browser's own encoder
 *   (see `tests/e2e/functional/formats.spec.ts`), because hand-written JPEG/WebP
 *   byte strings are easy to get subtly wrong.
 */

export const TINY_GIF_BASE64 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

/** A minimal but valid SVG document with an explicit size and a solid fill. */
export const TINY_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#22aa55" />
  <circle cx="32" cy="32" r="16" fill="#ffffff" />
</svg>`

/** A PNG header with a corrupted IHDR payload: passes signature, fails decoding. */
export const CORRUPT_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // signature
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR length + type
  0xff, 0xff, 0xff, 0xff, 0x00, 0x00, 0x00, 0x00, // nonsense dimensions
  0x00, 0x00, 0x00, 0x00, 0x00,
])

export function base64ToBytes(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
}
