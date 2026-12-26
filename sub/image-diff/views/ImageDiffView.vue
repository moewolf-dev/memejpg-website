<template>
  <main class="toolkit-page">
    <header class="toolkit-head">
      <h1>{{ $t('tools.imageDiff.name') }}</h1>
      <p class="tk-muted">{{ $t('tools.imageDiff.description') }}</p>
      <button type="button" class="tk-btn tk-btn-tonal" data-testid="diff-automation-open" @click="showApi = true">
        {{ $t('imageToolkit.automationOpen') }}
      </button>
    </header>

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-diff-files">
            <div class="tk-dropzone" data-testid="diff-drop-a">
              <p style="margin: 0 0 6px; font-weight: 600; font-size: 13px">{{ $t('imageDiff.fileA') }}</p>
              <p class="tk-muted tk-name" data-testid="diff-file-info-a">{{ fileA ? fileA.name : '—' }}</p>
              <button type="button" class="tk-btn tk-btn-primary tk-btn-sm" data-testid="diff-choose-a" @click="inputA?.click()">
                {{ $t('imageToolkit.choose') }}
              </button>
              <input
                ref="inputA"
                class="d-none"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
                data-testid="diff-file-a"
                :aria-label="$t('imageToolkit.choose')"
                @change="onPick('a', $event)"
              />
            </div>
            <div class="tk-dropzone" data-testid="diff-drop-b">
              <p style="margin: 0 0 6px; font-weight: 600; font-size: 13px">{{ $t('imageDiff.fileB') }}</p>
              <p class="tk-muted tk-name" data-testid="diff-file-info-b">{{ fileB ? fileB.name : '—' }}</p>
              <button type="button" class="tk-btn tk-btn-primary tk-btn-sm" data-testid="diff-choose-b" @click="inputB?.click()">
                {{ $t('imageToolkit.choose') }}
              </button>
              <input
                ref="inputB"
                class="d-none"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
                data-testid="diff-file-b"
                :aria-label="$t('imageToolkit.choose')"
                @change="onPick('b', $event)"
              />
            </div>
          </div>
          <div class="tk-row" style="margin-top: 10px">
            <button v-if="fileA || fileB" type="button" class="tk-btn tk-btn-text tk-btn-sm" :disabled="isRunning" data-testid="diff-clear" @click="clearPair">
              {{ $t('imageToolkit.clear') }}
            </button>
            <span v-if="lastAddRejected" class="tk-chip warn">{{ $t('imageToolkit.error.unsupported') }}</span>
          </div>
          <p class="tk-muted" style="margin: 8px 0 0">{{ $t('features.privacy.description') }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-field">
            <label for="diff-threshold-range" data-testid="diff-threshold-label">{{ $t('imageDiff.threshold', { value: config.threshold.toFixed(2) }) }}</label>
            <input id="diff-threshold-range" v-model.number="config.threshold" type="range" min="0" max="1" step="0.01" data-testid="diff-threshold" />
          </div>
          <div class="tk-row tk-field">
            <label for="diff-color-input" style="margin: 0; font-size: 13px; font-weight: 600">{{ $t('imageDiff.diffColor') }}</label>
            <input id="diff-color-input" v-model="config.diffColor" type="color" class="tk-color" data-testid="diff-color" />
          </div>
          <div class="tk-field">
            <span class="tk-label">{{ $t('imageToolkit.error.sizeMismatch') }}</span>
            <div class="tk-segment" role="group">
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.mismatch === 'reject' }"
                :aria-pressed="config.mismatch === 'reject'"
                data-testid="diff-mismatch-reject"
                @click="config.mismatch = 'reject'"
              >
                {{ $t('imageDiff.reject') }}
              </button>
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.mismatch === 'pad' }"
                :aria-pressed="config.mismatch === 'pad'"
                data-testid="diff-mismatch-pad"
                @click="config.mismatch = 'pad'"
              >
                {{ $t('imageDiff.pad') }}
              </button>
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!fileA || !fileB || isRunning" data-testid="diff-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="diff-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <section class="tk-card">
          <div v-if="previewUrl" class="tk-preview">
            <img :src="previewUrl" alt="" data-testid="diff-preview" />
          </div>
          <p v-else class="tk-muted" style="margin: 0">{{ '—' }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-row" aria-live="polite" style="margin-bottom: 10px" data-testid="diff-status">
            <span v-if="status !== 'idle'" class="tk-chip" :class="statusClass">{{ statusLabel }}</span>
            <span style="flex: 1"></span>
            <button v-if="result" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="diff-download" @click="downloadResult">
              {{ $t('nav.download') }}
            </button>
          </div>
          <div v-if="lastError" class="tk-error" data-testid="diff-error">
            <strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}
          </div>
          <div v-if="result" data-testid="diff-result">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="diff-summary">
              {{
                result.identical
                  ? $t('imageDiff.identical')
                  : $t('imageDiff.different', {
                      diffPixels: result.diffPixels,
                      totalPixels: result.totalPixels,
                      percent: result.percent,
                    })
              }}
            </p>
            <p v-if="result.padded" class="tk-chip warn" style="margin-bottom: 6px">{{ $t('imageDiff.pad') }}</p>
          </div>
        </section>
      </div>
    </div>

    <ToolkitAutomationDialog
      v-model="showApi"
      namespace="memejpgImageDiff"
      slug="image-diff"
      tool="image-diff"
      test-id-prefix="diff"
    />
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import { ToolkitError, asToolkitError, errorMessageKey } from '../../image-toolkit/core/errors'
import { DEFAULT_DIFF_CONFIG, normalizeDiffConfig, type DiffConfig } from '../../image-toolkit/core/diff'
import {
  MAX_TOOLKIT_EDGE,
  MAX_TOOLKIT_FILE_BYTES,
  MAX_TOOLKIT_PIXELS,
  datedName,
  downloadBlob,
  isSupportedRasterFile,
} from '../../image-toolkit/browser/image-io'
import { processDiffFiles, type DiffProcessedResult } from '../../image-toolkit/browser/diff-process'
import {
  installToolkitApi,
  type InstalledToolkitApi,
  type ToolkitAutomationHost,
  type ToolkitJobSnapshot,
} from '../../image-toolkit/automation/window-api'

type JobStatus = 'idle' | 'running' | 'succeeded' | 'failed'

const { t } = useI18n()
const config = ref<DiffConfig>({ ...DEFAULT_DIFF_CONFIG })
const inputA = ref<HTMLInputElement | null>(null)
const inputB = ref<HTMLInputElement | null>(null)
const fileA = ref<File | null>(null)
const fileB = ref<File | null>(null)
const lastAddRejected = ref(false)
const result = ref<DiffProcessedResult | null>(null)
const status = ref<JobStatus>('idle')
const jobId = ref<string | null>(null)
const lastError = ref<{ code: string; message: string } | null>(null)
const previewUrl = ref<string | null>(null)
const showApi = ref(false)

let jobSequence = 0
let previewGeneration = 0
let disposed = false
let cancelJobId: string | null = null
let installedApi: InstalledToolkitApi | null = null

const isRunning = computed(() => status.value === 'running')
const statusLabel = computed(() => status.value === 'idle' ? '' : t(`imageToolkit.status.${status.value === 'succeeded' ? 'done' : status.value}`))
const statusClass = computed(() => (status.value === 'failed' ? 'warn' : status.value === 'succeeded' ? 'ok' : status.value === 'running' ? 'primary' : ''))

watch(
  () => result.value?.blob,
  () => {
    const generation = ++previewGeneration
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
    if (!result.value) return
    const url = URL.createObjectURL(result.value.blob)
    if (generation !== previewGeneration || disposed) URL.revokeObjectURL(url)
    else previewUrl.value = url
  },
  { immediate: true },
)

function onPick(slot: 'a' | 'b', event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  input.value = ''
  lastAddRejected.value = false
  if (file && !isSupportedRasterFile(file)) {
    lastAddRejected.value = true
    return
  }
  if (slot === 'a') fileA.value = file
  else fileB.value = file
  if (!isRunning.value) {
    result.value = null
    lastError.value = null
    status.value = 'idle'
  }
}

function clearPair(): void {
  if (isRunning.value) return
  fileA.value = null
  fileB.value = null
  result.value = null
  lastError.value = null
  lastAddRejected.value = false
  status.value = 'idle'
}

function buildSnapshot(id?: string): ToolkitJobSnapshot | undefined {
  if (!jobId.value) return undefined
  if (id !== undefined && id !== jobId.value) return undefined
  const results: Array<Record<string, unknown>> = result.value
    ? [
        {
          id: 'diff-result',
          name: result.value.name,
          mime: result.value.mime,
          bytes: result.value.bytes,
          width: result.value.width,
          height: result.value.height,
          diffPixels: result.value.diffPixels,
          totalPixels: result.value.totalPixels,
          percent: result.value.percent,
          identical: result.value.identical,
          padded: result.value.padded,
          sourceA: { ...result.value.sourceA },
          sourceB: { ...result.value.sourceB },
        },
      ]
    : []
  return {
    jobId: jobId.value,
    status: status.value,
    total: 1,
    completed: result.value ? 1 : 0,
    failed: status.value === 'failed' ? 1 : 0,
    percent: result.value ? 100 : 0,
    error: lastError.value?.message ?? null,
    results,
    failures: lastError.value && status.value === 'failed' ? [{ ...lastError.value }] : [],
  }
}

function listFiles(): Array<Record<string, unknown>> {
  const files: Array<Record<string, unknown>> = []
  if (fileA.value) files.push({ id: 'a', name: fileA.value.name, size: fileA.value.size, type: fileA.value.type })
  if (fileB.value) files.push({ id: 'b', name: fileB.value.name, size: fileB.value.size, type: fileB.value.type })
  return files
}

function applyConfig(input: unknown): { config: DiffConfig; warnings: Array<{ field: string; reason: string }> } {
  const next = normalizeDiffConfig(input, config.value)
  config.value = next.config
  return { config: { ...next.config }, warnings: next.warnings }
}

async function startJob(): Promise<{ jobId: string }> {
  if (status.value === 'running') throw new ToolkitError('DIFF-429', 'a job is already running')
  if (!fileA.value || !fileB.value) throw new ToolkitError('DIFF-1006', 'two files are required')
  jobSequence += 1
  const id = `diff-${Date.now().toString(36)}-${jobSequence}`
  jobId.value = id
  result.value = null
  lastError.value = null
  status.value = 'running'
  try {
    const processed = await processDiffFiles(fileA.value, fileB.value, { ...config.value })
    if (cancelJobId === id) {
      cancelJobId = null
      status.value = 'idle'
      return { jobId: id }
    }
    result.value = processed
    status.value = 'succeeded'
  } catch (error) {
    if (cancelJobId === id) {
      cancelJobId = null
      status.value = 'idle'
      return { jobId: id }
    }
    const failure = asToolkitError(error, 'diff')
    lastError.value = { code: failure.code, message: failure.message }
    status.value = 'failed'
  }
  return { jobId: id }
}

function cancelJob(): boolean {
  if (status.value !== 'running') return false
  cancelJobId = jobId.value
  status.value = 'idle'
  return true
}

async function runFromButton(): Promise<void> {
  try {
    await startJob()
  } catch (error) {
    const failure = asToolkitError(error, 'diff')
    lastError.value = { code: failure.code, message: failure.message }
    status.value = 'failed'
  }
}

function downloadResult(): void {
  if (result.value) downloadBlob(result.value.blob, datedName('memejpg-diff', 'png'))
}

function installApi(): void {
  const host: ToolkitAutomationHost = {
    tool: 'image-diff',
    prefix: 'DIFF',
    minFiles: 2,
    getCapabilities: () => ({
      apiVersion: '1.0',
      tool: 'image-diff',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 2, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      config: { ...config.value },
      files: listFiles(),
      can: { process: Boolean(fileA.value && fileB.value) && status.value !== 'running' },
    }),
    getConfig: () => ({ ...config.value }),
    applyConfig: (input) => {
      const next = applyConfig(input)
      return { config: { ...next.config }, warnings: next.warnings }
    },
    listFiles,
    getJob: (id) => buildSnapshot(id),
    startJob: async (options) => {
      if (options?.config !== undefined) applyConfig(options.config)
      cancelJobId = null
      return startJob()
    },
    cancelJob: () => cancelJob(),
    lastError: () => (lastError.value ? { ...lastError.value } : null),
  }
  installedApi = installToolkitApi(window, host, 'memejpgImageDiff')
}

onMounted(installApi)
onBeforeUnmount(() => {
  disposed = true
  installedApi?.dispose()
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})
</script>
