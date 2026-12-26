export class InflateLimitError extends Error {
  constructor() {
    super('inflate output exceeds limit')
    this.name = 'InflateLimitError'
  }
}

/** Inflates a zlib (RFC1950) stream via the built-in Compression Streams API with an output cap. */
export async function inflateZlib(compressed: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('zlib decompression is unavailable in this browser')
  }
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'))
  const reader = stream.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.length === 0) continue
      total += value.length
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined)
        throw new InflateLimitError()
      }
      parts.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const output = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    output.set(part, cursor)
    cursor += part.length
  }
  return output
}
