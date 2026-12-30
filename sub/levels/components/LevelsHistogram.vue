<template>
  <div class="levels-histogram-wrap">
    <div v-if="histogram" class="hist-chart" data-testid="levels-histogram" :data-included="histogram.includedPixels" :data-sampled="String(histogram.sampled)">
      <svg viewBox="0 0 255 100" preserveAspectRatio="none" role="img" :aria-label="$t('levels.histogram')">
        <polyline class="hist-line-red" :points="redPoints" data-testid="levels-histogram-r" />
        <polyline class="hist-line-green" :points="greenPoints" data-testid="levels-histogram-g" />
        <polyline class="hist-line-blue" :points="bluePoints" data-testid="levels-histogram-b" />
        <polyline class="hist-line-luminance" :points="lumaPoints" data-testid="levels-histogram-luma" />
      </svg>
    </div>
    <p v-else class="tk-muted" data-testid="levels-histogram-empty">{{ $t('levels.histogramEmpty') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

import { decodeFileToRgba } from '../../image-toolkit/browser/image-io'
import { computeHistogram, type HistogramResult } from '../../image-toolkit/core/histogram'
import { MAX_LEVELS_EDGE, MAX_LEVELS_PIXELS } from '../../image-toolkit/core/levels'

const props = defineProps<{ file?: File | null }>()
const histogram = ref<HistogramResult | null>(null)
let generation = 0

function pointsFor(bins: number[] | undefined): string {
  if (!bins || bins.length !== 256) return ''
  let max = 0
  for (const value of bins) if (value > max) max = value
  if (max <= 0) return ''
  const points: string[] = []
  for (let index = 0; index < bins.length; index += 1) {
    points.push(`${index},${(100 - (bins[index] / max) * 100).toFixed(2)}`)
  }
  return points.join(' ')
}

const redPoints = computed(() => pointsFor(histogram.value?.red))
const greenPoints = computed(() => pointsFor(histogram.value?.green))
const bluePoints = computed(() => pointsFor(histogram.value?.blue))
const lumaPoints = computed(() => pointsFor(histogram.value?.luminance))

watch(
  () => props.file,
  async (file) => {
    const token = ++generation
    histogram.value = null
    if (!file) return
    try {
      const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_LEVELS_PIXELS, maxEdge: MAX_LEVELS_EDGE })
      if (token !== generation) return
      const result = computeHistogram(decoded.data, decoded.width, decoded.height, decoded.width * decoded.height)
      if (token !== generation) return
      histogram.value = result
    } catch {
      if (token === generation) histogram.value = null
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  generation += 1
})
</script>

<style scoped>
.levels-histogram-wrap {
  margin: 8px 0 12px;
}
</style>
