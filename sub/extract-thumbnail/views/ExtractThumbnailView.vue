<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.extractThumbnail.name" description-key="tools.extractThumbnail.description" automation-test-id="thumb-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="thumb"
          accept="image/jpeg,.jpg,.jpeg"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('thumb.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="thumb-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="thumb-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard v-if="selectedResult?.found" :url="previewUrl" test-id="thumb-preview" />

        <ToolkitStatusCard prefix="thumb" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="thumb-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <p v-if="!selectedResult" class="tk-muted" style="margin: 0">{{ $t('thumb.empty') }}</p>
          <template v-else-if="selectedResult.found">
            <p style="margin: 0; font-size: 13px; font-weight: 700" data-testid="thumb-result">
              {{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
          </template>
          <div v-else data-testid="thumb-empty">
            <p class="tk-muted" style="margin: 0 0 4px">{{ $t('thumb.none') }}</p>
            <p class="tk-muted" style="margin: 0">{{ $t('thumb.reason') }}: <strong data-testid="thumb-reason">{{ selectedResult.reason }}</strong></p>
            <div v-if="selectedResult.warnings.length" class="tk-error" style="margin-top: 8px" data-testid="thumb-warnings">{{ selectedResult.warnings.join(', ') }}</div>
          </div>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgExtractThumbnail" slug="extract-thumbnail" tool="extract-thumbnail" test-id-prefix="thumb" />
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
import { formatBytes } from '../../image-toolkit/browser/image-io'
import {
  MAX_THUMBNAIL_BYTES,
  MAX_THUMBNAIL_FILE_BYTES,
  processThumbnailFile,
  type ThumbnailProcessedResult,
} from '../../image-toolkit/browser/thumbnail-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface ThumbEntry { id: string; file: File }
type ThumbConfig = Record<string, never>

const config = ref<ThumbConfig>({})
const entries = shallowRef<ThumbEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function normalizeThumbConfig(input: unknown) {
  const warnings = input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input)) ? [{ field: 'config', reason: 'expected-object' }] : []
  return { config: {} as ThumbConfig, warnings }
}
function isThumbInput(file: File): boolean {
  const type = file.type.toLowerCase()
  return type === 'image/jpeg' || /\.jpe?g$/i.test(file.name)
}
function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<ThumbEntry, ThumbnailProcessedResult, ThumbConfig>({
    tool: 'extract-thumbnail',
    prefix: 'THUMB',
    jobPrefix: 'thumb',
    zipPrefix: 'memejpg-extract-thumbnail',
    entries,
    config,
    normalizeConfig: normalizeThumbConfig,
    processFile: (entry, jobConfig, usedNames) => processThumbnailFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      found: result.found,
      reason: result.reason,
      inputFormat: 'jpeg',
      width: result.width,
      height: result.height,
      declaredLength: result.declaredLength,
      availableLength: result.availableLength,
      offset: result.offset,
      warnings: result.warnings,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'extract-thumbnail',
      readOnly: true,
      input: { formats: ['JPEG'], maxFiles: 1, maxFileBytes: MAX_THUMBNAIL_FILE_BYTES, maxThumbnailBytes: MAX_THUMBNAIL_BYTES },
      output: { formats: ['image/jpeg', 'application/json'] },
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
  if (!isThumbInput(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `thumb-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
</script>
