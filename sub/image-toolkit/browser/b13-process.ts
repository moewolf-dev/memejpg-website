import { analyzeBlurPixels, BLUR_ALGORITHM, BLUR_ALPHA_SEMANTICS, BLUR_NOTICE, normalizeBlurDetectConfig, type BlurDetectConfig, type BlurKind } from '../core/blur-detect'
import { blendPixels, normalizeBlendConfig, type BlendAlign, type BlendConfig, type BlendMode } from '../core/blend-modes'
import { asToolkitError, ToolkitError } from '../core/errors'
import { stripPngMetadata } from '../core/png'
import { cropSpriteFrame, normalizeSpriteSplitConfig, spriteOutputName, validateSpriteFrameBounds, type SpriteFrame, type SpriteSplitConfig } from '../core/sprite-split'
import { baseName, buildZipBlob, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { BLUR_ALGORITHM, BLUR_ALPHA_SEMANTICS, BLUR_NOTICE, BLUR_SAMPLE_EDGE, DEFAULT_BLUR_DETECT_CONFIG, MAX_BLUR_THRESHOLD, normalizeBlurDetectConfig } from '../core/blur-detect'
export { BLEND_ALIGNS, BLEND_MODES, DEFAULT_BLEND_CONFIG, normalizeBlendConfig } from '../core/blend-modes'
export { DEFAULT_SPRITE_SPLIT_CONFIG, MAX_SPRITE_FRAMES, MAX_SPRITE_TOTAL_PIXELS, normalizeSpriteSplitConfig, parseSpriteConfigText } from '../core/sprite-split'

export interface B13ProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  mode?: BlendMode
  align?: BlendAlign
  offsetX?: number
  offsetY?: number
  baseWidth?: number
  baseHeight?: number
  topWidth?: number
  topHeight?: number
  blendedPixels?: number
  totalPixels?: number
  frameCount?: number
  frames?: Array<SpriteFrame & { output: string }>
  score?: number
  threshold?: number
  blurred?: boolean
  kind?: BlurKind
  validNeighborhoods?: number
  sampleWidth?: number
  sampleHeight?: number
  transparentPixels?: number
  visiblePixels?: number
  partialPixels?: number
}

export async function sanitizedPng(data: Uint8ClampedArray, width: number, height: number, code: string): Promise<Blob> {
  const raw = await rgbaToBlob(data, width, height, 'image/png')
  try {
    const sanitized = stripPngMetadata(new Uint8Array(await raw.arrayBuffer()))
    return new Blob([sanitized], { type: 'image/png' })
  } catch {
    throw new ToolkitError(code as 'BLEND-1002', 'browser could not encode PNG')
  }
}

export async function processBlendFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B13ProcessedResult> {
  try {
    if (files.length !== 2) throw new ToolkitError('BLEND-1006', 'blend modes need exactly two files: base then top')
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('BLEND-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const { config }: { config: BlendConfig } = normalizeBlendConfig(rawConfig)
    const base = await decodeFileToRgba(files[0])
    const top = await decodeFileToRgba(files[1])
    if (options.isCancelled?.()) throw new ToolkitError('BLEND-9001', 'cancelled')
    const result = blendPixels(base.data, base.width, base.height, top.data, top.width, top.height, config)
    const blob = await sanitizedPng(result.data, result.width, result.height, 'BLEND-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-blended.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      mode: result.mode,
      align: result.align,
      offsetX: result.offsetX,
      offsetY: result.offsetY,
      baseWidth: base.width,
      baseHeight: base.height,
      topWidth: top.width,
      topHeight: top.height,
      blendedPixels: result.blendedPixels,
      totalPixels: result.totalPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'blend')
  }
}

export async function processSpriteSplitFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B13ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('SPRITE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config, warnings }: { config: SpriteSplitConfig; warnings: unknown[] } = normalizeSpriteSplitConfig(rawConfig)
    if (config.frames.length === 0) {
      const reason = warnings.length > 0 ? 'invalid frame table' : 'frame table is required'
      throw new ToolkitError('SPRITE-1010', reason)
    }
    const decoded = await decodeFileToRgba(file)
    validateSpriteFrameBounds(config.frames, decoded.width, decoded.height)
    const entries: Array<{ name: string; blob: Blob }> = []
    for (const frame of config.frames) {
      if (options.isCancelled?.()) throw new ToolkitError('SPRITE-1010', 'cancelled')
      const cropped = cropSpriteFrame(decoded.data, decoded.width, decoded.height, frame)
      const blob = await sanitizedPng(cropped.data, cropped.width, cropped.height, 'SPRITE-1002')
      entries.push({ name: spriteOutputName(frame), blob })
    }
    const zip = await buildZipBlob(entries)
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name) || 'sprite'}-sprites.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: zip.size,
      width: decoded.width,
      height: decoded.height,
      blob: zip,
      frameCount: entries.length,
      frames: config.frames.map((frame) => ({ ...frame, output: spriteOutputName(frame) })),
    }
  } catch (error) {
    throw asToolkitError(error, 'sprite')
  }
}

export async function processBlurDetectFile(
  file: File,
  rawConfig: unknown,
  options: { id: string },
): Promise<B13ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('FOCUS-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: BlurDetectConfig } = normalizeBlurDetectConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const analysis = analyzeBlurPixels(decoded.data, decoded.width, decoded.height, config.threshold)
    const entry = {
      tool: 'blur-detect',
      file: file.name,
      algorithm: BLUR_ALGORITHM,
      alphaSemantics: BLUR_ALPHA_SEMANTICS,
      notice: BLUR_NOTICE,
      ...analysis,
    }
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name: file.name,
      mime: 'application/json',
      bytes: blob.size,
      width: analysis.width,
      height: analysis.height,
      blob,
      score: analysis.score,
      threshold: analysis.threshold,
      blurred: analysis.blurred,
      kind: analysis.kind,
      validNeighborhoods: analysis.validNeighborhoods,
      sampleWidth: analysis.sampleWidth,
      sampleHeight: analysis.sampleHeight,
      transparentPixels: analysis.transparentPixels,
      visiblePixels: analysis.visiblePixels,
      partialPixels: analysis.partialPixels,
      totalPixels: analysis.totalPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'focus')
  }
}
