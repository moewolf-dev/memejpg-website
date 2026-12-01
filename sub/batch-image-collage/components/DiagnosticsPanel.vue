<template>
  <v-card
    variant="flat"
    class="glass-card pa-4 mt-4"
    data-testid="collage-task-panel"
    role="region"
    :aria-label="$t('collage.task.title')"
  >
    <div class="d-flex align-center mb-2">
      <h2 class="text-subtitle-1 font-weight-bold">{{ $t('collage.task.title') }}</h2>
      <v-spacer />
      <v-btn
        size="small"
        variant="text"
        data-testid="collage-diagnostics-copy"
        @click="copyDiagnostics"
      >
        {{ copied ? $t('collage.task.copied') : $t('collage.task.copy') }}
      </v-btn>
    </div>

    <v-alert
      v-if="stalled"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-2"
      data-testid="collage-stalled"
    >
      {{ $t('collage.task.stalled') }}
    </v-alert>

    <v-alert
      v-if="paused"
      type="info"
      variant="tonal"
      density="compact"
      class="mb-2"
      data-testid="collage-paused"
    >
      {{ $t('collage.task.paused') }}
    </v-alert>

    <v-table density="compact" class="mb-2">
      <tbody>
        <tr>
          <th class="text-left">{{ $t('collage.task.job') }}</th>
          <td data-testid="collage-task-job">{{ jobId || '—' }}</td>
        </tr>
        <tr>
          <th class="text-left">{{ $t('collage.task.stage') }}</th>
          <td data-testid="collage-task-stage" aria-live="polite">{{ $t(`collage.status.${status}`) }}</td>
        </tr>
        <tr>
          <th class="text-left">{{ $t('collage.task.progress') }}</th>
          <td data-testid="collage-task-progress" aria-live="polite">
            {{ progress?.current ?? 0 }}/{{ progress?.total ?? 0 }}
            <span v-if="progress?.percent !== null && progress?.percent !== undefined">· {{ progress.percent }}%</span>
            <span v-else>· {{ $t('collage.task.calculating') }}</span>
          </td>
        </tr>
        <tr>
          <th class="text-left">{{ $t('collage.task.elapsed') }}</th>
          <td>{{ elapsed }}<span v-if="eta"> · {{ $t('collage.task.eta', { eta }) }}</span></td>
        </tr>
        <tr v-if="error">
          <th class="text-left text-error">{{ $t('collage.error.code') }}</th>
          <td class="text-error" data-testid="collage-task-error">
            {{ error.code }} — {{ error.message }}
            <div v-if="recoveryKey" class="text-caption" data-testid="collage-error-action">
              {{ $t(recoveryKey) }}
            </div>
          </td>
        </tr>
      </tbody>
    </v-table>

    <div class="d-flex ga-2 mb-2">
      <v-btn
        v-if="downgrade"
        size="small"
        variant="tonal"
        color="primary"
        data-testid="collage-downgrade"
        @click="emit('downgrade')"
      >
        {{ $t('collage.task.downgrade', { edge: downgrade.edge }) }}
      </v-btn>
      <v-btn
        v-if="error && retry.allowed"
        size="small"
        variant="tonal"
        data-testid="collage-retry"
        :loading="retrying"
        @click="emit('retry')"
      >
        {{ $t('collage.task.retry', { left: retriesLeft }) }}
      </v-btn>
      <span
        v-else-if="error && retry.reason === 'exhausted'"
        class="text-caption text-medium-emphasis"
        data-testid="collage-retry-exhausted"
      >
        {{ $t('collage.task.exhausted') }}
      </span>
      <span v-if="retryWaitMs > 0" class="text-caption" data-testid="collage-retrying">
        {{ $t('collage.task.retrying', { seconds: Math.ceil(retryWaitMs / 1000) }) }}
      </span>
      <v-btn size="small" variant="text" @click="showLogs = !showLogs">
        {{ $t('collage.task.logs') }} ({{ logs.length }})
      </v-btn>
    </div>

    <pre v-if="showLogs" class="log-block" data-testid="collage-task-logs">{{ logText }}</pre>
  </v-card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import { buildDiagnosticReport } from '../tasks/diagnostics'
import type { LogEntry } from '../tasks/diagnostics'
import type { ProgressSnapshot } from '../tasks/progress'
import { formatDuration } from '../tasks/progress'
import type { RunStatus } from '../composables/useCollageWorkbench'
import { getError, isErrorCode, type ErrorCode } from '../data/error-codes'

const props = defineProps<{
  jobId: string
  status: RunStatus
  progress: ProgressSnapshot | null
  error: { code: string; message: string } | null
  stalled?: boolean
  paused?: boolean
  /** Suggested smaller size for the current failure (C-15). */
  downgrade?: { edge: number } | null
  /** Retry policy state (K-25). */
  retry?: { allowed: boolean; delayMs: number; reason?: 'exhausted' | 'not-retryable' }
  retryWaitMs?: number
  retriesLeft?: number
  logs: LogEntry[]
  buildId?: string
}>()

const emit = defineEmits<{ (event: 'retry'): void; (event: 'downgrade'): void }>()

const showLogs = ref(false)

const retry = computed(() => props.retry ?? { allowed: false, delayMs: 0 })
const retriesLeft = computed(() => props.retriesLeft ?? 0)
const retryWaitMs = computed(() => props.retryWaitMs ?? 0)
const retrying = computed(() => retryWaitMs.value > 0)
const copied = ref(false)

const elapsed = computed(() => formatDuration(props.progress?.elapsedMs ?? 0))

/** Recommended next action, straight from the error-code registry (F-07). */
const recoveryKey = computed(() => {
  const code = props.error?.code
  if (!code || !isErrorCode(code)) return ''
  try {
    return getError(code).actionKey
  } catch {
    return ''
  }
})
const eta = computed(() =>
  props.progress?.eta.kind === 'estimate' ? formatDuration(props.progress.eta.remainingMs) : '',
)

const logText = computed(() =>
  props.logs
    .slice(-30)
    .map((entry) => `${new Date(entry.at).toISOString()} ${entry.level} [${entry.stage}] ${entry.message}`)
    .join('\n'),
)

/**
 * Diagnostics are built from the same report used by the automation surface, so
 * a copied block always contains the code, category, stage and recent heartbeats.
 */
const reportText = computed(() =>
  buildDiagnosticReport({
    taskId: props.jobId || 'none',
    // Fall back to a stable code when the failure came from outside the executor.
    code: (props.error?.code ?? 'COL-9001') as ErrorCode,
    stage: props.progress?.stage ?? props.status,
    progress: props.progress ?? undefined,
    logs: props.logs,
    browser: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
    extra: props.buildId ? { build: props.buildId } : undefined,
  }).text,
)

async function copyDiagnostics(): Promise<void> {
  try {
    await navigator.clipboard.writeText(reportText.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    copied.value = false
  }
}

defineExpose({ reportText })
</script>

<style scoped>
.glass-card {
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.5);
}

.log-block {
  max-height: 220px;
  overflow: auto;
  padding: 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.06);
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
}
</style>
