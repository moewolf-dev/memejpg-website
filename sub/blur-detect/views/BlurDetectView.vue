<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.blurDetect.name" description-key="tools.blurDetect.description" automation-test-id="blur-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="blur" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" :multiple="true" @add="onPick" @remove="removeFile" @clear="clearFiles" />
        <section class="tk-card">
          <div class="tk-field">
            <label for="blur-threshold">{{ $t('blur.threshold') }}</label>
            <input id="blur-threshold" class="tk-input" type="number" min="0" max="100000" step="1" :value="config.threshold" data-testid="blur-threshold" @input="setNumber('threshold', $event)" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="blur-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="blur-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitStatusCard prefix="blur" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="results.length || failures.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="blur-download-report" @click="downloadReport">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="results.length || failures.length">
            <p data-testid="blur-summary" class="tk-i3">{{ summaryText }}</p>
            <div v-for="(result, index) in sortedResults" :key="result.id" class="tk-result-row" :data-testid="`blur-row-${index}`">
              <span class="tk-name">{{ result.name }}</span>
              <span class="tk-muted">{{ result.width }}×{{ result.height }}</span>
              <span class="tk-chip" :class="result.kind === 'blurred' ? 'warn' : result.kind === 'sharp' ? 'ok' : ''">{{ $t(`blur.${result.kind}`) }}</span>
              <span class="tk-mono">{{ (result.score ?? 0).toFixed(2) }}</span>
            </div>
          </template>
          <p v-else class="tk-muted tk-i7">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgBlurDetect" slug="blur-detect" tool="blur-detect" test-id-prefix="blur" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/blur-detect'

mergeToolkitCatalog(TOOLKIT_COPY)
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { BLUR_ALGORITHM, BLUR_ALPHA_SEMANTICS, BLUR_NOTICE, BLUR_SAMPLE_EDGE, DEFAULT_BLUR_DETECT_CONFIG, MAX_BLUR_THRESHOLD, normalizeBlurDetectConfig, type BlurDetectConfig } from '../../image-toolkit/core/blur-detect'
import { downloadBlob, isSupportedRasterFile, MAX_TOOLKIT_FILES } from '../../image-toolkit/browser/image-io'
import { processBlurDetectFile } from '../../image-toolkit/browser/blur-detect-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'
import { toolkitApi } from '../../image-toolkit/tools/common'
import { configureSchema } from '../../image-toolkit/automation/schemas/blur-detect'

interface BlurEntry { id: string; file: File }

const { t } = useI18n()
const config = ref<BlurDetectConfig>({ ...DEFAULT_BLUR_DETECT_CONFIG })
const entries = shallowRef<BlurEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { results, failures, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<BlurEntry, import('../../image-toolkit/browser/b13-types').B13ProcessedResult, BlurDetectConfig>({
    tool: 'blur-detect',
    prefix: 'FOCUS',
    jobPrefix: 'blur',
    zipPrefix: 'memejpg-blur-detect',
    entries,
    config,
    normalizeConfig: normalizeBlurDetectConfig,
    processFile: (entry, jobConfig) => processBlurDetectFile(entry.file, jobConfig, { id: entry.id }),
    configureSchema,
    resultMeta: (result) => {
      const { blob: _blob, ...meta } = result
      void _blob
      return meta
    },
    listFiles,
    capabilities: () => toolkitApi('blur-detect', MAX_TOOLKIT_FILES, ['application/json'], { thresholdRange: [0, MAX_BLUR_THRESHOLD], sampleEdge: BLUR_SAMPLE_EDGE, algorithm: BLUR_ALGORITHM, alphaSemantics: BLUR_ALPHA_SEMANTICS, notice: BLUR_NOTICE, exportsReport: 'blur-report.json' }),
  })

const sortedResults = computed(() => [...results.value].sort((a, b) => (a.score ?? 0) - (b.score ?? 0)))
const countKind = (kind: string): number => results.value.filter((result) => result.kind === kind).length
const summaryText = computed(() =>
  t('blur.summary', { blurred: countKind('blurred'), sharp: countKind('sharp'), transparent: countKind('transparent'), failed: failures.value.length }),
)

function setNumber(field: 'threshold', event: Event): void {
  config.value = { ...config.value, [field]: Number((event.target as HTMLInputElement).value) }
}
function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  const limit = Math.max(0, MAX_TOOLKIT_FILES - entries.value.length)
  const accepted = files.filter(isSupportedRasterFile).slice(0, limit)
  lastAdd.value = { rejected: files.length - accepted.length }
  if (accepted.length === 0) return
  clearResults()
  entries.value = [
    ...entries.value,
    ...accepted.map((file) => {
      idSequence += 1
      return { id: `blur-${idSequence}`, file }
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
    tool: 'blur-detect',
    version: '1.0',
    threshold: config.value.threshold ?? DEFAULT_BLUR_DETECT_CONFIG.threshold,
    sampleEdge: BLUR_SAMPLE_EDGE,
    algorithm: BLUR_ALGORITHM,
    alphaSemantics: BLUR_ALPHA_SEMANTICS,
    notice: BLUR_NOTICE,
    summary: { processed: results.value.length, blurred: countKind('blurred'), sharp: countKind('sharp'), transparent: countKind('transparent'), failed: failures.value.length },
    files: sortedResults.value.map((result, index) => ({
      rank: index + 1,
      file: result.name,
      score: result.score,
      threshold: result.threshold,
      blurred: result.blurred,
      kind: result.kind,
      validNeighborhoods: result.validNeighborhoods,
      sampleWidth: result.sampleWidth,
      sampleHeight: result.sampleHeight,
      transparentPixels: result.transparentPixels,
      visiblePixels: result.visiblePixels,
      partialPixels: result.partialPixels,
      width: result.width,
      height: result.height,
    })),
    failures: failures.value.map((failure) => ({ file: failure.name, code: failure.code, message: failure.message })),
  }
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'blur-report.json')
}
</script>
