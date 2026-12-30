import { analyzeExposurePixels, normalizeExposureConfig, type ExposureConfig, type ExposureResult } from '../core/exposure-detect'
import { asToolkitError, ToolkitError } from '../core/errors'
import { mergeChannels, normalizeChannelMergeConfig, type ChannelMergeConfig, type GrayChannelSource } from '../core/channel-merge'
import { cropPercentPixels, normalizePercentCropConfig } from '../core/percent-crop'
import { normalizeRotateExpandConfig, rotateExpandPixels } from '../core/rotate-expand'
import { analyzeMaskCoverage, MASK_ALPHA_SEMANTICS } from '../core/mask-coverage'
import { MAX_MEDIAN_EDGE, MAX_MEDIAN_PIXELS, medianDenoisePixels } from '../core/median-denoise'
import { applyAlphaMaskPixels } from '../core/alpha-mask'
import { equalizeHistogramPixels } from '../core/histogram-equalize'
import { embossPixels } from '../core/emboss'
import { CONNECTED_COMPONENTS_SEMANTICS, MAX_CC_EDGE, MAX_CC_PIXELS, connectedComponentsPixels, normalizeConnectedComponentsConfig, type ConnectedComponentStat } from '../core/connected-components'
import { MAX_DITHER_EDGE, MAX_DITHER_PIXELS, ditherPixels, normalizeDitherConfig } from '../core/dither'
import { MAX_CLAHE_EDGE, MAX_CLAHE_PIXELS, clahePixels, normalizeClaheConfig } from '../core/clahe'
import { detectImageSignature } from '../core/magic-detect'
import { MAX_DEDUPE_FILE_BYTES, MAX_DEDUPE_FILES, MAX_DEDUPE_TOTAL_BYTES, dedupeCsv, dedupeJson, sha256DedupeSources, type DedupeReport, type DedupeSource } from '../core/sha256-dedupe'
import { measureScale, normalizeScaleMeasureConfig, type ScaleMeasureConfig, type ScaleMeasureResult, type ScaleMeasurement } from '../core/scale-measure'
import { normalizeSpritePackConfig, packSprites, safeSpritePackName, type SpritePackConfig } from '../core/sprite-pack'
import type { SpriteFrame } from '../core/sprite-split'
import { sanitizedPng } from './b13-process'
import { baseName, buildZipBlob, decodeFileToRgba, isSupportedRasterFile, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'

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
  sourceWidth?: number
  sourceHeight?: number
  rect?: { x: number; y: number; width: number; height: number }
  channels?: number
  hasAlpha?: boolean
  partialAlphaPixels?: number
  mode?: string
  align?: string
  offsetX?: number
  offsetY?: number
  baseWidth?: number
  baseHeight?: number
  topWidth?: number
  topHeight?: number
  blendedPixels?: number
  score?: number
  threshold?: number
  blurred?: boolean
  kind?: string
  validNeighborhoods?: number
  sampleWidth?: number
  sampleHeight?: number
  visiblePixels?: number
  top?: number
  right?: number
  bottom?: number
  left?: number
  color?: string
  transparent?: boolean
  shadow?: string
  highlight?: string
  alphaPreserved?: boolean
  angle?: number
  background?: string
  interpolation?: string
  mappedPixels?: number
  backgroundPixels?: number
  semiTransparentPixels?: number
  transparentRatio?: number
  semiTransparentRatio?: number
  opaqueRatio?: number
  nonzeroAlphaPixels?: number
  nonzeroRatio?: number
  boundingBox?: { x: number; y: number; width: number; height: number } | null
  modifiedPixels?: number
  operations?: number
  totalComponents?: number
  foregroundPixels?: number
  components?: ConnectedComponentStat[]
  reportBlob?: Blob
  reportName?: string
  levels?: number
  clipLimit?: number
  tiles?: number
  tileWidth?: number
  tileHeight?: number
  csvBlob?: Blob
  csvName?: string
  dedupe?: DedupeReport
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

function assertFileSize(file: File, prefix: 'CROP' | 'MERGE' | 'ROTATE' | 'MASK' | 'MEDIAN' | 'ALPHAMASK' | 'HISTEQ' | 'EMBOSS' | 'CC' | 'DITHER' | 'CLAHE'): void {
  if (file.size > MAX_TOOLKIT_FILE_BYTES) {
    throw new ToolkitError(`${prefix}-1004` as 'CROP-1004' | 'MERGE-1004' | 'ROTATE-1004' | 'MASK-1004' | 'MEDIAN-1004' | 'ALPHAMASK-1004' | 'HISTEQ-1004' | 'EMBOSS-1004' | 'CC-1004' | 'DITHER-1004' | 'CLAHE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
  }
}

async function processSinglePngFile<T extends { data: Uint8ClampedArray; width: number; height: number }>(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
  prefix: 'HISTEQ' | 'EMBOSS' | 'CC' | 'DITHER' | 'CLAHE' | 'MEDIAN' | 'ROTATE' | 'CROP',
  tool: 'histeq' | 'emboss' | 'cc' | 'dither' | 'clahe' | 'median' | 'rotate' | 'crop',
  outputSuffix: string,
  run: (decoded: { data: Uint8ClampedArray; width: number; height: number }) => Promise<T>,
  limits?: { maxPixels?: number; maxEdge?: number },
  extras?: (result: T, file: File, name: string, usedNames: Set<string>, decoded: { data: Uint8ClampedArray; width: number; height: number }) => Partial<B14ProcessedResult>,
): Promise<B14ProcessedResult> {
  try {
    void rawConfig
    assertFileSize(file, prefix)
    const decoded = await decodeFileToRgba(file, 'from-image', limits)
    if (options.isCancelled?.()) throw new ToolkitError(`${prefix}-9001` as 'HISTEQ-9001' | 'EMBOSS-9001' | 'CC-9001' | 'DITHER-9001' | 'CLAHE-9001' | 'MEDIAN-9001' | 'ROTATE-9001' | 'CROP-9001', 'cancelled')
    const result = await run(decoded)
    const blob = await sanitizedPng(result.data, result.width, result.height, `${prefix}-1002`)
    const name = uniqueName(`${baseName(file.name)}-${outputSuffix}.png`, options.usedNames)
    return {
      id: options.id,
      name,
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      ...(extras ? extras(result, file, name, options.usedNames, decoded) : {}),
    }
  } catch (error) {
    throw asToolkitError(error, tool)
  }
}

export function processHistogramEqualizeFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  return processSinglePngFile(file, rawConfig, options, 'HISTEQ', 'histeq', 'equalized', (decoded) =>
    equalizeHistogramPixels(decoded.data, decoded.width, decoded.height, { shouldCancel: options.isCancelled }),
  )
}

export function processEmbossFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  return processSinglePngFile(
    file,
    rawConfig,
    options,
    'EMBOSS',
    'emboss',
    'embossed',
    (decoded) => embossPixels(decoded.data, decoded.width, decoded.height, { shouldCancel: options.isCancelled }),
    { maxPixels: 4_000_000, maxEdge: 8192 },
  )
}

export function processConnectedComponentsFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizeConnectedComponentsConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'CC',
    'cc',
    'labeled',
    (decoded) => connectedComponentsPixels(decoded.data, decoded.width, decoded.height, config, { shouldCancel: options.isCancelled }),
    { maxPixels: MAX_CC_PIXELS, maxEdge: MAX_CC_EDGE },
    (result, source, _name, usedNames) => {
      const backgroundPixels = result.width * result.height - result.foregroundPixels
      const report = {
        tool: 'connected-components',
        version: '1.0',
        file: source.name,
        width: result.width,
        height: result.height,
        threshold: result.threshold,
        connectivity: 4,
        semantics: CONNECTED_COMPONENTS_SEMANTICS,
        totalComponents: result.totalComponents,
        foregroundPixels: result.foregroundPixels,
        backgroundPixels,
        components: result.components,
      }
      return {
        threshold: result.threshold,
        totalComponents: result.totalComponents,
        foregroundPixels: result.foregroundPixels,
        backgroundPixels,
        components: result.components,
        reportBlob: new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
        reportName: uniqueName(`${baseName(source.name)}-components.json`, usedNames),
      }
    },
  )
}

export function processDitherFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizeDitherConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'DITHER',
    'dither',
    'dithered',
    (decoded) => ditherPixels(decoded.data, decoded.width, decoded.height, config, { shouldCancel: options.isCancelled }),
    { maxPixels: MAX_DITHER_PIXELS, maxEdge: MAX_DITHER_EDGE },
    () => ({ mode: config.mode, levels: config.levels }),
  )
}

export function processClaheFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizeClaheConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'CLAHE',
    'clahe',
    'clahe',
    (decoded) => clahePixels(decoded.data, decoded.width, decoded.height, config, { shouldCancel: options.isCancelled }),
    { maxPixels: MAX_CLAHE_PIXELS, maxEdge: MAX_CLAHE_EDGE },
    (result) => ({
      clipLimit: result.clipLimit,
      tiles: result.tiles,
      tileWidth: result.tileWidth,
      tileHeight: result.tileHeight,
      operations: result.operations,
    }),
  )
}

async function readDedupeBlob(blob: Blob): Promise<Uint8Array> {
  try {
    return new Uint8Array(await blob.arrayBuffer())
  } catch {
    throw new ToolkitError('SHA256-1002', 'cannot read file')
  }
}

export async function processSha256DedupeFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; ids?: string[]; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  void rawConfig
  if (!files.length) throw new ToolkitError('SHA256-1006', 'no files')
  if (files.length > MAX_DEDUPE_FILES) throw new ToolkitError('SHA256-1004', 'limit exceeded')
  let total = 0
  for (const file of files) {
    if (!isSupportedRasterFile(file)) throw new ToolkitError('SHA256-1003', 'unsupported')
    if (file.size > MAX_DEDUPE_FILE_BYTES) throw new ToolkitError('SHA256-1004', 'limit exceeded')
    total += file.size
    if (total > MAX_DEDUPE_TOTAL_BYTES) throw new ToolkitError('SHA256-1004', 'limit exceeded')
  }
  const sources: DedupeSource[] = files.map((file, index) => ({
    id: options.ids?.[index] || `dedupe-${index + 1}`,
    name: file.name,
    size: file.size,
    readBytes: async () => {
      const bytes = await readDedupeBlob(file)
      const sig = detectImageSignature(bytes)
      if (!sig || sig.format === 'tiff' || sig.format === 'ico' || sig.format === 'heif') throw new ToolkitError('SHA256-1003', 'unsupported')
      return bytes
    },
    readChunk: (offset, length) => readDedupeBlob(file.slice(offset, offset + length)),
  }))
  const report = await sha256DedupeSources(sources, { shouldCancel: options.isCancelled })
  const json = new Blob([dedupeJson(report)], { type: 'application/json' })
  const csvName = uniqueName('memejpg-sha256-dedupe.csv', options.usedNames)
  return {
    id: options.id,
    name: uniqueName('memejpg-sha256-dedupe.json', options.usedNames),
    mime: 'application/json',
    bytes: json.size,
    width: 0,
    height: 0,
    blob: json,
    csvBlob: new Blob([dedupeCsv(report)], { type: 'text/csv;charset=utf-8' }),
    csvName,
    dedupe: report,
  }
}

export async function processAlphaMaskFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    void rawConfig
    if (files.length !== 2) throw new ToolkitError('ALPHAMASK-1006', 'need base then mask')
    for (const file of files) assertFileSize(file, 'ALPHAMASK')
    const base = await decodeFileToRgba(files[0])
    if (options.isCancelled?.()) throw new ToolkitError('ALPHAMASK-9001', 'cancelled')
    const mask = await decodeFileToRgba(files[1])
    if (options.isCancelled?.()) throw new ToolkitError('ALPHAMASK-9001', 'cancelled')
    const result = await applyAlphaMaskPixels(base.data, base.width, base.height, mask.data, mask.width, mask.height, { shouldCancel: options.isCancelled })
    const blob = await sanitizedPng(result.data, result.width, result.height, 'ALPHAMASK-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-alpha-mask.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
    }
  } catch (error) {
    throw asToolkitError(error, 'alphamask')
  }
}

export function processMedianDenoiseFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  return processSinglePngFile(
    file,
    rawConfig,
    options,
    'MEDIAN',
    'median',
    'denoised',
    async (decoded) => {
      const result = await medianDenoisePixels(decoded.data, decoded.width, decoded.height, { shouldCancel: options.isCancelled })
      return { ...result, width: decoded.width, height: decoded.height }
    },
    { maxPixels: MAX_MEDIAN_PIXELS, maxEdge: MAX_MEDIAN_EDGE },
    (result) => ({ modifiedPixels: result.modifiedPixels, totalPixels: result.totalPixels, operations: result.operations }),
  )
}

export async function processMaskCoverageFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    assertFileSize(file, 'MASK')
    void rawConfig
    const decoded = await decodeFileToRgba(file)
    if (options.isCancelled?.()) throw new ToolkitError('MASK-9001', 'cancelled')
    const result = analyzeMaskCoverage(decoded.data, decoded.width, decoded.height)
    const payload = { tool: 'mask-coverage', version: '1.0', file: file.name, ...result, alphaSemantics: MASK_ALPHA_SEMANTICS }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-mask-coverage.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      blob,
      ...result,
      tool: 'mask-coverage',
      version: '1.0',
    }
  } catch (error) {
    throw asToolkitError(error, 'mask')
  }
}

export function processRotateExpandFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizeRotateExpandConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'ROTATE',
    'rotate',
    'rotated',
    (decoded) => Promise.resolve(rotateExpandPixels(decoded.data, decoded.width, decoded.height, config)),
    undefined,
    (result, _file, _name, _used, decoded) => ({
      sourceWidth: decoded.width,
      sourceHeight: decoded.height,
      angle: result.angle,
      background: 'transparent',
      interpolation: 'nearest-neighbor',
      mappedPixels: result.mappedPixels,
      backgroundPixels: result.backgroundPixels,
    }),
  )
}

export function processPercentCropFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  const { config } = normalizePercentCropConfig(rawConfig)
  return processSinglePngFile(
    file,
    null,
    options,
    'CROP',
    'crop',
    'cropped',
    (decoded) => Promise.resolve(cropPercentPixels(decoded.data, decoded.width, decoded.height, config)),
    undefined,
    (result) => ({
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      rect: { x: result.x, y: result.y, width: result.width, height: result.height },
    }),
  )
}

export async function processChannelMergeFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    const { config }: { config: ChannelMergeConfig } = normalizeChannelMergeConfig(rawConfig)
    const expected = config.alpha ? 4 : 3
    if (files.length !== expected) throw new ToolkitError('MERGE-1006', `channel-merge needs exactly ${expected} files`)
    for (const file of files) assertFileSize(file, 'MERGE')
    const sources: GrayChannelSource[] = []
    for (const file of files) {
      const decoded = await decodeFileToRgba(file)
      if (options.isCancelled?.()) throw new ToolkitError('MERGE-9001', 'cancelled')
      sources.push({ data: decoded.data, width: decoded.width, height: decoded.height })
    }
    const result = mergeChannels(sources, config)
    const blob = await sanitizedPng(result.data, result.width, result.height, 'MERGE-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-merged.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      channels: result.channels,
      hasAlpha: result.hasAlpha,
      transparentPixels: result.transparentPixels,
      partialAlphaPixels: result.partialAlphaPixels,
      opaquePixels: result.opaquePixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'merge')
  }
}
