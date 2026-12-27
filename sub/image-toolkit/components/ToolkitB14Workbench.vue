<template>
  <main class="toolkit-page">
    <ToolkitHeader :title-key="titleKey" :description-key="descriptionKey" :automation-test-id="`${prefix}-automation-open`" @open="showApi = true" />
    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker :prefix="prefix" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" :multiple="tool === 'sprite-pack'" @add="onPick" @remove="removeFile" @clear="clearFiles" />
        <section class="tk-card">
          <template v-if="tool === 'sprite-pack'">
            <div class="tk-row" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">
              <div class="tk-field" style="margin:0">
                <label for="pack-max-width">{{ $t('pack.maxWidth') }}</label>
                <input id="pack-max-width" class="tk-input" type="number" min="4" max="8192" step="1" :value="config.maxWidth" data-testid="pack-max-width" @input="setNumber('maxWidth', $event)" />
              </div>
              <div class="tk-field" style="margin:0">
                <label for="pack-padding">{{ $t('pack.padding') }}</label>
                <input id="pack-padding" class="tk-input" type="number" min="0" max="16" step="1" :value="config.padding" data-testid="pack-padding" @input="setNumber('padding', $event)" />
              </div>
            </div>
          </template>
          <template v-if="tool === 'exposure-detect'">
            <div class="tk-row" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">
              <div class="tk-field" style="margin:0">
                <label for="exposure-low">{{ $t('exposure.low') }}</label>
                <input id="exposure-low" class="tk-input" type="number" min="0" max="255" step="1" :value="config.low" data-testid="exposure-low" @input="setNumber('low', $event)" />
              </div>
              <div class="tk-field" style="margin:0">
                <label for="exposure-high">{{ $t('exposure.high') }}</label>
                <input id="exposure-high" class="tk-input" type="number" min="0" max="255" step="1" :value="config.high" data-testid="exposure-high" @input="setNumber('high', $event)" />
              </div>
            </div>
          </template>
          <template v-if="tool === 'scale-measure'">
            <div class="tk-row" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">
              <div class="tk-field" style="margin:0">
                <label for="scale-unit-length">{{ $t('scale.length') }}</label>
                <input id="scale-unit-length" class="tk-input" type="number" min="0" step="any" :value="config.unitLength" data-testid="scale-unit-length" @input="setNumber('unitLength', $event)" />
              </div>
              <div class="tk-field" style="margin:0">
                <label for="scale-unit">{{ $t('scale.unit') }}</label>
                <input id="scale-unit" class="tk-input" type="text" maxlength="8" :value="config.unit" data-testid="scale-unit" @input="setText('unit', $event)" />
              </div>
            </div>
            <div class="tk-segment" role="group" style="margin-top: 10px">
              <button type="button" class="tk-seg" :class="{ active: scaleMode === 'reference' }" :aria-pressed="scaleMode === 'reference'" data-testid="scale-pick-reference" @click="setScaleMode('reference')">{{ $t('scale.reference') }}</button>
              <button type="button" class="tk-seg" :class="{ active: scaleMode === 'measure' }" :aria-pressed="scaleMode === 'measure'" data-testid="scale-pick-measure" @click="setScaleMode('measure')">{{ $t('scale.measure') }}</button>
            </div>
          </template>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" :data-testid="`${prefix}-process`" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" :data-testid="`${prefix}-cancel`" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <section v-if="tool === 'scale-measure' && sourceUrl" class="tk-card">
          <div class="tk-preview" style="min-height: 0; cursor: crosshair" @click="onScaleClick">
            <div style="position: relative; display: inline-block; line-height: 0">
              <img ref="sourceImage" :src="sourceUrl" alt="" data-testid="scale-source" style="display: block; max-width: 100%; max-height: 340px; width: auto; height: auto; border-radius: 4px; box-shadow: 0 8px 26px rgba(0, 0, 0, 0.16)" @load="onSourceLoad" />
              <svg v-if="sourceSize.width" :viewBox="`0 0 ${sourceSize.width} ${sourceSize.height}`" preserveAspectRatio="none" style="position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none">
                <line v-if="referenceVisible" :x1="config.reference?.x1" :y1="config.reference?.y1" :x2="config.reference?.x2" :y2="config.reference?.y2" stroke="#ff5252" stroke-width="2" />
                <line v-for="(segment, index) in config.segments" :key="index" :x1="segment.x1" :y1="segment.y1" :x2="segment.x2" :y2="segment.y2" stroke="#2196f3" stroke-width="2" />
              </svg>
            </div>
          </div>
        </section>
        <ToolkitPreviewCard v-if="tool === 'exposure-detect'" :url="previewUrl" test-id="exposure-preview" />
        <ToolkitStatusCard :prefix="prefix" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <template v-if="tool === 'exposure-detect'">
              <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="exposure-download-report" @click="downloadExposureReport">{{ $t('nav.download') }} JSON</button>
              <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="exposure-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
            </template>
            <button v-else-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" :data-testid="`${prefix}-download`" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="tool === 'sprite-pack' && selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="pack-result">{{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0" data-testid="pack-summary">{{ selectedResult.frameCount }} PNG + JSON · {{ selectedResult.width }}×{{ selectedResult.height }}</p>
          </template>
          <template v-else-if="tool === 'exposure-detect' && selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="exposure-result">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0" data-testid="exposure-summary">{{ exposureSummary }}</p>
          </template>
          <template v-else-if="tool === 'scale-measure' && selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="scale-result">{{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0" data-testid="scale-summary">{{ scaleSummary }}</p>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" :namespace="namespace" :slug="tool" :tool="tool" :test-id-prefix="prefix" />
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'

import '../toolkit.css'
import '../i18n'
import ToolkitAutomationDialog from './ToolkitAutomationDialog.vue'
import ToolkitHeader from './ToolkitHeader.vue'
import ToolkitPreviewCard from './ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from './ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from './ToolkitStatusCard.vue'
import { DEFAULT_EXPOSURE_CONFIG, EXPOSURE_ALPHA_SEMANTICS, EXPOSURE_HIGHLIGHT_HEX, EXPOSURE_LUMA, EXPOSURE_SHADOW_HEX, MAX_EXPOSURE_THRESHOLD, normalizeExposureConfig, type ExposureConfig } from '../core/exposure-detect'
import { DEFAULT_SCALE_CONFIG, MAX_SCALE_SEGMENTS, normalizeScaleMeasureConfig, SCALE_ASSUMPTION, type ScaleLine, type ScaleMeasureConfig, type ScaleSegment } from '../core/scale-measure'
import { DEFAULT_SPRITE_PACK_CONFIG, MAX_SPRITE_PACK_FILES, MAX_SPRITE_PACK_PADDING, MAX_SPRITE_PACK_PIXELS, MAX_SPRITE_PACK_WIDTH, normalizeSpritePackConfig, type SpritePackConfig } from '../core/sprite-pack'
import { downloadBlob, formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_FILES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import { processExposureFile, processScaleMeasureFile, processSpritePackFiles, type B14ProcessedResult } from '../browser/b14-process'
import { useBatchWorkbench } from '../composables/useBatchWorkbench'

type B14Tool = 'sprite-pack' | 'exposure-detect' | 'scale-measure'
interface B14Config { maxWidth?: number; padding?: number; low?: number; high?: number; reference?: ScaleLine; unitLength?: number; unit?: string; segments?: ScaleSegment[] }
interface B14Entry { id: string; file: File }

const props = defineProps<{ tool: B14Tool }>()
const prefix = props.tool === 'sprite-pack' ? 'pack' : props.tool === 'exposure-detect' ? 'exposure' : 'scale'
const namespace = props.tool === 'sprite-pack' ? 'memejpgSpritePack' : props.tool === 'exposure-detect' ? 'memejpgExposureDetect' : 'memejpgScaleMeasure'
const titleKey = props.tool === 'sprite-pack' ? 'tools.spritePack.name' : props.tool === 'exposure-detect' ? 'tools.exposureDetect.name' : 'tools.scaleMeasure.name'
const descriptionKey = props.tool === 'sprite-pack' ? 'tools.spritePack.description' : props.tool === 'exposure-detect' ? 'tools.exposureDetect.description' : 'tools.scaleMeasure.description'
function initialConfig(): B14Config {
  if (props.tool === 'sprite-pack') return { ...DEFAULT_SPRITE_PACK_CONFIG }
  if (props.tool === 'exposure-detect') return { ...DEFAULT_EXPOSURE_CONFIG }
  return { ...DEFAULT_SCALE_CONFIG, reference: { ...DEFAULT_SCALE_CONFIG.reference }, segments: [] }
}

const config = ref<B14Config>(initialConfig())
const entries = shallowRef<B14Entry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
const sourceUrl = ref<string | null>(null)
const sourceImage = ref<HTMLImageElement | null>(null)
const sourceSize = ref({ width: 0, height: 0 })
const scaleMode = ref<'reference' | 'measure'>('reference')
const scalePending = ref<{ x: number; y: number } | null>(null)
let idSequence = 0
let pickToken = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
function normalize(input: unknown, base: B14Config): { config: B14Config; warnings: Array<{ field: string; reason: string }> } {
  if (props.tool === 'sprite-pack') return normalizeSpritePackConfig(input, base as SpritePackConfig)
  if (props.tool === 'exposure-detect') return normalizeExposureConfig(input, base as ExposureConfig)
  return normalizeScaleMeasureConfig(input, base as ScaleMeasureConfig)
}
function processFile(entry: B14Entry, jobConfig: B14Config, usedNames: Set<string>): Promise<B14ProcessedResult> {
  return props.tool === 'exposure-detect'
    ? processExposureFile(entry.file, jobConfig, { id: entry.id, usedNames })
    : processScaleMeasureFile(entry.file, jobConfig, { id: entry.id, usedNames })
}
async function processEntries(batchEntries: B14Entry[], jobConfig: B14Config, usedNames: Set<string>, context: { isCancelled: () => boolean }): Promise<B14ProcessedResult[]> {
  const result = await processSpritePackFiles(batchEntries.map((entry) => entry.file), jobConfig, { id: batchEntries[0]?.id ?? 'pack', usedNames, isCancelled: context.isCancelled })
  return [result]
}
function resultMeta(result: B14ProcessedResult): Record<string, unknown> {
  const { blob: _blob, ...rest } = result
  void _blob
  return rest
}
function capabilities(): Record<string, unknown> {
  const formats = ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP']
  if (props.tool === 'sprite-pack') {
    return {
      apiVersion: '1.0',
      tool: props.tool,
      input: { formats, maxFiles: MAX_TOOLKIT_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['application/zip', 'image/png', 'application/json'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      maxWidthRange: [4, MAX_SPRITE_PACK_WIDTH],
      paddingRange: [0, MAX_SPRITE_PACK_PADDING],
      maxOutputPixels: MAX_SPRITE_PACK_PIXELS,
      deterministicDuplicateNames: true,
      safeOutputPaths: ['atlas.png', 'atlas.json'],
      roundTripWith: 'sprite-split',
    }
  }
  if (props.tool === 'exposure-detect') {
    return {
      apiVersion: '1.0',
      tool: props.tool,
      input: { formats, maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png', 'application/json'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      thresholdRange: [0, MAX_EXPOSURE_THRESHOLD],
      luma: EXPOSURE_LUMA,
      alphaSemantics: EXPOSURE_ALPHA_SEMANTICS,
      markers: { highlight: EXPOSURE_HIGHLIGHT_HEX, shadow: EXPOSURE_SHADOW_HEX },
      exportsReport: 'exposure-report.json',
    }
  }
  return {
    apiVersion: '1.0',
    tool: props.tool,
    input: { formats, maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
    output: { formats: ['application/json'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
    maxSegments: MAX_SCALE_SEGMENTS,
    unitPattern: '^[A-Za-z]{1,8}$',
    rejectsZeroLength: true,
    deviceIndependent: true,
    assumption: SCALE_ASSUMPTION,
    exportsReport: 'scale-report.json',
  }
}

const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<B14Entry, B14ProcessedResult, B14Config>({
    tool: props.tool,
    prefix: props.tool === 'sprite-pack' ? 'PACK' : props.tool === 'exposure-detect' ? 'EXPOSE' : 'SCALE',
    jobPrefix: props.tool === 'sprite-pack' ? 'pack' : props.tool === 'exposure-detect' ? 'exposure' : 'scale',
    zipPrefix: `memejpg-${props.tool}`,
    entries,
    config,
    normalizeConfig: normalize,
    processFile,
    ...(props.tool === 'sprite-pack' ? { processEntries, minFiles: 1 } : {}),
    resultMeta,
    listFiles,
    capabilities,
  })

const referenceVisible = computed(() => {
  const line = config.value.reference
  return Boolean(line && (line.x1 !== line.x2 || line.y1 !== line.y2))
})
const exposureSummary = computed(() => {
  const result = selectedResult.value
  return result ? `${result.highlightPixels} H · ${result.shadowPixels} S · ${result.normalPixels} N · ${result.transparentPixels} T` : ''
})
const scaleSummary = computed(() => {
  const result = selectedResult.value
  return result?.measurements ? result.measurements.map((item) => `${item.name}: ${item.length} ${result.unit}`).join(' · ') : ''
})

function setNumber(field: 'maxWidth' | 'padding' | 'low' | 'high' | 'unitLength', event: Event): void {
  config.value = { ...config.value, [field]: Number((event.target as HTMLInputElement).value) }
}
function setText(field: 'unit', event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLInputElement).value }
}
function setScaleMode(mode: 'reference' | 'measure'): void {
  scaleMode.value = mode
  scalePending.value = null
}
function revokeSource(): void {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = null
  sourceSize.value = { width: 0, height: 0 }
}
function clearFiles(): void {
  if (isRunning.value) return
  pickToken += 1
  entries.value = []
  lastAdd.value = null
  revokeSource()
  scalePending.value = null
  if (props.tool === 'scale-measure') {
    config.value = { ...config.value, reference: { x1: 0, y1: 0, x2: 0, y2: 0 }, segments: [] }
    scaleMode.value = 'reference'
  }
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  if (props.tool === 'sprite-pack') {
    const limit = Math.max(0, MAX_SPRITE_PACK_FILES - entries.value.length)
    const accepted = files.filter(isSupportedRasterFile).slice(0, limit)
    lastAdd.value = { rejected: files.length - accepted.length }
    if (accepted.length === 0) return
    clearResults()
    entries.value = [
      ...entries.value,
      ...accepted.map((file) => {
        idSequence += 1
        return { id: `pack-${idSequence}`, file }
      }),
    ]
    return
  }
  clearFiles()
  if (!isSupportedRasterFile(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  const token = ++pickToken
  idSequence += 1
  entries.value = [{ id: `${prefix}-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
  if (props.tool === 'scale-measure') {
    sourceUrl.value = URL.createObjectURL(files[0])
    void token
  }
}
function removeFile(id: string): void {
  if (isRunning.value) return
  entries.value = entries.value.filter((entry) => entry.id !== id)
  clearResults()
}
function onSourceLoad(event: Event): void {
  const image = event.target as HTMLImageElement
  sourceSize.value = { width: image.naturalWidth, height: image.naturalHeight }
}
function onScaleClick(event: MouseEvent): void {
  const image = sourceImage.value
  if (!image || image.naturalWidth < 1 || image.naturalHeight < 1) return
  const rect = image.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const x = Math.min(image.naturalWidth - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * image.naturalWidth)))
  const y = Math.min(image.naturalHeight - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * image.naturalHeight)))
  const pending = scalePending.value
  if (!pending) {
    scalePending.value = { x, y }
    return
  }
  scalePending.value = null
  if (scaleMode.value === 'reference') {
    config.value = { ...config.value, reference: { x1: pending.x, y1: pending.y, x2: x, y2: y } }
    scaleMode.value = 'measure'
  } else {
    const segments = config.value.segments ?? []
    config.value = { ...config.value, segments: [...segments, { name: `line-${segments.length + 1}`, x1: pending.x, y1: pending.y, x2: x, y2: y }] }
  }
}
function downloadExposureReport(): void {
  const result = selectedResult.value
  if (!result) return
  const payload = {
    tool: 'exposure-detect',
    version: '1.0',
    file: result.name,
    low: result.low,
    high: result.high,
    luma: result.luma,
    alphaSemantics: result.alphaSemantics,
    markers: { highlight: result.highlightMarker, shadow: result.shadowMarker },
    summary: {
      width: result.width,
      height: result.height,
      totalPixels: result.totalPixels,
      evaluatedPixels: result.evaluatedPixels,
      transparentPixels: result.transparentPixels,
      partialPixels: result.partialPixels,
      highlightPixels: result.highlightPixels,
      shadowPixels: result.shadowPixels,
      normalPixels: result.normalPixels,
      highlightRatio: result.highlightRatio,
      shadowRatio: result.shadowRatio,
    },
  }
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'exposure-report.json')
}
onBeforeUnmount(() => {
  pickToken += 1
  revokeSource()
})
</script>
