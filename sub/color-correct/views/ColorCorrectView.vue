<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.colorCorrect.name" description-key="tools.colorCorrect.description" automation-test-id="correct-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="correct" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" @add="onPick" @clear="clearFiles">
        </ToolkitSingleFilePicker>
        <section class="tk-card">
          <div class="tk-field">
            <label for="correct-reference">{{ $t('correct.reference') }}</label>
            <div class="tk-row">
              <input id="correct-reference" v-model="config.reference" type="color" class="tk-color" data-testid="correct-reference" />
              <span class="tk-mono" data-testid="correct-reference-value">{{ config.reference }}</span>
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="correct-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="correct-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <section v-if="sourceUrl" class="tk-card">
          <div class="tk-preview tk-i10"  @click="onImageClick">
            <img ref="sourceImage" :src="sourceUrl" alt="" data-testid="correct-source" />
          </div>
        </section>
        <ToolkitPreviewCard :url="previewUrl" test-id="correct-preview" />
        <ToolkitStatusCard prefix="correct" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="correct-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p  data-testid="correct-result" class="tk-i5">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  data-testid="correct-summary">{{ selectedResult.reference }}→{{ targetHex(selectedResult.target) }} · {{ selectedResult.width }}×{{ selectedResult.height }}</p>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgColorCorrect" slug="color-correct" tool="color-correct" test-id-prefix="correct" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/color-correct'

mergeToolkitCatalog(TOOLKIT_COPY)
import { onBeforeUnmount, ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_COLOR_CORRECT_CONFIG, normalizeColorCorrectConfig, sampleReferenceHex, type ColorCorrectConfig } from '../../image-toolkit/core/color-correct'
import { formatBytes, decodeFileToRgba, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processColorCorrectFile, type ColorCorrectProcessedResult } from '../../image-toolkit/browser/color-correct-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/color-correct'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface CorrectEntry { id: string; file: File }
const config = ref<ColorCorrectConfig>({ ...DEFAULT_COLOR_CORRECT_CONFIG })
const entries = shallowRef<CorrectEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
const sourceUrl = ref<string | null>(null)
const sourceImage = ref<HTMLImageElement | null>(null)
const source = shallowRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null)
let idSequence = 0
let pickToken = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<CorrectEntry, ColorCorrectProcessedResult, ColorCorrectConfig>({
    tool: 'color-correct',
    prefix: 'CORRECT',
    jobPrefix: 'correct',
    zipPrefix: 'memejpg-color-correct',
    entries,
    config,
    normalizeConfig: normalizeColorCorrectConfig,
    processFile: (entry, jobConfig, usedNames) => processColorCorrectFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: ({ blob: _blob, ...meta }) => {
      void _blob
      return meta
    },
    listFiles,
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'color-correct',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      correction: 'reference-offset-rec709-luma',
      sampling: 'click-preview-or-hex',
      autoWhiteBalance: false,
      alphaPreserved: true,
    }),
  })

function targetHex(target: number): string {
  const part = Math.max(0, Math.min(255, target)).toString(16).padStart(2, '0')
  return `#${part}${part}${part}`
}

function revokeSource(): void {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = null
  source.value = null
}
function clearFiles(): void {
  if (isRunning.value) return
  pickToken += 1
  entries.value = []
  lastAdd.value = null
  revokeSource()
  clearResults()
}
async function onPick(files: File[]): Promise<void> {
  if (isRunning.value || files.length === 0) return
  clearFiles()
  if (!isSupportedRasterFile(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  const token = ++pickToken
  idSequence += 1
  entries.value = [{ id: `correct-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
  if (files[0].size > MAX_TOOLKIT_FILE_BYTES) return
  try {
    const decoded = await decodeFileToRgba(files[0])
    if (token !== pickToken) return
    source.value = { data: decoded.data, width: decoded.width, height: decoded.height }
    sourceUrl.value = URL.createObjectURL(files[0])
  } catch {
    if (token === pickToken) source.value = null
  }
}
function onImageClick(event: MouseEvent): void {
  const image = sourceImage.value
  const current = source.value
  if (!image || !current) return
  const rect = image.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const x = Math.min(current.width - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * current.width)))
  const y = Math.min(current.height - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * current.height)))
  config.value = { ...config.value, reference: sampleReferenceHex(current.data, current.width, current.height, x, y) }
}
onBeforeUnmount(() => {
  pickToken += 1
  revokeSource()
})
</script>
