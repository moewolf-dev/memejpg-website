<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.rgbSplit.name" description-key="tools.rgbSplit.description" automation-test-id="split-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="split"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('rgbsplit.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="split-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="split-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="split-preview" />

        <ToolkitStatusCard prefix="split" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="split-download-zip" @click="downloadZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="split-result">
              {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <p class="tk-muted" style="margin: 0 0 8px" data-testid="split-summary">
              {{
                $t('rgbsplit.summary', {
                  width: selectedResult.width,
                  height: selectedResult.height,
                  transparent: selectedResult.transparentPixels,
                  partial: selectedResult.partialAlphaPixels,
                })
              }}
            </p>
            <div data-testid="split-channels">
              <div v-for="(channel, index) in selectedResult.channels" :key="channel.key" class="tk-result-row" :data-testid="`split-row-${index}`">
                <span class="tk-chip">{{ $t(CHANNEL_KEYS[channel.key]) }}</span>
                <span class="tk-name">{{ channel.name }}</span>
                <span class="tk-muted">{{ formatBytes(channel.bytes) }}</span>
                <button
                  type="button"
                  class="tk-btn tk-btn-xs"
                  :aria-label="$t('nav.download')"
                  :data-testid="`split-download-${index}`"
                  @click="downloadBlob(channel.blob, channel.name)"
                >
                  ↓
                </button>
              </div>
            </div>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('rgbsplit.empty') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgRgbSplit" slug="rgb-split" tool="rgb-split" test-id-prefix="split" />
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
import {
  DEFAULT_RGB_SPLIT_CONFIG,
  normalizeRgbSplitConfig,
  type RgbSplitConfig,
} from '../../image-toolkit/core/rgb-split'
import { downloadBlob, formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processRgbSplitFile, type RgbSplitProcessedResult } from '../../image-toolkit/browser/rgb-split-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface SplitEntry { id: string; file: File }

const CHANNEL_KEYS: Record<string, string> = { red: 'hist.red', green: 'hist.green', blue: 'hist.blue' }
const config = ref<RgbSplitConfig>({ ...DEFAULT_RGB_SPLIT_CONFIG })
const entries = shallowRef<SplitEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<SplitEntry, RgbSplitProcessedResult, RgbSplitConfig>({
    tool: 'rgb-split',
    prefix: 'RGB',
    jobPrefix: 'split',
    zipPrefix: 'memejpg-rgb-split',
    entries,
    config,
    normalizeConfig: normalizeRgbSplitConfig,
    processFile: (entry, jobConfig, usedNames) => processRgbSplitFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      width: result.width,
      height: result.height,
      transparentPixels: result.transparentPixels,
      partialAlphaPixels: result.partialAlphaPixels,
      totalPixels: result.totalPixels,
      channels: result.channels.map((channel) => ({ key: channel.key, name: channel.name, width: channel.width, height: channel.height, bytes: channel.bytes })),
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'rgb-split',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png', 'application/zip'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      channels: ['red', 'green', 'blue'],
      alphaPreserved: true,
    }),
  })

function clearFiles(): void {
  if (isRunning.value) return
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
  entries.value = [{ id: `split-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
function downloadZip(): void {
  const result = selectedResult.value
  if (result) downloadBlob(result.archive, result.name)
}
</script>
