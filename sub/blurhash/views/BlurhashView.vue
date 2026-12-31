<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.blurhash.name" description-key="tools.blurhash.description" automation-test-id="blurhash-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="blurhash"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        />

        <section class="tk-card">
          <div class="tk-field">
            <label for="blurhash-x">{{ $t('blurhash.x') }}</label>
            <input id="blurhash-x" v-model.number="config.componentX" class="tk-input" type="number" min="1" max="9" step="1" data-testid="blurhash-x" />
          </div>
          <div class="tk-field">
            <label for="blurhash-y">{{ $t('blurhash.y') }}</label>
            <input id="blurhash-y" v-model.number="config.componentY" class="tk-input" type="number" min="1" max="9" step="1" data-testid="blurhash-y" />
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="blurhash-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="blurhash-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="blurhash-preview" :empty="$t('blurhash.empty')" />

        <ToolkitStatusCard prefix="blurhash" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="blurhash-download-txt" @click="downloadHash">
              {{ $t('blurhash.download') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p  data-testid="blurhash-result" class="tk-i5">
              {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <pre class="palette-code tk-mono" data-testid="blurhash-value">{{ selectedResult.blurhash }}</pre>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgBlurhash" slug="blurhash" tool="blurhash" test-id-prefix="blurhash" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/blurhash'

mergeToolkitCatalog(TOOLKIT_COPY)
import { ref } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { downloadBlob, formatBytes, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import {
  DEFAULT_BLURHASH_CONFIG,
  normalizeBlurhashConfig,
  processBlurhashFile,
  type BlurhashProcessedResult,
} from '../../image-toolkit/browser/blurhash-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/blurhash'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface BlurhashEntry { id: string; file: File }

const config = ref({ ...DEFAULT_BLURHASH_CONFIG })
const showApi = ref(false)


const { entries, lastAdd, clearFiles, onPick, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, cancelJob, runFromButton } =
  useBatchWorkbench<BlurhashEntry, BlurhashProcessedResult, typeof config.value>({
    tool: 'blurhash',
    prefix: 'BLUR',
    jobPrefix: 'blurhash',
    zipPrefix: 'memejpg-blurhash',
    picker: { idPrefix: 'blurhash' },
    config,
    normalizeConfig: normalizeBlurhashConfig,
    processFile: (entry, jobConfig, usedNames) => processBlurhashFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      blurhash: result.blurhash,
      componentX: result.componentX,
      componentY: result.componentY,
      previewWidth: result.previewWidth,
      previewHeight: result.previewHeight,
    }),
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'blurhash',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['text/plain', 'image/png'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      components: { min: 1, max: 9 },
    }),
  })

function downloadHash(): void {
  const result = selectedResult.value
  if (result) downloadBlob(result.textBlob, result.name)
}
</script>
