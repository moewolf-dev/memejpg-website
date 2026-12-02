<script setup lang="ts">
/**
 * Geometric thumbnail for a layout (I-02).
 *
 * Draws the layout's slot rectangles instead of a real collage: no image decoding,
 * no network, and it works before any image is picked. That is enough to tell a
 * honeycomb from a wave at 40px, which is the point of a thumbnail.
 */
import { onMounted, ref, watch } from 'vue'

import { getLayout } from '../core/layouts'
import { RandomSource } from '../core/random'

const props = withDefaults(
  defineProps<{
    layoutId: string
    /** Rendered size in CSS pixels; the canvas uses devicePixelRatio. */
    size?: number
  }>(),
  { size: 40 },
)

const canvas = ref<HTMLCanvasElement | null>(null)

function draw(): void {
  const element = canvas.value
  if (!element) return

  const ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1))
  const edge = props.size
  element.width = Math.round(edge * ratio)
  element.height = Math.round(edge * ratio)

  const context = element.getContext('2d')
  if (!context) return
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, edge, edge)

  const layout = getLayout(props.layoutId)
  if (!layout) return

  const count = Math.max(layout.minCount, Math.min(layout.maxCount, layout.recommendedCount))
  const slots = layout.compute({
    width: edge,
    height: edge,
    count,
    params: {},
    random: new RandomSource(1),
    gap: 1,
    padding: 2,
  })

  const colour = getComputedStyle(element).color || '#666'
  context.fillStyle = colour
  for (const slot of slots) {
    const width = Math.max(1, slot.width)
    const height = Math.max(1, slot.height)
    context.globalAlpha = 0.75
    context.fillRect(slot.x, slot.y, width, height)
  }
  context.globalAlpha = 1
}

onMounted(draw)
watch(() => [props.layoutId, props.size], draw)
watch(
  () => props.layoutId,
  () => requestAnimationFrame(draw),
)
</script>

<template>
  <canvas ref="canvas" :width="size" :height="size" aria-hidden="true" class="layout-thumb" :style="{ width: `${size}px`, height: `${size}px` }" />
</template>

<style scoped>
.layout-thumb {
  flex: 0 0 auto;
  border-radius: 4px;
  background: rgba(127, 127, 127, 0.12);
}
</style>
