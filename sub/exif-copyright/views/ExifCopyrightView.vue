<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.exifCopyright.name" description-key="tools.exifCopyright.description" automation-test-id="copyright-automation-open" @open="showApi = true" />
    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="copyright" accept="image/jpeg,.jpg,.jpeg" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" @add="onPick" @clear="clearFiles">
          <p class="tk-note">{{ $t('copyright.note') }}</p>
        </ToolkitSingleFilePicker>
        <section class="tk-card">
          <div class="tk-field">
            <label for="copyright-artist">{{ $t('copyright.artist') }}</label>
            <input id="copyright-artist" v-model="config.artist" type="text" class="tk-input" maxlength="256" data-testid="copyright-artist" />
          </div>
          <div class="tk-field">
            <label for="copyright-copyright">{{ $t('copyright.copyright') }}</label>
            <input id="copyright-copyright" v-model="config.copyright" type="text" class="tk-input" maxlength="256" data-testid="copyright-copyright" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning || (!config.artist.trim() && !config.copyright.trim())" data-testid="copyright-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="copyright-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="copyright-preview" />
        <ToolkitStatusCard prefix="copyright" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="copyright-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="copyright-result">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0" data-testid="copyright-summary">{{ $t('copyright.summary', { tags: tagSummary }) }}</p>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgExifCopyright" slug="exif-copyright" tool="exif-copyright" test-id-prefix="copyright" />
  </main>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_COPYRIGHT_CONFIG, normalizeCopyrightConfig, type CopyrightConfig } from '../../image-toolkit/core/exif'
import { formatBytes, isJpegLike, MAX_TOOLKIT_FILE_BYTES } from '../../image-toolkit/browser/image-io'
import { processCopyrightFile, type CopyrightProcessedResult } from '../../image-toolkit/browser/copyright-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface CopyrightEntry { id: string; file: File }
const { t } = useI18n()
const config = ref<CopyrightConfig>({ ...DEFAULT_COPYRIGHT_CONFIG })
const entries = shallowRef<CopyrightEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<CopyrightEntry, CopyrightProcessedResult, CopyrightConfig>({
    tool: 'exif-copyright',
    prefix: 'COPYRIGHT',
    jobPrefix: 'copyright',
    zipPrefix: 'memejpg-exif-copyright',
    entries,
    config,
    normalizeConfig: normalizeCopyrightConfig,
    processFile: (entry, jobConfig, usedNames) => processCopyrightFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      artist: result.artist,
      copyright: result.copyright,
      gpsPreserved: result.gpsPreserved,
      bytesOutsideExifUnchanged: result.bytesOutsideExifUnchanged,
      verified: result.verified,
      reencoded: result.reencoded,
      width: result.width,
      height: result.height,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'exif-copyright',
      input: { formats: ['JPEG'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/jpeg'] },
      tags: ['Artist', 'Copyright'],
      preservesOtherMetadata: true,
      preservesGps: true,
      reencodes: false,
      verification: 'byte-readback',
    }),
  })

const tagSummary = computed(() => {
  const result = selectedResult.value
  if (!result) return ''
  return [result.artist ? t('copyright.artist') : '', result.copyright ? t('copyright.copyright') : ''].filter(Boolean).join(' + ')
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
  if (!isJpegLike(files[0].name, files[0].type)) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `copyright-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
</script>
