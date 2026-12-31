<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.blankDetect.name" description-key="tools.blankDetect.description" automation-test-id="blank-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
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
            <span class="tk-i2"></span>
            <button v-if="results.length || failures.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="blank-download-report" @click="downloadReport">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="results.length || failures.length">
            <p  data-testid="blank-summary" class="tk-i3">{{ summaryText }}</p>
            <div v-for="(result, index) in results" :key="result.id" class="tk-result-row" :data-testid="`blank-row-${index}`">
              <span class="tk-name">{{ result.name }}</span>
              <span class="tk-muted">{{ result.width }}×{{ result.height }}</span>
              <span class="tk-chip" :class="result.blank ? 'ok' : 'warn'">{{ result.blank ? $t('blank.blank') : $t('blank.content') }}</span>
              <span class="tk-mono">{{ result.dominantColor }} ±{{ result.maxDeviation }}</span>
            </div>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgBlankDetect" slug="blank-detect" tool="blank-detect" test-id-prefix="blank" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/blank-detect'

mergeToolkitCatalog(TOOLKIT_COPY)
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_BLANK_DETECT_CONFIG, MAX_BLANK_TOLERANCE, normalizeBlankDetectConfig, type BlankDetectConfig } from '../../image-toolkit/core/blank-detect'
import { downloadBlob, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_FILES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processBlankDetectFile, type BlankDetectProcessedResult } from '../../image-toolkit/browser/blank-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/blank-detect'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface BlankEntry { id: string; file: File }
const { t } = useI18n()
const config = ref<BlankDetectConfig>({ ...DEFAULT_BLANK_DETECT_CONFIG })
const showApi = ref(false)

const { entries, lastAdd, clearFiles, onPick, removeFile, results, failures, status, percent, isRunning, lastError, cancelJob, runFromButton } =
  useBatchWorkbench<BlankEntry, BlankDetectProcessedResult, BlankDetectConfig>({
    tool: 'blank-detect',
    prefix: 'BLANK',
    jobPrefix: 'blank',
    zipPrefix: 'memejpg-blank-detect',
    picker: { idPrefix: 'blank', multiple: true },
    config,
    normalizeConfig: normalizeBlankDetectConfig,
    processFile: (entry, jobConfig) => processBlankDetectFile(entry.file, jobConfig, { id: entry.id }),
    resultMeta: ({ blob: _blob, ...meta }) => {
      void _blob
      return meta
    },
    configureSchema,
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
