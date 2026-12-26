<template>
  <main class="toolkit-page">
    <header class="toolkit-head">
      <h1>{{ $t('tools.colorblindSim.name') }}</h1>
      <p class="tk-muted">{{ $t('tools.colorblindSim.description') }}</p>
      <button type="button" class="tk-btn tk-btn-tonal" data-testid="color-automation-open" @click="showApi = true">
        {{ $t('imageToolkit.automationOpen') }}
      </button>
    </header>

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-dropzone" data-testid="color-drop-zone">
            <p class="tk-muted">{{ $t('imageToolkit.inputHint') }}</p>
            <div class="tk-row" style="justify-content: center">
              <button type="button" class="tk-btn tk-btn-primary" @click="fileInput?.click()">{{ $t('imageToolkit.choose') }}</button>
              <button v-if="entries.length" type="button" class="tk-btn tk-btn-text" :disabled="isRunning" data-testid="color-clear-files" @click="clearFiles">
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
            data-testid="color-file-input"
            :aria-label="$t('imageToolkit.choose')"
            @change="onPick"
          />
          <p v-if="entries.length" class="tk-muted" style="margin: 8px 0 0" data-testid="color-file-count">
            {{ $t('imageToolkit.count', { count: entries.length }) }}
          </p>
          <p v-if="lastAdd?.rejected" class="tk-error" style="margin-top: 8px">{{ $t('imageToolkit.error.unsupported') }}</p>
          <div v-if="entries.length" class="tk-file-list" role="group">
            <div v-for="entry in entries" :key="entry.id" class="tk-file-row" style="cursor: default" :data-testid="`color-file-${entry.id}`">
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
          <p class="tk-muted" style="margin: 10px 0 0">{{ $t('features.privacy.description') }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-field">
            <label for="color-type-select">{{ $t('colorblind.type') }}</label>
            <select id="color-type-select" v-model="config.type" data-testid="color-type">
              <option v-for="type in COLORBLIND_TYPES" :key="type" :value="type">{{ $t(`colorblind.${type}`) }}</option>
            </select>
          </div>
          <label class="tk-check" data-testid="color-anomalize">
            <input v-model="config.anomalize" type="checkbox" />
            <span>{{ $t('colorblind.anomalize') }}</span>
          </label>
          <p class="tk-muted" style="margin: 0 0 12px">{{ $t('colorblind.notice') }}</p>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="color-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="color-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <section class="tk-card">
          <div v-if="previewUrl" class="tk-preview">
            <img :src="previewUrl" alt="" data-testid="color-preview" />
          </div>
          <p v-else class="tk-muted" style="margin: 0">{{ '—' }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-row" aria-live="polite" style="margin-bottom: 10px" data-testid="color-status">
            <span v-if="status !== 'idle'" class="tk-chip" :class="statusClass">{{ statusLabel }}</span>
            <span v-if="total > 0" class="tk-muted">{{ $t('imageToolkit.progress', { completed, total }) }}</span>
            <span style="flex: 1"></span>
            <button v-if="results.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="color-download-zip" @click="downloadZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </div>
          <div v-if="isRunning" class="tk-progress"><span :style="{ width: `${percent}%` }"></span></div>
          <div v-if="lastError" class="tk-error" data-testid="color-error">
            <strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}
          </div>
          <template v-if="results.length">
            <div v-for="(result, index) in results" :key="result.id" class="tk-result-row" :data-testid="`color-result-${index}`">
              <button
                type="button"
                class="tk-result-select"
                :class="{ selected: selectedResultId === result.id }"
                @click="selectedResultId = result.id"
              >
                <span class="tk-name">{{ result.name }}</span>
                <span class="tk-muted">{{ formatBytes(result.bytes) }}</span>
              </button>
              <button
                type="button"
                class="tk-btn tk-btn-xs"
                :aria-label="$t('nav.download')"
                :data-testid="`color-download-${index}`"
                @click="downloadResult(result)"
              >
                ↓
              </button>
            </div>
          </template>
          <div v-if="failures.length" style="margin-top: 10px" data-testid="color-failures">
            <div v-for="failure in failures" :key="failure.id" class="tk-failure">
              <strong>{{ failure.name }}</strong> — {{ $t(errorMessageKey(failure.code)) }}
            </div>
          </div>
        </section>
      </div>
    </div>

    <ToolkitAutomationDialog
      v-model="showApi"
      namespace="memejpgColorblindSim"
      slug="colorblind-sim"
      tool="colorblind-sim"
      test-id-prefix="color"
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
import { isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILES, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import {
  COLORBLIND_TYPES,
  DEFAULT_COLORBLIND_CONFIG,
  normalizeColorblindConfig,
  processColorblindFile,
  type ColorblindProcessedResult,
} from '../../image-toolkit/browser/colorblind-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface ColorEntry { id: string; file: File }

const { t } = useI18n()
const config = ref({ ...DEFAULT_COLORBLIND_CONFIG })
const fileInput = ref<HTMLInputElement | null>(null)
const entries = shallowRef<ColorEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { results, failures, selectedResultId, status, total, completed, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult, downloadZip } =
  useBatchWorkbench<ColorEntry, ColorblindProcessedResult, typeof config.value>({
    tool: 'colorblind-sim',
    prefix: 'COLOR',
    jobPrefix: 'color',
    zipPrefix: 'memejpg-colorblind-sim',
    entries,
    config,
    normalizeConfig: normalizeColorblindConfig,
    processFile: (entry, jobConfig, usedNames) => processColorblindFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({ width: result.width, height: result.height, type: result.type, anomalize: result.anomalize }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'colorblind-sim',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: MAX_TOOLKIT_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      types: COLORBLIND_TYPES,
      anomalize: true,
    }),
  })

const statusLabel = computed(() => status.value === 'idle' ? '' : t(`imageToolkit.status.${status.value === 'succeeded' ? 'done' : status.value}`))
const statusClass = computed(() => (status.value === 'failed' ? 'warn' : status.value === 'succeeded' ? 'ok' : status.value === 'running' ? 'primary' : ''))

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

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
    next.push({ id: `color-${idSequence}`, file })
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
