<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.paletteCss.name" description-key="tools.paletteCss.description" automation-test-id="palette-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="palette"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <div v-if="sourceUrl" class="tk-preview" style="margin-top: 10px">
            <img :src="sourceUrl" alt="" data-testid="palette-source" />
          </div>
        </ToolkitSingleFilePicker>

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
        <ToolkitStatusCard prefix="palette" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="palette-download-css" @click="downloadResult(selectedResult)">
              {{ $t('palette.download') }}
            </button>
          </template>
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
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgPaletteCss" slug="palette-css" tool="palette-css" test-id-prefix="palette" />
  </main>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import {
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

const config = ref({ ...DEFAULT_PALETTE_CONFIG })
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
function onPick(files: File[]): void {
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
