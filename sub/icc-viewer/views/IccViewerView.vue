<template>
  <main class="toolkit-page">
    <ToolkitHeader title-key="tools.iccViewer.name" description-key="tools.iccViewer.description" automation-test-id="icc-automation-open" @open="showApi = true" />

    <div class="toolkit-grid" style="margin-top: 18px">
      <div class="tk-col">
        <ToolkitSingleFilePicker
          prefix="icc"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          :entries="entries"
          :rejected="lastAdd?.rejected"
          :is-running="isRunning"
          @add="onPick"
          @clear="clearFiles"
        >
          <p class="tk-note">{{ $t('icc.readOnlyNote') }}</p>
        </ToolkitSingleFilePicker>

        <section class="tk-card">
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning" data-testid="icc-process" @click="runFromButton">
              {{ $t('imageToolkit.process') }}
            </button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" data-testid="icc-cancel" @click="cancelJob()">
              {{ $t('imageToolkit.cancel') }}
            </button>
          </div>
        </section>
      </div>

      <div class="tk-col">
        <ToolkitStatusCard prefix="icc" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span style="flex: 1"></span>
            <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="icc-download" @click="downloadResult(selectedResult)">
              {{ $t('nav.download') }}
            </button>
          </template>
          <p v-if="!selectedResult" class="tk-muted" style="margin: 0">{{ $t('icc.empty') }}</p>
          <template v-else>
            <p style="margin: 0 0 8px; font-size: 13px; font-weight: 700" data-testid="icc-result">
              {{ $t('icc.summary', { format: selectedResult.inputFormat.toUpperCase(), status: selectedResult.inspection.hasProfile ? $t('icc.found') : $t('icc.notFound') }) }}
            </p>
            <p v-if="!selectedResult.inspection.hasProfile" class="tk-muted" data-testid="icc-no-profile">{{ $t('icc.noProfile') }}</p>
            <template v-if="profile">
              <table class="tk-tag-table" data-testid="icc-profile-table">
                <tbody>
                  <tr v-for="row in profileRows" :key="row.key">
                    <th scope="row">{{ $t(row.labelKey) }}</th>
                    <td>{{ row.value }}</td>
                  </tr>
                </tbody>
              </table>
              <div v-if="profile.tags.length" class="tk-chips" data-testid="icc-tags">
                <span v-for="tag in profile.tags.slice(0, 24)" :key="tag.signature + tag.offset" class="tk-chip">{{ tag.signature }}</span>
              </div>
            </template>
            <div v-if="selectedResult.inspection.warnings.length" class="tk-error" style="margin-top: 8px" data-testid="icc-warnings">
              <strong>{{ $t('icc.warnings') }}:</strong> {{ selectedResult.inspection.warnings.join(', ') }}
            </div>
          </template>
        </ToolkitStatusCard>
      </div>
    </div>

    <ToolkitAutomationDialog v-model="showApi" namespace="memejpgIccViewer" slug="icc-viewer" tool="icc-viewer" test-id-prefix="icc" />
  </main>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import '../../image-toolkit/toolkit.css'
import '../../image-toolkit/i18n'
import ToolkitAutomationDialog from '../../image-toolkit/components/ToolkitAutomationDialog.vue'
import ToolkitHeader from '../../image-toolkit/components/ToolkitHeader.vue'
import ToolkitSingleFilePicker from '../../image-toolkit/components/ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from '../../image-toolkit/components/ToolkitStatusCard.vue'
import { MAX_ICC_FILE_BYTES, MAX_ICC_PROFILE_BYTES, normalizeIccConfig, type IccConfig } from '../../image-toolkit/core/icc'
import { processIccFile, type IccProcessedResult } from '../../image-toolkit/browser/icc-process'
import { useBatchWorkbench } from '../../image-toolkit/composables/useBatchWorkbench'

interface IccEntry { id: string; file: File }

const { t } = useI18n()
const config = ref<IccConfig>({})
const entries = shallowRef<IccEntry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
let idSequence = 0

function isIccInput(file: File): boolean {
  const type = file.type.toLowerCase()
  if (type === 'image/jpeg' || type === 'image/png' || type === 'image/webp') return true
  return /\.(jpe?g|png|webp)$/i.test(file.name)
}
function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
const { failures, selectedResult, status, percent, isRunning, lastError, clearResults, cancelJob, runFromButton, downloadResult } =
  useBatchWorkbench<IccEntry, IccProcessedResult, IccConfig>({
    tool: 'icc-viewer',
    prefix: 'ICC',
    jobPrefix: 'icc',
    zipPrefix: 'memejpg-icc-viewer',
    entries,
    config,
    normalizeConfig: normalizeIccConfig,
    processFile: (entry, jobConfig, usedNames) => processIccFile(entry.file, jobConfig, { id: entry.id, usedNames }),
    resultMeta: (result) => ({
      inputFormat: result.inputFormat,
      hasProfile: result.inspection.hasProfile,
      truncated: result.inspection.profile?.truncated ?? false,
      description: result.inspection.profile?.description ?? null,
      version: result.inspection.profile?.version ?? null,
      deviceClass: result.inspection.profile?.deviceClass ?? null,
      colorSpace: result.inspection.profile?.colorSpace ?? null,
      pcs: result.inspection.profile?.pcs ?? null,
      declaredBytes: result.inspection.profile?.declaredBytes ?? null,
      actualBytes: result.inspection.profile?.actualBytes ?? null,
      warnings: result.inspection.warnings,
    }),
    listFiles,
    capabilities: () => ({
      apiVersion: '1.0',
      tool: 'icc-viewer',
      readOnly: true,
      input: { formats: ['JPEG', 'PNG', 'WebP'], maxFiles: 1, maxFileBytes: MAX_ICC_FILE_BYTES, maxProfileBytes: MAX_ICC_PROFILE_BYTES },
      output: { formats: ['application/json'] },
    }),
  })

const profile = computed(() => selectedResult.value?.inspection.profile ?? null)
const profileRows = computed(() => {
  const item = profile.value
  if (!item) return []
  const rows: Array<{ key: string; labelKey: string; value: string | number }> = []
  if (item.description) rows.push({ key: 'description', labelKey: 'icc.description', value: item.description })
  if (item.copyright) rows.push({ key: 'copyright', labelKey: 'icc.copyright', value: item.copyright })
  if (item.version) rows.push({ key: 'version', labelKey: 'icc.version', value: item.version })
  if (item.deviceClass) rows.push({ key: 'deviceClass', labelKey: 'icc.deviceClass', value: item.deviceClass })
  if (item.colorSpace) rows.push({ key: 'colorSpace', labelKey: 'icc.colorSpace', value: item.colorSpace })
  if (item.pcs) rows.push({ key: 'pcs', labelKey: 'icc.pcs', value: item.pcs })
  if (item.created) rows.push({ key: 'created', labelKey: 'icc.created', value: item.created })
  if (item.platform) rows.push({ key: 'platform', labelKey: 'icc.platform', value: item.platform })
  if (item.renderingIntent !== null) rows.push({ key: 'intent', labelKey: 'icc.intent', value: t(`icc.intent${item.renderingIntent}`) })
  rows.push(
    { key: 'declaredBytes', labelKey: 'icc.declaredBytes', value: item.declaredBytes },
    { key: 'actualBytes', labelKey: 'icc.actualBytes', value: item.actualBytes },
    { key: 'truncated', labelKey: 'icc.truncated', value: item.truncated ? t('icc.truncatedYes') : t('icc.truncatedNo') },
    { key: 'tags', labelKey: 'icc.tags', value: item.tags.length },
  )
  return rows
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
  if (!isIccInput(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  idSequence += 1
  entries.value = [{ id: `icc-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
}
</script>
