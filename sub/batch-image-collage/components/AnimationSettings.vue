<script setup lang="ts">
/**
 * Animation controls, loaded only after the user enables animation.
 *
 * These controls plus the plan summary were part of the tool's initial chunk; they are
 * the largest optional block in the form, and most visitors never turn animation on.
 * Keeping them in an async component pays for the slot-replacement UI without raising
 * the bundle budget again.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { AnimationSpec } from '../types/config'

const animation = defineModel<AnimationSpec>({ required: true })

const plan = defineModel<{ frames: number; estimatedEncodeMs: number; warnings: string[] }>('plan', {
  required: true,
})
const degraded = defineModel<boolean>('degraded', { required: true })

const { t } = useI18n()

const formatOptions = computed(() => [
  { title: t('collage.animation.formatGif'), value: 'gif' },
  { title: t('collage.animation.formatApng'), value: 'apng' },
])
const fpsOptions = [5, 10, 15, 24].map((value) => ({ title: String(value), value }))
const durationOptions = [1000, 2000, 3000, 5000, 10_000].map((value) => ({ title: `${value / 1000}s`, value }))
const loopOptions = [
  { title: t('collage.animation.loopForever'), value: 0 },
  { title: '1', value: 1 },
  { title: '3', value: 3 },
  { title: '5', value: 5 },
]
const motionOptions = computed(() => [
  { title: t('collage.animation.motionSlide'), value: 'slide' },
  { title: t('collage.animation.motionReshuffle'), value: 'reshuffle' },
])

const summaryParams = computed(() => ({
  frames: plan.value.frames,
  seconds: Math.max(1, Math.round(plan.value.estimatedEncodeMs / 1000)),
}))
</script>

<template>
  <v-row dense class="mt-1">
    <v-col cols="12" sm="6">
      <v-select
        v-model="animation.format"
        :items="formatOptions"
        :label="t('collage.animation.format')"
        density="compact"
        variant="outlined"
        hide-details
        data-testid="collage-animate-format"
      />
    </v-col>
    <v-col cols="6" sm="3">
      <v-select
        v-model.number="animation.fps"
        :items="fpsOptions"
        :label="t('collage.animation.fps')"
        density="compact"
        variant="outlined"
        hide-details
        data-testid="collage-animate-fps"
      />
    </v-col>
    <v-col cols="6" sm="3">
      <v-select
        v-model.number="animation.durationMs"
        :items="durationOptions"
        :label="t('collage.animation.duration')"
        density="compact"
        variant="outlined"
        hide-details
        data-testid="collage-animate-duration"
      />
    </v-col>
    <v-col cols="6" sm="3">
      <v-select
        v-model.number="animation.loop"
        :items="loopOptions"
        :label="t('collage.animation.loop')"
        density="compact"
        variant="outlined"
        hide-details
        data-testid="collage-animate-loop"
      />
    </v-col>
    <v-col cols="6" sm="3">
      <v-select
        v-model="animation.motion"
        :items="motionOptions"
        :label="t('collage.animation.motion')"
        density="compact"
        variant="outlined"
        hide-details
        data-testid="collage-animate-motion"
      />
    </v-col>
  </v-row>

  <p class="text-caption text-medium-emphasis mt-2" data-testid="collage-animate-summary">
    {{ t('collage.animation.summary', summaryParams) }}
  </p>
  <p v-if="degraded" class="text-caption text-warning" data-testid="collage-animate-degraded">
    {{ t('collage.animation.motionDegraded') }}
  </p>
  <p v-if="plan.warnings.length > 0" class="text-caption text-warning" data-testid="collage-animate-clamped">
    {{ t('collage.animation.clamped', summaryParams) }}
  </p>
</template>
