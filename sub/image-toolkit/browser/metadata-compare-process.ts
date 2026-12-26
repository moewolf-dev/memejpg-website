import { asToolkitError, ToolkitError } from '../core/errors'
import { parseImageMetadata, type ImageMetadata } from '../core/exif'
import { detectIccFormat, inspectIccBytes, MAX_ICC_PROFILE_BYTES, type IccInspection } from '../core/icc'
import {
  compareMetadataSummaries,
  normalizeMetadataCompareConfig,
  type MetadataCompareResult,
  type MetadataCompareSummary,
  type MetadataField,
  type MetadataSummary,
} from '../core/metadata-compare'
import { probeImageSize } from '../core/size-report'
import { baseName, uniqueName } from './image-io'
import { inflateZlib, InflateLimitError } from './inflate'

export { DEFAULT_METADATA_COMPARE_CONFIG, normalizeMetadataCompareConfig } from '../core/metadata-compare'

export const MAX_METADATA_FILE_BYTES = 32 * 1024 * 1024
const SENSITIVE_EXIF_TAGS = new Set(['BodySerialNumber', 'LensSerialNumber', 'CameraOwnerName', 'ImageUniqueID'])

export interface MetadataCompareProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  comparison: MetadataCompareResult
  summary: MetadataCompareSummary
  sensitiveHidden: boolean
  formatA: string
  formatB: string
}

interface InspectedFile {
  summary: MetadataSummary
  format: string
  exif: ImageMetadata | null
  warnings: string[]
}

async function inspectFile(file: File): Promise<InspectedFile> {
  if (file.size > MAX_METADATA_FILE_BYTES) {
    throw new ToolkitError('META-1004', `${file.name} is larger than ${Math.round(MAX_METADATA_FILE_BYTES / 1024 / 1024)} MB`)
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const format = detectIccFormat(bytes)
  if (!format) throw new ToolkitError('META-1003', 'only JPEG, PNG and WebP files are supported')
  const size = probeImageSize(bytes)
  const exif = format === 'jpeg' ? parseImageMetadata(bytes, file.name, file.size) : null
  const width = size?.width ?? exif?.width ?? null
  const height = size?.height ?? exif?.height ?? null
  if (width === null || height === null) throw new ToolkitError('META-1003', 'could not read image dimensions')
  const fields: MetadataField[] = [
    { key: 'format', value: format },
    { key: 'bytes', value: String(file.size) },
    { key: 'width', value: String(width) },
    { key: 'height', value: String(height) },
  ]
  const flags: Array<[string, boolean]> = [
    ['flag.exif', exif?.hasExif ?? false],
    ['flag.gps', exif?.hasGps ?? false],
    ['flag.xmp', exif?.hasXmp ?? false],
    ['flag.iptc', exif?.hasIptc ?? false],
    ['flag.comments', exif?.hasComments ?? false],
    ['flag.thumbnail', exif?.hasThumbnail ?? false],
  ]
  for (const [key, value] of flags) fields.push({ key, value: String(value) })
  if (exif) {
    if (exif.orientation !== null) fields.push({ key: 'orientation', value: String(exif.orientation) })
    for (const tag of exif.tags) {
      fields.push({
        key: `exif.${tag.group}.${tag.key}`,
        value: tag.value,
        sensitive: tag.group === 'GPS' || SENSITIVE_EXIF_TAGS.has(tag.key),
      })
    }
    if (exif.gps) {
      fields.push(
        { key: 'gps.latitude', value: exif.gps.latitude.toFixed(6), sensitive: true },
        { key: 'gps.longitude', value: exif.gps.longitude.toFixed(6), sensitive: true },
      )
    }
  }
  let inspection: IccInspection
  try {
    inspection = await inspectIccBytes(bytes, async (compressed, maxBytes) => {
      try {
        return await inflateZlib(compressed, maxBytes)
      } catch (error) {
        if (error instanceof InflateLimitError) {
          throw new ToolkitError('META-1004', `embedded ICC profile exceeds ${MAX_ICC_PROFILE_BYTES} bytes`)
        }
        throw error
      }
    })
  } catch (error) {
    if (error instanceof ToolkitError) throw error
    inspection = { inputFormat: format, hasProfile: false, profile: null, warnings: ['invalid-icc'] }
  }
  if (inspection.profile && inspection.profile.actualBytes > MAX_ICC_PROFILE_BYTES) {
    throw new ToolkitError('META-1004', `embedded ICC profile exceeds ${MAX_ICC_PROFILE_BYTES} bytes`)
  }
  fields.push({ key: 'flag.icc', value: String(inspection.hasProfile) })
  const profile = inspection.profile
  if (profile) {
    const entries: Array<[string, string | null]> = [
      ['icc.description', profile.description],
      ['icc.version', profile.version],
      ['icc.deviceClass', profile.deviceClass],
      ['icc.colorSpace', profile.colorSpace],
      ['icc.pcs', profile.pcs],
    ]
    for (const [key, value] of entries) if (value !== null) fields.push({ key, value })
    fields.push({ key: 'icc.truncated', value: String(profile.truncated) })
  }
  const warnings = [...new Set(inspection.warnings)]
  return {
    summary: { format, bytes: file.size, width, height, fields, warnings },
    format,
    exif,
    warnings,
  }
}

export async function processMetadataCompareFiles(
  fileA: File,
  fileB: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<MetadataCompareProcessedResult> {
  try {
    const { config } = normalizeMetadataCompareConfig(rawConfig)
    const [a, b] = await Promise.all([inspectFile(fileA), inspectFile(fileB)])
    const comparison = compareMetadataSummaries(a.summary, b.summary, config)
    const payload = {
      tool: 'metadata-compare',
      version: '1.0',
      sensitiveHidden: comparison.sensitiveHidden,
      files: {
        a: { name: fileA.name, format: a.format, bytes: fileA.size, width: a.summary.width, height: a.summary.height },
        b: { name: fileB.name, format: b.format, bytes: fileB.size, width: b.summary.width, height: b.summary.height },
      },
      summary: comparison.summary,
      fields: comparison.fields,
      warnings: { a: a.warnings, b: b.warnings },
    }
    const text = JSON.stringify(payload, null, 2)
    const blob = new Blob([text], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(fileA.name)}-vs-${baseName(fileB.name)}-metadata.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      width: 0,
      height: 0,
      blob,
      comparison,
      summary: comparison.summary,
      sensitiveHidden: comparison.sensitiveHidden,
      formatA: a.format,
      formatB: b.format,
    }
  } catch (error) {
    throw asToolkitError(error, 'meta')
  }
}
