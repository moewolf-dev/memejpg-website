<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.unsharpMask.name" description-key="tools.unsharpMask.description" automation-test-id="usm-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="usm"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('usm.note') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-field">
            <label for="usm-radius-range">{{ $t('usm.radius', { value: config.radius }) }}</label>
            <input id="usm-radius-range" v-model.number="config.radius" type="range" min="1" max="12" step="1" data-testid="usm-radius" />
          </div>
          <div class="tk-field">
            <label for="usm-amount-range">{{ $t('usm.amount', { value: config.amount }) }}</label>
            <input id="usm-amount-range" v-model.number="config.amount" type="range" min="0" max="300" step="1" data-testid="usm-amount" />
          </div>
          <div class="tk-field">
            <label for="usm-threshold-range">{{ $t('usm.threshold', { value: config.threshold }) }}</label>
            <input id="usm-threshold-range" v-model.number="config.threshold" type="range" min="0" max="255" step="1" data-testid="usm-threshold" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="usm-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="usm-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="usm-preview" />

        <ToolkitStatusCard prefix="usm" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="usm-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p  data-testid="usm-result" class="tk-i5">
              {{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <p class="tk-muted tk-i7"  data-testid="usm-summary">
              {{ $t('usm.result', { modified: selectedResult.modifiedPixels, total: selectedResult.totalPixels }) }}
            </p>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('usm.empty') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgUnsharpMask" slug="unsharp-mask" tool="unsharp-mask" test-id-prefix="usm" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/unsharp-mask'

mergeToolkitCatalog(TOOLKIT_COPY)
import { ref } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import {
  DEFAULT_UNSHARP_CONFIG,
  MAX_UNSHARP_AMOUNT,
  MAX_UNSHARP_EDGE,
  MAX_UNSHARP_OPERATIONS,
  MAX_UNSHARP_PIXELS,
  MAX_UNSHARP_RADIUS,
  MAX_UNSHARP_THRESHOLD,
  normalizeUnsharpConfig,
  type UnsharpConfig,
} from '../../image-toolkit/core/unsharp'
import { formatBytes } from '../../image-toolkit/browser/image-io'
import { MAX_UNSHARP_FILE_BYTES, processUnsharpFile, type UnsharpProcessedResult } from '../../image-toolkit/browser/unsharp-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/unsharp-mask'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface UsmEntry { id: string; file: File }

const config = ref<UnsharpConfig>({ ...DEFAULT_UNSHARP_CONFIG })
const showApi = ref(false)

const { entries, lastAdd, clearFiles, onPick, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<UsmEntry, UnsharpProcessedResult, UnsharpConfig>({
    tool: 'unsharp-mask',
    prefix: 'USM',
    jobPrefix: 'usm',
    zipPrefix: 'memejpg-unsharp-mask',
    picker: { idPrefix: 'usm' },
    config,
    normalizeConfig: normalizeUnsharpConfig,
    processFile: (entry, jobConfig, usedNames, context) =>
      processUnsharpFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
    resultMeta: (result) => ({
      radius: result.radius,
      amount: result.amount,
      threshold: result.threshold,
      modifiedPixels: result.modifiedPixels,
      totalPixels: result.totalPixels,
      operations: result.operations,
      width: result.width,
      height: result.height,
    }),
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'unsharp-mask',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_UNSHARP_FILE_BYTES },
      output: { formats: ['image/png'] },
      limits: {
        maxEdge: MAX_UNSHARP_EDGE,
        maxPixels: MAX_UNSHARP_PIXELS,
        maxRadius: MAX_UNSHARP_RADIUS,
        maxAmount: MAX_UNSHARP_AMOUNT,
        maxThreshold: MAX_UNSHARP_THRESHOLD,
        maxOperations: MAX_UNSHARP_OPERATIONS,
      },
    }),
  })

</script>
