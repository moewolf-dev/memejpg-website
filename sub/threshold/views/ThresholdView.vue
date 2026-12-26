<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.threshold.name" description-key="tools.threshold.description" automation-test-id="threshold-automation-open" @open="showApi = true" />
    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="threshold" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :is-running="isRunning" @add="onPick" @clear="clearFiles">
        </ToolkitSingleFilePicker>
        <section class="tk-card">
          <div class="tk-field">
            <div class="tk-segment" role="group">
              <button type="button" class="tk-seg" :class="{ active: config.mode === 'manual' }" :aria-pressed="config.mode === 'manual'" data-testid="threshold-mode-manual" @click="config.mode = 'manual'">{{ $t('threshold.manual') }}</button>
              <button type="button" class="tk-seg" :class="{ active: config.mode === 'otsu' }" :aria-pressed="config.mode === 'otsu'" data-testid="threshold-mode-otsu" @click="config.mode = 'otsu'">{{ $t('threshold.otsu') }}</button>
            </div>
          </div>
          <div class="tk-field">
            <label for="threshold-value">{{ $t('threshold.value', { value: config.threshold }) }}</label>
            <input id="threshold-value" v-model.number="config.threshold" type="range" min="0" max="255" step="1" :disabled="config.mode === 'otsu'" data-testid="threshold-value" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="threshold-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="threshold-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="threshold-preview" />
        <ToolkitStatusCard prefix="threshold" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="threshold-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="threshold-result">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0" data-testid="threshold-summary">{{ $t('threshold.value', { value: selectedResult.threshold }) }}</p>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgThreshold" slug="threshold" tool="threshold" test-id-prefix="threshold" />
  </main>
</template>

<script setup lang="ts">
import { ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_THRESHOLD_CONFIG, normalizeThresholdConfig, type ThresholdConfig } from '../../image-toolkit/core/threshold'
import { formatBytes, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processThresholdFile, type ThresholdProcessedResult } from '../../image-toolkit/browser/threshold-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface ThresholdEntry { id: string; file: File }
const config = ref<ThresholdConfig>({ ...DEFAULT_THRESHOLD_CONFIG })
const entries = shallowRef<ThresholdEntry[]>([])
const showApi = ref(false)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<ThresholdEntry, ThresholdProcessedResult, ThresholdConfig>({
    tool: 'threshold',
    prefix: 'THRESH',
    jobPrefix: 'threshold',
    zipPrefix: 'memejpg-threshold',
    entries,
    config,
    normalizeConfig: normalizeThresholdConfig,
    processFile: (entry, jobConfig, usedNames) => processThresholdFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      mode: result.mode,
      threshold: result.threshold,
      blackPixels: result.blackPixels,
      whitePixels: result.whitePixels,
      transparentPixels: result.transparentPixels,
      partialPixels: result.partialPixels,
      totalPixels: result.totalPixels,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'threshold',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      modes: ['manual', 'otsu'],
      thresholdRange: [0, 255],
      binary: true,
      alphaPreserved: true,
    }),
  })

function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  clearFiles()
  idSequence += 1
  entries.value = [{ id: `threshold-${idSequence}`, file: files[0] }]
}
</script>
