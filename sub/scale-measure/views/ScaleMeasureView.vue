<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.scaleMeasure.name" description-key="tools.scaleMeasure.description" automation-test-id="scale-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="scale" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" @add="onPick" @remove="removeFile" @clear="clearFiles" />
        <section class="tk-card">
          <div class="tk-row tk-i37" >
            <div class="tk-field tk-i32" >
              <label for="scale-unit-length">{{ $t('scale.length') }}</label>
              <input id="scale-unit-length" class="tk-input" type="number" min="0" step="any" :value="config.unitLength" data-testid="scale-unit-length" @input="setNumber('unitLength', $event)" />
            </div>
            <div class="tk-field tk-i32" >
              <label for="scale-unit">{{ $t('scale.unit') }}</label>
              <input id="scale-unit" class="tk-input" type="text" maxlength="8" :value="config.unit" data-testid="scale-unit" @input="setText('unit', $event)" />
            </div>
          </div>
          <div class="tk-segment tk-i25" role="group" >
            <button type="button" class="tk-seg" :class="{ active: scaleMode === 'reference' }" :aria-pressed="scaleMode === 'reference'" data-testid="scale-pick-reference" @click="setScaleMode('reference')">{{ $t('scale.reference') }}</button>
            <button type="button" class="tk-seg" :class="{ active: scaleMode === 'measure' }" :aria-pressed="scaleMode === 'measure'" data-testid="scale-pick-measure" @click="setScaleMode('measure')">{{ $t('scale.measure') }}</button>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="scale-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="scale-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <section v-if="sourceUrl" class="tk-card">
          <div class="tk-preview tk-i39" @click="onScaleClick">
            <div class="tk-i40">
              <img ref="sourceImage" :src="sourceUrl" alt="" data-testid="scale-source" @load="onSourceLoad" class="tk-i41" />
              <svg v-if="sourceSize.width" :viewBox="`0 0 ${sourceSize.width} ${sourceSize.height}`" preserveAspectRatio="none" class="tk-i42">
                <line v-if="referenceVisible" :x1="config.reference?.x1" :y1="config.reference?.y1" :x2="config.reference?.x2" :y2="config.reference?.y2" stroke="#ff5252" stroke-width="2" />
                <line v-for="(segment, index) in config.segments" :key="index" :x1="segment.x1" :y1="segment.y1" :x2="segment.x2" :y2="segment.y2" stroke="#2196f3" stroke-width="2" />
              </svg>
            </div>
          </div>
        </section>
        <ToolkitStatusCard prefix="scale" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="scale-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p data-testid="scale-result" class="tk-i5">{{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7" data-testid="scale-summary">{{ scaleSummary }}</p>
          </template>
          <p v-else class="tk-muted tk-i7">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgScaleMeasure" slug="scale-measure" tool="scale-measure" test-id-prefix="scale" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/scale-measure'

mergeToolkitCatalog(TOOLKIT_COPY)
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_SCALE_CONFIG, MAX_SCALE_SEGMENTS, normalizeScaleMeasureConfig, SCALE_ASSUMPTION, type ScaleLine, type ScaleMeasureConfig, type ScaleSegment } from '../../image-toolkit/core/scale-measure'
import { formatBytes, isSupportedRasterFile } from '../../image-toolkit/browser/image-io'
import { processScaleMeasureFile } from '../../image-toolkit/browser/scale-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'
import { toolkitApi } from '../../image-toolkit/tools/common'
import { configureSchema } from '../../image-toolkit/automation/schemas/scale-measure'

interface ScaleEntry { id: string; file: File }
interface ScaleConfig { reference?: ScaleLine; unitLength?: number; unit?: string; segments?: ScaleSegment[] }

const config = ref<ScaleConfig>({ ...DEFAULT_SCALE_CONFIG, reference: { ...DEFAULT_SCALE_CONFIG.reference }, segments: [] })
const entries = shallowRef<ScaleEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
const sourceUrl = ref<string | null>(null)
const sourceImage = ref<HTMLImageElement | null>(null)
const sourceSize = ref({ width: 0, height: 0 })
const scaleMode = ref<'reference' | 'measure'>('reference')
const scalePending = ref<{ x: number; y: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
function normalize(input: unknown, base: ScaleConfig): { config: ScaleConfig; warnings: Array<{ field: string; reason: string }> } {
  return normalizeScaleMeasureConfig(input, base as ScaleMeasureConfig) as { config: ScaleConfig; warnings: Array<{ field: string; reason: string }> }
}
const { results: _results, failures, selectedResult, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<ScaleEntry, import('../../image-toolkit/browser/b14-types').B14ProcessedResult, ScaleConfig>({
    tool: 'scale-measure',
    prefix: 'SCALE',
    jobPrefix: 'scale',
    zipPrefix: 'memejpg-scale-measure',
    entries,
    config,
    normalizeConfig: normalize,
    processFile: (entry, jobConfig, usedNames) => processScaleMeasureFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    configureSchema,
    resultMeta: (result) => {
      const { blob: _blob, reportBlob: _reportBlob, csvBlob: _csvBlob, components: _components, ...rest } = result
      void [_blob, _reportBlob, _csvBlob, _components]
      return rest
    },
    listFiles,
    capabilities: () =>
      toolkitApi('scale-measure', 1, ['application/json'], {
        maxSegments: MAX_SCALE_SEGMENTS,
        unitPattern: '^[A-Za-z]{1,8}$',
        rejectsZeroLength: true,
        deviceIndependent: true,
        assumption: SCALE_ASSUMPTION,
        exportsReport: 'scale-report.json',
      }),
  })
void _results

const referenceVisible = computed(() => {
  const line = config.value.reference
  return Boolean(line && (line.x1 !== line.x2 || line.y1 !== line.y2))
})
const scaleSummary = computed(() => {
  const result = selectedResult.value
  return result?.measurements ? result.measurements.map((item) => `${item.name}: ${item.length} ${result.unit}`).join(' · ') : ''
})

function setNumber(field: 'unitLength', event: Event): void {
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
  entries.value = []
  lastAdd.value = null
  revokeSource()
  scalePending.value = null
  config.value = { ...config.value, reference: { x1: 0, y1: 0, x2: 0, y2: 0 }, segments: [] }
  scaleMode.value = 'reference'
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
  entries.value = [{ id: `scale-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
  sourceUrl.value = URL.createObjectURL(files[0])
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
onBeforeUnmount(revokeSource)
</script>
