<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.exifCopyright.name" description-key="tools.exifCopyright.description" automation-test-id="copyright-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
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
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="copyright-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p  data-testid="copyright-result" class="tk-i5">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  data-testid="copyright-summary">{{ $t('copyright.summary', { tags: tagSummary }) }}</p>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgExifCopyright" slug="exif-copyright" tool="exif-copyright" test-id-prefix="copyright" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/exif-copyright'

mergeToolkitCatalog(TOOLKIT_COPY)
import { computed, ref } from 'vue'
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
import { configureSchema } from '../../image-toolkit/automation/schemas/exif-copyright'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface CopyrightEntry { id: string; file: File }
const { t } = useI18n()
const config = ref<CopyrightConfig>({ ...DEFAULT_COPYRIGHT_CONFIG })
const showApi = ref(false)

const { entries, lastAdd, clearFiles, onPick, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<CopyrightEntry, CopyrightProcessedResult, CopyrightConfig>({
    tool: 'exif-copyright',
    prefix: 'COPYRIGHT',
    jobPrefix: 'copyright',
    zipPrefix: 'memejpg-exif-copyright',
    picker: { idPrefix: 'copyright', validate: (file) => isJpegLike(file.name, file.type) },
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
    configureSchema,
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

</script>
