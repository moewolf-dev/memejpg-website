/**
 * Page API exposed to browser automation (J-01 … J-07).
 *
 * Deliberately narrow: it can configure and run a collage, and read job state.
 * It cannot read arbitrary paths, touch other tabs, evaluate strings, or bypass
 * the browser's file picker — the user still chooses the images.
 *
 * Every method returns a structured result and never throws, so an AI tool gets
 * a stable code instead of a stack trace.
 */

import { categoryOf, type ErrorCode } from '../data/error-codes'
import type { ConfigWarning } from '../core/config-schema'
import type { CollageConfig } from '../types/config'
import { API_METHODS, API_NAMESPACE, API_VERSION, AUTOMATION_ERRORS, type MethodSchema } from './schema'

export interface CapabilitiesPayload {
  apiVersion: string
  tool: 'batch-image-collage'
  /** Build stamp; useful when an automated run fails against a stale deploy. */
  build: string
  input: {
    formats: Array<{ format: string; level: string; transparent: boolean; animated: boolean; decodePath: string }>
    maxFiles: number
    maxBytes: number
    maxEdge: number
    maxPixels: number
  }
  output: { mimes: string[]; maxEdge: number; maxPixels: number; batchMax: number }
  layouts: Array<{
    id: string
    category: string
    minCount: number
    maxCount: number
    recommendedCount: number
    usesSvgPath: boolean
    /** L-03: how much the composition changes on extreme canvas ratios. */
    aspectSensitivity: 'low' | 'medium' | 'high'
    /** L-03: whether the seed changes placement. */
    seedSensitive: boolean
  }>
  presets: Array<{ id: string; platform: string; purpose: string; width: number; height?: number; category: string }>
  browser: { offscreenCanvas: boolean; fileSystemAccess: boolean; webShareFiles: boolean; encodable: Record<string, boolean> }
  can: { chooseDirectory: boolean; share: boolean; zip: boolean }
}

export interface JobSnapshot {
  jobId: string
  status: 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled'
  stage: string
  percent: number | null
  error: { code: string; message: string } | null
  files: Array<{ name: string; mime: string; width: number; height: number; bytes: number }>
}

export interface AutomationHost {
  capabilities(): CapabilitiesPayload
  applyConfig(input: unknown): { config: CollageConfig; warnings: ConfigWarning[] }
  /** Read-only copy of the live config. */
  getConfig(): CollageConfig
  getJob(jobId?: string): JobSnapshot | undefined
  startJob(input: { mime?: string; quality?: number }): Promise<{ jobId: string }>
  cancelJob(jobId: string): boolean
  lastError(): { code: string; message: string } | null
  hasImages(): boolean
}

export interface ApiError {
  code: string
  category: string
  message: string
}

export type ApiResult<T> = { ok: true; value: T } | { ok: false; error: ApiError }

function fail(code: ErrorCode | string, message: string): ApiResult<never> {
  const known = code as ErrorCode
  let category = 'automation'
  try {
    category = categoryOf(known)
  } catch {
    category = 'automation'
  }
  return { ok: false, error: { code, category, message } }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export interface BatchCollageApi {
  readonly apiVersion: string
  readonly readOnly: false
  capabilities(): ApiResult<CapabilitiesPayload>
  configure(input: unknown): ApiResult<{ config: CollageConfig; warnings: ConfigWarning[] }>
  generate(input?: unknown): Promise<ApiResult<{ jobId: string }>>
  getJob(input: unknown): ApiResult<JobSnapshot>
  cancel(input: unknown): ApiResult<{ cancelled: boolean }>
  getLastError(): ApiResult<{ error: ApiError | null }>
  /** Machine-readable contract, identical to the panel and MCP.md. */
  /** Reads the live configuration (J-01). */
  getConfig(): ApiResult<Record<string, unknown>>
  schema(): ApiResult<{ methods: MethodSchema[]; version: string }>
}

export function createBatchCollageApi(host: AutomationHost): BatchCollageApi {
  return {
    apiVersion: API_VERSION,
    readOnly: false,

    capabilities() {
      try {
        return { ok: true, value: host.capabilities() }
      } catch (error) {
        return fail(AUTOMATION_ERRORS.unknown, describe(error))
      }
    },

    configure(input) {
      if (input !== undefined && !isPlainObject(input)) {
        return fail(AUTOMATION_ERRORS.schemaInvalid, 'configure expects an object')
      }
      try {
        const applied = host.applyConfig(input ?? {})
        return { ok: true, value: applied }
      } catch (error) {
        return fail(AUTOMATION_ERRORS.unknown, describe(error))
      }
    },

    async generate(input) {
      if (input !== undefined && !isPlainObject(input)) {
        return fail(AUTOMATION_ERRORS.schemaInvalid, 'generate expects an object')
      }
      const options = (input ?? {}) as { mime?: unknown; quality?: unknown }

      if (options.mime !== undefined && !['image/png', 'image/jpeg', 'image/webp'].includes(String(options.mime))) {
        return fail(AUTOMATION_ERRORS.schemaInvalid, `unsupported mime: ${String(options.mime)}`)
      }
      if (options.quality !== undefined) {
        const quality = Number(options.quality)
        if (!Number.isFinite(quality) || quality < 0.01 || quality > 1) {
          return fail(AUTOMATION_ERRORS.schemaInvalid, 'quality must be between 0.01 and 1')
        }
      }

      if (!host.hasImages()) {
        return fail(AUTOMATION_ERRORS.schemaInvalid, 'no images selected: the user must pick files first')
      }
      if (host.getJob()?.status === 'running') {
        return fail(AUTOMATION_ERRORS.rateLimited, 'a job is already running')
      }

      try {
        const started = await host.startJob({
          mime: options.mime ? String(options.mime) : undefined,
          quality: options.quality === undefined ? undefined : Number(options.quality),
        })
        return { ok: true, value: started }
      } catch (error) {
        return fail(AUTOMATION_ERRORS.unknown, describe(error))
      }
    },

    getJob(input) {
      const jobId = isPlainObject(input) ? input.jobId : undefined
      if (typeof jobId !== 'string' || jobId === '') {
        return fail(AUTOMATION_ERRORS.schemaInvalid, 'getJob expects { jobId: string }')
      }
      const snapshot = host.getJob(jobId)
      if (!snapshot) return fail(AUTOMATION_ERRORS.schemaInvalid, `unknown job: ${jobId}`)
      return { ok: true, value: snapshot }
    },

    cancel(input) {
      const jobId = isPlainObject(input) ? input.jobId : undefined
      if (typeof jobId !== 'string' || jobId === '') {
        return fail(AUTOMATION_ERRORS.schemaInvalid, 'cancel expects { jobId: string }')
      }
      if (!host.getJob(jobId)) return fail(AUTOMATION_ERRORS.schemaInvalid, `unknown job: ${jobId}`)
      return { ok: true, value: { cancelled: host.cancelJob(jobId) } }
    },

    getConfig() {
    try {
      return { ok: true, value: host.getConfig() as unknown as Record<string, unknown> }
    } catch (error) {
      return fail(AUTOMATION_ERRORS.unknown, describe(error))
    }
  },

  getLastError() {
      const raw = host.lastError()
      if (!raw) return { ok: true, value: { error: null } }
      let category = 'automation'
      try {
        category = categoryOf(raw.code as ErrorCode)
      } catch {
        category = 'automation'
      }
      return { ok: true, value: { error: { code: raw.code, category, message: raw.message } } }
    },

    schema() {
      return { ok: true, value: { methods: API_METHODS, version: API_VERSION } }
    },
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export interface InstalledApi {
  dispose(): void
}

/** Installs `window.<namespace>.v<version>` and returns a disposer. */
export function installWindowApi(host: AutomationHost): InstalledApi {
  const scope = globalThis as unknown as Record<string, unknown>
  const existing = scope[API_NAMESPACE] as Record<string, unknown> | undefined
  if (existing) return { dispose: () => undefined }

  const api = createBatchCollageApi(host)
  const container = { [`v${API_VERSION}`]: api, apiVersion: API_VERSION }

  Object.defineProperty(scope, API_NAMESPACE, {
    value: container,
    configurable: true,
    enumerable: false,
    writable: false,
  })

  return {
    dispose() {
      delete scope[API_NAMESPACE]
    },
  }
}
