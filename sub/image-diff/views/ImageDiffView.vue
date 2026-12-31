<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.imageDiff.name" description-key="tools.imageDiff.description" automation-test-id="diff-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-diff-files">
            <div class="tk-dropzone" data-testid="diff-drop-a">
              <p class="tk-i27">{{ $t('imageDiff.fileA') }}</p>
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
              <p class="tk-i27">{{ $t('imageDiff.fileB') }}</p>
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
          <div class="tk-row tk-i25" >
            <button v-if="fileA || fileB" type="button" class="tk-btn tk-btn-text tk-btn-sm" :disabled="isRunning" data-testid="diff-clear" @click="clearPair">
              {{ $t('imageToolkit.clear') }}
            </button>
            <span v-if="lastAddRejected" class="tk-chip warn">{{ $t('imageToolkit.error.unsupported') }}</span>
          </div>
          <p class="tk-muted tk-i8" >{{ $t('features.privacy.description') }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-field">
            <label for="diff-threshold-range" data-testid="diff-threshold-label">{{ $t('imageDiff.threshold', { value: config.threshold.toFixed(2) }) }}</label>
            <input id="diff-threshold-range" v-model.number="config.threshold" type="range" min="0" max="1" step="0.01" data-testid="diff-threshold" />
          </div>
          <div class="tk-row tk-field">
            <label for="diff-color-input" class="tk-i28">{{ $t('imageDiff.diffColor') }}</label>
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
        <ToolkitPreviewCard :url="previewUrl" test-id="diff-preview" />

        <ToolkitStatusCard prefix="diff" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="result" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="diff-download" @click="downloadResult">
              {{ $t('nav.download') }}
            </button>
          </template>
          <div v-if="result" data-testid="diff-result">
            <p  data-testid="diff-summary" class="tk-i5">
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
            <p v-if="result.padded" class="tk-chip warn tk-i14" >{{ $t('imageDiff.pad') }}</p>
          </div>
        </ToolkitStatusCard>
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
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/image-diff'

mergeToolkitCatalog(TOOLKIT_COPY)
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { ToolkitError, asToolkitError } from '../../image-toolkit/core/errors'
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
import { configureSchema } from '../../image-toolkit/automation/schemas/image-diff'

type JobStatus = 'idle' | 'running' | 'succeeded' | 'failed'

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
const percent = computed(() => (result.value ? 100 : 0))
const failures = computed(() => (lastError.value && status.value === 'failed' ? [{ id: 'diff', name: 'image-diff', ...lastError.value }] : []))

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
    configureSchema,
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
