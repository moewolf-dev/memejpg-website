<template>
  <div class="perspective-editor" data-testid="straighten-editor">
    <div class="perspective-toolbar">
      <button
        type="button"
        class="tk-btn tk-btn-sm tk-btn-tonal"
        :disabled="!file || isRunning || detecting"
        data-testid="straighten-auto"
        @click="runDetect"
      >
        {{ $t('straighten.autoDetect') }}
      </button>
      <span class="tk-muted" data-testid="straighten-detect-status" aria-live="polite">{{ statusText }}</span>
    </div>
    <div v-if="imageUrl" ref="stage" class="perspective-stage" data-testid="straighten-stage">
      <img :src="imageUrl" alt="" class="perspective-image" draggable="false" data-testid="straighten-source-preview" />
      <svg class="perspective-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon :points="polygonPoints" class="perspective-polygon" />
      </svg>
      <button
        v-for="(point, index) in corners"
        :key="index"
        type="button"
        class="perspective-handle"
        :style="{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }"
        :disabled="isRunning"
        :data-testid="`straighten-handle-${index}`"
        :aria-label="$t('straighten.handle', { index: index + 1 })"
        @pointerdown.stop="startDrag(index, $event)"
      >
        {{ index + 1 }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { detectPerspectiveFile } from '../../image-toolkit/browser/perspective-straighten-process'
import { defaultStraightenCorners, validateStraightenQuad, type StraightenPoint } from '../../image-toolkit/core/perspective-straighten'

const props = defineProps<{
  file: File | null
  config: { corners?: StraightenPoint[] | null; outputWidth?: number; outputHeight?: number }
  applyConfig: (input: unknown) => { config: unknown; warnings: unknown[] }
  isRunning: boolean
}>()

const imageUrl = ref<string | null>(null)
const stage = ref<HTMLElement | null>(null)
const detecting = ref(false)
const status = ref<'idle' | 'detecting' | 'auto' | 'fallback' | 'manual'>('idle')
let detectToken = 0
let dragIndex = -1

const fallbackCorners = defaultStraightenCorners()

const corners = computed<StraightenPoint[]>(() => {
  const configured = props.config.corners
  if (Array.isArray(configured) && configured.length === 4) return configured
  return fallbackCorners
})

const polygonPoints = computed(() => corners.value.map((point) => `${point.x * 100},${point.y * 100}`).join(' '))

const { t } = useI18n()
const statusText = computed(() => {
  if (status.value === 'detecting') return t('straighten.detecting')
  if (status.value === 'auto') return t('straighten.autoOk')
  if (status.value === 'fallback') return t('straighten.autoFallback')
  if (status.value === 'manual') return t('straighten.manual')
  return ''
})

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value
}

async function runDetect(): Promise<void> {
  if (!props.file || props.isRunning) return
  const file = props.file
  const token = ++detectToken
  detecting.value = true
  status.value = 'detecting'
  try {
    const detection = await detectPerspectiveFile(file)
    if (token !== detectToken) return
    if (detection) {
      props.applyConfig({ corners: detection.corners })
      status.value = 'auto'
    } else {
      props.applyConfig({ corners: defaultStraightenCorners() })
      status.value = 'fallback'
    }
  } catch {
    if (token !== detectToken) return
    props.applyConfig({ corners: defaultStraightenCorners() })
    status.value = 'fallback'
  } finally {
    if (token === detectToken) detecting.value = false
  }
}

function startDrag(index: number, event: PointerEvent): void {
  if (props.isRunning) return
  dragIndex = index
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', stopDrag, { once: true })
  window.addEventListener('pointercancel', stopDrag, { once: true })
  event.preventDefault()
}

function onMove(event: PointerEvent): void {
  if (dragIndex < 0 || !stage.value) return
  const rect = stage.value.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const x = clamp01((event.clientX - rect.left) / rect.width)
  const y = clamp01((event.clientY - rect.top) / rect.height)
  const next = corners.value.map((point) => ({ x: point.x, y: point.y }))
  next[dragIndex] = { x, y }
  try {
    validateStraightenQuad(next)
  } catch {
    return
  }
  props.applyConfig({ corners: next })
  status.value = 'manual'
}

function stopDrag(): void {
  dragIndex = -1
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', stopDrag)
  window.removeEventListener('pointercancel', stopDrag)
}

watch(
  () => props.file,
  (file) => {
    detectToken += 1
    if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
    imageUrl.value = file ? URL.createObjectURL(file) : null
    status.value = 'idle'
    detecting.value = false
    if (file) void runDetect()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  detectToken += 1
  stopDrag()
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
  imageUrl.value = null
})
</script>

<style scoped>
.perspective-editor {
  display: grid;
  gap: 10px;
}
.perspective-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.perspective-stage {
  position: relative;
  display: inline-block;
  max-width: calc(100% - 28px);
  margin: 0 14px;
  line-height: 0;
  touch-action: none;
  user-select: none;
}
.perspective-image {
  display: block;
  max-width: 100%;
  max-height: 360px;
  border-radius: 8px;
  background: repeating-conic-gradient(#d4d4d4 0% 25%, #f4f4f4 0% 50%) 50% / 16px 16px;
}
.perspective-overlay {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.perspective-polygon {
  fill: rgba(25, 118, 210, 0.12);
  stroke: rgb(25, 118, 210);
  stroke-width: 0.8;
  vector-effect: non-scaling-stroke;
}
.perspective-handle {
  position: absolute;
  z-index: 1;
  width: 26px;
  height: 26px;
  transform: translate(-50%, -50%);
  border-radius: 999px;
  border: 2px solid rgb(25, 118, 210);
  background: #fff;
  color: rgb(25, 118, 210);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  cursor: grab;
  touch-action: none;
}
.perspective-handle:disabled {
  cursor: default;
  opacity: 0.6;
}
</style>
