<template>
  <main class="toolkit-page">
    <header class="toolkit-head">
      <h1>{{ $t('tools.paletteCss.name') }}</h1>
      <p class="tk-muted">{{ $t('tools.paletteCss.description') }}</p>
      <button type="button" class="tk-btn tk-btn-tonal" data-testid="palette-automation-open" @click="showApi = true">
        {{ $t('imageToolkit.automationOpen') }}
      </button>
    </header>

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-dropzone" data-testid="palette-drop-zone">
            <p class="tk-muted">{{ $t('imageToolkit.inputHint') }}</p>
            <div class="tk-row" style="justify-content: center">
              <button type="button" class="tk-btn tk-btn-primary" @click="fileInput?.click()">{{ $t('imageToolkit.choose') }}</button>
              <button v-if="entries.length" type="button" class="tk-btn tk-btn-text" :disabled="isRunning" data-testid="palette-clear-files" @click="clearFiles">
                {{ $t('imageToolkit.clear') }}
              </button>
            </div>
          </div>
          <input
            ref="fileInput"
            class="d-none"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
            data-testid="palette-file-input"
            :aria-label="$t('imageToolkit.choose')"
            @change="onPick"
          />
          <p v-if="entries.length" class="tk-muted" style="margin: 8px 0 0" data-testid="palette-file-count">
            {{ $t('imageToolkit.count', { count: entries.length }) }}
          </p>
          <p v-if="lastAdd?.rejected" class="tk-error" style="margin-top: 8px">{{ $t('imageToolkit.error.unsupported') }}</p>
          <div v-if="entries.length" class="tk-file-list" role="group">
            <div v-for="entry in entries" :key="entry.id" class="tk-file-row" style="cursor: default" :data-testid="`palette-file-${entry.id}`">
              <span class="tk-name">{{ entry.file.name }}</span>
              <span class="tk-muted">{{ formatBytes(entry.file.size) }}</span>
              <button type="button" class="tk-btn tk-btn-xs" :disabled="isRunning" :aria-label="$t('imageToolkit.remove', { name: entry.file.name })" @click="clearFiles">
                ×
              </button>
            </div>
          </div>
          <div v-if="sourceUrl" class="tk-preview" style="margin-top: 10px">
            <img :src="sourceUrl" alt="" data-testid="palette-source" />
          </div>
          <p class="tk-muted" style="margin: 10px 0 0">{{ $t('features.privacy.description') }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-field">
            <label for="palette-count-range">{{ $t('palette.count', { count: config.count }) }}</label>
            <input id="palette-count-range" v-model.number="config.count" type="range" min="2" max="10" step="1" data-testid="palette-count" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="palette-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="palette-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-row" aria-live="polite" style="margin-bottom: 10px" data-testid="palette-status">
            <span v-if="status !== 'idle'" class="tk-chip" :class="statusClass">{{ statusLabel }}</span>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="palette-download-css" @click="downloadResult(selectedResult)">
              {{ $t('palette.download') }}
            </button>
          </div>
          <div v-if="isRunning" class="tk-progress"><span :style="{ width: `${percent}%` }"></span></div>
          <div v-if="lastError" class="tk-error" data-testid="palette-error">
            <strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}
          </div>
          <p v-if="!selectedResult" class="tk-muted" style="margin: 0">{{ $t('palette.empty') }}</p>
          <template v-else>
            <div data-testid="palette-swatches">
              <div v-for="(color, index) in selectedResult.colors" :key="`${color.hex}-${index}`" class="tk-result-row" :data-testid="`palette-swatch-${index}`">
                <span class="palette-dot" :style="{ background: color.hex }" />
                <span class="tk-name">{{ color.hex }}</span>
                <span class="tk-muted">{{ color.oklch }}</span>
              </div>
            </div>
            <pre class="palette-code" data-testid="palette-css">{{ selectedResult.css }}</pre>
          </template>
          <div v-if="failures.length" style="margin-top: 10px" data-testid="palette-failures">
            <div v-for="failure in failures" :key="failure.id" class="tk-failure">
              <strong>{{ failure.name }}</strong> — {{ $t(errorMessageKey(failure.code)) }}
            </div>
          </div>
        </section>
      </div>
    </div>

    <ToolkitAutomationDialog
      v-model="showApi"
      namespace="memejpgPaletteCss"
      slug="palette-css"
      tool="palette-css"
      test-id-prefix="palette"
    />
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import { errorMessageKey } from '../../image-toolkit/core/errors'
import {
  formatBytes,
  isSupportedRasterFile,
  MAX_TOOLKIT_EDGE,
  MAX_TOOLKIT_FILE_BYTES,
  MAX_TOOLKIT_PIXELS,
} from '../../image-toolkit/browser/image-io'
import {
  DEFAULT_PALETTE_CONFIG,
  normalizePaletteConfig,
  processPaletteFile,
  type PaletteProcessedResult,
} from '../../image-toolkit/browser/palette-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface PaletteEntry { id: string; file: File }

const { t } = useI18n()
const config = ref({ ...DEFAULT_PALETTE_CONFIG })
const fileInput = ref<HTMLInputElement | null>(null)
const entries = shallowRef<PaletteEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
const sourceUrl = ref('')
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { failures, selectedResult, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<PaletteEntry, PaletteProcessedResult, typeof config.value>({
    tool: 'palette-css',
    prefix: 'PALETTE',
    jobPrefix: 'palette',
    zipPrefix: 'memejpg-palette-css',
    entries,
    config,
    normalizeConfig: normalizePaletteConfig,
    processFile: (entry, jobConfig, usedNames) => processPaletteFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      count: result.colors.length,
      colors: result.colors.map((color) => ({ hex: color.hex, oklch: color.oklch, population: color.population })),
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'palette-css',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['text/css'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
    }),
  })

const statusLabel = computed(() => status.value === 'idle' ? '' : t(`imageToolkit.status.${status.value === 'succeeded' ? 'done' : status.value}`))
const statusClass = computed(() => (status.value === 'failed' ? 'warn' : status.value === 'succeeded' ? 'ok' : status.value === 'running' ? 'primary' : ''))

function releaseSource(): void {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = ''
}

function clearFiles(): void {
  if (isRunning.value) return
  releaseSource()
  entries.value = []
  lastAdd.value = null
  clearResults()
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (isRunning.value || files.length === 0) return
  clearFiles()
  if (!isSupportedRasterFile(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `palette-${idSequence}`, file: files[0] }]
  sourceUrl.value = URL.createObjectURL(files[0])
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}

onBeforeUnmount(releaseSource)
</script>
