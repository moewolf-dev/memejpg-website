const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

// Essential display chunks only. EXIF (eXIf), text (tEXt/iTXt/zTXt), timestamps
// (tIME), physical/colour metadata (pHYs/iCCP/gAMA/cHRM/sRGB) are all dropped.
// Some engines (notably WebKit canvas.toBlob) attach an eXIf chunk on their own.
const SAFE_CHUNKS = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'])

function u32be(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
}

function chunkType(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
}

/**
 * Returns a new PNG containing only essential pixel chunks (IHDR/PLTE/tRNS/IDAT/IEND).
 * Throws on malformed PNG input so callers never emit an uncertain file.
 */
export function stripPngMetadata(png: Uint8Array): Uint8Array {
  if (png.length < 8 || PNG_SIGNATURE.some((byte, index) => png[index] !== byte)) {
    throw new Error('not a PNG file')
  }
  const kept: Uint8Array[] = []
  let offset = 8
  let sawIhdr = false
  let sawIdat = false
  let sawIend = false
  while (offset + 12 <= png.length) {
    const length = u32be(png, offset)
    const end = offset + 12 + length
    if (end > png.length) throw new Error('truncated PNG chunk')
    const type = chunkType(png, offset)
    if (SAFE_CHUNKS.has(type)) {
      if (type === 'IHDR') sawIhdr = true
      if (type === 'IDAT') sawIdat = true
      if (type === 'IEND') sawIend = true
      kept.push(png.subarray(offset, end))
    }
    offset = end
    if (type === 'IEND') break
  }
  if (!sawIhdr || !sawIdat || !sawIend) throw new Error('incomplete PNG')
  const total = 8 + kept.reduce((sum, chunk) => sum + chunk.length, 0)
  const output = new Uint8Array(total)
  output.set(PNG_SIGNATURE, 0)
  let cursor = 8
  for (const chunk of kept) {
    output.set(chunk, cursor)
    cursor += chunk.length
  }
  return output
}
