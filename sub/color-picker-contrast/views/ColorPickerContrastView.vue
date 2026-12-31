<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.colorPickerContrast.name" description-key="tools.colorPickerContrast.description" automation-test-id="contrast-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="contrast" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :is-running="false" @add="onPick" @clear="clearFiles">
        </ToolkitSingleFilePicker>
        <section class="tk-card">
          <div class="tk-field">
            <label for="contrast-backdrop">{{ $t('contrast.backdrop') }}</label>
            <div class="tk-row">
              <input id="contrast-backdrop" v-model="backdrop" type="color" class="tk-color" data-testid="contrast-backdrop" />
              <span class="tk-mono tk-muted" data-testid="contrast-backdrop-value">{{ backdrop }}</span>
            </div>
          </div>
          <div v-for="row in colorRows" :key="row.key" class="tk-row tk-i11" >
            <button type="button" class="tk-btn tk-btn-sm" :class="{ 'tk-btn-primary': active === row.key }" :data-testid="`contrast-target-${row.key}`" @click="active = row.key">{{ $t(row.label) }}</button>
            <span class="tk-mono" :data-testid="`contrast-${row.key}-hex`">{{ row.hex }}</span>
            <span v-if="row.alpha < 255" class="tk-chip warn" :data-testid="`contrast-${row.key}-alpha`">a={{ row.alpha }}</span>
            <button type="button" class="tk-btn tk-btn-xs" :data-testid="`contrast-copy-${row.key}`" @click="copyValue(row.hex)">{{ $t('contrast.copy') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <section class="tk-card">
          <div v-if="sourceUrl" class="tk-preview tk-i12" >
            <img :src="sourceUrl" alt=""  data-testid="contrast-image" @click="onImageClick" class="tk-i10" />
          </div>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </section>
        <section class="tk-card">
          <p v-if="lastError" class="tk-error" data-testid="contrast-error"><strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}</p>
          <div class="tk-row tk-i11" >
            <span  data-testid="contrast-ratio" class="tk-i13">{{ ratioText }}</span>
            <span class="tk-i2"></span>
            <button type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="contrast-copy-ratio" @click="copyValue(ratioText)">{{ $t('contrast.copy') }}</button>
          </div>
          <div v-for="row in thresholdRows" :key="row.key" class="tk-row tk-i14" >
            <span class="tk-chip">{{ $t(row.label) }}</span>
            <span class="tk-chip" :class="row.aa ? 'ok' : 'warn'" :data-testid="`contrast-${row.key}-aa`">{{ row.aaLabel }} · {{ row.aa ? $t('contrast.pass') : $t('contrast.fail') }}</span>
            <span class="tk-chip" :class="row.aaa ? 'ok' : 'warn'" :data-testid="`contrast-${row.key}-aaa`">{{ row.aaaLabel }} · {{ row.aaa ? $t('contrast.pass') : $t('contrast.fail') }}</span>
          </div>
        </section>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgColorPickerContrast" slug="color-picker-contrast" tool="color-picker-contrast" test-id-prefix="contrast" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/color-picker-contrast'

mergeToolkitCatalog(TOOLKIT_COPY)
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import { CONTRAST_THRESHOLDS, contrastReport, DEFAULT_CONTRAST_CONFIG, hexToRgba, normalizeContrastConfig, samplePixel, type ContrastConfig, type ContrastTarget, type Rgba } from '../../image-toolkit/core/contrast'
import { asToolkitError, errorMessageKey, ToolkitError } from '../../image-toolkit/core/errors'
import { decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES } from '../../image-toolkit/browser/image-io'
import { installToolkitApi, type InstalledToolkitApi, type ToolkitAutomationHost, type ToolkitJobSnapshot } from '../../image-toolkit/automation/window-api'
import { configureSchema } from '../../image-toolkit/automation/schemas/color-picker-contrast'

interface ContrastEntry { id: string; file: File }
interface SourceImage { data: Uint8ClampedArray; width: number; height: number }

const entries = shallowRef<ContrastEntry[]>([])
const showApi = ref(false)
const source = shallowRef<SourceImage | null>(null)
const sourceUrl = ref<string | null>(null)
const backdrop = ref(DEFAULT_CONTRAST_CONFIG.backdrop)
const textRaw = ref<Rgba>({ r: 0, g: 0, b: 0, a: 255 })
const backgroundRaw = ref<Rgba>({ r: 255, g: 255, b: 255, a: 255 })
const active = ref<ContrastTarget>('text')
const lastError = ref<{ code: string; message: string } | null>(null)
let idSequence = 0
let pickToken = 0
let installedApi: InstalledToolkitApi | null = null
let jobSequence = 0
let job: ToolkitJobSnapshot | null = null

const report = computed(() => contrastReport(textRaw.value, backgroundRaw.value, backdrop.value))
const textHex = computed(() => report.value.text.hex)
const backgroundHex = computed(() => report.value.background.hex)
const ratioText = computed(() => `${report.value.ratio.toFixed(2)}:1`)
const colorRows = computed(() => [
  { key: 'text' as const, label: 'contrast.text', hex: textHex.value, alpha: textRaw.value.a },
  { key: 'background' as const, label: 'contrast.background', hex: backgroundHex.value, alpha: backgroundRaw.value.a },
])
const thresholdRows = computed(() => [
  { key: 'normal', label: 'contrast.normal', aa: report.value.thresholds.normalAA, aaa: report.value.thresholds.normalAAA, aaLabel: 'AA >= 4.5:1', aaaLabel: 'AAA >= 7:1' },
  { key: 'large', label: 'contrast.large', aa: report.value.thresholds.largeAA, aaa: report.value.thresholds.largeAAA, aaLabel: 'AA >= 3:1', aaaLabel: 'AAA >= 4.5:1' },
])

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
function currentConfig(): ContrastConfig {
  return { backdrop: backdrop.value, text: textHex.value, background: backgroundHex.value, active: active.value }
}
function reportPayload(): Record<string, unknown> {
  const value = report.value
  return {
    tool: 'color-picker-contrast',
    backdrop: value.backdrop,
    text: value.text,
    background: value.background,
    ratio: Number(value.ratio.toFixed(4)),
    thresholds: value.thresholds,
  }
}
function applyConfig(input: unknown): { config: Record<string, unknown>; warnings: Array<{ field: string; reason: string }> } {
  const next = normalizeContrastConfig(input, currentConfig())
  const patch = input as Record<string, unknown>
  const valid = (field: string) => !next.warnings.some((warning) => warning.field === field)
  if (patch.backdrop !== undefined && valid('backdrop')) backdrop.value = next.config.backdrop
  if (patch.text !== undefined && valid('text')) {
    const color = hexToRgba(next.config.text)
    if (color) textRaw.value = color
  }
  if (patch.background !== undefined && valid('background')) {
    const color = hexToRgba(next.config.background)
    if (color) backgroundRaw.value = color
  }
  if (patch.active !== undefined && valid('active')) active.value = next.config.active
  return { config: { ...currentConfig() }, warnings: next.warnings }
}

function revokeSource(): void {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = null
  source.value = null
}
function resetColors(): void {
  textRaw.value = { r: 0, g: 0, b: 0, a: 255 }
  backgroundRaw.value = { r: 255, g: 255, b: 255, a: 255 }
  active.value = 'text'
}
function clearFiles(): void {
  pickToken += 1
  entries.value = []
  revokeSource()
  resetColors()
  backdrop.value = DEFAULT_CONTRAST_CONFIG.backdrop
  lastError.value = null
}
async function onPick(files: File[]): Promise<void> {
  if (files.length === 0) return
  clearFiles()
  const token = ++pickToken
  idSequence += 1
  entries.value = [{ id: `contrast-${idSequence}`, file: files[0] }]
  try {
    if (files[0].size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('CONTRAST-1004', `${files[0].name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const decoded = await decodeFileToRgba(files[0])
    if (token !== pickToken) return
    source.value = { data: decoded.data, width: decoded.width, height: decoded.height }
    sourceUrl.value = URL.createObjectURL(files[0])
    resetColors()
    lastError.value = null
  } catch (error) {
    if (token !== pickToken) return
    const mapped = asToolkitError(error, 'contrast')
    entries.value = []
    lastError.value = { code: mapped.code, message: mapped.message }
  }
}
function onImageClick(event: MouseEvent): void {
  const image = event.currentTarget as HTMLImageElement
  const current = source.value
  if (!current) return
  const rect = image.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const x = Math.min(current.width - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * current.width)))
  const y = Math.min(current.height - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * current.height)))
  const pixel = samplePixel(current.data, current.width, current.height, x, y)
  if (active.value === 'text') {
    textRaw.value = pixel
  } else {
    backgroundRaw.value = pixel
  }
  lastError.value = null
}
function copyValue(value: string): void {
  void navigator.clipboard.writeText(value).catch(() => undefined)
}

function installApi(): void {
  const host: ToolkitAutomationHost = {
    tool: 'color-picker-contrast',
    prefix: 'CONTRAST',
    configureSchema,
    getCapabilities: () => ({
      apiVersion: '1.0',
      tool: 'color-picker-contrast',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['text/plain'] },
      sampling: 'click',
      thresholds: CONTRAST_THRESHOLDS,
      files: listFiles(),
      can: { sample: Boolean(source.value) },
    }),
    getConfig: () => ({ ...currentConfig() }),
    applyConfig,
    listFiles,
    inspect: () => reportPayload(),
    getJob: (id) => (id === undefined || id === job?.jobId ? job ?? undefined : undefined),
    startJob: async () => {
      jobSequence += 1
      const jobId = `contrast-${Date.now().toString(36)}-${jobSequence}`
      job = { jobId, status: 'succeeded', total: 1, completed: 1, failed: 0, percent: 100, error: null, results: [reportPayload()], failures: [] }
      return { jobId }
    },
    cancelJob: () => false,
    lastError: () => (lastError.value ? { ...lastError.value } : null),
  }
  installedApi = installToolkitApi(window, host, 'memejpgColorPickerContrast')
}

onMounted(installApi)
onBeforeUnmount(() => {
  pickToken += 1
  installedApi?.dispose()
  revokeSource()
})
</script>
