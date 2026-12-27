<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.blankDetect.name" description-key="tools.blankDetect.description" automation-test-id="blank-automation-open" @open="showApi = true" />
    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="blank" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" multiple @add="onPick" @remove="removeFile" @clear="clearFiles">
        </ToolkitSingleFilePicker>
        <section class="tk-card">
          <div class="tk-field">
            <label for="blank-tolerance">{{ $t('blank.tolerance') }}</label>
            <input id="blank-tolerance" :value="config.tolerance" class="tk-input" type="number" min="0" max="64" step="1" data-testid="blank-tolerance" @input="setTolerance" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="blank-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="blank-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitStatusCard prefix="blank" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="results.length || failures.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="blank-download-report" @click="downloadReport">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="results.length || failures.length">
            <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700" data-testid="blank-summary">{{ summaryText }}</p>
            <div v-for="(result, index) in results" :key="result.id" class="tk-result-row" :data-testid="`blank-row-${index}`">
              <span class="tk-name">{{ result.name }}</span>
              <span class="tk-muted">{{ result.width }}×{{ result.height }}</span>
              <span class="tk-chip" :class="result.blank ? 'ok' : 'warn'">{{ result.blank ? $t('blank.blank') : $t('blank.content') }}</span>
              <span class="tk-mono">{{ result.dominantColor }} ±{{ result.maxDeviation }}</span>
            </div>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgBlankDetect" slug="blank-detect" tool="blank-detect" test-id-prefix="blank" />
  </main>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_BLANK_DETECT_CONFIG, MAX_BLANK_TOLERANCE, normalizeBlankDetectConfig, type BlankDetectConfig } from '../../image-toolkit/core/blank-detect'
import { downloadBlob, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_FILES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processBlankDetectFile, type BlankDetectProcessedResult } from '../../image-toolkit/browser/blank-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface BlankEntry { id: string; file: File }
const { t } = useI18n()
const config = ref<BlankDetectConfig>({ ...DEFAULT_BLANK_DETECT_CONFIG })
const entries = shallowRef<BlankEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { results, failures, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<BlankEntry, BlankDetectProcessedResult, BlankDetectConfig>({
    tool: 'blank-detect',
    prefix: 'BLANK',
    jobPrefix: 'blank',
    zipPrefix: 'memejpg-blank-detect',
    entries,
    config,
    normalizeConfig: normalizeBlankDetectConfig,
    processFile: (entry, jobConfig) => processBlankDetectFile(entry.file, jobConfig, { id: entry.id }),
    resultMeta: ({ blob: _blob, ...meta }) => {
      void _blob
      return meta
    },
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'blank-detect',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: MAX_TOOLKIT_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['application/json'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      toleranceRange: [0, MAX_BLANK_TOLERANCE],
      alphaSemantics: 'alpha=0 ignored for colour uniformity; alpha>0 visible',
      definition: 'blank when max channel deviation from rounded visible RGB mean <= tolerance; all-transparent is blank',
      deletesSources: false,
      exportsReport: 'blank-report.json',
    }),
  })

const summaryText = computed(() => t('blank.summary', {
  blank: results.value.filter((result) => result.blank).length,
  content: results.value.filter((result) => !result.blank).length,
  failed: failures.value.length,
}))

function setTolerance(event: Event): void {
  config.value = { ...config.value, tolerance: Number((event.target as HTMLInputElement).value) }
}
function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  const accepted = files.filter(isSupportedRasterFile).slice(0, Math.max(0, MAX_TOOLKIT_FILES - entries.value.length))
  lastAdd.value = { rejected: files.length - accepted.length }
  if (accepted.length === 0) return
  clearResults()
  entries.value = [
    ...entries.value,
    ...accepted.map((file) => {
      idSequence += 1
      return { id: `blank-${idSequence}`, file }
    }),
  ]
}
function removeFile(id: string): void {
  if (isRunning.value) return
  entries.value = entries.value.filter((entry) => entry.id !== id)
  clearResults()
}
function downloadReport(): void {
  const payload = {
    tool: 'blank-detect',
    version: '1.0',
    tolerance: config.value.tolerance,
    alphaSemantics: 'alpha=0 ignored for colour uniformity; alpha>0 visible',
    summary: {
      processed: results.value.length,
      blank: results.value.filter((result) => result.blank).length,
      content: results.value.filter((result) => !result.blank).length,
      failed: failures.value.length,
    },
    files: results.value.map(({ blob: _blob, id: _id, mime: _mime, bytes: _bytes, ...result }) => {
      void _blob
      void _id
      void _mime
      void _bytes
      return { file: result.name, ...result }
    }),
    failures: failures.value.map((failure) => ({ file: failure.name, code: failure.code, message: failure.message })),
  }
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'blank-report.json')
}
</script>
