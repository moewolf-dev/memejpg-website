import { ANIMATION_LIMITS, detectAnimationFormat, isApng, MAX_ANIMATION_FILE_BYTES, scaleRgba, THUMBNAIL_EDGE } from '../core/animation'
import { parseApng } from '../core/apng'
import { asToolkitError, ToolkitError } from '../core/errors'
import { parseGif } from '../core/gif'
import { stripPngMetadata } from '../core/png'
import { baseName, buildZipBlob, rgbaToBlob, uniqueName } from './image-io'
import { inflateZlib } from './inflate'

export { ANIMATION_LIMITS, MAX_ANIMATION_FILE_BYTES, THUMBNAIL_EDGE }

export interface AnimationFrameResult {
  index: number
  name: string
  width: number
  height: number
  delayMs: number
  disposal: number
  blend: number
  transparent: boolean
  bytes: number
  blob: Blob
}

export interface AnimationProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  archive: Blob
  format: 'gif' | 'apng'
  playCount: number
  frameCount: number
  totalDurationMs: number
  frames: AnimationFrameResult[]
  thumbnail: { name: string; width: number; height: number; bytes: number; blob: Blob }
}

async function pngBlob(data: Uint8ClampedArray, width: number, height: number): Promise<Blob> {
  const raw = await rgbaToBlob(data, width, height, 'image/png')
  const sanitized = stripPngMetadata(new Uint8Array(await raw.arrayBuffer()))
  return new Blob([sanitized], { type: 'image/png' })
}

export async function processAnimationFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<AnimationProcessedResult> {
  try {
    void rawConfig
    if (file.size > MAX_ANIMATION_FILE_BYTES) {
      throw new ToolkitError('FRAMES-1004', `${file.name} is larger than ${Math.round(MAX_ANIMATION_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    const detected = detectAnimationFormat(bytes)
    if (detected === 'other') throw new ToolkitError('FRAMES-1003', 'only animated GIF and APNG files are supported')
    let format: 'gif' | 'apng'
    let width: number
    let height: number
    let playCount: number
    let sourceFrames: Array<{ data: Uint8ClampedArray; delayMs: number; disposal: number; blend: number; transparent: boolean }>
    if (detected === 'gif') {
      const gif = parseGif(bytes, ANIMATION_LIMITS)
      format = 'gif'
      width = gif.width
      height = gif.height
      playCount = gif.loop ?? 1
      sourceFrames = gif.frames.map((frame) => ({
        data: frame.data,
        delayMs: frame.delayMs,
        disposal: frame.disposal,
        blend: 0,
        transparent: frame.transparent,
      }))
    } else if (isApng(bytes)) {
      const apng = await parseApng(bytes, inflateZlib, ANIMATION_LIMITS)
      format = 'apng'
      width = apng.width
      height = apng.height
      playCount = apng.plays
      sourceFrames = apng.frames.map((frame) => ({
        data: frame.data,
        delayMs: frame.delayMs,
        disposal: frame.disposeOp,
        blend: frame.blendOp,
        transparent: frame.transparent,
      }))
    } else {
      throw new ToolkitError('FRAMES-1003', 'static PNG is not an APNG animation')
    }

    const totalDurationMs = sourceFrames.reduce((sum, frame) => sum + frame.delayMs, 0)
    const frames: AnimationFrameResult[] = []
    const zipEntries: Array<{ name: string; blob: Blob }> = []
    for (let index = 0; index < sourceFrames.length; index += 1) {
      const frame = sourceFrames[index]
      const blob = await pngBlob(frame.data, width, height)
      const name = `frame-${String(index + 1).padStart(3, '0')}.png`
      frames.push({
        index,
        name,
        width,
        height,
        delayMs: frame.delayMs,
        disposal: frame.disposal,
        blend: frame.blend,
        transparent: frame.transparent,
        bytes: blob.size,
        blob,
      })
      zipEntries.push({ name, blob })
    }
    const thumb = scaleRgba(sourceFrames[0].data, width, height, THUMBNAIL_EDGE)
    const thumbnailBlob = await pngBlob(thumb.data, thumb.width, thumb.height)
    const thumbnail = { name: 'thumbnail.png', width: thumb.width, height: thumb.height, bytes: thumbnailBlob.size, blob: thumbnailBlob }
    zipEntries.push({ name: thumbnail.name, blob: thumbnail.blob })
    const archive = await buildZipBlob(zipEntries)
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-frames.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: archive.size,
      width,
      height,
      blob: thumbnail.blob,
      archive,
      format,
      playCount,
      frameCount: frames.length,
      totalDurationMs,
      frames,
      thumbnail,
    }
  } catch (error) {
    throw asToolkitError(error, 'frames')
  }
}
