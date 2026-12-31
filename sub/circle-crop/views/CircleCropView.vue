<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.circleCrop.name" description-key="tools.circleCrop.description" automation-test-id="crop-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="crop" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :is-running="isRunning" @add="onPick" @clear="clearFiles" />
        <section class="tk-card">
          <div class="tk-field">
            <div class="tk-segment" role="group">
              <button type="button" class="tk-seg" :class="{ active: config.shape === 'circle' }" :aria-pressed="config.shape === 'circle'" data-testid="crop-shape-circle" @click="config.shape = 'circle'">{{ $t('crop.circle') }}</button>
              <button type="button" class="tk-seg" :class="{ active: config.shape === 'rounded' }" :aria-pressed="config.shape === 'rounded'" data-testid="crop-shape-rounded" @click="config.shape = 'rounded'">{{ $t('crop.rounded') }}</button>
            </div>
          </div>
          <div class="tk-field">
            <label for="crop-radius">R {{ config.radius }}%</label>
            <input id="crop-radius" v-model.number="config.radius" type="range" min="0" max="50" step="1" :disabled="config.shape === 'circle'" data-testid="crop-radius" />
          </div>
          <div class="tk-field">
            <label for="crop-x">X {{ config.offsetX }}%</label>
            <input id="crop-x" v-model.number="config.offsetX" type="range" min="0" :max="100" step="1"  data-testid="crop-x" />
          </div>
          <div class="tk-field">
            <label for="crop-y">Y {{ config.offsetY }}%</label>
            <input id="crop-y" v-model.number="config.offsetY" type="range" min="0" :max="100" step="1"  data-testid="crop-y" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="crop-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="crop-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="crop-preview" />
        <ToolkitStatusCard prefix="crop" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="crop-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p  data-testid="crop-result" class="tk-i5">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  data-testid="crop-summary">{{ selectedResult.shape === 'circle' ? $t('crop.circle') : $t('crop.rounded') }} · {{ selectedResult.offsetX }},{{ selectedResult.offsetY }} · {{ selectedResult.radius }}%</p>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgCircleCrop" slug="circle-crop" tool="circle-crop" test-id-prefix="crop" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/circle-crop'

mergeToolkitCatalog(TOOLKIT_COPY)
import { ref } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_CIRCLE_CROP_CONFIG, normalizeCircleCropConfig, type CircleCropConfig } from '../../image-toolkit/core/circle-crop'
import { formatBytes, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processCircleCropFile, type CircleCropProcessedResult } from '../../image-toolkit/browser/circle-crop-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/circle-crop'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface CropEntry { id: string; file: File }
const config = ref<CircleCropConfig>({ ...DEFAULT_CIRCLE_CROP_CONFIG })
const showApi = ref(false)

const { entries, clearFiles, onPick, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<CropEntry, CircleCropProcessedResult, CircleCropConfig>({
    tool: 'circle-crop',
    prefix: 'CROP',
    jobPrefix: 'crop',
    zipPrefix: 'memejpg-circle-crop',
    picker: { idPrefix: 'crop', validate: () => true, trackReject: false, onClear: () => { config.value.offsetX = 0; config.value.offsetY = 0 } },
    config,
    normalizeConfig: normalizeCircleCropConfig,
    processFile: (entry, jobConfig, usedNames) => processCircleCropFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      shape: result.shape,
      radius: result.radius,
      offsetX: result.offsetX,
      offsetY: result.offsetY,
      side: result.side,
      transparentPixels: result.transparentPixels,
      partialPixels: result.partialPixels,
      totalPixels: result.totalPixels,
    }),
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'circle-crop',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      shapes: ['circle', 'rounded'],
      alphaPreserved: true,
    }),
  })

</script>
