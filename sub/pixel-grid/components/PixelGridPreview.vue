<template>
  <section class="tk-card">
    <p v-if="!previewUrl" class="tk-muted">{{ $t('pixelGrid.previewHint') }}</p>
    <template v-else>
      <div class="pixel-grid-preview-wrap">
        <img
          ref="imageEl"
          :src="previewUrl"
          :alt="$t('pixelGrid.previewHint')"
          class="pixel-grid-preview-image"
          data-testid="pgrid-preview"
          @mousemove="onPointer"
          @click="onPointer"
        />
      </div>
      <p class="tk-muted tk-mono" data-testid="pgrid-inspect">{{ inspectText || $t('pixelGrid.inspectHint') }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import type { B14ProcessedResult } from '../../image-toolkit/browser/b14-types'
import { MAX_TOOLKIT_FILE_BYTES } from '../../image-toolkit/browser/image-io'
import { MAX_GRID_SOURCE_EDGE, MAX_GRID_SOURCE_PIXELS } from '../../image-toolkit/core/pixel-grid'

const props = defineProps<{
  file: File | null
  previewUrl: string | null
  result: B14ProcessedResult | null
}>()

const { t } = useI18n()
const imageEl = ref<HTMLImageElement | null>(null)
const source = ref<{ width: number; height: number; data: Uint8ClampedArray } | null>(null)
const inspect = ref<{ x: number; y: number; r: number; g: number; b: number; a: number } | null>(null)
const inspectText = computed(() => inspect.value ? t('pixelGrid.inspectValue', inspect.value) : '')
let generation = 0

async function loadSource(file: File | null): Promise<void> {
  const token = ++generation
  source.value = null
  inspect.value = null
  if (!file || file.size > MAX_TOOLKIT_FILE_BYTES || typeof createImageBitmap !== 'function') return
  let bitmap: ImageBitmap | null = null
  try {
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      bitmap = await createImageBitmap(file)
    }
    if (token !== generation || !bitmap) return
    if (bitmap.width < 1 || bitmap.height < 1 || bitmap.width > MAX_GRID_SOURCE_EDGE || bitmap.height > MAX_GRID_SOURCE_EDGE || bitmap.width * bitmap.height > MAX_GRID_SOURCE_PIXELS) return
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return
    context.drawImage(bitmap, 0, 0)
    const imageData = context.getImageData(0, 0, bitmap.width, bitmap.height)
    if (token === generation) source.value = { width: bitmap.width, height: bitmap.height, data: imageData.data }
  } catch {
    if (token === generation) source.value = null
  } finally {
    bitmap?.close()
  }
}

watch(() => props.file, (file) => { void loadSource(file) }, { immediate: true })
onBeforeUnmount(() => { generation += 1 })

function onPointer(event: MouseEvent): void {
  const element = imageEl.value
  const report = props.result?.pixelGrid
  const pixels = source.value
  if (!element || !report || !pixels) return
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const outputX = (event.clientX - rect.left) * (report.outputWidth / rect.width)
  const outputY = (event.clientY - rect.top) * (report.outputHeight / rect.height)
  const x = Math.floor((outputX - report.rulerPx) / report.scale)
  const y = Math.floor((outputY - report.rulerPx) / report.scale)
  if (x < 0 || y < 0 || x >= pixels.width || y >= pixels.height) {
    inspect.value = null
    return
  }
  const at = (y * pixels.width + x) * 4
  inspect.value = { x, y, r: pixels.data[at], g: pixels.data[at + 1], b: pixels.data[at + 2], a: pixels.data[at + 3] }
}
</script>

<style scoped>
.pixel-grid-preview-wrap {
  overflow: auto;
  max-height: 70vh;
}
.pixel-grid-preview-image {
  display: block;
  max-width: 100%;
  height: auto;
  image-rendering: pixelated;
  cursor: crosshair;
}
</style>
