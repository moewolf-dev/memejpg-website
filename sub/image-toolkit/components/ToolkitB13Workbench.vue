<template>
  <main class="toolkit-page">
    <ToolkitHeader :title-key="titleKey" :description-key="descriptionKey" :automation-test-id="`${prefix}-automation-open`" @open="showApi = true" />
    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker :prefix="prefix" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" :multiple="tool !== 'sprite-split'" @add="onPick" @remove="removeFile" @clear="clearFiles" />
        <section class="tk-card">
          <template v-if="tool === 'blend-modes'">
            <div class="tk-field">
              <label for="blend-mode">{{ $t('blend.mode') }}</label>
              <select id="blend-mode" class="tk-input" :value="config.mode" data-testid="blend-mode" @change="setSelect('mode', $event)">
                <option v-for="mode in BLEND_MODES" :key="mode" :value="mode">{{ $t(`blend.${mode}`) }}</option>
              </select>
            </div>
            <div class="tk-field">
              <label for="blend-align">{{ $t('blend.align') }}</label>
              <select id="blend-align" class="tk-input" :value="config.align" data-testid="blend-align" @change="setSelect('align', $event)">
                <option value="center">{{ $t('blend.center') }}</option>
                <option value="top-left">{{ $t('blend.topLeft') }}</option>
                <option value="bottom-right">{{ $t('blend.bottomRight') }}</option>
              </select>
            </div>
          </template>
          <div v-if="tool === 'sprite-split'" class="tk-field">
            <label for="sprite-json">{{ $t('sprite.frames') }}</label>
            <textarea id="sprite-json" class="tk-input" rows="5" spellcheck="false" style="font-family: monospace; font-size: 12px" :value="framesText" placeholder='{"frames":[{"name":"idle","x":0,"y":0,"w":16,"h":16}]}' data-testid="sprite-json" @input="onFramesInput"></textarea>
          </div>
          <div v-if="tool === 'blur-detect'" class="tk-field">
            <label for="blur-threshold">{{ $t('blur.threshold') }}</label>
            <input id="blur-threshold" class="tk-input" type="number" min="0" max="100000" step="1" :value="config.threshold" data-testid="blur-threshold" @input="setThreshold" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!canProcess || isRunning" :data-testid="`${prefix}-process`" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" :data-testid="`${prefix}-cancel`" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitPreviewCard v-if="tool === 'blend-modes'" :url="previewUrl" :test-id="`${prefix}-preview`" />
        <ToolkitStatusCard :prefix="prefix" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="tool !== 'blur-detect' && selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" :data-testid="`${prefix}-download`" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
            <button v-if="tool === 'blur-detect' && (results.length || failures.length)" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="blur-download-report" @click="downloadReport">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="tool === 'blur-detect' && (results.length || failures.length)">
            <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700" data-testid="blur-summary">{{ summaryText }}</p>
            <div v-for="(result, index) in sortedResults" :key="result.id" class="tk-result-row" :data-testid="`blur-row-${index}`">
              <span class="tk-name">{{ result.name }}</span>
              <span class="tk-muted">{{ result.width }}×{{ result.height }}</span>
              <span class="tk-chip" :class="result.kind === 'blurred' ? 'warn' : result.kind === 'sharp' ? 'ok' : ''">{{ $t(`blur.${result.kind}`) }}</span>
              <span class="tk-mono">{{ (result.score ?? 0).toFixed(2) }}</span>
            </div>
          </template>
          <template v-else-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" :data-testid="`${prefix}-result`">{{ selectedResult.name }} · {{ tool === 'blend-modes' ? `${selectedResult.width} × ${selectedResult.height} · ` : '' }}{{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0" :data-testid="`${prefix}-summary`">{{ tool === 'blend-modes' ? `${selectedResult.mode} · ${selectedResult.align} · (${selectedResult.offsetX},${selectedResult.offsetY})` : `${selectedResult.frameCount} PNG · ${selectedResult.width}×${selectedResult.height}` }}</p>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" :namespace="namespace" :slug="tool" :tool="tool" :test-id-prefix="prefix" />
  </main>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import '../toolkit.css'
import '../i18n'
import ToolkitAutomationDialog from './ToolkitAutomationDialog.vue'
import ToolkitHeader from './ToolkitHeader.vue'
import ToolkitPreviewCard from './ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from './ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from './ToolkitStatusCard.vue'
import { BLEND_MODES, DEFAULT_BLEND_CONFIG, normalizeBlendConfig, type BlendAlign, type BlendConfig, type BlendMode } from '../core/blend-modes'
import { DEFAULT_SPRITE_SPLIT_CONFIG, normalizeSpriteSplitConfig, parseSpriteConfigText, type SpriteFrame, type SpriteSplitConfig } from '../core/sprite-split'
import { BLUR_ALGORITHM, BLUR_ALPHA_SEMANTICS, BLUR_NOTICE, BLUR_SAMPLE_EDGE, DEFAULT_BLUR_DETECT_CONFIG, MAX_BLUR_THRESHOLD, normalizeBlurDetectConfig, type BlurDetectConfig } from '../core/blur-detect'
import { downloadBlob, formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_FILES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import { processBlendFiles, processBlurDetectFile, processSpriteSplitFile, type B13ProcessedResult } from '../browser/b13-process'
import { useBatchWorkbench } from '../composables/useBatchWorkbench'

type B13Tool = 'blend-modes' | 'sprite-split' | 'blur-detect'
interface B13Config { mode?: BlendMode; align?: BlendAlign; frames?: SpriteFrame[]; threshold?: number }
interface B13Entry { id: string; file: File }

const props = defineProps<{ tool: B13Tool }>()
const { t } = useI18n()
const prefix = props.tool === 'blend-modes' ? 'blend' : props.tool === 'sprite-split' ? 'sprite' : 'blur'
const namespace = props.tool === 'blend-modes' ? 'memejpgBlendModes' : props.tool === 'sprite-split' ? 'memejpgSpriteSplit' : 'memejpgBlurDetect'
const titleKey = props.tool === 'blend-modes' ? 'tools.blendModes.name' : props.tool === 'sprite-split' ? 'tools.spriteSplit.name' : 'tools.blurDetect.name'
const descriptionKey = props.tool === 'blend-modes' ? 'tools.blendModes.description' : props.tool === 'sprite-split' ? 'tools.spriteSplit.description' : 'tools.blurDetect.description'
const initialConfig = (): B13Config =>
  props.tool === 'blend-modes' ? { ...DEFAULT_BLEND_CONFIG } : props.tool === 'sprite-split' ? { ...DEFAULT_SPRITE_SPLIT_CONFIG, frames: [] } : { ...DEFAULT_BLUR_DETECT_CONFIG }

const config = ref<B13Config>(initialConfig())
const entries = shallowRef<B13Entry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
const framesText = ref('')
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
function normalize(input: unknown, base: B13Config): { config: B13Config; warnings: Array<{ field: string; reason: string }> } {
  if (props.tool === 'blend-modes') return normalizeBlendConfig(input, base as BlendConfig)
  if (props.tool === 'sprite-split') return normalizeSpriteSplitConfig(input, base as SpriteSplitConfig)
  return normalizeBlurDetectConfig(input, base as BlurDetectConfig)
}
function processFile(entry: B13Entry, jobConfig: B13Config, usedNames: Set<string>, context?: { isCancelled: () => boolean }): Promise<B13ProcessedResult> {
  if (props.tool === 'sprite-split') {
    return processSpriteSplitFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  }
  return processBlurDetectFile(entry.file, jobConfig, { id: entry.id })
}
async function processEntries(batchEntries: B13Entry[], jobConfig: B13Config, usedNames: Set<string>, context: { isCancelled: () => boolean }): Promise<B13ProcessedResult[]> {
  const result = await processBlendFiles(batchEntries.map((entry) => entry.file), jobConfig, { id: batchEntries[0]?.id ?? 'blend', usedNames, isCancelled: context.isCancelled })
  return [result]
}
function resultMeta(result: B13ProcessedResult): Record<string, unknown> {
  const { blob: _blob, ...rest } = result
  void _blob
  return rest
}
function capabilities(): Record<string, unknown> {
  const formats = ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP']
  if (props.tool === 'blend-modes') {
    return {
      apiVersion: '1.0',
      tool: props.tool,
      input: { formats, maxFiles: 2, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      modes: [...BLEND_MODES],
      aligns: ['center', 'top-left', 'bottom-right'],
      compositing: 'source-over blend modes on base coordinates; premultiplied alpha',
    }
  }
  if (props.tool === 'sprite-split') {
    return {
      apiVersion: '1.0',
      tool: props.tool,
      input: { formats, maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['application/zip', 'image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      schema: '{"frames":[{"name":"safe-basename","x":0,"y":0,"w":16,"h":16}]}',
      maxFrames: 128,
      validatesBoundsDuplicatesAndNames: true,
      externalUrls: false,
    }
  }
  return {
    apiVersion: '1.0',
    tool: props.tool,
    input: { formats, maxFiles: MAX_TOOLKIT_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
    output: { formats: ['application/json'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
    thresholdRange: [0, MAX_BLUR_THRESHOLD],
    sampleEdge: BLUR_SAMPLE_EDGE,
    algorithm: BLUR_ALGORITHM,
    alphaSemantics: BLUR_ALPHA_SEMANTICS,
    notice: BLUR_NOTICE,
    exportsReport: 'blur-report.json',
  }
}

const { results, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, applyConfig, downloadResult } =
  useBatchWorkbench<B13Entry, B13ProcessedResult, B13Config>({
    tool: props.tool,
    prefix: (props.tool === 'blend-modes' ? 'BLEND' : props.tool === 'sprite-split' ? 'SPRITE' : 'FOCUS'),
    jobPrefix: props.tool,
    zipPrefix: `memejpg-${props.tool}`,
    entries,
    config,
    normalizeConfig: normalize,
    processFile,
    ...(props.tool === 'blend-modes' ? { processEntries, minFiles: 2 } : {}),
    resultMeta,
    listFiles,
    capabilities,
  })

const canProcess = computed(() => !isRunning.value && (props.tool === 'blend-modes' ? entries.value.length === 2 : entries.value.length > 0))
const sortedResults = computed(() => [...results.value].sort((a, b) => (a.score ?? 0) - (b.score ?? 0)))
const countKind = (kind: string): number => results.value.filter((result) => result.kind === kind).length
const summaryText = computed(() =>
  t('blur.summary', { blurred: countKind('blurred'), sharp: countKind('sharp'), transparent: countKind('transparent'), failed: failures.value.length }),
)

function setSelect(field: 'mode' | 'align', event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLSelectElement).value }
}
function setThreshold(event: Event): void {
  config.value = { ...config.value, threshold: Number((event.target as HTMLInputElement).value) }
}
function onFramesInput(event: Event): void {
  framesText.value = (event.target as HTMLTextAreaElement).value
  try {
    applyConfig(parseSpriteConfigText(framesText.value))
  } catch {
    applyConfig({ frames: [] })
  }
}
function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  if (props.tool !== 'blur-detect') clearFiles()
  const limit = props.tool === 'blend-modes' ? Math.max(0, 2 - entries.value.length) : props.tool === 'sprite-split' ? 1 : Math.max(0, MAX_TOOLKIT_FILES - entries.value.length)
  const accepted = files.filter(isSupportedRasterFile).slice(0, limit)
  lastAdd.value = { rejected: files.length - accepted.length }
  if (accepted.length === 0) return
  if (props.tool === 'blur-detect') clearResults()
  entries.value = [
    ...entries.value,
    ...accepted.map((file) => {
      idSequence += 1
      return { id: `${prefix}-${idSequence}`, file }
    }),
  ]
}
function removeFile(id: string): void {
  if (isRunning.value) return
  entries.value = entries.value.filter((entry) => entry.id !== id)
  clearResults()
}
function downloadReport(): void {
  const payload = {
    tool: 'blur-detect',
    version: '1.0',
    threshold: config.value.threshold ?? DEFAULT_BLUR_DETECT_CONFIG.threshold,
    sampleEdge: BLUR_SAMPLE_EDGE,
    algorithm: BLUR_ALGORITHM,
    alphaSemantics: BLUR_ALPHA_SEMANTICS,
    notice: BLUR_NOTICE,
    summary: { processed: results.value.length, blurred: countKind('blurred'), sharp: countKind('sharp'), transparent: countKind('transparent'), failed: failures.value.length },
    files: sortedResults.value.map((result, index) => ({
      rank: index + 1,
      file: result.name,
      score: result.score,
      threshold: result.threshold,
      blurred: result.blurred,
      kind: result.kind,
      validNeighborhoods: result.validNeighborhoods,
      sampleWidth: result.sampleWidth,
      sampleHeight: result.sampleHeight,
      transparentPixels: result.transparentPixels,
      visiblePixels: result.visiblePixels,
      partialPixels: result.partialPixels,
      width: result.width,
      height: result.height,
    })),
    failures: failures.value.map((failure) => ({ file: failure.name, code: failure.code, message: failure.message })),
  }
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'blur-report.json')
}
</script>
