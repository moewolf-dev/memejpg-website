<template>
  <main class="toolkit-page">
    <header class="toolkit-head">
      <h1>{{ $t('tools.nineGridSlice.name') }}</h1>
      <p class="tk-muted">{{ $t('tools.nineGridSlice.description') }}</p>
      <button type="button" class="tk-btn tk-btn-tonal" data-testid="slice-automation-open" @click="showApi = true">
        {{ $t('imageToolkit.automationOpen') }}
      </button>
    </header>

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-dropzone" data-testid="slice-drop-zone">
            <p class="tk-muted">{{ $t('imageToolkit.inputHint') }}</p>
            <div class="tk-row" style="justify-content: center">
              <button type="button" class="tk-btn tk-btn-primary" @click="fileInput?.click()">{{ $t('imageToolkit.choose') }}</button>
              <button v-if="entries.length" type="button" class="tk-btn tk-btn-text" :disabled="isRunning" data-testid="slice-clear-files" @click="clearFiles">
                {{ $t('imageToolkit.clear') }}
              </button>
            </div>
          </div>
          <input
            ref="fileInput"
            class="d-none"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
            data-testid="slice-file-input"
            :aria-label="$t('imageToolkit.choose')"
            @change="onPick"
          />
          <p v-if="entries.length" class="tk-muted" style="margin: 8px 0 0" data-testid="slice-file-count">
            {{ $t('imageToolkit.count', { count: entries.length }) }}
          </p>
          <p v-if="lastAdd?.rejected" class="tk-error" style="margin-top: 8px">{{ $t('imageToolkit.error.unsupported') }}</p>
          <div v-if="entries.length" class="tk-file-list" role="group">
            <div v-for="entry in entries" :key="entry.id" class="tk-file-row" style="cursor: default" :data-testid="`slice-file-${entry.id}`">
              <span class="tk-name">{{ entry.file.name }}</span>
              <span class="tk-muted">{{ formatBytes(entry.file.size) }}</span>
              <button
                type="button"
                class="tk-btn tk-btn-xs"
                :disabled="isRunning"
                :aria-label="$t('imageToolkit.remove', { name: entry.file.name })"
                @click="removeFile"
              >
                ×
              </button>
            </div>
          </div>
          <p class="tk-muted" style="margin: 10px 0 0">{{ $t('features.privacy.description') }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-field">
            <span class="tk-label">{{ $t('slice.fit') }}</span>
            <div class="tk-segment" role="group">
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.fit === 'cover' }"
                :aria-pressed="config.fit === 'cover'"
                data-testid="slice-fit-cover"
                @click="config.fit = 'cover'"
              >
                {{ $t('slice.cover') }}
              </button>
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.fit === 'contain' }"
                :aria-pressed="config.fit === 'contain'"
                data-testid="slice-fit-contain"
                @click="config.fit = 'contain'"
              >
                {{ $t('slice.contain') }}
              </button>
            </div>
          </div>
          <div class="tk-field">
            <span class="tk-label">{{ $t('slice.format') }}</span>
            <div class="tk-segment" role="group">
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.format === 'png' }"
                :aria-pressed="config.format === 'png'"
                data-testid="slice-format-png"
                @click="config.format = 'png'"
              >
                {{ 'PNG' }}
              </button>
              <button
                type="button"
                class="tk-seg"
                :class="{ active: config.format === 'jpeg' }"
                :aria-pressed="config.format === 'jpeg'"
                data-testid="slice-format-jpeg"
                @click="config.format = 'jpeg'"
              >
                {{ 'JPEG' }}
              </button>
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="slice-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="slice-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <section class="tk-card">
          <div v-if="previewUrl" class="tk-preview">
            <img :src="previewUrl" alt="" data-testid="slice-preview" />
          </div>
          <p v-else class="tk-muted" style="margin: 0">{{ '—' }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-row" aria-live="polite" style="margin-bottom: 10px" data-testid="slice-status">
            <span v-if="status !== 'idle'" class="tk-chip" :class="statusClass">{{ statusLabel }}</span>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="slice-download-zip" @click="downloadSliceZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </div>
          <div v-if="lastError" class="tk-error" data-testid="slice-error">
            <strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}
          </div>
          <template v-if="selectedResult">
            <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700" data-testid="slice-result">
              {{ $t('slice.summary', { count: selectedResult.tiles.length, width: selectedResult.width, height: selectedResult.height }) }}
            </p>
            <div style="max-height: 230px; overflow-y: auto" data-testid="slice-tiles">
              <div v-for="(tile, index) in selectedResult.tiles" :key="tile.name" class="tk-result-row">
                <span class="tk-name">{{ tile.name }}</span>
                <span class="tk-muted">{{ formatBytes(tile.bytes) }}</span>
                <button
                  type="button"
                  class="tk-btn tk-btn-xs"
                  :aria-label="$t('nav.download')"
                  :data-testid="`slice-download-${index}`"
                  @click="downloadTile(tile)"
                >
                  ↓
                </button>
              </div>
            </div>
          </template>
          <div v-if="failures.length" style="margin-top: 10px" data-testid="slice-failures">
            <div v-for="failure in failures" :key="failure.id" class="tk-failure">
              <strong>{{ failure.name }}</strong> — {{ $t(errorMessageKey(failure.code)) }}
            </div>
          </div>
        </section>
      </div>
    </div>

    <ToolkitAutomationDialog
      v-model="showApi"
      namespace="memejpgNineGridSlicer"
      slug="nine-grid-slice"
      tool="nine-grid-slice"
      test-id-prefix="slice"
    />
  </main>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import { errorMessageKey } from '../../image-toolkit/core/errors'
import { datedName, downloadBlob, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import {
  DEFAULT_SLICE_CONFIG,
  normalizeSliceConfig,
  processSliceFile,
  type SliceProcessedResult,
  type SliceTile,
} from '../../image-toolkit/browser/slice-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface SliceEntry { id: string; file: File }

const { t } = useI18n()
const config = ref({ ...DEFAULT_SLICE_CONFIG })
const fileInput = ref<HTMLInputElement | null>(null)
const entries = shallowRef<SliceEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { failures, selectedResult, status, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<SliceEntry, SliceProcessedResult, typeof config.value>({
    tool: 'nine-grid-slice',
    prefix: 'SLICE',
    jobPrefix: 'slice',
    zipPrefix: 'memejpg-nine-grid-slice',
    entries,
    config,
    normalizeConfig: normalizeSliceConfig,
    processFile: (entry, jobConfig, usedNames) => processSliceFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      width: result.width,
      height: result.height,
      tileCount: result.tiles.length,
      tiles: result.tiles.map((tile) => ({ name: tile.name, width: tile.width, height: tile.height, bytes: tile.bytes })),
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'nine-grid-slice',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png', 'image/jpeg', 'application/zip'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      fits: ['cover', 'contain'],
      formats: ['png', 'jpeg'],
    }),
  })

const statusLabel = computed(() => status.value === 'idle' ? '' : t(`imageToolkit.status.${status.value === 'succeeded' ? 'done' : status.value}`))
const statusClass = computed(() => (status.value === 'failed' ? 'warn' : status.value === 'succeeded' ? 'ok' : status.value === 'running' ? 'primary' : ''))

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  lastAdd.value = null
  if (!files.length) return
  clearFiles()
  if (!isSupportedRasterFile(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `slice-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}

function removeFile(): void {
  if (!isRunning.value) entries.value = []
}

function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearResults()
}

function downloadSliceZip(): void {
  const result = selectedResult.value
  if (result) downloadBlob(result.archive, result.name || datedName('memejpg-nine-grid', 'zip'))
}

function downloadTile(tile: SliceTile): void {
  downloadBlob(tile.blob, tile.name)
}
</script>
