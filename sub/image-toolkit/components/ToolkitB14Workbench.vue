<template>
  <main class="toolkit-page">
    <ToolkitHeader :title-key="titleKey" :description-key="descriptionKey" :automation-test-id="`${prefix}-automation-open`" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker :prefix="prefix" :accept="accept" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" :multiple="multiFile" @add="onPick" @remove="removeFile" @clear="clearFiles" />
        <section class="tk-card">
          <slot name="controls" v-bind="controlSlot" />
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="processDisabled" :data-testid="`${prefix}-process`" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" :data-testid="`${prefix}-cancel`" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <slot v-if="$slots.preview" name="preview" :entries="entries" :preview-url="previewUrl" :selected-result="selectedResult" :is-running="isRunning" />
        <ToolkitPreviewCard v-else-if="spec.preview" :url="previewUrl" :test-id="`${prefix}-preview`" />
        <ToolkitStatusCard :prefix="prefix" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <template v-if="spec.actions">
              <template v-for="action in actionItems" :key="action.testId">
                <button v-if="action.visible" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" :data-testid="action.testId" @click="action.onClick">{{ action.label }}</button>
              </template>
            </template>
            <button v-else-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" :data-testid="`${prefix}-download`" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p :data-testid="`${prefix}-result`" class="tk-i5">{{ selectedResult.name }}<template v-if="resultDimensions"> · {{ selectedResult.width }} × {{ selectedResult.height }}</template> · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7" :data-testid="`${prefix}-summary`">{{ summaryText }}</p>
            <template v-for="extra in resultExtras" :key="extra.testId">
              <component :is="extra.tag" :class="extra.className" :data-testid="extra.testId">{{ extra.text }}</component>
            </template>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" :namespace="namespace" :slug="tool" :tool="apiTool" :test-id-prefix="prefix" />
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
import { formatBytes, isSupportedRasterFile, MAX_TOOLKIT_FILES } from '../browser/image-io'
import type { B14ProcessedResult } from '../browser/b14-types'
import { toolkitNamespace, useBatchWorkbench } from '../composables/useBatchWorkbench'
import type { B14Config, B14Entry, B14ToolSpec } from '../tools/types'

const props = defineProps<{ spec: B14ToolSpec }>()
const { t } = useI18n()
const tool = props.spec.tool
const apiTool = props.spec.apiTool
const prefix = props.spec.prefix
const apiPrefix = props.spec.apiPrefix
const multiFile = props.spec.picker.mode !== 'single'
const accept = props.spec.picker.accept ?? 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp'
const validateFile = props.spec.picker.validate ?? isSupportedRasterFile
const toolKey = tool.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase())
const namespace = toolkitNamespace(apiTool)
const titleKey = `tools.${toolKey}.name`
const descriptionKey = `tools.${toolKey}.description`

const config = ref<B14Config>(props.spec.initialConfig())
const entries = shallowRef<B14Entry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
function normalize(input: unknown, base: B14Config): { config: B14Config; warnings: Array<{ field: string; reason: string }> } {
  return props.spec.normalizeConfig(input, base)
}
function processFile(entry: B14Entry, jobConfig: B14Config, usedNames: Set<string>, context?: { isCancelled: () => boolean }): Promise<B14ProcessedResult> {
  return props.spec.processFile(entry, jobConfig, usedNames, context)
}
function processEntries(batchEntries: B14Entry[], jobConfig: B14Config, usedNames: Set<string>, context: { isCancelled: () => boolean }): Promise<B14ProcessedResult[]> {
  return props.spec.processEntries!(batchEntries, jobConfig, usedNames, context)
}
function resultMeta(result: B14ProcessedResult): Record<string, unknown> {
  const { blob: _blob, reportBlob: _reportBlob, csvBlob: _csvBlob, textBlob: _textBlob, components: _components, cmykFiles: _cmykFiles, cmykZip: _cmykZip, ...rest } = result
  void [_blob, _reportBlob, _csvBlob, _textBlob, _components, _cmykFiles, _cmykZip]
  return rest
}
function capabilities(): Record<string, unknown> {
  return props.spec.capabilities(config.value)
}

const { results, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, applyConfig, downloadResult } =
  useBatchWorkbench<B14Entry, B14ProcessedResult, B14Config>({
    tool: apiTool,
    prefix: apiPrefix,
    jobPrefix: prefix,
    zipPrefix: `memejpg-${tool}`,
    entries,
    config,
    normalizeConfig: normalize,
    processFile,
    ...(props.spec.processEntries ? { processEntries, minFiles: props.spec.minFiles } : {}),
    configureSchema: props.spec.configureSchema,
    resultMeta,
    listFiles,
    capabilities,
  })

const controlSlot = computed(() => ({ config: config.value, setNumber, setText, setBool, setSelect, applyConfig, isRunning: isRunning.value, entries: entries.value }))
const exactFiles = props.spec.exactFiles ?? (props.spec.exactTwo ? 2 : undefined)
const processDisabled = computed(() => !entries.value.length || isRunning.value || (exactFiles !== undefined && entries.value.length !== exactFiles) || (props.spec.minFiles !== undefined && entries.value.length < props.spec.minFiles))
const resultDimensions = computed(() => props.spec.result?.dimensions !== false)
const resultContext = (result: B14ProcessedResult) => ({ result, results: results.value, failures: failures.value, config: config.value, prefix, t })
const summaryText = computed(() => {
  const result = selectedResult.value
  if (!result) return ''
  return props.spec.result?.summary ? props.spec.result.summary(resultContext(result)) : `${result.width}×${result.height} px`
})
const resultExtras = computed(() => {
  const result = selectedResult.value
  if (!result || !props.spec.result?.extras) return []
  const ctx = resultContext(result)
  return props.spec.result.extras
    .filter((extra) => !extra.visible || extra.visible(ctx))
    .map((extra) => ({ tag: extra.tag, testId: extra.testId, className: extra.className, text: extra.text(ctx) }))
})
const actionItems = computed(() => {
  if (!props.spec.actions) return []
  return props.spec.actions({ selectedResult: selectedResult.value, results: results.value, failures: failures.value, config: config.value, prefix, t, downloadResult })
})

function setNumber(field: string, event: Event): void {
  config.value = { ...config.value, [field]: Number((event.target as HTMLInputElement).value) }
}
function setBool(field: string, event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLInputElement).checked }
}
function setSelect(field: string, event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLSelectElement).value }
}
function setText(field: string, event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLInputElement).value }
}
function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  const picker = props.spec.picker
  if (picker.mode === 'single') {
    clearFiles()
    if (!validateFile(files[0])) {
      lastAdd.value = { rejected: 1 }
      return
    }
    idSequence += 1
    entries.value = [{ id: `${prefix}-${idSequence}`, file: files[0] }]
    lastAdd.value = { rejected: Math.max(0, files.length - 1) }
    return
  }
  if (picker.mode === 'replace') clearFiles()
  const max = picker.maxFiles ?? MAX_TOOLKIT_FILES
  const limit = Math.max(0, max - entries.value.length)
  const accepted = files.filter(validateFile).slice(0, limit)
  lastAdd.value = { rejected: files.length - accepted.length }
  if (accepted.length === 0) return
  if (picker.mode === 'append') clearResults()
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
</script>
