<template>
  <section class="tk-card">
    <div class="tk-row" aria-live="polite" style="margin-bottom: 10px" :data-testid="`${prefix}-status`">
      <span v-if="status !== 'idle'" class="tk-chip" :class="statusClass">{{ statusLabel }}</span>
      <slot name="actions" />
    </div>
    <div v-if="isRunning" class="tk-progress"><span :style="{ width: `${percent}%` }"></span></div>
    <div v-if="lastError" class="tk-error" :data-testid="`${prefix}-error`">
      <strong>{{ $t('imageToolkit.error.generic') }}</strong> {{ $t(errorMessageKey(lastError.code)) }}
    </div>
    <slot />
    <div v-if="failures.length" style="margin-top: 10px" :data-testid="`${prefix}-failures`">
      <div v-for="failure in failures" :key="failure.id" class="tk-failure">
        <strong>{{ failure.name }}</strong> — {{ $t(errorMessageKey(failure.code)) }}
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { errorMessageKey } from '../core/errors'
import type { BatchFailure, BatchStatus } from '../composables/useBatchWorkbench'

const props = defineProps<{
  prefix: string
  status: BatchStatus
  percent: number
  isRunning: boolean
  lastError: { code: string; message: string } | null
  failures: BatchFailure[]
}>()
const { t } = useI18n()
const statusLabel = computed(() =>
  props.status === 'idle' ? '' : t(`imageToolkit.status.${props.status === 'succeeded' ? 'done' : props.status}`),
)
const statusClass = computed(() =>
  props.status === 'failed' ? 'warn' : props.status === 'succeeded' ? 'ok' : props.status === 'running' ? 'primary' : '',
)
</script>
