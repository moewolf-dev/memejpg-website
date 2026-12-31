<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.regionMosaic.name" description-key="tools.regionMosaic.description" automation-test-id="mosaic-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="mosaic"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <div
            v-if="sourceUrl"
            class="mosaic-stage"
            data-testid="mosaic-stage"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
          >
            <img :src="sourceUrl" alt="" draggable="false" data-testid="mosaic-source" @load="onSourceLoad" />
            <div v-for="(region, index) in config.regions" :key="index" class="mosaic-box" :style="regionStyle(region)" />
            <div v-if="dragRegion" class="mosaic-box active" :style="regionStyle(dragRegion)" />
          </div>
          <p v-if="entries.length" class="tk-muted tk-i8" >{{ $t('mosaic.selectHint') }}</p>
          <p class="tk-note tk-warn">{{ $t('mosaic.warning') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-field">
            <div class="tk-segment" role="group">
              <button
                v-for="mode in MODES"
                :key="mode"
                type="button"
                class="tk-seg"
                :class="{ active: config.mode === mode }"
                :aria-pressed="config.mode === mode"
                :data-testid="`mosaic-mode-${mode}`"
                @click="config.mode = mode"
              >
                {{ $t(`mosaic.mode${mode[0].toUpperCase()}${mode.slice(1)}`) }}
              </button>
            </div>
          </div>
          <div v-if="config.mode === 'solid'" class="tk-field">
            <label for="mosaic-color-input">{{ $t('mosaic.color') }}</label>
            <input id="mosaic-color-input" v-model="config.color" type="color" class="tk-color" data-testid="mosaic-color" />
          </div>
          <div v-else class="tk-field">
            <label for="mosaic-strength-range">{{ $t('mosaic.strength', { value: config.strength }) }}</label>
            <input id="mosaic-strength-range" v-model.number="config.strength" type="range" min="2" max="64" step="1" data-testid="mosaic-strength" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-sm" :disabled="!config.regions.length || isRunning" data-testid="mosaic-clear-regions" @click="config.regions = []">
              {{ $t('mosaic.clearRegions') }}
            </button>
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || !config.regions.length || isRunning" data-testid="mosaic-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="mosaic-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="mosaic-preview" />

        <ToolkitStatusCard prefix="mosaic" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="mosaic-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <p v-if="selectedResult"  data-testid="mosaic-result" class="tk-i24">
            {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
          </p>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgRegionMosaic" slug="region-mosaic" tool="region-mosaic" test-id-prefix="mosaic" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/region-mosaic'

mergeToolkitCatalog(TOOLKIT_COPY)
import { onBeforeUnmount, ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import type { MosaicConfig, MosaicMode, MosaicRegion } from '../../image-toolkit/core/mosaic'
import {
  formatBytes,
  isSupportedRasterFile,
  MAX_TOOLKIT_EDGE,
  MAX_TOOLKIT_FILE_BYTES,
  MAX_TOOLKIT_PIXELS,
} from '../../image-toolkit/browser/image-io'
import {
  DEFAULT_MOSAIC_CONFIG,
  MAX_MOSAIC_REGIONS,
  normalizeMosaicConfig,
  processMosaicFile,
  type MosaicProcessedResult,
} from '../../image-toolkit/browser/mosaic-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/region-mosaic'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface MosaicEntry { id: string; file: File }
interface RatioPoint { x: number; y: number }

const MODES: MosaicMode[] = ['solid', 'pixelate', 'blur']
const config = ref<MosaicConfig>({ ...DEFAULT_MOSAIC_CONFIG, regions: [] })
const entries = shallowRef<MosaicEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
const sourceUrl = ref('')
const imageSize = ref({ width: 0, height: 0 })
const pointerStart = ref<RatioPoint | null>(null)
const dragRegion = ref<MosaicRegion | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<MosaicEntry, MosaicProcessedResult, MosaicConfig>({
    tool: 'region-mosaic',
    prefix: 'MOSAIC',
    jobPrefix: 'mosaic',
    zipPrefix: 'memejpg-region-mosaic',
    entries,
    config,
    normalizeConfig: normalizeMosaicConfig,
    processFile: (entry, jobConfig, usedNames) => processMosaicFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      mode: result.mode,
      color: result.color,
      strength: result.strength,
      regionCount: result.regions.length,
      regions: result.regions.map((region) => ({ ...region })),
    }),
    listFiles,
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'region-mosaic',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      modes: MODES,
      maxRegions: MAX_MOSAIC_REGIONS,
    }),
  })

function releaseSource(): void {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = ''
}
function clearFiles(): void {
  if (isRunning.value) return
  releaseSource()
  entries.value = []
  config.value.regions = []
  imageSize.value = { width: 0, height: 0 }
  pointerStart.value = null
  dragRegion.value = null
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
  entries.value = [{ id: `mosaic-${idSequence}`, file: files[0] }]
  sourceUrl.value = URL.createObjectURL(files[0])
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
function onSourceLoad(event: Event): void {
  const image = event.target as HTMLImageElement
  imageSize.value = { width: image.naturalWidth, height: image.naturalHeight }
}
function regionStyle(region: MosaicRegion): Record<string, string> {
  const { width, height } = imageSize.value
  if (!width || !height) return {}
  return {
    left: `${(region.x / width) * 100}%`,
    top: `${(region.y / height) * 100}%`,
    width: `${(region.width / width) * 100}%`,
    height: `${(region.height / height) * 100}%`,
  }
}
function pointIn(event: PointerEvent): RatioPoint | null {
  const element = event.currentTarget as HTMLElement | null
  if (!element) return null
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  return {
    x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
  }
}
function regionBetween(a: RatioPoint, b: RatioPoint): MosaicRegion {
  const { width, height } = imageSize.value
  const x0 = Math.round(Math.min(a.x, b.x) * width)
  const y0 = Math.round(Math.min(a.y, b.y) * height)
  const x1 = Math.round(Math.max(a.x, b.x) * width)
  const y1 = Math.round(Math.max(a.y, b.y) * height)
  return { x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) }
}
function onPointerDown(event: PointerEvent): void {
  if (isRunning.value || imageSize.value.width === 0 || config.value.regions.length >= MAX_MOSAIC_REGIONS) return
  const point = pointIn(event)
  if (!point) return
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
  pointerStart.value = point
  dragRegion.value = { x: 0, y: 0, width: 0, height: 0 }
}
function onPointerMove(event: PointerEvent): void {
  if (!pointerStart.value) return
  const point = pointIn(event)
  if (point) dragRegion.value = regionBetween(pointerStart.value, point)
}
function onPointerUp(event: PointerEvent): void {
  if (!pointerStart.value) return
  const point = pointIn(event)
  const region = point ? regionBetween(pointerStart.value, point) : dragRegion.value
  pointerStart.value = null
  dragRegion.value = null
  if (region && region.width >= 1 && region.height >= 1 && config.value.regions.length < MAX_MOSAIC_REGIONS) {
    config.value.regions = [...config.value.regions, region]
    clearResults()
  }
}
onBeforeUnmount(releaseSource)
</script>
