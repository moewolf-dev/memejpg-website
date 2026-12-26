<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.pixelNearest.name" description-key="tools.pixelNearest.description" automation-test-id="pixel-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="pixel"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('pixel.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-field">
            <label for="pixel-factor-range">{{ $t('pixel.factor', { value: config.factor }) }}</label>
            <input id="pixel-factor-range" v-model.number="config.factor" type="range" min="2" max="16" step="1" data-testid="pixel-factor" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="pixel-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="pixel-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="pixel-preview" />

        <ToolkitStatusCard prefix="pixel" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="pixel-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="pixel-result">
              {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <p class="tk-muted" style="margin: 0" data-testid="pixel-summary">
              {{
                $t('pixel.summary', {
                  factor: selectedResult.factor,
                  width: selectedResult.width / selectedResult.factor,
                  height: selectedResult.height / selectedResult.factor,
                  outWidth: selectedResult.outputWidth,
                  outHeight: selectedResult.outputHeight,
                })
              }}
            </p>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgPixelNearest" slug="pixel-nearest" tool="pixel-nearest" test-id-prefix="pixel" />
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
  DEFAULT_PIXEL_NEAREST_CONFIG,
  MAX_PIXEL_FACTOR,
  MAX_PIXEL_OUTPUT_EDGE,
  MAX_PIXEL_OUTPUT_PIXELS,
  MIN_PIXEL_FACTOR,
  normalizePixelNearestConfig,
  type PixelNearestConfig,
} from '../../image-toolkit/core/pixel-nearest'
import { formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processPixelFile, type PixelProcessedResult } from '../../image-toolkit/browser/pixel-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface PixelEntry { id: string; file: File }

const config = ref<PixelNearestConfig>({ ...DEFAULT_PIXEL_NEAREST_CONFIG })
const entries = shallowRef<PixelEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<PixelEntry, PixelProcessedResult, PixelNearestConfig>({
    tool: 'pixel-nearest',
    prefix: 'PIXEL',
    jobPrefix: 'pixel',
    zipPrefix: 'memejpg-pixel-nearest',
    entries,
    config,
    normalizeConfig: normalizePixelNearestConfig,
    processFile: (entry, jobConfig, usedNames) => processPixelFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      factor: result.factor,
      width: result.width,
      height: result.height,
      outputWidth: result.outputWidth,
      outputHeight: result.outputHeight,
      totalPixels: result.totalPixels,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'pixel-nearest',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      minFactor: MIN_PIXEL_FACTOR,
      maxFactor: MAX_PIXEL_FACTOR,
      maxOutputEdge: MAX_PIXEL_OUTPUT_EDGE,
      maxOutputPixels: MAX_PIXEL_OUTPUT_PIXELS,
      integerFactor: true,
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
  entries.value = [{ id: `pixel-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
</script>
