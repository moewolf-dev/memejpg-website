<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.magicFormatDetect.name" description-key="tools.magicFormatDetect.description" automation-test-id="magic-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="magic"
          accept=""
          :entries="entries"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('magic.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="magic-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="magic-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitStatusCard prefix="magic" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="magic-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <p v-if="!selectedResult" class="tk-muted" style="margin: 0">{{ $t('imageToolkit.inputHint') }}</p>
          <template v-else>
            <p style="margin: 0 0 6px; font-size: 13px; font-weight: 700" data-testid="magic-result">
              {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <p style="margin: 0 0 6px" data-testid="magic-detected">
              {{
                $t('magic.result', {
                  detected: selectedResult.detected ? `${selectedResult.detected.label} · ${selectedResult.detected.mime}` : $t('magic.unknown'),
                  declared: `${selectedResult.declaredExtension ?? '—'} · ${selectedResult.declaredMime ?? '—'}`,
                  bytes: selectedResult.headerBytesRead,
                })
              }}
            </p>
            <p v-if="selectedResult.extensionMatches === false || selectedResult.mimeMatches === false" class="tk-chip warn" data-testid="magic-mismatch">
              {{ $t('magic.mismatch') }}
            </p>
            <p v-if="selectedResult.warnings.length" class="tk-error" style="margin-top: 6px" data-testid="magic-warnings">
              {{ selectedResult.warnings.join(', ') }}
            </p>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgMagicFormatDetect" slug="magic-format-detect" tool="magic-format-detect" test-id-prefix="magic" />
  </main>
</template>

<script setup lang="ts">
import { ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_MAGIC_CONFIG, normalizeMagicConfig, type MagicConfig } from '../../image-toolkit/core/magic-detect'
import { formatBytes } from '../../image-toolkit/browser/image-io'
import {
  MAGIC_HEAD_BYTES,
  MAX_MAGIC_FILE_BYTES,
  processMagicFile,
  type MagicProcessedResult,
} from '../../image-toolkit/browser/magic-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface MagicEntry { id: string; file: File }

const config = ref<MagicConfig>({ ...DEFAULT_MAGIC_CONFIG })
const entries = shallowRef<MagicEntry[]>([])
const showApi = ref(false)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<MagicEntry, MagicProcessedResult, MagicConfig>({
    tool: 'magic-format-detect',
    prefix: 'MAGIC',
    jobPrefix: 'magic',
    zipPrefix: 'memejpg-magic-format-detect',
    entries,
    config,
    normalizeConfig: normalizeMagicConfig,
    processFile: (entry, jobConfig, usedNames) => processMagicFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      detected: result.detected,
      declaredExtension: result.declaredExtension,
      declaredMime: result.declaredMime,
      extensionMatches: result.extensionMatches,
      mimeMatches: result.mimeMatches,
      warnings: result.warnings,
      headerBytesRead: result.headerBytesRead,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'magic-format-detect',
      readOnly: true,
      input: { formats: ['any'], maxFiles: 1, maxFileBytes: MAX_MAGIC_FILE_BYTES, headerBytes: MAGIC_HEAD_BYTES },
      output: { formats: ['application/json'] },
      headerOnly: true,
      executesFiles: false,
      previewsFiles: false,
    }),
  })

function clearFiles(): void {
  if (isRunning.value) return
  entries.value = []
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  clearFiles()
  idSequence += 1
  entries.value = [{ id: `magic-${idSequence}`, file: files[0] }]
}
</script>
