<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.watermark.name" description-key="tools.watermark.description" automation-test-id="watermark-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="watermark"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
          @remove="removeFile"
        >
          <p class="tk-note">{{ $t('watermark.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-field">
            <span class="tk-label">{{ $t('watermark.type') }}</span>
            <div class="tk-segment" role="group">
              <button type="button" class="tk-seg" :class="{ active: config.type === 'text' }" :aria-pressed="config.type === 'text'" data-testid="watermark-type-text" @click="config.type = 'text'">
                {{ $t('watermark.textType') }}
              </button>
              <button type="button" class="tk-seg" :class="{ active: config.type === 'image' }" :aria-pressed="config.type === 'image'" data-testid="watermark-type-image" @click="config.type = 'image'">
                {{ $t('watermark.imageType') }}
              </button>
            </div>
          </div>
          <template v-if="config.type === 'text'">
            <div class="tk-field">
              <label for="watermark-text-input">{{ $t('watermark.text') }}</label>
              <input id="watermark-text-input" v-model="config.text" class="tk-input" type="text" maxlength="200" data-testid="watermark-text" />
            </div>
            <div class="tk-field">
              <label for="watermark-font-size-range">{{ $t('watermark.fontSize', { value: config.fontSize }) }}</label>
              <input id="watermark-font-size-range" v-model.number="config.fontSize" type="range" min="8" max="200" step="1" data-testid="watermark-font-size" />
            </div>
            <div class="tk-field">
              <label for="watermark-color-input">{{ $t('watermark.color') }}</label>
              <input id="watermark-color-input" v-model="config.color" type="color" class="tk-color" data-testid="watermark-color" />
            </div>
          </template>
          <template v-else>
            <div class="tk-field">
              <label for="watermark-logo-input">{{ $t('watermark.logo') }}</label>
              <input id="watermark-logo-input" class="tk-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" data-testid="watermark-logo-input" @change="onLogoPick" />
              <p v-if="watermarkFile" class="tk-muted tk-i53"  data-testid="watermark-logo-name">{{ watermarkFile.name }}</p>
              <p v-if="logoRejected" class="tk-error tk-i54" >{{ $t('imageToolkit.error.unsupported') }}</p>
            </div>
            <div class="tk-field">
              <label for="watermark-scale-range">{{ $t('watermark.scale', { value: config.scale }) }}</label>
              <input id="watermark-scale-range" v-model.number="config.scale" type="range" min="5" max="200" step="1" data-testid="watermark-scale" />
            </div>
          </template>
          <div class="tk-field">
            <label for="watermark-opacity-range">{{ $t('watermark.opacity', { value: config.opacity }) }}</label>
            <input id="watermark-opacity-range" v-model.number="config.opacity" type="range" min="0" max="100" step="1" data-testid="watermark-opacity" />
          </div>
          <div class="tk-field">
            <label for="watermark-rotation-range">{{ $t('watermark.rotation', { value: config.rotation }) }}</label>
            <input id="watermark-rotation-range" v-model.number="config.rotation" type="range" min="-180" max="180" step="1" data-testid="watermark-rotation" />
          </div>
          <div class="tk-row tk-field">
            <div>
              <label for="watermark-position-select">{{ $t('watermark.position') }}</label>
              <select id="watermark-position-select" v-model="config.position" data-testid="watermark-position">
                <option v-for="pos in POSITIONS" :key="pos.value" :value="pos.value">{{ $t(pos.labelKey) }}</option>
              </select>
            </div>
            <label class="tk-check tk-i55" >
              <input v-model="config.tile" type="checkbox" data-testid="watermark-tile" />
              <span>{{ $t('watermark.tile') }}</span>
            </label>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="watermark-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="watermark-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="watermark-preview" />

        <ToolkitStatusCard prefix="watermark" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span v-if="total > 0" class="tk-muted">{{ $t('imageToolkit.progress', { completed, total }) }}</span>
            <span class="tk-i2"></span>
            <button v-if="results.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="watermark-download-zip" @click="downloadZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </template>
          <p v-if="!results.length" class="tk-muted tk-i7" >{{ $t('watermark.empty') }}</p>
          <template v-else>
            <div v-for="(result, index) in results" :key="result.id" class="tk-result-row" :data-testid="`watermark-result-${index}`">
              <button type="button" class="tk-result-select" :class="{ selected: selectedResultId === result.id }" @click="selectedResultId = result.id">
                <span class="tk-name">{{ result.name }}</span>
                <span class="tk-muted">{{ formatBytes(result.bytes) }}</span>
              </button>
              <button type="button" class="tk-btn tk-btn-xs" :aria-label="$t('nav.download')" :data-testid="`watermark-download-${index}`" @click="downloadResult(result)">
                ↓
              </button>
            </div>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgWatermark" slug="watermark" tool="watermark" test-id-prefix="watermark" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/watermark'

mergeToolkitCatalog(TOOLKIT_COPY)
import { ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_WATERMARK_CONFIG, normalizeWatermarkConfig, WATERMARK_POSITIONS, type WatermarkConfig, type WatermarkPosition } from '../../image-toolkit/core/watermark'
import { formatBytes, isSupportedRasterFile, MAX_TOOLKIT_FILE_BYTES } from '../../image-toolkit/browser/image-io'
import { MAX_WATERMARK_IMAGE_BYTES, processWatermarkFile, type WatermarkProcessedResult } from '../../image-toolkit/browser/watermark-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/watermark'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface WatermarkEntry { id: string; file: File }
const MAX_WATERMARK_FILES = 20
const POSITIONS: Array<{ value: WatermarkPosition; labelKey: string }> = [
  { value: 'top-left', labelKey: 'watermark.posTopLeft' },
  { value: 'top-right', labelKey: 'watermark.posTopRight' },
  { value: 'bottom-left', labelKey: 'watermark.posBottomLeft' },
  { value: 'bottom-right', labelKey: 'watermark.posBottomRight' },
  { value: 'center', labelKey: 'watermark.posCenter' },
]

const config = ref<WatermarkConfig>({ ...DEFAULT_WATERMARK_CONFIG })
const entries = shallowRef<WatermarkEntry[]>([])
const watermarkFile = ref<File | null>(null)
const logoRejected = ref(false)
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { results, failures, selectedResultId, status, total, completed, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult, downloadZip } =
  useBatchWorkbench<WatermarkEntry, WatermarkProcessedResult, WatermarkConfig>({
    tool: 'watermark',
    prefix: 'WATERMARK',
    jobPrefix: 'watermark',
    zipPrefix: 'memejpg-watermark',
    entries,
    config,
    normalizeConfig: normalizeWatermarkConfig,
    processFile: (entry, jobConfig, usedNames) => processWatermarkFile(entry.file, jobConfig, { id: entry.id, usedNames, watermarkImage: watermarkFile.value }),
    resultMeta: (result) => ({
      type: result.config.type,
      opacity: result.config.opacity,
      rotation: result.config.rotation,
      position: result.config.position,
      tile: result.config.tile,
      scale: result.config.scale,
      fontSize: result.config.fontSize,
      color: result.config.color,
      textLength: result.config.text.length,
      width: result.width,
      height: result.height,
      placements: result.placements,
    }),
    listFiles,
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'watermark',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: MAX_WATERMARK_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png', 'application/zip'] },
      positions: WATERMARK_POSITIONS,
      maxTextLength: 200,
      maxWatermarkImageBytes: MAX_WATERMARK_IMAGE_BYTES,
      watermarkFile: watermarkFile.value ? { name: watermarkFile.value.name, size: watermarkFile.value.size, type: watermarkFile.value.type } : null,
    }),
  })

function addFiles(incoming: File[]): void {
  const next = [...entries.value]
  const existing = new Set(next.map((entry) => `${entry.file.name}:${entry.file.size}:${entry.file.lastModified}`))
  let rejected = 0
  for (const file of incoming) {
    const key = `${file.name}:${file.size}:${file.lastModified}`
    if (existing.has(key)) continue
    if (!isSupportedRasterFile(file) || next.length >= MAX_WATERMARK_FILES) {
      rejected += 1
      continue
    }
    idSequence += 1
    next.push({ id: `watermark-${idSequence}`, file })
    existing.add(key)
  }
  entries.value = next
  lastAdd.value = { rejected }
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  addFiles(files)
}
function removeFile(id: string): void {
  if (isRunning.value) return
  entries.value = entries.value.filter((entry) => entry.id !== id)
  clearResults()
}
function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearResults()
}
function onLogoPick(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  input.value = ''
  if (!file) return
  if (!isSupportedRasterFile(file) || file.size > MAX_WATERMARK_IMAGE_BYTES) {
    logoRejected.value = true
    return
  }
  logoRejected.value = false
  watermarkFile.value = file
  config.value.type = 'image'
  clearResults()
}
</script>
