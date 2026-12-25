/**
 * Shared types for the two in-site image fitting tools:
 * - Document Photo Resizer (mm / DPI based output sizes)
 * - Social Avatar Maker (square output sizes)
 */

export type FitKind = 'document' | 'avatar'
export type FitMode = 'cover' | 'contain'
export type OutputMime = 'image/png' | 'image/jpeg'

export type DocumentGroup = 'china' | 'passport' | 'print'
export type AvatarGroup = 'social' | 'creator' | 'developer'
export type FitGroup = DocumentGroup | AvatarGroup

interface PresetBase {
  id: string
  nameKey: string
  group: FitGroup
  width: number
  height: number
  sourceUrl?: string
}

export interface DocumentPreset extends PresetBase {
  kind: 'document'
  group: DocumentGroup
  widthMm: number
  heightMm: number
  dpi: number
}

export interface AvatarPreset extends PresetBase {
  kind: 'avatar'
  group: AvatarGroup
}

export type FitPreset = DocumentPreset | AvatarPreset

/** Persisted / API-visible configuration. Pixel dimensions are always explicit. */
export interface FitConfig {
  version: 1
  presetId: string
  width: number
  height: number
  format: OutputMime
  quality: number
  fit: FitMode
  background: string
  transparent: boolean
  dpi: number
}

export interface ConfigWarning {
  field: string
  reason: string
}

export interface SourceFileInfo {
  id: string
  name: string
  size: number
  type: string
  width?: number
  height?: number
  format?: string
}

export interface ProcessedFile {
  id: string
  sourceName: string
  name: string
  mime: OutputMime
  width: number
  height: number
  bytes: number
  blob: Blob
}

export type JobStatus = 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled'

export interface JobSnapshot {
  jobId: string
  status: JobStatus
  total: number
  completed: number
  failed: number
  percent: number | null
  error: string | null
  results: Array<{
    name: string
    mime: OutputMime
    width: number
    height: number
    bytes: number
  }>
}
