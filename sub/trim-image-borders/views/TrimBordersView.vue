<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.trimBorders.name" description-key="tools.trimBorders.description" automation-test-id="trim-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-dropzone">
            <p class="tk-muted">{{ $t('imageToolkit.inputHint') }}</p>
            <div class="tk-row tk-i15" >
              <button type="button" class="tk-btn tk-btn-primary" @click="fileInput?.click()">{{ $t('imageToolkit.choose') }}</button>
              <button v-if="entries.length" type="button" class="tk-btn tk-btn-text" :disabled="isRunning" data-testid="trim-clear-files" @click="clearFiles">
                {{ $t('imageToolkit.clear') }}
              </button>
            </div>
          </div>
          <input
            ref="fileInput"
            class="d-none"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
            data-testid="trim-file-input"
            :aria-label="$t('imageToolkit.choose')"
            @change="onPick"
          />
          <p v-if="entries.length" class="tk-muted tk-i8"  data-testid="trim-file-count">
            {{ $t('imageToolkit.count', { count: entries.length }) }}
          </p>
          <p v-if="lastAdd?.rejected" class="tk-error tk-i16" >{{ $t('imageToolkit.error.unsupported') }}</p>
          <div v-if="entries.length" class="tk-file-list" role="group">
            <div v-for="entry in entries" :key="entry.id" class="tk-file-row tk-i17"  :data-testid="`trim-file-${entry.id}`">
              <span class="tk-name">{{ entry.file.name }}</span>
              <span class="tk-muted">{{ formatBytes(entry.file.size) }}</span>
              <button
                type="button"
                class="tk-btn tk-btn-xs"
                :disabled="isRunning"
                :aria-label="$t('imageToolkit.remove', { name: entry.file.name })"
                @click="removeFile(entry.id)"
              >
                ×
              </button>
            </div>
          </div>
          <p class="tk-muted tk-i18" >{{ $t('features.privacy.description') }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-segment tk-i51" role="group" >
            <button
              type="button"
              class="tk-seg"
              :class="{ active: config.mode === 'transparent' }"
              :aria-pressed="config.mode === 'transparent'"
              data-testid="trim-mode-transparent"
              @click="config.mode = 'transparent'"
            >
              {{ $t('trimBorders.modeTransparent') }}
            </button>
            <button
              type="button"
              class="tk-seg"
              :class="{ active: config.mode === 'color' }"
              :aria-pressed="config.mode === 'color'"
              data-testid="trim-mode-color"
              @click="config.mode = 'color'"
            >
              {{ $t('trimBorders.modeColor') }}
            </button>
          </div>
          <div class="tk-field">
            <label for="trim-tolerance-range" data-testid="trim-tolerance-label">{{ $t('trimBorders.tolerance', { value: config.tolerance }) }}</label>
            <input id="trim-tolerance-range" v-model.number="config.tolerance" type="range" min="0" max="255" step="1" data-testid="trim-tolerance" />
          </div>
          <div class="tk-segment tk-i51" role="group" >
            <button
              type="button"
              class="tk-seg"
              :class="{ active: config.format === 'auto' }"
              :aria-pressed="config.format === 'auto'"
              data-testid="trim-format-auto"
              @click="config.format = 'auto'"
            >
              {{ $t('trimBorders.formatAuto') }}
            </button>
            <button
              type="button"
              class="tk-seg"
              :class="{ active: config.format === 'png' }"
              :aria-pressed="config.format === 'png'"
              data-testid="trim-format-png"
              @click="config.format = 'png'"
            >
              {{ 'PNG' }}
            </button>
            <button
              type="button"
              class="tk-seg"
              :class="{ active: config.format === 'jpeg' }"
              :aria-pressed="config.format === 'jpeg'"
              data-testid="trim-format-jpeg"
              @click="config.format = 'jpeg'"
            >
              {{ 'JPEG' }}
            </button>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="trim-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="trim-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="trim-preview" />

        <ToolkitStatusCard prefix="trim" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span v-if="total > 0" class="tk-muted">{{ $t('imageToolkit.progress', { completed, total }) }}</span>
            <span class="tk-i2"></span>
            <button v-if="results.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="trim-download-zip" @click="downloadZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </template>
          <template v-if="results.length">
            <div v-for="(result, index) in results" :key="result.id" class="tk-result-row" :data-testid="`trim-result-${index}`">
              <button type="button" class="tk-result-select" :class="{ selected: selectedResultId === result.id }" @click="selectedResultId = result.id">
                <span class="tk-name">{{ result.name }}</span>
                <span class="tk-muted">{{ formatBytes(result.bytes) }}</span>
              </button>
              <button
                type="button"
                class="tk-btn tk-btn-xs"
                :aria-label="$t('nav.download')"
                :data-testid="`trim-download-${index}`"
                @click="downloadResult(result)"
              >
                ↓
              </button>
            </div>
            <div v-if="selectedResult"  data-testid="trim-result-detail" class="tk-i25">
              <p class="tk-i52">
                {{ $t('trimBorders.trimmed', { width: selectedResult.width, height: selectedResult.height }) }}
              </p>
            </div>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog
      v-model="showApi"
      namespace="memejpgBorderTrimmer"
      slug="trim-image-borders"
      tool="trim-image-borders"
      test-id-prefix="trim"
    />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/trim-image-borders'

mergeToolkitCatalog(TOOLKIT_COPY)
import { ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_TRIM_CONFIG, normalizeTrimConfig, type TrimConfig } from '../../image-toolkit/core/trim'
import { formatBytes, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILES, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS, isSupportedRasterFile } from '../../image-toolkit/browser/image-io'
import { processTrimFile, type TrimProcessedFile } from '../../image-toolkit/browser/trim-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/trim-image-borders'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface TrimEntry { id: string; file: File }

const config = ref<TrimConfig>({ ...DEFAULT_TRIM_CONFIG })
const fileInput = ref<HTMLInputElement | null>(null)
const entries = shallowRef<TrimEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { results, failures, selectedResultId, selectedResult, status, total, completed, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult, downloadZip } =
  useBatchWorkbench<TrimEntry, TrimProcessedFile, TrimConfig>({
    tool: 'trim-image-borders',
    prefix: 'TRIM',
    jobPrefix: 'trim',
    zipPrefix: 'memejpg-trim-borders',
    entries,
    config,
    normalizeConfig: normalizeTrimConfig,
    processFile: (entry, jobConfig, usedNames) => processTrimFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      width: result.width,
      height: result.height,
      sourceWidth: result.sourceWidth,
      sourceHeight: result.sourceHeight,
      removed: { ...result.bounds.removed },
    }),
    listFiles,
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'trim-image-borders',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: MAX_TOOLKIT_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png', 'image/jpeg'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      modes: ['transparent', 'color'],
      formats: ['auto', 'png', 'jpeg'],
    }),
  })

function addFiles(incoming: File[]): void {
  const next = [...entries.value]
  const existing = new Set(next.map((entry) => `${entry.file.name}:${entry.file.size}:${entry.file.lastModified}`))
  let rejected = 0
  for (const file of incoming) {
    const key = `${file.name}:${file.size}:${file.lastModified}`
    if (existing.has(key)) continue
    if (!isSupportedRasterFile(file) || next.length >= MAX_TOOLKIT_FILES) {
      rejected += 1
      continue
    }
    idSequence += 1
    next.push({ id: `trim-${idSequence}`, file })
    existing.add(key)
  }
  entries.value = next
  lastAdd.value = { rejected }
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement
  addFiles(Array.from(input.files ?? []))
  input.value = ''
}


function removeFile(id: string): void {
  if (!isRunning.value) entries.value = entries.value.filter((entry) => entry.id !== id)
}

function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearResults()
}
</script>
