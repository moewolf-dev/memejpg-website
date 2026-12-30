import {
  DAMAGE_HEAD_BYTES,
  MAX_DAMAGE_FILES,
  MAX_DAMAGE_TOTAL_BYTES,
  damagedCsv,
  damagedJson,
  runDamagedDetect,
  type DamageSource,
} from '../core/damaged-detect'
import { ToolkitError } from '../core/errors'
import { uniqueName } from './image-io'
import type { B14ProcessedResult } from './b14-types'

const PROBE_FIXTURES: Record<string, { type: string; base64: string }> = {
  png: {
    type: 'image/png',
    base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4IacBAALAAQ/aQIG5AAAAAElFTkSuQmCC',
  },
  jpeg: {
    type: 'image/jpeg',
    base64:
      '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQgJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDkaKKK8c/VD//Z',
  },
  webp: { type: 'image/webp', base64: 'UklGRjoAAABXRUJQVlA4IC4AAACQAQCdASoBAAEAAUAmJaACdLoAA5gA/vFNr+LaR0KZD/7xn/9xn/9xn/yIAAAA' },
  gif: { type: 'image/gif', base64: 'R0lGODdhAQABAIEAAMgeKAAAAAAAAAAAACwAAAAAAQABAAAIBAABBAQAOw==' },
  bmp: { type: 'image/bmp', base64: 'Qk06AAAAAAAAADYAAAAoAAAAAQAAAAEAAAABABgAAAAAAAQAAADEDgAAxA4AAAAAAAAAAAAAKB7IAA==' },
}

let cachedProbe: Promise<Record<string, boolean>> | null = null
let cachedApiAvailable = false

function decodeBase64(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

/** Actual baseline decoder probes for PNG/JPEG/WebP/GIF/BMP; TIFF/ICO/AVIF/HEIF remain browser-dependent. */
export async function probeDecoderSupport(): Promise<Record<string, boolean>> {
  if (cachedProbe) return cachedProbe
  cachedProbe = (async () => {
    if (typeof createImageBitmap !== 'function') {
      cachedApiAvailable = false
      return {}
    }
    cachedApiAvailable = true
    const entries = Object.entries(PROBE_FIXTURES)
    const result: Record<string, boolean> = {}
    for (const [format, fixture] of entries) {
      let bitmap: ImageBitmap | null = null
      try {
        const blob = new Blob([decodeBase64(fixture.base64)], { type: fixture.type })
        bitmap = await createImageBitmap(blob)
        result[format] = bitmap.width > 0 && bitmap.height > 0
      } catch {
        result[format] = false
      } finally {
        bitmap?.close()
      }
    }
    return result
  })()
  return cachedProbe
}

export async function processDamagedDetectFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; ids?: string[]; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  void rawConfig
  if (!files.length) throw new ToolkitError('DAMAGE-1006', 'no files')
  if (files.length > MAX_DAMAGE_FILES) throw new ToolkitError('DAMAGE-1004', 'limit exceeded')
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0)
  if (totalBytes > MAX_DAMAGE_TOTAL_BYTES) throw new ToolkitError('DAMAGE-1004', 'limit exceeded')
  if (typeof createImageBitmap !== 'function') cachedApiAvailable = false
  else cachedApiAvailable = true
  const support = await probeDecoderSupport()
  if (options.isCancelled?.()) throw new ToolkitError('DAMAGE-9001', 'cancelled')
  const sources: DamageSource[] = files.map((file, index) => ({
    id: options.ids?.[index] || `damage-${index + 1}`,
    name: file.name,
    size: file.size,
    readHead: async () => {
      try {
        return new Uint8Array(await file.slice(0, DAMAGE_HEAD_BYTES).arrayBuffer())
      } catch (error) {
        throw error instanceof Error ? error : new Error('cannot read file header')
      }
    },
    decode: async (mime) => {
      let bitmap: ImageBitmap | null = null
      try {
        // Never pass the user-supplied File/MIME or SVG/HTML bytes to the decoder:
        // the core has already recognized a safe raster signature and bounded header
        // dimensions, and this slice supplies only the signature-derived raster MIME.
        const safeBlob = file.slice(0, file.size, mime)
        bitmap = await createImageBitmap(safeBlob)
        return { width: bitmap.width, height: bitmap.height }
      } finally {
        bitmap?.close()
      }
    },
  }))
  const report = await runDamagedDetect(sources, {
    decoderAvailable: cachedApiAvailable && typeof createImageBitmap === 'function',
    probeSupport: async () => support,
    shouldCancel: options.isCancelled,
  })
  const json = new Blob([damagedJson(report)], { type: 'application/json' })
  const csvName = uniqueName('memejpg-damaged-detect.csv', options.usedNames)
  return {
    id: options.id,
    name: uniqueName('memejpg-damaged-detect.json', options.usedNames),
    mime: 'application/json',
    bytes: json.size,
    width: 0,
    height: 0,
    blob: json,
    csvBlob: new Blob([damagedCsv(report)], { type: 'text/csv;charset=utf-8' }),
    csvName,
    damaged: report,
  }
}
