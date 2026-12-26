<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.longImageSlice.name" description-key="tools.longImageSlice.description" automation-test-id="longslice-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="longslice"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('longslice.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-field">
            <label for="longslice-height-range">{{ $t('longslice.height', { value: config.height }) }}</label>
            <input id="longslice-height-range" v-model.number="config.height" type="range" min="64" max="4096" step="1" data-testid="longslice-height" />
          </div>
          <div class="tk-field">
            <span class="tk-label">{{ $t('slice.format') }}</span>
            <div class="tk-segment" role="group">
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.format === 'png' }"
                :aria-pressed="config.format === 'png'"
                data-testid="longslice-format-png"
                @click="config.format = 'png'"
              >
                PNG
              </button>
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.format === 'jpeg' }"
                :aria-pressed="config.format === 'jpeg'"
                data-testid="longslice-format-jpeg"
                @click="config.format = 'jpeg'"
              >
                JPEG
              </button>
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="longslice-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="longslice-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="longslice-preview" />

        <ToolkitStatusCard prefix="longslice" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="longslice-download-zip" @click="downloadZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700" data-testid="longslice-result">
              {{
                $t('longslice.summary', {
                  count: selectedResult.sliceCount,
                  width: selectedResult.width,
                  height: selectedResult.height,
                  tail: selectedResult.tailHeight,
                })
              }}
            </p>
            <div style="max-height: 250px; overflow-y: auto" data-testid="longslice-tiles">
              <div v-for="(tile, index) in selectedResult.tiles" :key="tile.name" class="tk-result-row" :data-testid="`longslice-row-${index}`">
                <span class="tk-name">{{ tile.name }}</span>
                <span class="tk-muted">{{ tile.width }} × {{ tile.height }}</span>
                <span class="tk-muted">{{ formatBytes(tile.bytes) }}</span>
                <button
                  type="button"
                  class="tk-btn tk-btn-xs"
                  :aria-label="$t('nav.download')"
                  :data-testid="`longslice-download-${index}`"
                  @click="downloadBlob(tile.blob, tile.name)"
                >
                  ↓
                </button>
              </div>
            </div>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('longslice.empty') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgLongImageSlice" slug="long-image-slice" tool="long-image-slice" test-id-prefix="longslice" />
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
  DEFAULT_LONG_SLICE_CONFIG,
  normalizeLongSliceConfig,
  type LongSliceConfig,
} from '../../image-toolkit/core/long-slice'
import { downloadBlob, formatBytes, isSupportedRasterFile } from '../../image-toolkit/browser/image-io'
import {
  MAX_LONG_FILE_BYTES,
  MAX_LONG_INPUT_EDGE,
  MAX_LONG_INPUT_PIXELS,
  MAX_LONG_OUTPUT_EDGE,
  MAX_LONG_OUTPUT_PIXELS,
  MAX_LONG_SLICES,
  MAX_LONG_SLICE_HEIGHT,
  MIN_LONG_SLICE_HEIGHT,
  processLongSliceFile,
  type LongSliceProcessedResult,
} from '../../image-toolkit/browser/long-slice-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface LongSliceEntry { id: string; file: File }

const config = ref<LongSliceConfig>({ ...DEFAULT_LONG_SLICE_CONFIG })
const entries = shallowRef<LongSliceEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<LongSliceEntry, LongSliceProcessedResult, LongSliceConfig>({
    tool: 'long-image-slice',
    prefix: 'LONGSLICE',
    jobPrefix: 'longslice',
    zipPrefix: 'memejpg-long-image-slice',
    entries,
    config,
    normalizeConfig: normalizeLongSliceConfig,
    processFile: (entry, jobConfig, usedNames, context) =>
      processLongSliceFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
    resultMeta: (result) => ({
      width: result.width,
      height: result.height,
      format: result.format,
      sliceHeight: result.sliceHeight,
      sliceCount: result.sliceCount,
      tailHeight: result.tailHeight,
      tiles: result.tiles.map((tile) => ({
        index: tile.index,
        y: tile.y,
        name: tile.name,
        width: tile.width,
        height: tile.height,
        bytes: tile.bytes,
      })),
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'long-image-slice',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_LONG_FILE_BYTES },
      output: { formats: ['image/png', 'image/jpeg', 'application/zip'] },
      formats: ['png', 'jpeg'],
      limits: {
        maxSlices: MAX_LONG_SLICES,
        minSliceHeight: MIN_LONG_SLICE_HEIGHT,
        maxSliceHeight: MAX_LONG_SLICE_HEIGHT,
        maxInputEdge: MAX_LONG_INPUT_EDGE,
        maxInputPixels: MAX_LONG_INPUT_PIXELS,
        maxOutputEdge: MAX_LONG_OUTPUT_EDGE,
        maxOutputPixels: MAX_LONG_OUTPUT_PIXELS,
      },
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
  entries.value = [{ id: `longslice-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
function downloadZip(): void {
  const result = selectedResult.value
  if (result) downloadBlob(result.archive, result.name)
}
</script>
