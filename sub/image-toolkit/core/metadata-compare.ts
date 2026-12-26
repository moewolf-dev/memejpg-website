import type { ConfigWarning } from './exif'

export interface MetadataField {
  key: string
  value: string
  sensitive?: boolean
}

export interface MetadataSummary {
  format: string
  bytes: number
  width: number | null
  height: number | null
  fields: MetadataField[]
  warnings: string[]
}

export interface MetadataCompareConfig {
  revealSensitive: boolean
}

export const DEFAULT_METADATA_COMPARE_CONFIG: MetadataCompareConfig = { revealSensitive: false }

export function normalizeMetadataCompareConfig(
  input: unknown,
  base: MetadataCompareConfig = DEFAULT_METADATA_COMPARE_CONFIG,
): { config: MetadataCompareConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.revealSensitive !== undefined) {
    if (typeof patch.revealSensitive === 'boolean') config.revealSensitive = patch.revealSensitive
    else warnings.push({ field: 'revealSensitive', reason: 'expected-boolean' })
  }
  return { config, warnings }
}

export type MetadataFieldStatus = 'same' | 'different' | 'only-a' | 'only-b' | 'hidden'

export interface ComparedMetadataField {
  key: string
  sensitive: boolean
  a: string | null
  b: string | null
  status: MetadataFieldStatus
}

export interface MetadataCompareSummary {
  total: number
  same: number
  different: number
  onlyA: number
  onlyB: number
  hidden: number
}

export interface MetadataCompareResult {
  fields: ComparedMetadataField[]
  summary: MetadataCompareSummary
  sensitiveHidden: boolean
}

/** Compares two flat metadata field maps; GPS/serial fields are hidden unless explicitly revealed. */
export function compareMetadataSummaries(
  a: MetadataSummary,
  b: MetadataSummary,
  config: MetadataCompareConfig = DEFAULT_METADATA_COMPARE_CONFIG,
): MetadataCompareResult {
  const mapA = new Map(a.fields.map((field) => [field.key, field]))
  const mapB = new Map(b.fields.map((field) => [field.key, field]))
  const keys: string[] = []
  const seen = new Set<string>()
  for (const field of [...a.fields, ...b.fields]) {
    if (seen.has(field.key)) continue
    seen.add(field.key)
    keys.push(field.key)
  }
  const fields: ComparedMetadataField[] = []
  const summary: MetadataCompareSummary = { total: 0, same: 0, different: 0, onlyA: 0, onlyB: 0, hidden: 0 }
  for (const key of keys) {
    const fieldA = mapA.get(key)
    const fieldB = mapB.get(key)
    if (!fieldA && !fieldB) continue
    const sensitive = Boolean(fieldA?.sensitive || fieldB?.sensitive)
    const valueA = fieldA?.value
    const valueB = fieldB?.value
    summary.total += 1
    if (sensitive && !config.revealSensitive) {
      fields.push({
        key,
        sensitive: true,
        a: valueA === undefined ? null : '[hidden]',
        b: valueB === undefined ? null : '[hidden]',
        status: 'hidden',
      })
      summary.hidden += 1
      continue
    }
    let status: MetadataFieldStatus
    if (valueA !== undefined && valueB !== undefined) {
      status = valueA === valueB ? 'same' : 'different'
      if (status === 'same') summary.same += 1
      else summary.different += 1
    } else if (valueA !== undefined) {
      status = 'only-a'
      summary.onlyA += 1
    } else {
      status = 'only-b'
      summary.onlyB += 1
    }
    fields.push({ key, sensitive, a: valueA ?? null, b: valueB ?? null, status })
  }
  return { fields, summary, sensitiveHidden: !config.revealSensitive }
}
