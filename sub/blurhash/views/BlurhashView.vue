<template>
  <main class="toolkit-page">
    <header class="toolkit-head">
      <h1>{{ $t('tools.blurhash.name') }}</h1>
      <p class="tk-muted">{{ $t('tools.blurhash.description') }}</p>
      <button type="button" class="tk-btn tk-btn-tonal" data-testid="blurhash-automation-open" @click="showApi = true">
        {{ $t('imageToolkit.automationOpen') }}
      </button>
    </header>

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-dropzone" data-testid="blurhash-drop-zone">
            <p class="tk-muted">{{ $t('imageToolkit.inputHint') }}</p>
            <div class="tk-row" style="justify-content: center">
              <button type="button" class="tk-btn tk-btn-primary" @click="fileInput?.click()">{{ $t('imageToolkit.choose') }}</button>
              <button v-if="entries.length" type="button" class="tk-btn tk-btn-text" :disabled="isRunning" data-testid="blurhash-clear-files" @click="clearFiles">
                {{ $t('imageToolkit.clear') }}
              </button>
            </div>
          </div>
          <input
            ref="fileInput"
            class="d-none"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
            data-testid="blurhash-file-input"
            :aria-label="$t('imageToolkit.choose')"
            @change="onPick"
          />
          <p v-if="entries.length" class="tk-muted" style="margin: 8px 0 0" data-testid="blurhash-file-count">
            {{ $t('imageToolkit.count', { count: entries.length }) }}
          </p>
          <p v-if="lastAdd?.rejected" class="tk-error" style="margin-top: 8px">{{ $t('imageToolkit.error.unsupported') }}</p>
          <div v-if="entries.length" class="tk-file-list" role="group">
            <div v-for="entry in entries" :key="entry.id" class="tk-file-row" style="cursor: default" :data-testid="`blurhash-file-${entry.id}`">
              <span class="tk-name">{{ entry.file.name }}</span>
              <span class="tk-muted">{{ formatBytes(entry.file.size) }}</span>
              <button type="button" class="tk-btn tk-btn-xs" :disabled="isRunning" :aria-label="$t('imageToolkit.remove', { name: entry.file.name })" @click="clearFiles">
                ×
              </button>
            </div>
          </div>
          <p class="tk-muted" style="margin: 10px 0 0">{{ $t('features.privacy.description') }}</p>
        </section>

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
        <section class="tk-card">
          <div v-if="previewUrl" class="tk-preview">
            <img :src="previewUrl" alt="" data-testid="blurhash-preview" />
          </div>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('blurhash.empty') }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-row" aria-live="polite" style="margin-bottom: 10px" data-testid="blurhash-status">
            <span v-if="status !== 'idle'" class="tk-chip" :class="statusClass">{{ statusLabel }}</span>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="blurhash-download-txt" @click="downloadHash">
              {{ $t('blurhash.download') }}
            </button>
          </div>
          <div v-if="isRunning" class="tk-progress"><span :style="{ width: `${percent}%` }"></span></div>
          <div v-if="lastError" class="tk-error" data-testid="blurhash-error">
            <strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}
          </div>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="blurhash-result">
              {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <pre class="palette-code tk-mono" data-testid="blurhash-value">{{ selectedResult.blurhash }}</pre>
          </template>
          <div v-if="failures.length" style="margin-top: 10px" data-testid="blurhash-failures">
            <div v-for="failure in failures" :key="failure.id" class="tk-failure">
              <strong>{{ failure.name }}</strong> — {{ $t(errorMessageKey(failure.code)) }}
            </div>
          </div>
        </section>
      </div>
    </div>

    <ToolkitAutomationDialog
      v-model="showApi"
      namespace="memejpgBlurhash"
      slug="blurhash"
      tool="blurhash"
      test-id-prefix="blurhash"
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
import { downloadBlob, formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import {
  DEFAULT_BLURHASH_CONFIG,
  normalizeBlurhashConfig,
  processBlurhashFile,
  type BlurhashProcessedResult,
} from '../../image-toolkit/browser/blurhash-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface BlurhashEntry { id: string; file: File }

const { t } = useI18n()
const config = ref({ ...DEFAULT_BLURHASH_CONFIG })
const fileInput = ref<HTMLInputElement | null>(null)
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

const statusLabel = computed(() => status.value === 'idle' ? '' : t(`imageToolkit.status.${status.value === 'succeeded' ? 'done' : status.value}`))
const statusClass = computed(() => (status.value === 'failed' ? 'warn' : status.value === 'succeeded' ? 'ok' : status.value === 'running' ? 'primary' : ''))

function clearFiles(): void {
  if (isRunning.value) return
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
  entries.value = [{ id: `blurhash-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}

function downloadHash(): void {
  const result = selectedResult.value
  if (result) downloadBlob(result.textBlob, result.name)
}
</script>
