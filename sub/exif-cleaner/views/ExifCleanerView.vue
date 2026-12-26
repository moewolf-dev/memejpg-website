<template>
  <main class="toolkit-page">
    <header class="toolkit-head">
      <h1>{{ $t('tools.exifCleaner.name') }}</h1>
      <p class="tk-muted">{{ $t('tools.exifCleaner.description') }}</p>
      <button type="button" class="tk-btn tk-btn-tonal" data-testid="exif-automation-open" @click="showApi = true">
        {{ $t('imageToolkit.automationOpen') }}
      </button>
    </header>

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-dropzone" data-testid="exif-drop-zone">
            <p class="tk-muted">{{ $t('imageToolkit.inputHint') }}</p>
            <div class="tk-row" style="justify-content: center">
              <button type="button" class="tk-btn tk-btn-primary" @click="fileInput?.click()">
                {{ $t('imageToolkit.choose') }}
              </button>
              <button v-if="entries.length" type="button" class="tk-btn tk-btn-text" :disabled="isRunning" data-testid="exif-clear-files" @click="clearFiles">
                {{ $t('imageToolkit.clear') }}
              </button>
            </div>
          </div>
          <input
            ref="fileInput"
            class="d-none"
            type="file"
            multiple
            accept="image/jpeg,.jpg,.jpeg"
            data-testid="exif-file-input"
            :aria-label="$t('imageToolkit.choose')"
            @change="onPick"
          />
          <p v-if="entries.length" class="tk-muted" style="margin: 8px 0 0" data-testid="exif-file-count">
            {{ $t('imageToolkit.count', { count: entries.length }) }}
          </p>
          <p v-if="lastAdd?.rejected" class="tk-error" style="margin-top: 8px">
            {{ $t('imageToolkit.error.unsupported') }}
          </p>
          <div v-if="entries.length" class="tk-file-list" role="group">
            <div
              v-for="entry in entries"
              :key="entry.id"
              class="tk-file-row"
              :class="{ selected: selectedEntryId === entry.id }"
              :data-testid="`exif-file-${entry.id}`"
              role="button"
              tabindex="0"
              @click="selectedEntryId = entry.id"
              @keydown.enter.prevent="selectedEntryId = entry.id"
              @keydown.space.prevent="selectedEntryId = entry.id"
            >
              <span class="tk-name">{{ entry.file.name }}</span>
              <span v-if="entry.metadata?.hasGps" class="tk-chip warn">GPS</span>
              <span class="tk-muted">{{ formatBytes(entry.file.size) }}</span>
              <button
                type="button"
                class="tk-btn tk-btn-xs"
                :disabled="isRunning"
                :aria-label="$t('imageToolkit.remove', { name: entry.file.name })"
                @click.stop="removeFile(entry.id)"
              >
                ×
              </button>
            </div>
          </div>
          <p class="tk-muted" style="margin: 10px 0 0">{{ $t('features.privacy.description') }}</p>
        </section>

        <section class="tk-card">
          <div class="tk-segment" role="group" style="margin-bottom: 8px">
            <button
              type="button"
              class="tk-seg"
              :class="{ active: config.mode === 'all' }"
              :aria-pressed="config.mode === 'all'"
              data-testid="exif-mode-all"
              @click="config.mode = 'all'"
            >
              {{ $t('exifCleaner.modeAll') }}
            </button>
            <button
              type="button"
              class="tk-seg"
              :class="{ active: config.mode === 'gps' }"
              :aria-pressed="config.mode === 'gps'"
              data-testid="exif-mode-gps"
              @click="config.mode = 'gps'"
            >
              {{ $t('exifCleaner.modeGps') }}
            </button>
          </div>
          <label class="tk-check" data-testid="exif-fix-orientation">
            <input v-model="config.fixOrientation" type="checkbox" :disabled="config.mode !== 'all'" />
            <span>{{ $t('exifCleaner.fixOrientation') }}</span>
          </label>
          <label class="tk-check" data-testid="exif-keep-color">
            <input v-model="config.keepColorProfile" type="checkbox" :disabled="config.mode !== 'all'" />
            <span>{{ $t('exifCleaner.keepIcc') }}</span>
          </label>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="exif-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="exif-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>

        <section class="tk-card">
          <div class="tk-row" style="justify-content: space-between; margin-bottom: 8px">
            <button type="button" class="tk-btn tk-btn-sm tk-btn-tonal" :disabled="!entries.length" data-testid="exif-export-json" @click="exportJson">
              {{ $t('exifCleaner.exportJson') }}
            </button>
          </div>
          <p v-if="!selectedEntry" class="tk-muted">{{ $t('exifCleaner.metadataEmpty') }}</p>
          <div v-else :data-testid="`exif-metadata-${selectedEntry.id}`">
            <p style="margin: 0 0 6px; font-size: 13px; font-weight: 600">{{ selectedEntry.file.name }}</p>
            <div v-if="selectedEntry.metadata" class="tk-chips">
              <span v-if="selectedEntry.metadata.hasExif" class="tk-chip">{{ 'EXIF' }}</span>
              <span v-if="selectedEntry.metadata.hasGps" class="tk-chip warn">{{ 'GPS' }}</span>
              <span v-if="selectedEntry.metadata.hasXmp" class="tk-chip">{{ 'XMP' }}</span>
              <span v-if="selectedEntry.metadata.hasIptc" class="tk-chip">{{ 'IPTC' }}</span>
              <span v-if="selectedEntry.metadata.hasIcc" class="tk-chip">{{ 'ICC' }}</span>
            </div>
            <template v-if="selectedEntry.metadata">
              <p class="tk-muted" style="margin: 0 0 4px" data-testid="exif-gps-status">
                {{
                  selectedEntry.metadata.gps
                    ? $t('exifCleaner.gpsFound', {
                        lat: selectedEntry.metadata.gps.latitude.toFixed(6),
                        lon: selectedEntry.metadata.gps.longitude.toFixed(6),
                      })
                    : $t('exifCleaner.gpsNone')
                }}
              </p>
              <p class="tk-muted" style="margin: 0 0 8px" data-testid="exif-orientation-status">
                {{
                  selectedEntry.metadata.orientation
                    ? $t('exifCleaner.orientation', { value: selectedEntry.metadata.orientation })
                    : '—'
                }}
              </p>
            </template>
            <div v-if="tagGroups.length" class="tk-meta-list">
              <template v-for="group in tagGroups" :key="group.name">
                <h3>{{ group.name }}</h3>
                <table class="tk-tag-table">
                  <tbody>
                    <tr v-for="tag in group.tags" :key="`${group.name}-${tag.key}`">
                      <th scope="row">{{ tag.key }}</th>
                      <td class="tk-mono">{{ tag.value }}</td>
                    </tr>
                  </tbody>
                </table>
              </template>
            </div>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-row" aria-live="polite" style="margin-bottom: 10px" data-testid="exif-status">
            <span v-if="status !== 'idle'" class="tk-chip" :class="statusClass">{{ statusLabel }}</span>
            <span v-if="total > 0" class="tk-muted">{{ $t('imageToolkit.progress', { completed, total }) }}</span>
            <span style="flex: 1"></span>
            <button v-if="results.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="exif-download-zip" @click="downloadZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </div>
          <div v-if="isRunning" class="tk-progress"><span :style="{ width: `${percent}%` }"></span></div>
          <div v-if="lastError" class="tk-error" data-testid="exif-error">
            <strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}
          </div>
          <template v-if="results.length">
            <div v-for="(result, index) in results" :key="result.id" class="tk-result-row" :data-testid="`exif-result-${index}`">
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
                :data-testid="`exif-download-${index}`"
                @click="downloadResult(result)"
              >
                ↓
              </button>
            </div>
            <div class="tk-chips">
              <template v-for="(result, index) in results" :key="`chips-${result.id}`">
                <span v-if="result.gpsRemoved" class="tk-chip ok" :data-testid="`exif-result-gps-${index}`">{{ $t('exifCleaner.removedGps') }}</span>
                <span v-if="result.orientationFixed" class="tk-chip primary">{{ $t('exifCleaner.orientationFixed') }}</span>
              </template>
            </div>
          </template>
          <div v-if="failures.length" style="margin-top: 10px" data-testid="exif-failures">
            <div v-for="failure in failures" :key="failure.id" class="tk-failure">
              <strong>{{ failure.name }}</strong> — {{ $t(errorMessageKey(failure.code)) }}
            </div>
          </div>
        </section>
      </div>
    </div>

    <ToolkitAutomationDialog
      v-model="showApi"
      namespace="memejpgExifCleaner"
      slug="exif-cleaner"
      tool="exif-cleaner"
      test-id-prefix="exif"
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
import { DEFAULT_EXIF_CONFIG, normalizeExifConfig, type ExifConfig, type ImageMetadata, type MetadataTag } from '../../image-toolkit/core/exif'
import { MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS, downloadBlob, isJpegLike } from '../../image-toolkit/browser/image-io'
import { MAX_EXIF_FILES, inspectExifFile, metadataJsonPayload, processExifFile, type ExifProcessedFile } from '../../image-toolkit/browser/exif-process'
import { datedName } from '../../image-toolkit/browser/image-io'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface ExifEntry { id: string; file: File; metadata: ImageMetadata | null }

const { t } = useI18n()
const config = ref<ExifConfig>({ ...DEFAULT_EXIF_CONFIG })
const fileInput = ref<HTMLInputElement | null>(null)
const entries = shallowRef<ExifEntry[]>([])
const selectedEntryId = ref<string | null>(null)
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0
let disposed = false

const selectedEntry = computed(() => entries.value.find((entry) => entry.id === selectedEntryId.value) ?? entries.value[0] ?? null)
const tagGroups = computed(() => {
  const groups: Array<{ name: MetadataTag['group']; tags: MetadataTag[] }> = []
  for (const tag of selectedEntry.value?.metadata?.tags ?? []) {
    let group = groups.find((item) => item.name === tag.group)
    if (!group) {
      group = { name: tag.group, tags: [] }
      groups.push(group)
    }
    group.tags.push(tag)
  }
  return groups
})

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({
    id: entry.id,
    name: entry.file.name,
    size: entry.file.size,
    type: entry.file.type,
    format: entry.metadata?.format ?? null,
    width: entry.metadata?.width ?? null,
    height: entry.metadata?.height ?? null,
    hasGps: entry.metadata?.hasGps ?? null,
  }))
}

const { results, failures, selectedResultId, status, total, completed, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult, downloadZip } =
  useBatchWorkbench<ExifEntry, ExifProcessedFile, ExifConfig>({
    tool: 'exif-cleaner',
    prefix: 'EXIF',
    jobPrefix: 'exif',
    zipPrefix: 'memejpg-exif-cleaner',
    entries,
    config,
    normalizeConfig: normalizeExifConfig,
    processFile: (entry, jobConfig, usedNames) => processExifFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      width: result.width,
      height: result.height,
      gpsRemoved: result.gpsRemoved,
      reencoded: result.reencoded,
      changed: result.changed,
      orientationFixed: result.orientationFixed,
      orientationDropped: result.orientationDropped,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'exif-cleaner',
      input: { formats: ['JPEG'], maxFiles: MAX_EXIF_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/jpeg'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      modes: ['gps', 'all'],
    }),
    inspect: () => entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type, metadata: entry.metadata })),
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
  const accepted: ExifEntry[] = []
  let rejected = 0
  for (const file of incoming) {
    const key = `${file.name}:${file.size}:${file.lastModified}`
    if (existing.has(key)) continue
    const jpeg = isJpegLike(file.name, file.type) || /\.jpe?g$/i.test(file.name)
    if (!jpeg || next.length >= MAX_EXIF_FILES) {
      rejected += 1
      continue
    }
    idSequence += 1
    const entry: ExifEntry = { id: `exif-${idSequence}`, file, metadata: null }
    next.push(entry)
    accepted.push(entry)
    existing.add(key)
  }
  entries.value = next
  lastAdd.value = { rejected }
  if (!selectedEntryId.value && next.length > 0) selectedEntryId.value = next[0].id
  for (const entry of accepted) {
    void inspectExifFile(entry.file).then((metadata) => {
      if (!disposed) entries.value = entries.value.map((item) => (item.id === entry.id ? { ...item, metadata } : item))
    })
  }
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement
  addFiles(Array.from(input.files ?? []))
  input.value = ''
}


function removeFile(id: string): void {
  if (isRunning.value) return
  entries.value = entries.value.filter((entry) => entry.id !== id)
  if (selectedEntryId.value === id) selectedEntryId.value = entries.value[0]?.id ?? null
}

function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  selectedEntryId.value = null
  lastAdd.value = null
  clearResults()
}

const EMPTY_METADATA: ImageMetadata = {
  format: 'unsupported', fileName: '', bytes: 0, width: null, height: null, orientation: null,
  hasExif: false, hasGps: false, gps: null, hasXmp: false, hasIptc: false, hasIcc: false,
  hasComments: false, hasThumbnail: false, tags: [],
}

function exportJson(): void {
  if (entries.value.length === 0) return
  const json = metadataJsonPayload(
    entries.value.map((entry) => ({
      name: entry.file.name,
      size: entry.file.size,
      type: entry.file.type,
      metadata: entry.metadata ?? { ...EMPTY_METADATA, fileName: entry.file.name, bytes: entry.file.size },
    })),
  )
  downloadBlob(new Blob([json], { type: 'application/json' }), datedName('memejpg-metadata', 'json'))
}

onBeforeUnmount(() => {
  disposed = true
})
</script>
