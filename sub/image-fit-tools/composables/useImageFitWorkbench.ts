import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'

import { applyFitConfigPatch, createDefaultConfig } from '../core/config'
import { FitError, asFitError } from '../core/errors'
import { MAX_FILES } from '../core/limits'
import type { ConfigWarning, FitConfig, FitKind, JobSnapshot, JobStatus, ProcessedFile } from '../core/types'
import { processPhoto } from '../browser/process'

export interface FileEntry {
  id: string
  file: File
}

export interface FitFailure {
  id: string
  name: string
  code: string
  message: string
}

/**
 * The single orchestration layer for both image-fit pages. It owns queue state,
 * configuration, sequential processing and the stable snapshot read by the page
 * API. Keeping it here (rather than in templates) makes each API call operate on
 * the same state a user sees.
 */
export function useImageFitWorkbench(kind: FitKind) {
  const config = ref<FitConfig>(createDefaultConfig(kind))
  const entries = shallowRef<FileEntry[]>([])
  const results = shallowRef<ProcessedFile[]>([])
  const failures = shallowRef<FitFailure[]>([])
  const status = ref<JobStatus>('idle')
  const jobId = ref<string | null>(null)
  const total = ref(0)
  const completed = ref(0)
  const failed = ref(0)
  const lastError = ref<{ code: string; message: string } | null>(null)
  const selectedResultId = ref<string | null>(null)
  const previewUrl = ref<string | null>(null)
  const dragActive = ref(false)

  let idSequence = 0
  let jobSequence = 0
  let cancelRequested = false
  let previewGeneration = 0
  let disposed = false

  const percent = computed(() => {
    if (status.value === 'idle') return 0
    return total.value === 0 ? 0 : Math.round((completed.value / total.value) * 100)
  })

  const isRunning = computed(() => status.value === 'running')
  const canProcess = computed(() => entries.value.length > 0 && status.value !== 'running')
  const selectedResult = computed<ProcessedFile | null>(
    () => results.value.find((result) => result.id === selectedResultId.value) ?? results.value[0] ?? null,
  )

  watch(
    [selectedResult, results],
    async () => {
      const result = selectedResult.value
      const generation = ++previewGeneration
      if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = null
      if (!result) return
      const url = URL.createObjectURL(result.blob)
      if (generation !== previewGeneration || disposed) URL.revokeObjectURL(url)
      else previewUrl.value = url
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    disposed = true
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  })

  function addFiles(input: FileList | File[]): { added: number; duplicates: number; rejected: number } {
    const incoming = Array.from(input)
    const existing = new Set(entries.value.map((entry) => `${entry.file.name}:${entry.file.size}:${entry.file.lastModified}`))
    let duplicates = 0
    let rejected = 0
    const next = [...entries.value]
    const beforeCount = next.length
    for (const file of incoming) {
      const key = `${file.name}:${file.size}:${file.lastModified}`
      if (existing.has(key)) {
        duplicates += 1
        continue
      }
      if (next.length >= MAX_FILES) {
        rejected += 1
        continue
      }
      idSequence += 1
      next.push({ id: `file-${idSequence}`, file })
      existing.add(key)
    }
    entries.value = next
    return { added: next.length - beforeCount, duplicates, rejected }
  }

  function removeFile(id: string): void {
    if (isRunning.value) return
    entries.value = entries.value.filter((entry) => entry.id !== id)
  }

  function clearFiles(): void {
    if (isRunning.value) return
    entries.value = []
  }

  function setDragActive(value: boolean): void {
    dragActive.value = value
  }

  function applyConfig(input: unknown): { config: FitConfig; warnings: ConfigWarning[] } {
    const next = applyFitConfigPatch(kind, config.value, input)
    config.value = next.config
    return next
  }

  function resetConfig(): void {
    config.value = createDefaultConfig(kind)
  }

  function clearResults(): void {
    results.value = []
    failures.value = []
    selectedResultId.value = null
  }

  function resetAll(): void {
    if (isRunning.value) return
    clearFiles()
    clearResults()
    resetConfig()
    status.value = 'idle'
    jobId.value = null
    total.value = 0
    completed.value = 0
    failed.value = 0
    lastError.value = null
  }

  function snapshot(id?: string): JobSnapshot | undefined {
    if (!jobId.value) return undefined
    if (id !== undefined && id !== jobId.value) return undefined
    return {
      jobId: jobId.value,
      status: status.value,
      total: total.value,
      completed: completed.value,
      failed: failed.value,
      percent: percent.value,
      error: lastError.value?.message ?? null,
      results: results.value.map((result) => ({
        name: result.name,
        mime: result.mime,
        width: result.width,
        height: result.height,
        bytes: result.bytes,
      })),
    }
  }

  function nextJobId(): string {
    jobSequence += 1
    return `${kind}-${Date.now().toString(36)}-${jobSequence}`
  }

  async function runJob(id: string, jobConfig: FitConfig, jobEntries: FileEntry[]): Promise<void> {
    const usedNames = new Set<string>()
    for (let index = 0; index < jobEntries.length; index += 1) {
      if (cancelRequested) break
      const entry = jobEntries[index]
      try {
        const result = await processPhoto(entry.file, jobConfig, {
          id: entry.id,
          usedNames,
        })
        results.value = [...results.value, result]
        if (selectedResultId.value === null) selectedResultId.value = result.id
      } catch (error) {
        const failure = asFitError(error)
        failures.value = [
          ...failures.value,
          { id: entry.id, name: entry.file.name, code: failure.code, message: failure.message },
        ]
        lastError.value = { code: failure.code, message: failure.message }
        failed.value += 1
      }
      completed.value = index + 1
      // Yield to the renderer so progress updates and the Cancel button remain usable.
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
    }
    if (jobId.value !== id) return
    if (cancelRequested) status.value = 'cancelled'
    else if (results.value.length === 0 && failures.value.length > 0) status.value = 'failed'
    else status.value = 'succeeded'
  }

  async function startJob(options: { reset?: boolean } = {}): Promise<{ jobId: string }> {
    if (status.value === 'running') throw new FitError('FIT-429', 'a job is already running')
    if (entries.value.length === 0) throw new FitError('FIT-1006', 'no photos selected')
    if (options.reset !== false) clearResults()
    cancelRequested = false
    const id = nextJobId()
    jobId.value = id
    total.value = entries.value.length
    completed.value = 0
    failed.value = 0
    lastError.value = null
    status.value = 'running'
    const jobConfig = { ...config.value }
    const jobEntries = [...entries.value]
    void runJob(id, jobConfig, jobEntries)
    return { jobId: id }
  }

  function cancelJob(id?: string): boolean {
    if (status.value !== 'running') return false
    if (id !== undefined && id !== jobId.value) return false
    cancelRequested = true
    return true
  }

  return {
    kind,
    config,
    entries,
    results,
    failures,
    status,
    jobId,
    total,
    completed,
    failed,
    percent,
    isRunning,
    canProcess,
    selectedResult,
    selectedResultId,
    previewUrl,
    lastError,
    dragActive,
    addFiles,
    removeFile,
    clearFiles,
    setDragActive,
    applyConfig,
    resetConfig,
    resetAll,
    clearResults,
    snapshot,
    startJob,
    cancelJob,
  }
}
