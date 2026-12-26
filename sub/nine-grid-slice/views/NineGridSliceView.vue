<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.nineGridSlice.name" description-key="tools.nineGridSlice.description" automation-test-id="slice-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="slice"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        />

        <section class="tk-card">
          <div class="tk-field">
            <span class="tk-label">{{ $t('slice.fit') }}</span>
            <div class="tk-segment" role="group">
              <button
                v-for="fit in FITS"
                :key="fit"
                type="button"
                class="tk-seg"
                :class="{ active: config.fit === fit }"
                :aria-pressed="config.fit === fit"
                :data-testid="`slice-fit-${fit}`"
                @click="config.fit = fit"
              >
                {{ $t(fit === 'cover' ? 'slice.cover' : 'slice.contain') }}
              </button>
            </div>
          </div>
          <div class="tk-field">
            <span class="tk-label">{{ $t('slice.format') }}</span>
            <div class="tk-segment" role="group">
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.format === 'png' }"
                :aria-pressed="config.format === 'png'"
                data-testid="slice-format-png"
                @click="config.format = 'png'"
              >
                {{ 'PNG' }}
              </button>
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.format === 'jpeg' }"
                :aria-pressed="config.format === 'jpeg'"
                data-testid="slice-format-jpeg"
                @click="config.format = 'jpeg'"
              >
                {{ 'JPEG' }}
              </button>
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="slice-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="slice-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="slice-preview" />

        <ToolkitStatusCard prefix="slice" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="slice-download-zip" @click="downloadSliceZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700" data-testid="slice-result">
              {{ $t('slice.summary', { count: selectedResult.tiles.length, width: selectedResult.width, height: selectedResult.height }) }}
            </p>
            <div style="max-height: 230px; overflow-y: auto" data-testid="slice-tiles">
              <div v-for="(tile, index) in selectedResult.tiles" :key="tile.name" class="tk-result-row">
                <span class="tk-name">{{ tile.name }}</span>
                <span class="tk-muted">{{ formatBytes(tile.bytes) }}</span>
                <button
                  type="button"
                  class="tk-btn tk-btn-xs"
                  :aria-label="$t('nav.download')"
                  :data-testid="`slice-download-${index}`"
                  @click="downloadBlob(tile.blob, tile.name)"
                >
                  ↓
                </button>
              </div>
            </div>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgNineGridSlicer" slug="nine-grid-slice" tool="nine-grid-slice" test-id-prefix="slice" />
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
import type { SliceConfig } from '../../image-toolkit/core/slice'
import { downloadBlob, formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import {
  DEFAULT_SLICE_CONFIG,
  normalizeSliceConfig,
  processSliceFile,
  type SliceProcessedResult,
} from '../../image-toolkit/browser/slice-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface SliceEntry { id: string; file: File }

const FITS: Array<SliceConfig['fit']> = ['cover', 'contain']
const config = ref<SliceConfig>({ ...DEFAULT_SLICE_CONFIG })
const entries = shallowRef<SliceEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<SliceEntry, SliceProcessedResult, SliceConfig>({
    tool: 'nine-grid-slice',
    prefix: 'SLICE',
    jobPrefix: 'slice',
    zipPrefix: 'memejpg-nine-grid-slice',
    entries,
    config,
    normalizeConfig: normalizeSliceConfig,
    processFile: (entry, jobConfig, usedNames) => processSliceFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      width: result.width,
      height: result.height,
      tileCount: result.tiles.length,
      tiles: result.tiles.map((tile) => ({ name: tile.name, width: tile.width, height: tile.height, bytes: tile.bytes })),
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'nine-grid-slice',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png', 'image/jpeg', 'application/zip'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      fits: FITS,
      formats: ['png', 'jpeg'],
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
  entries.value = [{ id: `slice-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
function downloadSliceZip(): void {
  const result = selectedResult.value
  if (result) downloadBlob(result.archive, result.name)
}
</script>
