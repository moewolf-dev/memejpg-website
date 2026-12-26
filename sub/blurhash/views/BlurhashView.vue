<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.blurhash.name" description-key="tools.blurhash.description" automation-test-id="blurhash-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="blurhash"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        />

        <section class="tk-card">
          <div class="tk-field">
            <label for="blurhash-x">{{ $t('blurhash.x') }}</label>
            <input id="blurhash-x" v-model.number="config.componentX" class="tk-input" type="number" min="1" max="9" step="1" data-testid="blurhash-x" />
          </div>
          <div class="tk-field">
            <label for="blurhash-y">{{ $t('blurhash.y') }}</label>
            <input id="blurhash-y" v-model.number="config.componentY" class="tk-input" type="number" min="1" max="9" step="1" data-testid="blurhash-y" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="blurhash-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="blurhash-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="blurhash-preview" :empty="$t('blurhash.empty')" />

        <ToolkitStatusCard prefix="blurhash" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="blurhash-download-txt" @click="downloadHash">
              {{ $t('blurhash.download') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="blurhash-result">
              {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <pre class="palette-code tk-mono" data-testid="blurhash-value">{{ selectedResult.blurhash }}</pre>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgBlurhash" slug="blurhash" tool="blurhash" test-id-prefix="blurhash" />
  </main>
</template>

<script setup lang="ts">
import { ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { downloadBlob, formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import {
  DEFAULT_BLURHASH_CONFIG,
  normalizeBlurhashConfig,
  processBlurhashFile,
  type BlurhashProcessedResult,
} from '../../image-toolkit/browser/blurhash-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface BlurhashEntry { id: string; file: File }

const config = ref({ ...DEFAULT_BLURHASH_CONFIG })
const entries = shallowRef<BlurhashEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<BlurhashEntry, BlurhashProcessedResult, typeof config.value>({
    tool: 'blurhash',
    prefix: 'BLUR',
    jobPrefix: 'blurhash',
    zipPrefix: 'memejpg-blurhash',
    entries,
    config,
    normalizeConfig: normalizeBlurhashConfig,
    processFile: (entry, jobConfig, usedNames) => processBlurhashFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      blurhash: result.blurhash,
      componentX: result.componentX,
      componentY: result.componentY,
      previewWidth: result.previewWidth,
      previewHeight: result.previewHeight,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'blurhash',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['text/plain', 'image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      components: { min: 1, max: 9 },
    }),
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
  entries.value = [{ id: `blurhash-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
function downloadHash(): void {
  const result = selectedResult.value
  if (result) downloadBlob(result.textBlob, result.name)
}
</script>
