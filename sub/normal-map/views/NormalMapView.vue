<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.normalMap.name" description-key="tools.normalMap.description" automation-test-id="normal-automation-open" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="normal" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" @add="onPick" @clear="clearFiles">
          <p class="tk-note">{{ $t('normal.note') }}</p>
        </ToolkitSingleFilePicker>
        <section class="tk-card">
          <div class="tk-field">
            <label for="normal-strength">{{ $t('normal.strength', { value: config.strength }) }}</label>
            <input id="normal-strength" v-model.number="config.strength" type="range" min="1" max="20" step="1" data-testid="normal-strength" />
          </div>
          <div class="tk-field">
            <span class="tk-label">{{ $t('normal.boundary') }}</span>
            <div class="tk-segment" role="group">
              <button type="button" class="tk-seg" :class="{ active: config.boundary === 'clamp' }" :aria-pressed="config.boundary === 'clamp'" data-testid="normal-boundary-clamp" @click="config.boundary = 'clamp'">{{ $t('normal.clamp') }}</button>
              <button type="button" class="tk-seg" :class="{ active: config.boundary === 'wrap' }" :aria-pressed="config.boundary === 'wrap'" data-testid="normal-boundary-wrap" @click="config.boundary = 'wrap'">{{ $t('normal.wrap') }}</button>
            </div>
          </div>
          <div class="tk-field">
            <span class="tk-label">{{ $t('normal.green') }}</span>
            <div class="tk-segment" role="group">
              <button type="button" class="tk-seg" :class="{ active: config.green === 'opengl' }" :aria-pressed="config.green === 'opengl'" data-testid="normal-green-opengl" @click="config.green = 'opengl'">{{ $t('normal.opengl') }}</button>
              <button type="button" class="tk-seg" :class="{ active: config.green === 'directx' }" :aria-pressed="config.green === 'directx'" data-testid="normal-green-directx" @click="config.green = 'directx'">{{ $t('normal.directx') }}</button>
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="normal-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="normal-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="normal-preview" />
        <ToolkitStatusCard prefix="normal" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="normal-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p  data-testid="normal-result" class="tk-i5">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  data-testid="normal-summary">{{ $t('normal.summary', { strength: selectedResult.strength, boundary: selectedResult.boundary === 'wrap' ? $t('normal.wrap') : $t('normal.clamp'), green: selectedResult.green === 'directx' ? $t('normal.directx') : $t('normal.opengl'), width: selectedResult.width, height: selectedResult.height }) }}</p>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgNormalMap" slug="normal-map" tool="normal-map" test-id-prefix="normal" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/normal-map'

mergeToolkitCatalog(TOOLKIT_COPY)
import { ref } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { DEFAULT_NORMAL_MAP_CONFIG, normalizeNormalMapConfig, type NormalMapConfig } from '../../image-toolkit/core/normal-map'
import { formatBytes, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processNormalMapFile, type NormalMapProcessedResult } from '../../image-toolkit/browser/normal-map-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/normal-map'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface NormalEntry { id: string; file: File }
const config = ref<NormalMapConfig>({ ...DEFAULT_NORMAL_MAP_CONFIG })
const showApi = ref(false)

const { entries, lastAdd, clearFiles, onPick, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<NormalEntry, NormalMapProcessedResult, NormalMapConfig>({
    tool: 'normal-map',
    prefix: 'NORMAL',
    jobPrefix: 'normal',
    zipPrefix: 'memejpg-normal-map',
    picker: { idPrefix: 'normal' },
    config,
    normalizeConfig: normalizeNormalMapConfig,
    processFile: (entry, jobConfig, usedNames) => processNormalMapFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      strength: result.strength,
      boundary: result.boundary,
      green: result.green,
      width: result.width,
      height: result.height,
      totalPixels: result.totalPixels,
    }),
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'normal-map',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      strengthRange: [1, 20],
      boundaries: ['clamp', 'wrap'],
      greenChannels: ['opengl', 'directx'],
      heightSource: 'rec709-luma',
      alphaIgnored: true,
    }),
  })

</script>
