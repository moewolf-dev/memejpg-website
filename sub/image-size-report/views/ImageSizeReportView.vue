<template>
  <main class="toolkit-page">
    <header class="toolkit-head">
      <h1>{{ $t('tools.imageSizeReport.name') }}</h1>
      <p class="tk-muted">{{ $t('tools.imageSizeReport.description') }}</p>
      <button type="button" class="tk-btn tk-btn-tonal" data-testid="size-automation-open" @click="showApi = true">
        {{ $t('imageToolkit.automationOpen') }}
      </button>
    </header>

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-dropzone" data-testid="size-drop-zone">
            <p class="tk-muted">{{ $t('imageToolkit.inputHint') }}</p>
            <div class="tk-row" style="justify-content: center">
              <button type="button" class="tk-btn tk-btn-primary" @click="fileInput?.click()">{{ $t('imageToolkit.choose') }}</button>
              <button v-if="entries.length" type="button" class="tk-btn tk-btn-text" :disabled="isRunning" data-testid="size-clear-files" @click="clearFiles">
                {{ $t('imageToolkit.clear') }}
              </button>
            </div>
          </div>
          <input
            ref="fileInput"
            class="d-none"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/gif,image/webp,image/bmp,.jpg,.jpeg,.png,.gif,.webp,.bmp"
            data-testid="size-file-input"
            :aria-label="$t('imageToolkit.choose')"
            @change="onPick"
          />
          <p v-if="entries.length" class="tk-muted" style="margin: 8px 0 0" data-testid="size-file-count">
            {{ $t('imageToolkit.count', { count: entries.length }) }}
          </p>
          <p v-if="lastAdd?.rejected" class="tk-error" style="margin-top: 8px">{{ $t('imageToolkit.error.unsupported') }}</p>
          <div v-if="entries.length" class="tk-file-list" role="group">
            <div v-for="entry in entries" :key="entry.id" class="tk-file-row" style="cursor: default" :data-testid="`size-file-${entry.id}`">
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
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="size-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="size-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-row" aria-live="polite" style="margin-bottom: 10px" data-testid="size-status">
            <span v-if="status !== 'idle'" class="tk-chip" :class="statusClass">{{ statusLabel }}</span>
            <span v-if="total > 0" class="tk-muted">{{ $t('imageToolkit.progress', { completed, total }) }}</span>
            <span style="flex: 1"></span>
            <button v-if="rows.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="size-export-csv" @click="exportReport('csv')">
              {{ $t('sizeReport.exportCsv') }}
            </button>
            <button v-if="rows.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="size-export-json" @click="exportReport('json')">
              {{ $t('sizeReport.exportJson') }}
            </button>
          </div>
          <div v-if="isRunning" class="tk-progress"><span :style="{ width: `${percent}%` }"></span></div>
          <div v-if="lastError" class="tk-error" data-testid="size-error">
            <strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}
          </div>
          <p v-if="!rows.length" class="tk-muted" style="margin: 0">{{ $t('sizeReport.empty') }}</p>
          <table v-else class="tk-tag-table" data-testid="size-report-table">
            <thead>
              <tr>
                <th scope="col">{{ $t('sizeReport.file') }}</th>
                <th scope="col">{{ $t('sizeReport.format') }}</th>
                <th scope="col">{{ $t('sizeReport.size') }}</th>
                <th scope="col">{{ $t('sizeReport.bytes') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.name + row.bytes" :data-testid="`size-row-${row.name}`">
                <td>
                  {{ row.name }}
                  <span v-if="row.error" class="tk-error" style="display: block; margin: 4px 0 0">{{ $t(errorMessageKey(row.error)) }}</span>
                </td>
                <td>{{ row.format ? row.format.toUpperCase() : '—' }}</td>
                <td>{{ row.width ? `${row.width} × ${row.height}` : '—' }}</td>
                <td>{{ formatBytes(row.bytes) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>

    <ToolkitAutomationDialog
      v-model="showApi"
      namespace="memejpgImageSizeReport"
      slug="image-size-report"
      tool="image-size-report"
      test-id-prefix="size"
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
import { sizeReportCsv, sizeReportJson, type SizeReportRow } from '../../image-toolkit/core/size-report'
import { datedName, downloadBlob, isSupportedRasterFile, MAX_TOOLKIT_FILE_BYTES } from '../../image-toolkit/browser/image-io'
import {
  DEFAULT_SIZE_CONFIG,
  MAX_SIZE_REPORT_FILES,
  normalizeSizeConfig,
  processSizeFile,
  type SizeReportResult,
} from '../../image-toolkit/browser/size-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface SizeEntry { id: string; file: File }

const { t } = useI18n()
const config = ref({ ...DEFAULT_SIZE_CONFIG })
const fileInput = ref<HTMLInputElement | null>(null)
const entries = shallowRef<SizeEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { results, failures, status, total, completed, percent, isRunning, lastError, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<SizeEntry, SizeReportResult, typeof config.value>({
    tool: 'image-size-report',
    prefix: 'SIZE',
    jobPrefix: 'size',
    zipPrefix: 'memejpg-size-report',
    entries,
    config,
    normalizeConfig: normalizeSizeConfig,
    processFile: (entry, jobConfig) => processSizeFile(entry.file, jobConfig, { id: entry.id }),
    resultMeta: (result) => ({ width: result.width, height: result.height, format: result.format }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'image-size-report',
      input: { formats: ['JPEG', 'PNG', 'GIF', 'WebP', 'BMP'], maxFiles: MAX_SIZE_REPORT_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['csv', 'json'] },
    }),
  })

const statusLabel = computed(() => status.value === 'idle' ? '' : t(`imageToolkit.status.${status.value === 'succeeded' ? 'done' : status.value}`))
const statusClass = computed(() => (status.value === 'failed' ? 'warn' : status.value === 'succeeded' ? 'ok' : status.value === 'running' ? 'primary' : ''))
const rows = computed<SizeReportRow[]>(() =>
  entries.value.flatMap<SizeReportRow>((entry) => {
    const result = results.value.find((item) => item.id === entry.id)
    if (result) return { name: result.name, format: result.format, width: result.width, height: result.height, bytes: result.bytes }
    const failure = failures.value.find((item) => item.id === entry.id)
    return failure ? { name: failure.name, format: '', width: null, height: null, bytes: entry.file.size, error: failure.code } : []
  }),
)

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
    if (!isSupportedRasterFile(file) || next.length >= MAX_SIZE_REPORT_FILES) {
      rejected += 1
      continue
    }
    idSequence += 1
    next.push({ id: `size-${idSequence}`, file })
    existing.add(key)
  }
  entries.value = next
  lastAdd.value = { rejected }
  if (results.value.length || failures.value.length) clearResults()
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

function exportReport(kind: 'csv' | 'json'): void {
  if (!rows.value.length) return
  const csv = kind === 'csv'
  const body = csv ? sizeReportCsv(rows.value) : sizeReportJson(rows.value)
  downloadBlob(
    new Blob([body], { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }),
    datedName('memejpg-size-report', kind),
  )
}
</script>
