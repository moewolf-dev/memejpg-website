<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.metadataCompare.name" description-key="tools.metadataCompare.description" automation-test-id="meta-automation-open" @open="showApi = true" />

    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <section class="tk-card">
          <div class="tk-diff-files">
            <div class="tk-dropzone" data-testid="meta-drop-a">
              <p class="tk-i27">{{ $t('meta.fileA') }}</p>
              <p class="tk-muted tk-name" data-testid="meta-file-info-a">{{ fileA ? fileA.name : '—' }}</p>
              <button type="button" class="tk-btn tk-btn-primary tk-btn-sm" data-testid="meta-choose-a" @click="inputA?.click()">
                {{ $t('imageToolkit.choose') }}
              </button>
              <input
                ref="inputA"
                class="d-none"
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                data-testid="meta-file-a"
                :aria-label="$t('meta.fileA')"
                @change="onPick('a', $event)"
              />
            </div>
            <div class="tk-dropzone" data-testid="meta-drop-b">
              <p class="tk-i27">{{ $t('meta.fileB') }}</p>
              <p class="tk-muted tk-name" data-testid="meta-file-info-b">{{ fileB ? fileB.name : '—' }}</p>
              <button type="button" class="tk-btn tk-btn-primary tk-btn-sm" data-testid="meta-choose-b" @click="inputB?.click()">
                {{ $t('imageToolkit.choose') }}
              </button>
              <input
                ref="inputB"
                class="d-none"
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                data-testid="meta-file-b"
                :aria-label="$t('meta.fileB')"
                @change="onPick('b', $event)"
              />
            </div>
          </div>
          <div class="tk-row tk-i25" >
            <button v-if="fileA || fileB" type="button" class="tk-btn tk-btn-text tk-btn-sm" :disabled="isRunning" data-testid="meta-clear" @click="clearPair">
              {{ $t('imageToolkit.clear') }}
            </button>
            <span v-if="lastAddRejected" class="tk-chip warn">{{ $t('imageToolkit.error.unsupported') }}</span>
          </div>
          <p class="tk-note">{{ $t('meta.note') }}</p>
          <p class="tk-muted tk-i8" >{{ $t('features.privacy.description') }}</p>
        </section>

        <section class="tk-card">
          <label class="tk-check">
            <input v-model="config.revealSensitive" type="checkbox" :disabled="isRunning" data-testid="meta-reveal-sensitive" />
            <span>{{ $t('meta.reveal') }}</span>
          </label>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!fileA || !fileB || isRunning" data-testid="meta-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="meta-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitStatusCard prefix="meta" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="meta-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <p v-if="!selectedResult" class="tk-muted tk-i7" >{{ $t('meta.empty') }}</p>
          <template v-else>
            <p  data-testid="meta-result" class="tk-i5">
              {{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}
            </p>
            <p class="tk-muted tk-i6"  data-testid="meta-summary">
              {{
                $t('meta.result', {
                  different: selectedResult.summary.different,
                  same: selectedResult.summary.same,
                  onlyA: selectedResult.summary.onlyA,
                  onlyB: selectedResult.summary.onlyB,
                  hidden: selectedResult.summary.hidden,
                })
              }}
            </p>
            <p v-if="diffRows.length === 0" class="tk-muted" data-testid="meta-identical">{{ $t('meta.identical') }}</p>
            <table v-else class="tk-tag-table" data-testid="meta-diff-table">
              <thead>
                <tr>
                  <th scope="col">{{ $t('meta.field') }}</th>
                  <th scope="col">{{ $t('meta.fileA') }}</th>
                  <th scope="col">{{ $t('meta.fileB') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in diffRows" :key="row.key">
                  <th scope="row" class="tk-mono">{{ row.key }}</th>
                  <td class="tk-mono">{{ showValue(row.a) }}</td>
                  <td class="tk-mono">{{ showValue(row.b) }}</td>
                </tr>
              </tbody>
            </table>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgMetadataCompare" slug="metadata-compare" tool="metadata-compare" test-id-prefix="meta" />
  </main>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/metadata-compare'

mergeToolkitCatalog(TOOLKIT_COPY)
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { ToolkitError } from '../../image-toolkit/core/errors'
import {
  DEFAULT_METADATA_COMPARE_CONFIG,
  normalizeMetadataCompareConfig,
  type MetadataCompareConfig,
} from '../../image-toolkit/core/metadata-compare'
import { formatBytes } from '../../image-toolkit/browser/image-io'
import {
  MAX_METADATA_FILE_BYTES,
  processMetadataCompareFiles,
  type MetadataCompareProcessedResult,
} from '../../image-toolkit/browser/metadata-compare-process'
import { configureSchema } from '../../image-toolkit/automation/schemas/metadata-compare'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface MetaEntry { id: string; file: File }

const { t } = useI18n()
const config = ref<MetadataCompareConfig>({ ...DEFAULT_METADATA_COMPARE_CONFIG })
const inputA = ref<HTMLInputElement | null>(null)
const inputB = ref<HTMLInputElement | null>(null)
const fileA = ref<File | null>(null)
const fileB = ref<File | null>(null)
const entries = shallowRef<MetaEntry[]>([])
const lastAddRejected = ref(false)
const showApi = ref(false)

watch([fileA, fileB], () => {
  entries.value = fileA.value && fileB.value ? [{ id: 'meta-pair', file: fileA.value }] : []
})

function isMetaInput(file: File): boolean {
  const type = file.type.toLowerCase()
  if (type === 'image/jpeg' || type === 'image/png' || type === 'image/webp') return true
  return /\.(jpe?g|png|webp)$/i.test(file.name)
}
function listFiles(): Array<Record<string, unknown>> {
  const files: Array<Record<string, unknown>> = []
  if (fileA.value) files.push({ id: 'meta-a', slot: 'a', name: fileA.value.name, size: fileA.value.size, type: fileA.value.type })
  if (fileB.value) files.push({ id: 'meta-b', slot: 'b', name: fileB.value.name, size: fileB.value.size, type: fileB.value.type })
  return files
}

const { failures, selectedResult, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<MetaEntry, MetadataCompareProcessedResult, MetadataCompareConfig>({
    tool: 'metadata-compare',
    prefix: 'META',
    jobPrefix: 'meta',
    zipPrefix: 'memejpg-metadata-compare',
    entries,
    config,
    normalizeConfig: normalizeMetadataCompareConfig,
    processFile: (entry, jobConfig, usedNames) => {
      if (!fileA.value || !fileB.value) return Promise.reject(new ToolkitError('META-1006', 'select two images'))
      return processMetadataCompareFiles(fileA.value, fileB.value, jobConfig, { id: entry.id, usedNames })
    },
    resultMeta: (result) => ({
      summary: result.summary,
      sensitiveHidden: result.sensitiveHidden,
      formatA: result.formatA,
      formatB: result.formatB,
    }),
    listFiles,
    configureSchema,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'metadata-compare',
      readOnly: true,
      input: { formats: ['JPEG', 'PNG', 'WebP'], maxFiles: 2, exactFiles: 2, maxFileBytes: MAX_METADATA_FILE_BYTES },
      output: { formats: ['application/json'] },
    }),
  })

const diffRows = computed(() => selectedResult.value?.comparison.fields.filter((row) => row.status !== 'same') ?? [])
function showValue(value: string | null): string {
  if (value === null) return '—'
  return value === '[hidden]' ? t('meta.hidden') : value
}
function onPick(slot: 'a' | 'b', event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  input.value = ''
  if (!file) return
  if (isRunning.value || !isMetaInput(file)) {
    lastAddRejected.value = true
    return
  }
  lastAddRejected.value = false
  if (slot === 'a') fileA.value = file
  else fileB.value = file
  clearResults()
}
function clearPair(): void {
  if (isRunning.value) return
  fileA.value = null
  fileB.value = null
  entries.value = []
  lastAddRejected.value = false
  clearResults()
}
</script>
