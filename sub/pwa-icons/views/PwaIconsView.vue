<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.pwaIcons.name" description-key="tools.pwaIcons.description" automation-test-id="pwa-automation-open" @open="showApi = true" />
    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker prefix="pwa" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" @add="onPick" @clear="clearFiles">
        </ToolkitSingleFilePicker>
        <section class="tk-card">
          <div class="tk-row">
            <label class="tk-row" style="margin: 0; gap: 6px; align-items: center">
              <input v-model="config.maskable" type="checkbox" data-testid="pwa-maskable" />
              <span>{{ $t('pwa.maskable') }}</span>
            </label>
            <div class="tk-field" style="margin: 0">
              <label for="pwa-background">{{ $t('pwa.background') }}</label>
              <input id="pwa-background" v-model="config.background" type="color" class="tk-color" data-testid="pwa-background" />
            </div>
          </div>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="pwa-process" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="pwa-cancel" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <ToolkitStatusCard prefix="pwa" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="pwa-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 4px; font-size: 13px; font-weight: 700" data-testid="pwa-result">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted" style="margin: 0" data-testid="pwa-summary">{{ selectedResult.iconCount }} PNG · 72–512</p>
          </template>
          <p v-else class="tk-muted" style="margin: 0">{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgPwaIcons" slug="pwa-icons" tool="pwa-icons" test-id-prefix="pwa" />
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
import { DEFAULT_PWA_ICONS_CONFIG, normalizePwaIconsConfig, PWA_ICON_SIZES, PWA_MASKABLE_SAFE_ZONE_PERCENT, type PwaIconsConfig } from '../../image-toolkit/core/pwa-icons'
import { formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../../image-toolkit/browser/image-io'
import { processPwaIconsFile, type PwaIconsProcessedResult } from '../../image-toolkit/browser/pwa-icons-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface PwaEntry { id: string; file: File }
const config = ref<PwaIconsConfig>({ ...DEFAULT_PWA_ICONS_CONFIG })
const entries = shallowRef<PwaEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<PwaEntry, PwaIconsProcessedResult, PwaIconsConfig>({
    tool: 'pwa-icons',
    prefix: 'PWA',
    jobPrefix: 'pwa',
    zipPrefix: 'memejpg-pwa-icons',
    entries,
    config,
    normalizeConfig: normalizePwaIconsConfig,
    processFile: (entry, jobConfig, usedNames) => processPwaIconsFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: ({ blob: _blob, ...meta }) => {
      void _blob
      return meta
    },
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'pwa-icons',
      input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
      output: { formats: ['application/zip', 'image/png', 'application/json'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
      sizes: [...PWA_ICON_SIZES],
      maskable: true,
      safeZonePercent: PWA_MASKABLE_SAFE_ZONE_PERCENT,
      manifest: 'manifest.json',
      iconPaths: 'icons/icon-{size}x{size}.png',
      maskableIconPaths: 'icons/icon-maskable-{size}x{size}.png',
      alpha: 'any preserves source alpha; maskable uses opaque background',
      notIco: true,
    }),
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
  if (!isSupportedRasterFile(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `pwa-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
</script>
