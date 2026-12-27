<template>
  <main class="toolkit-page">
    <ToolkitHeader :title-key="titleKey" :description-key="descriptionKey" :automation-test-id="`${prefix}-automation-open`" @open="showApi = true" />
    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker :prefix="prefix" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" @add="onPick" @clear="clearFiles" />
        <section class="tk-card">
          <div v-if="tool === 'add-border'" class="tk-row" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">
            <div v-for="side in sides" :key="side" class="tk-field" style="margin:0">
              <label :for="`border-${side}`">{{ $t(`border.${side}`) }}</label>
              <input :id="`border-${side}`" :value="config[side] ?? 0" class="tk-input" type="number" min="0" max="4096" step="1" :data-testid="`border-${side}`" @input="setNumber(side, $event)" />
            </div>
          </div>
          <div v-if="tool === 'add-border'" class="tk-row" style="margin-top:12px">
            <div class="tk-field" style="margin:0">
              <label for="border-color">{{ $t('border.color') }}</label>
              <input id="border-color" :value="config.color ?? '#ffffff'" type="color" class="tk-color" :disabled="Boolean(config.transparent)" data-testid="border-color" @input="setString('color', $event)" />
            </div>
            <label class="tk-row" style="margin:0;gap:6px;align-items:center">
              <input type="checkbox" :checked="Boolean(config.transparent)" data-testid="border-transparent" @change="setBoolean('transparent', $event)" />
              <span>{{ $t('border.transparent') }}</span>
            </label>
          </div>
          <div v-if="tool === 'duotone'" class="tk-row">
            <div class="tk-field" style="margin:0">
              <label for="duotone-shadow-input">{{ $t('duotone.shadow') }}</label>
              <input id="duotone-shadow-input" :value="config.shadow ?? '#1b1b3a'" type="color" class="tk-color" data-testid="duotone-shadow" @input="setString('shadow', $event)" />
            </div>
            <div class="tk-field" style="margin:0">
              <label for="duotone-highlight-input">{{ $t('duotone.highlight') }}</label>
              <input id="duotone-highlight-input" :value="config.highlight ?? '#ffd166'" type="color" class="tk-color" data-testid="duotone-highlight" @input="setString('highlight', $event)" />
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" :data-testid="`${prefix}-process`" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" :data-testid="`${prefix}-cancel`" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" :test-id="`${prefix}-preview`" />
        <ToolkitStatusCard :prefix="prefix" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" :data-testid="`${prefix}-download`" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" :data-testid="`${prefix}-result`">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0" :data-testid="`${prefix}-summary`">{{ summaryText }}</p>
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
import { DEFAULT_BORDER_CONFIG, MAX_BORDER_SIDE, normalizeBorderConfig, type BorderConfig } from '../core/border'
import { DEFAULT_DUOTONE_CONFIG, normalizeDuotoneConfig, type DuotoneConfig } from '../core/duotone'
import { DEFAULT_ALPHA_EXTRACT_CONFIG, normalizeAlphaExtractConfig } from '../core/alpha-extract'
import { formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import { processB11File, type B11ProcessedResult } from '../browser/b11-process'
import { useBatchWorkbench } from '../composables/useBatchWorkbench'

type B11Tool = 'add-border' | 'duotone' | 'alpha-extract'
interface B11Config { top?: number; right?: number; bottom?: number; left?: number; color?: string; transparent?: boolean; shadow?: string; highlight?: string }
type B11Result = B11ProcessedResult
interface B11Entry { id: string; file: File }

const props = defineProps<{ tool: B11Tool }>()
const { t } = useI18n()
const sides = ['top', 'right', 'bottom', 'left'] as const
const prefix = props.tool === 'add-border' ? 'border' : props.tool === 'duotone' ? 'duotone' : 'alpha'
const namespace = props.tool === 'add-border' ? 'memejpgAddBorder' : props.tool === 'duotone' ? 'memejpgDuotone' : 'memejpgAlphaExtract'
const titleKey = props.tool === 'add-border' ? 'tools.addBorder.name' : props.tool === 'duotone' ? 'tools.duotone.name' : 'tools.alphaExtract.name'
const descriptionKey = props.tool === 'add-border' ? 'tools.addBorder.description' : props.tool === 'duotone' ? 'tools.duotone.description' : 'tools.alphaExtract.description'
const initialConfig = (): B11Config =>
  props.tool === 'add-border' ? { ...DEFAULT_BORDER_CONFIG } : props.tool === 'duotone' ? { ...DEFAULT_DUOTONE_CONFIG } : { ...DEFAULT_ALPHA_EXTRACT_CONFIG }

const config = ref<B11Config>(initialConfig())
const entries = shallowRef<B11Entry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function setNumber(field: 'top' | 'right' | 'bottom' | 'left', event: Event): void {
  config.value = { ...config.value, [field]: Number((event.target as HTMLInputElement).value) }
}
function setString(field: 'color' | 'shadow' | 'highlight', event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLInputElement).value }
}
function setBoolean(field: 'transparent', event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLInputElement).checked }
}
function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
function normalize(input: unknown, base: B11Config): { config: B11Config; warnings: Array<{ field: string; reason: string }> } {
  if (props.tool === 'add-border') return normalizeBorderConfig(input, base as BorderConfig) as { config: B11Config; warnings: Array<{ field: string; reason: string }> }
  if (props.tool === 'duotone') return normalizeDuotoneConfig(input, base as DuotoneConfig) as { config: B11Config; warnings: Array<{ field: string; reason: string }> }
  return normalizeAlphaExtractConfig(input, {}) as { config: B11Config; warnings: Array<{ field: string; reason: string }> }
}
async function processFile(entry: B11Entry, jobConfig: B11Config, usedNames: Set<string>): Promise<B11Result> {
  return processB11File(props.tool, entry.file, jobConfig, { id: entry.id, usedNames })
}
function resultMeta(result: B11Result): Record<string, unknown> {
  const { blob: _blob, ...rest } = result
  void _blob
  return rest
}
function capabilities(): Record<string, unknown> {
  const input = { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES }
  const output = { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE }
  if (props.tool === 'add-border') return { apiVersion: '1.0', tool: props.tool, input, output, sideRange: [0, MAX_BORDER_SIDE], borderColors: ['hex', 'transparent'], preservesSourcePixels: true }
  if (props.tool === 'duotone') return { apiVersion: '1.0', tool: props.tool, input, output, luminance: 'rec709', interpolation: 'oklab', alphaPreserved: true }
  return { apiVersion: '1.0', tool: props.tool, input, output, grayscale: true, outputAlpha: 'opaque', sourceWithoutAlpha: 'white' }
}

const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<B11Entry, B11Result, B11Config>({
    tool: props.tool,
    prefix: prefix.toUpperCase() as 'BORDER' | 'DUOTONE' | 'ALPHA',
    jobPrefix: prefix,
    zipPrefix: `memejpg-${props.tool}`,
    entries,
    config,
    normalizeConfig: normalize,
    processFile,
    resultMeta,
    listFiles,
    capabilities,
  })

const summaryText = computed(() => {
  const result = selectedResult.value
  if (!result) return ''
  if (props.tool === 'add-border') return `${result.top}/${result.right}/${result.bottom}/${result.left} · ${result.transparent ? 'alpha=0' : result.color}`
  if (props.tool === 'duotone') return `${result.shadow} → ${result.highlight}`
  return t('alpha.summary', { transparent: result.transparentPixels, partial: result.partialPixels, opaque: result.opaquePixels, width: result.width, height: result.height })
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
  entries.value = [{ id: `${prefix}-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
</script>
