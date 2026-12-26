<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.colorReplace.name" description-key="tools.colorReplace.description" automation-test-id="replace-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="replace"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('replace.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-row">
            <div class="tk-field" style="margin: 0">
              <label for="replace-target-input">{{ $t('replace.target') }}</label>
              <input id="replace-target-input" v-model="config.target" type="color" class="tk-color" data-testid="replace-target" />
            </div>
            <div class="tk-field" style="margin: 0">
              <label for="replace-replacement-input">{{ $t('replace.replacement') }}</label>
              <input id="replace-replacement-input" v-model="config.replacement" type="color" class="tk-color" data-testid="replace-replacement" />
            </div>
          </div>
          <div class="tk-field" style="margin-top: 12px">
            <label for="replace-tolerance-range">{{ $t('replace.tolerance', { value: config.tolerance }) }}</label>
            <input id="replace-tolerance-range" v-model.number="config.tolerance" type="range" min="0" max="100" step="1" data-testid="replace-tolerance" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="replace-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="replace-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="replace-preview" />

        <ToolkitStatusCard prefix="replace" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="replace-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="replace-result">{{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0 0 8px" data-testid="replace-summary">
              {{ $t('replace.resultSummary', { count: selectedResult.replaced, total: selectedResult.total }) }}
            </p>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('replace.empty') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgColorReplace" slug="color-replace" tool="color-replace" test-id-prefix="replace" />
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
import { DEFAULT_REPLACE_CONFIG, normalizeReplaceConfig, type ReplaceConfig } from '../../image-toolkit/core/replace'
import {
  formatBytes,
  isSupportedRasterFile,
  MAX_TOOLKIT_EDGE,
  MAX_TOOLKIT_FILE_BYTES,
  MAX_TOOLKIT_PIXELS,
} from '../../image-toolkit/browser/image-io'
import { processReplaceFile, type ReplaceProcessedResult } from '../../image-toolkit/browser/replace-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface ReplaceEntry { id: string; file: File }

const config = ref<ReplaceConfig>({ ...DEFAULT_REPLACE_CONFIG })
const entries = shallowRef<ReplaceEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<ReplaceEntry, ReplaceProcessedResult, ReplaceConfig>({
    tool: 'color-replace',
    prefix: 'REPLACE',
    jobPrefix: 'replace',
    zipPrefix: 'memejpg-color-replace',
    entries,
    config,
    normalizeConfig: normalizeReplaceConfig,
    processFile: (entry, jobConfig, usedNames) => processReplaceFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      target: result.target,
      replacement: result.replacement,
      tolerance: result.tolerance,
      replacedPixels: result.replaced,
      totalPixels: result.total,
      width: result.width,
      height: result.height,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'color-replace',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      metric: 'euclidean-srgb',
      toleranceRange: [0, 100],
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
  entries.value = [{ id: `replace-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
</script>
