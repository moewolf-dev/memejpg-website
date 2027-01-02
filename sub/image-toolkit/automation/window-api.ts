import { isImageToolkitErrorCode } from '../core/errors'
import { TOOLKIT_API_VERSION, toolkitMethods, type ToolkitApiPrefix, type ToolkitApiTool, type ToolkitMethodDescriptor } from './schema-core'

export interface ToolkitApiError {
  code: string
  category: 'image-toolkit'
  message: string
}

export type ToolkitApiResult<T> = { ok: true; value: T } | { ok: false; error: ToolkitApiError }

export interface ToolkitJobSnapshot {
  jobId: string
  status: 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled'
  total: number
  completed: number
  failed: number
  percent: number
  error: string | null
  results: Array<Record<string, unknown>>
  failures: Array<Record<string, unknown>>
}

export interface ToolkitAutomationHost {
  tool: ToolkitApiTool
  prefix: ToolkitApiPrefix
  getCapabilities(): Record<string, unknown>
  getConfig(): Record<string, unknown>
  applyConfig(input: unknown): { config: Record<string, unknown>; warnings: Array<{ field: string; reason: string }> }
  listFiles(): Array<Record<string, unknown>>
  inspect?(): unknown
  getJob(id?: string): ToolkitJobSnapshot | undefined
  startJob(options?: { config?: unknown }): Promise<{ jobId: string }>
  cancelJob(id: string): boolean
  lastError(): { code: string; message: string } | null
  minFiles?: number
  configureSchema?: Record<string, unknown>
}

function fail<T>(prefix: string, code: string, message: string): ToolkitApiResult<T> {
  return { ok: false, error: { code: `${prefix}-${code}`, category: 'image-toolkit', message } }
}

function ok<T>(value: T): ToolkitApiResult<T> {
  return { ok: true, value }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function errorSuffix(_prefix: string, error: unknown): { code: string; message: string } {
  const raw = error as { code?: unknown; message?: unknown }
  const code = typeof raw?.code === 'string' && isImageToolkitErrorCode(raw.code) ? raw.code.slice(raw.code.lastIndexOf('-') + 1) : '9001'
  return { code, message: typeof raw?.message === 'string' ? raw.message : error instanceof Error ? error.message : String(error) }
}

export function createToolkitApi(host: ToolkitAutomationHost) {
  const prefix = host.prefix

  function guarded<T>(run: () => ToolkitApiResult<T>): ToolkitApiResult<T> {
    try {
      return run()
    } catch (error) {
      const failure = errorSuffix(prefix, error)
      return fail(prefix, failure.code, failure.message)
    }
  }

  async function runGuarded<T>(run: () => Promise<ToolkitApiResult<T>>): Promise<ToolkitApiResult<T>> {
    try {
      return await run()
    } catch (error) {
      const failure = errorSuffix(prefix, error)
      return fail(prefix, failure.code, failure.message)
    }
  }

  return {
    apiVersion: TOOLKIT_API_VERSION,

    capabilities(): ToolkitApiResult<Record<string, unknown>> {
      return guarded(() => ok(clone(host.getCapabilities())))
    },

    getConfig(): ToolkitApiResult<Record<string, unknown>> {
      return guarded(() => ok(clone(host.getConfig())))
    },

    configure(input: unknown): ToolkitApiResult<{ config: Record<string, unknown>; warnings: Array<{ field: string; reason: string }> }> {
      return guarded(() => {
        if (!isPlainObject(input)) return fail(prefix, '1001', 'configure expects an object')
        const result = host.applyConfig(input)
        return ok(clone({ config: result.config, warnings: result.warnings }))
      })
    },

    listFiles(): ToolkitApiResult<Array<Record<string, unknown>>> {
      return guarded(() => ok(clone(host.listFiles())))
    },

    inspect(): ToolkitApiResult<unknown> {
      return guarded(() => {
        if (!host.inspect) return fail(prefix, '1001', 'this tool has no inspect method')
        return ok(clone(host.inspect()))
      })
    },

    async process(input?: unknown): Promise<ToolkitApiResult<{ jobId: string }>> {
      return runGuarded(async () => {
        if (input !== undefined && !isPlainObject(input)) return fail(prefix, '1001', 'process expects an object or no argument')
        const options = (input ?? {}) as { config?: unknown }
        if (options.config !== undefined && !isPlainObject(options.config)) {
          return fail(prefix, '1001', 'process.config must be an object')
        }
        if (host.listFiles().length === 0) return fail(prefix, '1006', 'no files selected: the user must pick files first')
        if (host.minFiles !== undefined && host.listFiles().length < host.minFiles) {
          return fail(prefix, '1006', `this tool needs ${host.minFiles} files`)
        }
        if (host.getJob()?.status === 'running') return fail(prefix, '429', 'a job is already running')
        if (options.config !== undefined) host.applyConfig(options.config)
        const started = await host.startJob()
        return ok({ jobId: started.jobId })
      })
    },

    getJob(input: unknown): ToolkitApiResult<ToolkitJobSnapshot> {
      return guarded(() => {
        const jobId = isPlainObject(input) ? input.jobId : undefined
        if (typeof jobId !== 'string' || jobId === '') return fail(prefix, '1001', 'getJob expects { jobId: string }')
        const snapshot = host.getJob(jobId)
        if (!snapshot) return fail(prefix, '1001', `unknown job: ${jobId}`)
        return ok(clone(snapshot))
      })
    },

    cancel(input: unknown): ToolkitApiResult<{ cancelled: boolean }> {
      return guarded(() => {
        const jobId = isPlainObject(input) ? input.jobId : undefined
        if (typeof jobId !== 'string' || jobId === '') return fail(prefix, '1001', 'cancel expects { jobId: string }')
        if (!host.getJob(jobId)) return fail(prefix, '1001', `unknown job: ${jobId}`)
        return ok({ cancelled: host.cancelJob(jobId) })
      })
    },

    getLastError(): ToolkitApiResult<{ error: { code: string; message: string } | null }> {
      return guarded(() => {
        const error = host.lastError()
        return ok({ error: error ? { ...error } : null })
      })
    },

    schema(): ToolkitApiResult<{ version: string; methods: ToolkitMethodDescriptor[] }> {
      return guarded(() => ok({ version: TOOLKIT_API_VERSION, methods: clone(toolkitMethods(host.tool, host.configureSchema)) }))
    },
  }
}

export type ToolkitApi = ReturnType<typeof createToolkitApi>

export interface InstalledToolkitApi {
  api: ToolkitApi
  dispose: () => void
}

export function installToolkitApi(
  target: Window & typeof globalThis,
  host: ToolkitAutomationHost,
  property:
    | 'memejpgExifCleaner'
    | 'memejpgBorderTrimmer'
    | 'memejpgImageDiff'
    | 'memejpgImageSizeReport'
    | 'memejpgNineGridSlicer'
    | 'memejpgColorblindSim'
    | 'memejpgRegionMosaic'
    | 'memejpgPaletteCss'
    | 'memejpgBlurhash'
    | 'memejpgIccViewer'
    | 'memejpgColorReplace'
    | 'memejpgAnimationFrames'
    | 'memejpgExtractThumbnail'
    | 'memejpgHistogramView'
    | 'memejpgWatermark'
    | 'memejpgMetadataCompare'
    | 'memejpgUnsharpMask'
    | 'memejpgChromaKey'
    | 'memejpgExifRename'
    | 'memejpgLongImageSlice'
    | 'memejpgRgbSplit'
    | 'memejpgMagicFormatDetect'
    | 'memejpgFlattenBackground'
    | 'memejpgPixelNearest'
    | 'memejpgCircleCrop'
    | 'memejpgThreshold'
    | 'memejpgColorPickerContrast'
    | 'memejpgExifCopyright'
    | 'memejpgBatchFlip'
    | 'memejpgNormalMap'
    | 'memejpgAddBorder'
    | 'memejpgDuotone'
    | 'memejpgAlphaExtract'
    | 'memejpgColorCorrect'
    | 'memejpgPwaIcons'
    | 'memejpgBlankDetect'
    | 'memejpgBlendModes'
    | 'memejpgSpriteSplit'
    | 'memejpgBlurDetect'
    | 'memejpgSpritePack'
    | 'memejpgExposureDetect'
    | 'memejpgScaleMeasure'
    | 'memejpgPercentCrop'
    | 'memejpgChannelMerge'
    | 'memejpgRotateExpand'
    | 'memejpgMaskCoverage'
    | 'memejpgMedianDenoise'
    | 'memejpgAlphaMask'
    | 'memejpgHistogramEqualize'
    | 'memejpgEmboss'
    | 'memejpgConnectedComponents'
    | 'memejpgDither'
    | 'memejpgClahe'
    | 'memejpgSha256Dedupe'
    | 'memejpgWarpPolar'
    | 'memejpgCmykSeparation'
    | 'memejpgDamagedDetect'
    | 'memejpgLevels'
    | 'memejpgDefringe'
    | 'memejpgTemplateMatch'
    | 'memejpgEdgeDetect'
    | 'memejpgAlphaShadow'
    | 'memejpgSsim'
    | 'memejpgPerspectiveStraighten'
    | 'memejpgMaskComposite'
    | 'memejpgPhashGroup'
    | 'memejpgResponsivePack'
    | 'memejpgDeskew'
    | 'memejpgPosterize'
    | 'memejpgMultipageTiff'
    | 'memejpgOilPaint'
    | 'memejpgReflection'
    | 'memejpgImagesToPdf'
    | 'memejpgAlphaFeather'
    | 'memejpgAdaptiveThreshold'
    | 'memejpgTiffSplit'
    | 'memejpgMotionBlur'
    | 'memejpgSketch'
    | 'memejpgPngPaletteQuantize'
    | 'memejpgFramesToGif'
    | 'memejpgPixelGrid'
    | 'memejpgPngLosslessOptimize'
    | 'memejpgBlurBackground'
    | 'memejpgGaussianBlur'
    | 'memejpgGifEdit'
    | 'memejpgVectorTrace'
    | 'memejpgThumbhash'
    | 'memejpgSvgRasterize'
    | 'memejpgSvgOptimize'
    | 'memejpgDateStamp',
): InstalledToolkitApi {
  const api = createToolkitApi(host)
  const holder = { apiVersion: TOOLKIT_API_VERSION, v1: api }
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
