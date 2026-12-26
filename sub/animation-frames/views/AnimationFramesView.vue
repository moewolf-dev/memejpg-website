<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.animationFrames.name" description-key="tools.animationFrames.description" automation-test-id="frames-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="frames"
          accept="image/gif,image/apng,image/png,.gif,.apng,.png"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('frames.formatsNote') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="frames-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="frames-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitPreviewCard :url="previewUrl" test-id="frames-preview" :empty="$t('frames.empty')" />

        <ToolkitStatusCard prefix="frames" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="frames-download-zip" @click="downloadZip">
              {{ $t('imageToolkit.downloadZip') }}
            </button>
          </template>
          <template v-if="selectedResult">
            <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700" data-testid="frames-result">
              {{ $t('frames.summary', { format: selectedResult.format.toUpperCase(), frames: selectedResult.frameCount, duration: selectedResult.totalDurationMs }) }}
            </p>
            <div style="max-height: 260px; overflow-y: auto" data-testid="frames-list">
              <div v-for="frame in selectedResult.frames" :key="frame.name" class="tk-result-row" :data-testid="`frames-row-${frame.index}`">
                <span class="tk-name">{{ frame.name }}</span>
                <span class="tk-muted">{{ $t('frames.delay', { value: frame.delayMs }) }}</span>
                <span v-if="frame.transparent" class="tk-chip">{{ $t('frames.transparent') }}</span>
                <span class="tk-muted">{{ formatBytes(frame.bytes) }}</span>
                <button type="button" class="tk-btn tk-btn-xs" :aria-label="$t('nav.download')" :data-testid="`frames-download-${frame.index}`" @click="downloadBlob(frame.blob, frame.name)">
                  ↓
                </button>
              </div>
              <div class="tk-result-row" data-testid="frames-thumbnail">
                <span class="tk-name">{{ selectedResult.thumbnail.name }}</span>
                <span class="tk-muted">{{ selectedResult.thumbnail.width }} × {{ selectedResult.thumbnail.height }}</span>
                <span class="tk-chip">{{ $t('frames.thumbnail') }}</span>
                <span class="tk-muted">{{ formatBytes(selectedResult.thumbnail.bytes) }}</span>
                <button
                  type="button"
                  class="tk-btn tk-btn-xs"
                  :aria-label="$t('nav.download')"
                  data-testid="frames-download-thumbnail"
                  @click="downloadBlob(selectedResult.thumbnail.blob, selectedResult.thumbnail.name)"
                >
                  ↓
                </button>
              </div>
            </div>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgAnimationFrames" slug="animation-frames" tool="animation-frames" test-id-prefix="frames" />
  </main>
</template>

<script setup lang="ts">
import { ref, shallowRef } from 'vue'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitPreviewCard from '../../image-toolkit/components/ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { ANIMATION_LIMITS, THUMBNAIL_EDGE, normalizeAnimationConfig, type AnimationConfig } from '../../image-toolkit/core/animation'
import { downloadBlob, formatBytes } from '../../image-toolkit/browser/image-io'
import {
  MAX_ANIMATION_FILE_BYTES,
  processAnimationFile,
  type AnimationProcessedResult,
} from '../../image-toolkit/browser/animation-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface FramesEntry { id: string; file: File }

const config = ref<AnimationConfig>({})
const entries = shallowRef<FramesEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function isFramesInput(file: File): boolean {
  const type = file.type.toLowerCase()
  if (type === 'image/gif' || type === 'image/apng' || type === 'image/png') return true
  return /\.(gif|apng|png)$/i.test(file.name)
}
function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton } =
  useBatchWorkbench<FramesEntry, AnimationProcessedResult, AnimationConfig>({
    tool: 'animation-frames',
    prefix: 'FRAMES',
    jobPrefix: 'frames',
    zipPrefix: 'memejpg-animation-frames',
    entries,
    config,
    normalizeConfig: normalizeAnimationConfig,
    processFile: (entry, jobConfig, usedNames) => processAnimationFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      format: result.format,
      frameCount: result.frameCount,
      width: result.width,
      height: result.height,
      totalDurationMs: result.totalDurationMs,
      playCount: result.playCount,
      thumbnailName: result.thumbnail.name,
      thumbnailWidth: result.thumbnail.width,
      thumbnailHeight: result.thumbnail.height,
      frames: result.frames.map((frame) => ({
        index: frame.index,
        name: frame.name,
        width: frame.width,
        height: frame.height,
        delayMs: frame.delayMs,
        disposal: frame.disposal,
        blend: frame.blend,
        transparent: frame.transparent,
        bytes: frame.bytes,
      })),
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'animation-frames',
      input: { formats: ['GIF', 'APNG'], maxFiles: 1, maxFileBytes: MAX_ANIMATION_FILE_BYTES },
      output: { formats: ['image/png', 'application/zip'] },
      limits: { ...ANIMATION_LIMITS },
      thumbnailEdge: THUMBNAIL_EDGE,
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
  if (!isFramesInput(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `frames-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
function downloadZip(): void {
  const result = selectedResult.value
  if (result) downloadBlob(result.archive, result.name)
}
</script>
