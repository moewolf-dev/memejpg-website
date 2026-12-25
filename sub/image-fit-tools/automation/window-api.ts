import { asFitError } from '../core/errors'
import { MAX_EDGE, MAX_FILES, MAX_PIXELS } from '../core/limits'
import type { FitConfig, FitKind, JobSnapshot, SourceFileInfo } from '../core/types'
import { presetsForKind } from '../data/presets'
import { IMAGE_FIT_API_VERSION, IMAGE_FIT_METHODS } from './schema'

export interface FitApiError {
  code: string
  category: string
  message: string
}

export type FitApiResult<T> = { ok: true; value: T } | { ok: false; error: FitApiError }

function fail(code: string, message: string): FitApiResult<never> {
  return { ok: false, error: { code, category: 'image-fit', message } }
}

function ok<T>(value: T): FitApiResult<T> {
  return { ok: true, value }
}

function copySnapshot(snapshot: JobSnapshot): JobSnapshot {
  return { ...snapshot, results: snapshot.results.map((result) => ({ ...result })) }
}

type ImageFitSchema = { version: string; methods: typeof IMAGE_FIT_METHODS }

function schemaSnapshot(): ImageFitSchema {
  // IMAGE_FIT_METHODS is a module constant; callers get their own copy so a
  // mutation cannot leak into later calls or into the automation dialog.
  return JSON.parse(JSON.stringify({ version: IMAGE_FIT_API_VERSION, methods: IMAGE_FIT_METHODS })) as ImageFitSchema
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function canEncode(mime: string): boolean {
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    return canvas.toDataURL(mime).startsWith(`data:${mime}`)
  } catch {
    return false
  }
}

export interface FitCapabilities {
  apiVersion: string
  tool: FitKind
  input: {
    formats: string[]
    maxFiles: number
    maxFilesPerBatch: number
  }
  output: {
    formats: string[]
    maxEdge: number
    maxPixels: number
  }
  presets: Array<{
    id: string
    group: string
    width: number
    height: number
    widthMm?: number
    heightMm?: number
    dpi?: number
  }>
  files: SourceFileInfo[]
  browser: { encodable: Record<string, boolean> }
  can: { process: boolean }
}

export function buildFitCapabilities(kind: FitKind, files: SourceFileInfo[]): FitCapabilities {
  const encodable = {
    'image/png': canEncode('image/png'),
    'image/jpeg': canEncode('image/jpeg'),
  }
  return {
    apiVersion: IMAGE_FIT_API_VERSION,
    tool: kind,
    input: {
      formats: ['PNG', 'JPEG', 'WebP', 'GIF', 'APNG (first frame)', 'AVIF', 'BMP', 'SVG'],
      maxFiles: MAX_FILES,
      maxFilesPerBatch: MAX_FILES,
    },
    output: {
      formats: Object.entries(encodable)
        .filter(([, supported]) => supported)
        .map(([mime]) => mime),
      maxEdge: MAX_EDGE,
      maxPixels: MAX_PIXELS,
    },
    presets: presetsForKind(kind).map((preset) => ({
      id: preset.id,
      group: preset.group,
      width: preset.width,
      height: preset.height,
      ...(preset.kind === 'document'
        ? { widthMm: preset.widthMm, heightMm: preset.heightMm, dpi: preset.dpi }
        : {}),
    })),
    files,
    browser: { encodable },
    can: { process: files.length > 0 && Object.values(encodable).some(Boolean) },
  }
}

export interface ImageFitAutomationHost {
  kind: FitKind
  listFiles(): SourceFileInfo[]
  getConfig(): FitConfig
  applyConfig(input: unknown): { config: FitConfig; warnings: Array<{ field: string; reason: string }> }
  getJob(jobId?: string): JobSnapshot | undefined
  startJob(options?: { config?: unknown }): Promise<{ jobId: string }>
  cancelJob(jobId: string): boolean
  lastError(): { code: string; message: string } | null
}

/** Wraps one host in a stable, never-throwing page API. */
export function createImageFitApi(host: ImageFitAutomationHost) {
  function guarded<T>(run: () => FitApiResult<T>): FitApiResult<T> {
    try {
      return run()
    } catch (error) {
      const failure = asFitError(error)
      return fail(failure.code, failure.message)
    }
  }

  async function runGuarded<T>(run: () => Promise<FitApiResult<T>>): Promise<FitApiResult<T>> {
    try {
      return await run()
    } catch (error) {
      const failure = asFitError(error)
      return fail(failure.code, failure.message)
    }
  }

  return {
    apiVersion: IMAGE_FIT_API_VERSION,

    capabilities(): FitApiResult<FitCapabilities> {
      return guarded(() =>
        ok(buildFitCapabilities(host.kind, host.listFiles().map((file) => ({ ...file })))),
      )
    },

    getConfig(): FitApiResult<FitConfig> {
      return guarded(() => ok({ ...host.getConfig() }))
    },

    configure(input: unknown): FitApiResult<{ config: FitConfig; warnings: Array<{ field: string; reason: string }> }> {
      return guarded(() => {
        if (!isPlainObject(input)) return fail('FIT-1001', 'configure expects an object')
        const result = host.applyConfig(input)
        return ok({
          config: { ...result.config },
          warnings: result.warnings.map((warning) => ({ ...warning })),
        })
      })
    },

    listFiles(): FitApiResult<SourceFileInfo[]> {
      return guarded(() => ok(host.listFiles().map((file) => ({ ...file }))))
    },

    async process(input?: unknown): Promise<FitApiResult<{ jobId: string }>> {
      return runGuarded(async () => {
        if (input !== undefined && !isPlainObject(input)) {
          return fail('FIT-1001', 'process expects an object or no argument')
        }
        const options = (input ?? {}) as { config?: unknown }
        if (options.config !== undefined && !isPlainObject(options.config)) {
          return fail('FIT-1001', 'process.config must be an object')
        }
        if (host.listFiles().length === 0) {
          return fail('FIT-1006', 'no photos selected: the user must pick files first')
        }
        if (host.getJob()?.status === 'running') {
          return fail('FIT-429', 'a job is already running')
        }
        if (options.config !== undefined) host.applyConfig(options.config)
        const started = await host.startJob()
        return ok(started)
      })
    },

    getJob(input: unknown): FitApiResult<JobSnapshot> {
      return guarded(() => {
        const jobId = isPlainObject(input) ? input.jobId : undefined
        if (typeof jobId !== 'string' || jobId === '') {
          return fail('FIT-1001', 'getJob expects { jobId: string }')
        }
        const snapshot = host.getJob(jobId)
        if (!snapshot) return fail('FIT-1001', `unknown job: ${jobId}`)
        return ok(copySnapshot(snapshot))
      })
    },

    cancel(input: unknown): FitApiResult<{ cancelled: boolean }> {
      return guarded(() => {
        const jobId = isPlainObject(input) ? input.jobId : undefined
        if (typeof jobId !== 'string' || jobId === '') {
          return fail('FIT-1001', 'cancel expects { jobId: string }')
        }
        if (!host.getJob(jobId)) return fail('FIT-1001', `unknown job: ${jobId}`)
        return ok({ cancelled: host.cancelJob(jobId) })
      })
    },

    getLastError(): FitApiResult<{ error: { code: string; message: string } | null }> {
      return guarded(() => {
        const error = host.lastError()
        return ok({ error: error ? { code: error.code, message: error.message } : null })
      })
    },

    schema(): FitApiResult<{ version: string; methods: typeof IMAGE_FIT_METHODS }> {
      return guarded(() => ok(schemaSnapshot()))
    },
  }
}

export type ImageFitApi = ReturnType<typeof createImageFitApi>

export interface InstalledFitApi {
  api: ImageFitApi
  dispose: () => void
}

export function installImageFitApi(
  target: Window & typeof globalThis,
  host: ImageFitAutomationHost,
  property: 'memejpgDocumentPhoto' | 'memejpgSocialAvatar',
): InstalledFitApi {
  const api = createImageFitApi(host)
  const holder = { apiVersion: IMAGE_FIT_API_VERSION, v1: api }
  Object.defineProperty(target, property, {
    value: holder,
    configurable: true,
    writable: true,
  })
  return {
    api,
    dispose: () => {
      if (Object.prototype.hasOwnProperty.call(target, property)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        delete (target as any)[property]
      }
    },
  }
}
