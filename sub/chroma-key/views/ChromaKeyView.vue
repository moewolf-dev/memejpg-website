<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.chromaKey.name" description-key="tools.chromaKey.description" automation-test-id="chroma-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="chroma"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('chroma.note') }}</p>
          <p v-if="entries.length" class="tk-muted tk-i8"  data-testid="chroma-sample-hint">{{ $t('chroma.sampleHint') }}</p>
          <canvas
            ref="sourceCanvas"
            data-testid="chroma-source"
            :style="{ display: entries.length && sourceReady ? 'block' : 'none' }"
            class="tk-i56"
            @click="sampleColor"
          />
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-row">
            <div class="tk-field tk-i7" >
              <label for="chroma-color-input">{{ $t('chroma.color') }}</label>
              <input id="chroma-color-input" v-model="config.keyColor" type="color" class="tk-color" data-testid="chroma-color" />
            </div>
            <span class="tk-mono tk-muted" data-testid="chroma-color-value">{{ config.keyColor }}</span>
          </div>
          <div class="tk-field tk-i9" >
            <label for="chroma-tolerance-range">{{ $t('chroma.tolerance', { value: config.tolerance }) }}</label>
            <input id="chroma-tolerance-range" v-model.number="config.tolerance" type="range" min="0" max="100" step="1" data-testid="chroma-tolerance" />
          </div>
          <div class="tk-field">
            <span class="tk-label">{{ $t('chroma.edge') }}</span>
            <div class="tk-segment" role="group">
              <button
                v-for="mode in EDGE_MODES"
                :key="mode"
                type="button"
                class="tk-seg"
                :class="{ active: config.edgeMode === mode }"
                :aria-pressed="config.edgeMode === mode"
                :data-testid="`chroma-edge-${mode}`"
                @click="config.edgeMode = mode"
              >
                {{ $t(`chroma.edge${mode[0].toUpperCase()}${mode.slice(1)}`) }}
              </button>
            </div>
          </div>
          <div v-if="config.edgeMode !== 'hard'" class="tk-field">
            <label for="chroma-softness-range">{{ $t('chroma.softness', { value: config.softness }) }}</label>
            <input id="chroma-softness-range" v-model.number="config.softness" type="range" min="0" max="100" step="1" data-testid="chroma-softness" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="chroma-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="chroma-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="chroma-preview" />

        <ToolkitStatusCard prefix="chroma" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="chroma-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p  data-testid="chroma-result" class="tk-i5">
              {{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <p class="tk-muted tk-i7"  data-testid="chroma-summary">
              {{ $t('chroma.result', { keyed: selectedResult.keyedPixels, soft: selectedResult.softPixels }) }}
            </p>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('chroma.empty') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgChromaKey" slug="chroma-key" tool="chroma-key" test-id-prefix="chroma" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/chroma-key'

mergeToolkitCatalog(TOOLKIT_COPY)
import { nextTick, ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import {
  CHROMA_EDGE_MODES,
  DEFAULT_CHROMA_CONFIG,
  normalizeChromaKeyConfig,
  type ChromaKeyConfig,
} from '../../image-toolkit/core/chroma'
import {
  formatBytes,
  isSupportedRasterFile,
  MAX_TOOLKIT_EDGE,
  MAX_TOOLKIT_FILE_BYTES,
  MAX_TOOLKIT_PIXELS,
} from '../../image-toolkit/browser/image-io'
import { processChromaFile, type ChromaProcessedResult } from '../../image-toolkit/browser/chroma-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/chroma-key'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface ChromaEntry { id: string; file: File }

const EDGE_MODES = CHROMA_EDGE_MODES
const config = ref<ChromaKeyConfig>({ ...DEFAULT_CHROMA_CONFIG })
const entries = shallowRef<ChromaEntry[]>([])
const sourceCanvas = ref<HTMLCanvasElement | null>(null)
const sourceReady = ref(false)
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<ChromaEntry, ChromaProcessedResult, ChromaKeyConfig>({
    tool: 'chroma-key',
    prefix: 'CHROMA',
    jobPrefix: 'chroma',
    zipPrefix: 'memejpg-chroma-key',
    entries,
    config,
    normalizeConfig: normalizeChromaKeyConfig,
    processFile: (entry, jobConfig, usedNames) => processChromaFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      keyColor: result.keyColor,
      tolerance: result.tolerance,
      edgeMode: result.edgeMode,
      softness: result.softness,
      keyedPixels: result.keyedPixels,
      softPixels: result.softPixels,
      totalPixels: result.totalPixels,
      width: result.width,
      height: result.height,
    }),
    listFiles,
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'chroma-key',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      metric: 'euclidean-srgb',
      toleranceRange: [0, 100],
      edgeModes: CHROMA_EDGE_MODES,
      softnessRange: [0, 100],
    }),
  })

function clearCanvas(): void {
  sourceReady.value = false
  const canvas = sourceCanvas.value
  if (!canvas) return
  canvas.width = 0
  canvas.height = 0
}
function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearCanvas()
  clearResults()
}
async function drawSource(file: File): Promise<void> {
  clearCanvas()
  try {
    const bitmap = await createImageBitmap(file)
    await nextTick()
    const canvas = sourceCanvas.value
    if (!canvas) {
      bitmap.close()
      return
    }
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (ctx) {
      ctx.drawImage(bitmap, 0, 0)
      sourceReady.value = true
    }
    bitmap.close()
  } catch {
    sourceReady.value = false
  }
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  clearFiles()
  if (!isSupportedRasterFile(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `chroma-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
  void drawSource(files[0])
}
function sampleColor(event: MouseEvent): void {
  if (isRunning.value) return
  const canvas = sourceCanvas.value
  if (!canvas || !sourceReady.value) return
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  const rect = canvas.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const x = Math.min(canvas.width - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width)))
  const y = Math.min(canvas.height - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height)))
  const data = ctx.getImageData(x, y, 1, 1).data
  const hex = `#${[data[0], data[1], data[2]].map((value) => value.toString(16).padStart(2, '0')).join('')}`
  config.value.keyColor = hex
  clearResults()
}
</script>
