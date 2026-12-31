<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.batchFlip.name" description-key="tools.batchFlip.description" automation-test-id="flip-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="flip" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" multiple @add="onPick" @remove="removeFile" @clear="clearFiles">
          <p class="tk-note">{{ $t('flip.note') }}</p>
        </ToolkitSingleFilePicker>
        <section class="tk-card">
          <div class="tk-field">
            <div class="tk-segment" role="group">
              <button type="button" class="tk-seg" :class="{ active: config.horizontal }" :aria-pressed="config.horizontal" data-testid="flip-horizontal" @click="config.horizontal = !config.horizontal">{{ $t('flip.horizontal') }}</button>
              <button type="button" class="tk-seg" :class="{ active: config.vertical }" :aria-pressed="config.vertical" data-testid="flip-vertical" @click="config.vertical = !config.vertical">{{ $t('flip.vertical') }}</button>
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="flip-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="flip-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="flip-preview" />
        <ToolkitStatusCard prefix="flip" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="flip-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
            <button v-if="results.length" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="flip-download-zip" @click="downloadZip">{{ $t('imageToolkit.downloadZip') }}</button>
          </template>
          <template v-if="selectedResult">
            <p  data-testid="flip-result" class="tk-i5">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i6"  data-testid="flip-summary">{{ $t('flip.summary', { count: results.length, mode: modeLabel, width: selectedResult.width, height: selectedResult.height }) }}</p>
            <div v-for="(result, index) in results" :key="result.id" class="tk-result-row" :data-testid="`flip-row-${index}`">
              <span class="tk-name">{{ result.name }}</span>
              <span class="tk-muted">{{ formatBytes(result.bytes) }}</span>
              <button type="button" class="tk-btn tk-btn-xs" :aria-label="$t('nav.download')" :data-testid="`flip-download-${index}`" @click="downloadResult(result)">↓</button>
            </div>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgBatchFlip" slug="batch-flip" tool="batch-flip" test-id-prefix="flip" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/batch-flip'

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
import { DEFAULT_FLIP_CONFIG, normalizeFlipConfig, type FlipConfig } from '../../image-toolkit/core/flip'
import { formatBytes, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILES, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processFlipFile, type FlipProcessedResult } from '../../image-toolkit/browser/flip-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/batch-flip'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface FlipEntry { id: string; file: File }
const { t } = useI18n()
const config = ref<FlipConfig>({ ...DEFAULT_FLIP_CONFIG })
const showApi = ref(false)

const { entries, lastAdd, clearFiles, onPick, removeFile, results, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, cancelJob, runFromButton, downloadResult, downloadZip } =
  useBatchWorkbench<FlipEntry, FlipProcessedResult, FlipConfig>({
    tool: 'batch-flip',
    prefix: 'FLIP',
    jobPrefix: 'flip',
    zipPrefix: 'memejpg-batch-flip',
    picker: { idPrefix: 'flip', multiple: true },
    config,
    normalizeConfig: normalizeFlipConfig,
    processFile: (entry, jobConfig, usedNames) => processFlipFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      horizontal: result.horizontal,
      vertical: result.vertical,
      width: result.width,
      height: result.height,
      totalPixels: result.totalPixels,
      alphaPreserved: result.alphaPreserved,
    }),
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'batch-flip',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: MAX_TOOLKIT_FILES, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png', 'application/zip'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      directions: ['horizontal', 'vertical'],
      alphaPreserved: true,
    }),
  })

const modeLabel = computed(() => {
  const result = selectedResult.value
  if (!result) return ''
  if (result.horizontal && result.vertical) return t('flip.both')
  return result.horizontal ? t('flip.horizontal') : t('flip.vertical')
})

</script>
