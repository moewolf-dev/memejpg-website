<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.histogramView.name" description-key="tools.histogramView.description" automation-test-id="hist-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="hist"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <div v-if="sourceUrl" class="tk-preview" style="margin-top: 10px">
            <img :src="sourceUrl" alt="" data-testid="hist-source" />
          </div>
          <p class="tk-note">{{ $t('hist.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="hist-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="hist-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitStatusCard prefix="hist" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="hist-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <p v-if="!selectedResult" class="tk-muted" style="margin: 0">{{ $t('hist.empty') }}</p>
          <template v-else>
            <p style="margin: 0 0 6px; font-size: 13px; font-weight: 700" data-testid="hist-result">
              {{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }}
            </p>
            <div class="tk-chips" data-testid="hist-stats">
              <span class="tk-chip">{{ $t('hist.mean', { value: selectedResult.histogram.meanLuma }) }}</span>
              <span class="tk-chip">{{ $t('hist.highlights', { value: pct(selectedResult.histogram.clippedHighlights) }) }}</span>
              <span class="tk-chip">{{ $t('hist.shadows', { value: pct(selectedResult.histogram.clippedShadows) }) }}</span>
              <span v-if="highlightsRatio > 5" class="tk-chip warn" data-testid="hist-overexposed">{{ $t('hist.overexposed') }}</span>
              <span v-if="shadowsRatio > 5" class="tk-chip warn" data-testid="hist-underexposed">{{ $t('hist.underexposed') }}</span>
            </div>
            <div class="hist-grid">
              <div v-for="channel in CHANNELS" :key="channel" class="hist-chart" :data-testid="`hist-chart-${channel}`">
                <span class="tk-muted">{{ $t(`hist.${channel}`) }}</span>
                <svg viewBox="0 0 256 64" preserveAspectRatio="none" role="img" :aria-label="$t(`hist.${channel}`)">
                  <polyline :points="chartPoints(selectedResult.histogram[channel])" fill="none" stroke-width="1.5" :class="`hist-line-${channel}`" />
                </svg>
              </div>
            </div>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgHistogramView" slug="histogram-view" tool="histogram-view" test-id-prefix="hist" />
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { CLIP_HIGH, CLIP_LOW, MAX_HISTOGRAM_SAMPLES, normalizeHistogramConfig, type HistogramConfig } from '../../image-toolkit/core/histogram'
import {
  isSupportedRasterFile,
  MAX_TOOLKIT_EDGE,
  MAX_TOOLKIT_FILE_BYTES,
  MAX_TOOLKIT_PIXELS,
} from '../../image-toolkit/browser/image-io'
import { processHistogramFile, type HistogramProcessedResult } from '../../image-toolkit/browser/histogram-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface HistEntry { id: string; file: File }
const CHANNELS = ['red', 'green', 'blue', 'luminance'] as const

const config = ref<HistogramConfig>({})
const entries = shallowRef<HistEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
const sourceUrl = ref('')
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<HistEntry, HistogramProcessedResult, HistogramConfig>({
    tool: 'histogram-view',
    prefix: 'HIST',
    jobPrefix: 'hist',
    zipPrefix: 'memejpg-histogram-view',
    entries,
    config,
    normalizeConfig: normalizeHistogramConfig,
    processFile: (entry, jobConfig, usedNames) => processHistogramFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      width: result.width,
      height: result.height,
      totalPixels: result.histogram.totalPixels,
      includedPixels: result.histogram.includedPixels,
      sampled: result.histogram.sampled,
      meanLuma: result.histogram.meanLuma,
      clippedHighlights: result.histogram.clippedHighlights,
      clippedShadows: result.histogram.clippedShadows,
      histograms: {
        red: result.histogram.red,
        green: result.histogram.green,
        blue: result.histogram.blue,
        luminance: result.histogram.luminance,
      },
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'histogram-view',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['application/json'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      channels: CHANNELS,
      maxSamples: MAX_HISTOGRAM_SAMPLES,
      clipThresholds: { high: CLIP_HIGH, low: CLIP_LOW },
    }),
  })

const highlightsRatio = computed(() => {
  const histogram = selectedResult.value?.histogram
  return histogram && histogram.includedPixels > 0 ? (histogram.clippedHighlights / histogram.includedPixels) * 100 : 0
})
const shadowsRatio = computed(() => {
  const histogram = selectedResult.value?.histogram
  return histogram && histogram.includedPixels > 0 ? (histogram.clippedShadows / histogram.includedPixels) * 100 : 0
})
function pct(count: number): string {
  const histogram = selectedResult.value?.histogram
  return histogram && histogram.includedPixels > 0 ? ((count / histogram.includedPixels) * 100).toFixed(1) : '0.0'
}
function chartPoints(bins: number[]): string {
  const max = Math.max(1, ...bins)
  return bins.map((count, index) => `${index},${63 - Math.round((count / max) * 62)}`).join(' ')
}
function releaseSource(): void {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = ''
}
function clearFiles(): void {
  if (isRunning.value) return
  releaseSource()
  entries.value = []
  lastAdd.value = null
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  clearFiles()
  if (!isSupportedRasterFile(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `hist-${idSequence}`, file: files[0] }]
  sourceUrl.value = URL.createObjectURL(files[0])
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
onBeforeUnmount(releaseSource)
</script>
