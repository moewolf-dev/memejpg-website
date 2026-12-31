<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.exifRename.name" description-key="tools.exifRename.description" automation-test-id="rename-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="rename"
          multiple
          accept="image/jpeg,.jpg,.jpeg"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @remove="removeFile"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('rename.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-field">
            <label for="rename-prefix-input">{{ $t('rename.prefix') }}</label>
            <input id="rename-prefix-input" v-model="config.prefix" class="tk-input" type="text" maxlength="32" data-testid="rename-prefix" />
          </div>
          <label class="tk-check">
            <input v-model="config.includeOriginalName" type="checkbox" data-testid="rename-keep-name" />
            <span>{{ $t('rename.keepName') }}</span>
          </label>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="rename-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="rename-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitStatusCard prefix="rename" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="rename-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <p v-if="!selectedResult" class="tk-muted tk-i7" >{{ $t('rename.empty') }}</p>
          <template v-else>
            <p  data-testid="rename-result" class="tk-i5">
              {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <p class="tk-muted tk-i6"  data-testid="rename-summary">
              {{ $t('rename.summary', { count: selectedResult.fileCount, fallback: selectedResult.fallbackCount }) }}
            </p>
            <div class="tk-i23">
              <table class="tk-tag-table" data-testid="rename-table">
                <thead>
                  <tr>
                    <th scope="col">{{ $t('rename.original') }}</th>
                    <th scope="col">{{ $t('rename.renamed') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="entry in selectedResult.entries" :key="entry.targetName">
                    <td class="tk-mono">{{ entry.originalName }}</td>
                    <td class="tk-mono">{{ entry.targetName }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgExifRename" slug="exif-rename" tool="exif-rename" test-id-prefix="rename" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/exif-rename'

mergeToolkitCatalog(TOOLKIT_COPY)
import { ref, shallowRef, watch } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import {
  DEFAULT_EXIF_RENAME_CONFIG,
  normalizeExifRenameConfig,
  type ExifRenameConfig,
} from '../../image-toolkit/core/exif-rename'
import { formatBytes, isJpegLike } from '../../image-toolkit/browser/image-io'
import {
  MAX_RENAME_FILE_BYTES,
  MAX_RENAME_FILES,
  MAX_RENAME_TOTAL_BYTES,
  processExifRenameFiles,
  type RenameProcessedResult,
} from '../../image-toolkit/browser/exif-rename-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/exif-rename'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface RenameEntry { id: string; file: File }

const config = ref<ExifRenameConfig>({ ...DEFAULT_EXIF_RENAME_CONFIG })
const entries = shallowRef<RenameEntry[]>([])
const jobEntries = shallowRef<RenameEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

watch(entries, (next) => {
  jobEntries.value = next.length ? [{ id: 'rename-batch', file: next[0].file }] : []
})

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}

const { failures, selectedResult, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<RenameEntry, RenameProcessedResult, ExifRenameConfig>({
    tool: 'exif-rename',
    prefix: 'RENAME',
    jobPrefix: 'rename',
    zipPrefix: 'memejpg-exif-rename',
    entries: jobEntries,
    config,
    normalizeConfig: normalizeExifRenameConfig,
    processFile: (entry, jobConfig, usedNames, context) =>
      processExifRenameFiles(entries.value.map((item) => item.file), jobConfig, {
        id: entry.id,
        usedNames,
        isCancelled: context?.isCancelled,
      }),
    resultMeta: (result) => ({
      fileCount: result.fileCount,
      fallbackCount: result.fallbackCount,
      noTimeZoneCount: result.noTimeZoneCount,
      totalInputBytes: result.totalInputBytes,
      entries: result.entries.map((item) => ({
        originalName: item.originalName,
        targetName: item.targetName,
        source: item.source,
        timeZone: item.timeZone,
        timeZoneKnown: item.timeZoneKnown,
      })),
    }),
    listFiles,
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'exif-rename',
      input: {
        formats: ['JPEG'],
        maxFiles: MAX_RENAME_FILES,
        maxFileBytes: MAX_RENAME_FILE_BYTES,
        maxTotalBytes: MAX_RENAME_TOTAL_BYTES,
      },
      output: { formats: ['application/zip'] },
      originalFilesUnchanged: true,
    }),
  })

function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  lastAdd.value = null
  clearResults()
}
function removeFile(id: string): void {
  if (isRunning.value) return
  entries.value = entries.value.filter((entry) => entry.id !== id)
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  const next = [...entries.value]
  let rejected = 0
  for (const file of files) {
    if (!isJpegLike(file.name, file.type) || next.length >= MAX_RENAME_FILES) {
      rejected += 1
      continue
    }
    idSequence += 1
    next.push({ id: `rename-${idSequence}`, file })
  }
  entries.value = next
  lastAdd.value = { rejected }
  clearResults()
}
</script>
