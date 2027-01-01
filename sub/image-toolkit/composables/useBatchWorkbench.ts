import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'

import { ToolkitError, asToolkitError, type ToolkitTool } from '../core/errors'
import { buildZipBlob, datedName, downloadBlob, isSupportedRasterFile, MAX_TOOLKIT_FILES } from '../browser/image-io'
import {
  installToolkitApi,
  type InstalledToolkitApi,
  type ToolkitAutomationHost,
  type ToolkitJobSnapshot,
} from '../automation/window-api'
import type { ToolkitApiPrefix, ToolkitApiTool } from '../automation/schema-core'
import type { ConfigWarning } from '../core/exif'

export interface BatchEntry {
  id: string
  file: File
}

export interface BatchResultLike {
  id: string
  name: string
  mime: string
  bytes: number
  blob: Blob
}

export interface BatchFailure {
  id: string
  name: string
  code: string
  message: string
}

export type BatchStatus = 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled'

export interface BatchWorkbenchOptions<TEntry extends BatchEntry, TResult extends BatchResultLike, TConfig> {
  tool: ToolkitApiTool
  prefix: ToolkitApiPrefix
  jobPrefix: string
  zipPrefix: string
  entries?: Ref<TEntry[]>
  picker?: {
    idPrefix: string
    multiple?: boolean
    maxFiles?: number
    validate?: (file: File) => boolean
    onClear?: () => void
    onAccept?: (entry: TEntry) => void
    trackReject?: boolean
  }
  config: Ref<TConfig>
  normalizeConfig(input: unknown, base: TConfig): { config: TConfig; warnings: ConfigWarning[] }
  processFile(entry: TEntry, config: TConfig, usedNames: Set<string>, context?: { isCancelled: () => boolean }): Promise<TResult>
  processEntries?(entries: TEntry[], config: TConfig, usedNames: Set<string>, context: { isCancelled: () => boolean }): Promise<TResult[]>
  minFiles?: number
  configureSchema?: Record<string, unknown>
  resultMeta(result: TResult): Record<string, unknown>
  listFiles?: () => Array<Record<string, unknown>>
  capabilities(busy: boolean): Record<string, unknown>
  inspect?: () => unknown
}

function failureFrom(error: unknown, tool: ToolkitTool): BatchFailure {
  const mapped = asToolkitError(error, tool)
  return { id: '', name: '', code: mapped.code, message: mapped.message }
}

export function toolkitNamespace(tool: ToolkitApiTool): Parameters<typeof installToolkitApi>[2] {
  if (tool === 'trim-image-borders') return 'memejpgBorderTrimmer'
  if (tool === 'nine-grid-slice') return 'memejpgNineGridSlicer'
  const name = tool.split('-').map((part) => part[0].toUpperCase() + part.slice(1)).join('')
  return `memejpg${name}` as Parameters<typeof installToolkitApi>[2]
}

export function useBatchWorkbench<TEntry extends BatchEntry, TResult extends BatchResultLike, TConfig>(
  options: BatchWorkbenchOptions<TEntry, TResult, TConfig>,
) {
  const entries = options.entries ?? (shallowRef([]) as Ref<TEntry[]>)
  const lastAdd = ref<{ rejected: number } | null>(null)
  let idSequence = 0
  const results = ref<TResult[]>([]) as Ref<TResult[]>
  const failures = ref<BatchFailure[]>([]) as Ref<BatchFailure[]>
  const selectedResultId = ref<string | null>(null)
  const status = ref<BatchStatus>('idle')
  const jobId = ref<string | null>(null)
  const total = ref(0)
  const completed = ref(0)
  const lastError = ref<{ code: string; message: string } | null>(null)
  const previewUrl = ref<string | null>(null)

  let jobSequence = 0
  let cancelRequested = false
  let previewGeneration = 0
  let disposed = false
  let installedApi: InstalledToolkitApi | null = null

  const listFiles = options.listFiles ?? (() => entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type })))
  const isRunning = computed(() => status.value === 'running')
  const percent = computed(() => (total.value === 0 ? 0 : Math.round((completed.value / total.value) * 100)))
  const selectedResult = computed(() => results.value.find((result) => result.id === selectedResultId.value) ?? results.value[0] ?? null)

  watch(
    () => selectedResult.value,
    () => {
      const generation = ++previewGeneration
      if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = null
      const result = selectedResult.value
      if (!result) return
      const url = URL.createObjectURL(result.blob)
      if (generation !== previewGeneration || disposed) URL.revokeObjectURL(url)
      else previewUrl.value = url
    },
    { immediate: true },
  )

  function clearFiles(): void {
    if (status.value === 'running') return
    options.picker?.onClear?.()
    entries.value = []
    lastAdd.value = null
    clearResults()
  }

  function onPick(files: File[]): void {
    if (status.value === 'running' || files.length === 0) return
    const picker = options.picker
    const validate = picker?.validate ?? isSupportedRasterFile
    if (picker?.multiple) {
      const accepted = files.filter(validate).slice(0, Math.max(0, (picker.maxFiles ?? MAX_TOOLKIT_FILES) - entries.value.length))
      lastAdd.value = { rejected: files.length - accepted.length }
      if (accepted.length === 0) return
      clearResults()
      entries.value = [...entries.value, ...accepted.map((file) => ({ id: `${picker.idPrefix}-${++idSequence}`, file }) as TEntry)]
      return
    }
    clearFiles()
    if (!validate(files[0])) {
      if (picker?.trackReject !== false) lastAdd.value = { rejected: 1 }
      return
    }
    const entry = { id: `${picker?.idPrefix}-${++idSequence}`, file: files[0] } as TEntry
    entries.value = [entry]
    if (picker?.trackReject !== false) lastAdd.value = { rejected: Math.max(0, files.length - 1) }
    picker?.onAccept?.(entry)
  }

  function removeFile(id: string): void {
    if (status.value === 'running') return
    entries.value = entries.value.filter((entry) => entry.id !== id)
    clearResults()
  }

  function clearResults(): void {
    results.value = []
    failures.value = []
    selectedResultId.value = null
    lastError.value = null
  }

  function snapshot(id?: string): ToolkitJobSnapshot | undefined {
    if (!jobId.value) return undefined
    if (id !== undefined && id !== jobId.value) return undefined
    return {
      jobId: jobId.value,
      status: status.value,
      total: total.value,
      completed: completed.value,
      failed: failures.value.length,
      percent: percent.value,
      error: lastError.value?.message ?? null,
      results: results.value.map((result) => ({ id: result.id, name: result.name, mime: result.mime, bytes: result.bytes, ...options.resultMeta(result) })),
      failures: failures.value.map((failure) => ({ ...failure })),
    }
  }

  async function runJob(id: string, jobConfig: TConfig, jobEntries: TEntry[]): Promise<void> {
    const usedNames = new Set<string>()
    if (options.processEntries) {
      try {
        const resultsBatch = await options.processEntries(jobEntries, jobConfig, usedNames, {
          isCancelled: () => cancelRequested || jobId.value !== id,
        })
        if (jobId.value === id && !cancelRequested) {
          for (const result of resultsBatch) {
            results.value = [...results.value, result]
            if (selectedResultId.value === null) selectedResultId.value = result.id
          }
          completed.value = jobEntries.length
        }
      } catch (error) {
        if (!cancelRequested && jobId.value === id) {
          const failure = failureFrom(error, options.prefix.toLowerCase() as ToolkitTool)
          const entry = jobEntries[0]
          failures.value = [...failures.value, { ...failure, id: entry?.id ?? '', name: entry?.file.name ?? '' }]
          lastError.value = { code: failure.code, message: failure.message }
        }
      }
      if (jobId.value !== id) return
      if (cancelRequested) status.value = 'cancelled'
      else if (results.value.length === 0 && failures.value.length > 0) status.value = 'failed'
      else status.value = 'succeeded'
      return
    }
    for (let index = 0; index < jobEntries.length; index += 1) {
      if (cancelRequested) break
      const entry = jobEntries[index]
      try {
        const result = await options.processFile(entry, jobConfig, usedNames, {
          isCancelled: () => cancelRequested || jobId.value !== id,
        })
        results.value = [...results.value, result]
        if (selectedResultId.value === null) selectedResultId.value = result.id
      } catch (error) {
        if (cancelRequested || jobId.value !== id) break
        const failure = failureFrom(error, options.prefix.toLowerCase() as ToolkitTool)
        failures.value = [...failures.value, { ...failure, id: entry.id, name: entry.file.name }]
        lastError.value = { code: failure.code, message: failure.message }
      }
      completed.value = index + 1
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
    }
    if (jobId.value !== id) return
    if (cancelRequested) status.value = 'cancelled'
    else if (results.value.length === 0 && failures.value.length > 0) status.value = 'failed'
    else status.value = 'succeeded'
  }

  async function startJob(): Promise<{ jobId: string }> {
    if (status.value === 'running') throw new ToolkitError(`${options.prefix}-429`, 'a job is already running')
    if (entries.value.length === 0) throw new ToolkitError(`${options.prefix}-1006`, 'no files selected')
    if (options.minFiles !== undefined && entries.value.length < options.minFiles) {
      throw new ToolkitError(`${options.prefix}-1006`, `this tool needs ${options.minFiles} files`)
    }
    clearResults()
    cancelRequested = false
    jobSequence += 1
    const id = `${options.jobPrefix}-${Date.now().toString(36)}-${jobSequence}`
    jobId.value = id
    total.value = entries.value.length
    completed.value = 0
    status.value = 'running'
    void runJob(id, { ...options.config.value }, [...entries.value])
    return { jobId: id }
  }

  function cancelJob(id?: string): boolean {
    if (status.value !== 'running') return false
    if (id !== undefined && id !== jobId.value) return false
    cancelRequested = true
    return true
  }

  async function runFromButton(): Promise<void> {
    try {
      await startJob()
    } catch (error) {
      const failure = failureFrom(error, options.prefix.toLowerCase() as ToolkitTool)
      lastError.value = { code: failure.code, message: failure.message }
      status.value = 'failed'
    }
  }

  function applyConfig(input: unknown): { config: TConfig; warnings: ConfigWarning[] } {
    const next = options.normalizeConfig(input, options.config.value)
    options.config.value = next.config
    return { config: { ...next.config }, warnings: next.warnings }
  }

  function downloadResult(result: TResult): void {
    downloadBlob(result.blob, result.name)
  }

  async function downloadZip(): Promise<void> {
    try {
      const blob = await buildZipBlob(results.value.map((result) => ({ name: result.name, blob: result.blob })))
      downloadBlob(blob, datedName(options.zipPrefix, 'zip'))
    } catch (error) {
      const failure = failureFrom(error, options.prefix.toLowerCase() as ToolkitTool)
      lastError.value = { code: failure.code, message: failure.message }
    }
  }

  function installApi(): void {
    const host: ToolkitAutomationHost = {
      tool: options.tool,
      prefix: options.prefix,
      getCapabilities: () => ({ ...options.capabilities(status.value === 'running'), files: listFiles(), can: { process: entries.value.length > 0 && status.value !== 'running' } }),
      getConfig: () => ({ ...(options.config.value as Record<string, unknown>) }),
      applyConfig: (input) => {
        const next = applyConfig(input)
        return { config: { ...(next.config as Record<string, unknown>) }, warnings: next.warnings }
      },
      listFiles,
      getJob: (id) => snapshot(id),
      startJob: async (input) => {
        if (input?.config !== undefined) applyConfig(input.config)
        return startJob()
      },
      cancelJob: (id) => cancelJob(id),
      lastError: () => (lastError.value ? { ...lastError.value } : null),
      ...(options.minFiles !== undefined ? { minFiles: options.minFiles } : {}),
    }
    if (options.inspect) host.inspect = options.inspect
    if (options.configureSchema) host.configureSchema = options.configureSchema
    installedApi = installToolkitApi(window, host, toolkitNamespace(options.tool))
  }

  onMounted(installApi)
  onBeforeUnmount(() => {
    disposed = true
    installedApi?.dispose()
    if (status.value === 'running') cancelJob(jobId.value ?? undefined)
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  })

  return {
    entries,
    lastAdd,
    clearFiles,
    onPick,
    removeFile,
    results,
    failures,
    selectedResultId,
    selectedResult,
    status,
    jobId,
    total,
    completed,
    percent,
    isRunning,
    lastError,
    previewUrl,
    clearResults,
    startJob,
    cancelJob,
    runFromButton,
    applyConfig,
    downloadResult,
    downloadZip,
  }
}
