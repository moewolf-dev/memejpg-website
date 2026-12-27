import { analyzeExposurePixels, normalizeExposureConfig, type ExposureConfig, type ExposureResult } from '../core/exposure-detect'
import { asToolkitError, ToolkitError } from '../core/errors'
import { measureScale, normalizeScaleMeasureConfig, type ScaleMeasureConfig, type ScaleMeasureResult, type ScaleMeasurement } from '../core/scale-measure'
import { normalizeSpritePackConfig, packSprites, safeSpritePackName, type SpritePackConfig } from '../core/sprite-pack'
import type { SpriteFrame } from '../core/sprite-split'
import { sanitizedPng } from './b13-process'
import { baseName, buildZipBlob, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'

export { DEFAULT_EXPOSURE_CONFIG, EXPOSURE_ALPHA_SEMANTICS, EXPOSURE_HIGHLIGHT_HEX, EXPOSURE_LUMA, EXPOSURE_SHADOW_HEX, MAX_EXPOSURE_THRESHOLD, normalizeExposureConfig } from '../core/exposure-detect'
export { DEFAULT_SCALE_CONFIG, MAX_SCALE_SEGMENTS, normalizeScaleMeasureConfig, SCALE_ASSUMPTION } from '../core/scale-measure'
export { DEFAULT_SPRITE_PACK_CONFIG, MAX_SPRITE_PACK_FILES, MAX_SPRITE_PACK_PADDING, MAX_SPRITE_PACK_PIXELS, MAX_SPRITE_PACK_WIDTH, normalizeSpritePackConfig } from '../core/sprite-pack'

export interface B14ProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  frameCount?: number
  frames?: SpriteFrame[]
  sourceCount?: number
  padding?: number
  maxWidth?: number
  low?: number
  high?: number
  totalPixels?: number
  transparentPixels?: number
  partialPixels?: number
  opaquePixels?: number
  evaluatedPixels?: number
  highlightPixels?: number
  shadowPixels?: number
  normalPixels?: number
  highlightRatio?: number
  shadowRatio?: number
  luma?: string
  alphaSemantics?: string
  highlightMarker?: string
  shadowMarker?: string
  unit?: string
  unitLength?: number
  unitsPerPixel?: number
  referencePixelLength?: number
  reference?: ScaleMeasureResult['reference']
  measurementCount?: number
  measurements?: ScaleMeasurement[]
  assumptions?: string
  tool?: string
  version?: string
  deviceIndependent?: boolean
}

export async function processSpritePackFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (files.length < 1 || files.length > 20) throw new ToolkitError('PACK-1001', 'sprite-pack accepts 1-20 files')
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('PACK-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const { config }: { config: SpritePackConfig } = normalizeSpritePackConfig(rawConfig)
    const sprites = []
    for (const file of files) {
      const decoded = await decodeFileToRgba(file)
      if (options.isCancelled?.()) throw new ToolkitError('PACK-9001', 'cancelled')
      sprites.push({ name: file.name, width: decoded.width, height: decoded.height, data: decoded.data })
    }
    const packed = packSprites(sprites, config)
    const atlas = await sanitizedPng(packed.data, packed.width, packed.height, 'PACK-1002')
    const json = new Blob([JSON.stringify({ frames: packed.frames }, null, 2)], { type: 'application/json' })
    const zip = await buildZipBlob([
      { name: 'atlas.png', blob: atlas },
      { name: 'atlas.json', blob: json },
    ])
    const stem = safeSpritePackName(baseName(files[0].name), new Set())
    return {
      id: options.id,
      name: uniqueName(`${stem}-sprite-pack.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: zip.size,
      width: packed.width,
      height: packed.height,
      blob: zip,
      frameCount: packed.frames.length,
      frames: packed.frames,
      sourceCount: packed.sourceCount,
      padding: packed.padding,
      maxWidth: packed.maxWidth,
    }
  } catch (error) {
    throw asToolkitError(error, 'pack')
  }
}

export async function processExposureFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('EXPOSE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: ExposureConfig } = normalizeExposureConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const result: ExposureResult = analyzeExposurePixels(decoded.data, decoded.width, decoded.height, config)
    const blob = await sanitizedPng(result.data, result.width, result.height, 'EXPOSE-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-exposure.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      low: result.low,
      high: result.high,
      totalPixels: result.totalPixels,
      transparentPixels: result.transparentPixels,
      partialPixels: result.partialPixels,
      opaquePixels: result.opaquePixels,
      evaluatedPixels: result.evaluatedPixels,
      highlightPixels: result.highlightPixels,
      shadowPixels: result.shadowPixels,
      normalPixels: result.normalPixels,
      highlightRatio: result.highlightRatio,
      shadowRatio: result.shadowRatio,
      luma: result.luma,
      alphaSemantics: result.alphaSemantics,
      highlightMarker: result.highlightMarker,
      shadowMarker: result.shadowMarker,
    }
  } catch (error) {
    throw asToolkitError(error, 'expose')
  }
}

export async function processScaleMeasureFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('SCALE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: ScaleMeasureConfig } = normalizeScaleMeasureConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const measured = measureScale(config, decoded.width, decoded.height)
    const entry = { file: file.name, ...measured }
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-scale.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      width: measured.width,
      height: measured.height,
      blob,
      tool: measured.tool,
      version: measured.version,
      unit: measured.unit,
      unitLength: measured.unitLength,
      unitsPerPixel: measured.unitsPerPixel,
      referencePixelLength: measured.reference.pixelLength,
      reference: measured.reference,
      measurementCount: measured.measurementCount,
      measurements: measured.measurements,
      assumptions: measured.assumptions,
      deviceIndependent: measured.deviceIndependent,
    }
  } catch (error) {
    throw asToolkitError(error, 'scale')
  }
}
