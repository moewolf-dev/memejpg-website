<template>
  <v-container class="py-8 image-fit-page">
    <v-row class="mb-4">
      <v-col cols="12">
        <div class="d-flex flex-wrap ga-2 mb-3">
          <v-chip color="primary" variant="tonal" size="small" prepend-icon="mdi-shield-check">
            {{ $t('imageFit.badge.private') }}
          </v-chip>
          <v-chip color="primary" variant="tonal" size="small" prepend-icon="mdi-image-multiple-outline">
            {{ $t('imageFit.badge.batch') }}
          </v-chip>
          <v-chip color="primary" variant="tonal" size="small" prepend-icon="mdi-gift-outline">
            {{ $t('imageFit.badge.free') }}
          </v-chip>
        </div>
        <h1 class="text-h4 font-weight-bold text-high-emphasis font-modern mb-2">
          {{ $t(`${toolKey}.title`) }}
        </h1>
        <p class="text-body-1 text-medium-emphasis mb-3">{{ $t(`${toolKey}.subtitle`) }}</p>
        <v-btn
          variant="tonal"
          size="small"
          data-testid="imagefit-automation-open"
          @click="showApi = true"
        >
          <v-icon start icon="mdi-robot-outline" />
          {{ $t('imageFit.automation.open') }}
        </v-btn>
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" md="7">
        <!-- 1. Input -->
        <v-card variant="flat" class="glass-card pa-4 mb-4">
          <h2 class="text-h6 font-weight-bold mb-3">{{ $t('imageFit.input.title') }}</h2>
          <div
            class="dropzone pa-4 mb-3"
            :class="{ active: dragActive }"
            data-testid="imagefit-drop-zone"
            @dragenter.prevent="setDragActive(true)"
            @dragover.prevent
            @dragleave.prevent="setDragActive(false)"
            @drop.prevent="onDrop"
          >
            <div class="text-center">
              <v-icon size="38" color="primary" icon="mdi-cloud-upload-outline" class="mb-2" />
              <p class="text-body-2 text-medium-emphasis mb-3">
                {{ dragActive ? $t('imageFit.input.dropActive') : $t('imageFit.input.dropHint') }}
              </p>
              <div class="d-flex flex-wrap justify-center ga-2">
                <v-btn color="primary" data-testid="imagefit-choose-files" @click="fileInput?.click()">
                  <v-icon start icon="mdi-image-plus" />
                  {{ $t('imageFit.input.choose') }}
                </v-btn>
                <v-btn variant="tonal" data-testid="imagefit-choose-folder" @click="folderInput?.click()">
                  <v-icon start icon="mdi-folder-image" />
                  {{ $t('imageFit.input.folder') }}
                </v-btn>
                <v-btn
                  v-if="entries.length"
                  variant="text"
                  :disabled="isRunning"
                  data-testid="imagefit-clear-files"
                  @click="onClearFiles"
                >
                  {{ $t('imageFit.input.clear') }}
                </v-btn>
              </div>
            </div>
          </div>

          <input
            ref="fileInput"
            class="d-none"
            type="file"
            multiple
            accept="image/*,.svg,.avif,.apng,.bmp"
            data-testid="imagefit-file-input"
            :aria-label="$t('imageFit.input.choose')"
            @change="onPick"
          />
          <input
            ref="folderInput"
            class="d-none"
            type="file"
            webkitdirectory
            multiple
            data-testid="imagefit-folder-input"
            :aria-label="$t('imageFit.input.folder')"
            @change="onPick"
          />

          <p v-if="entries.length" class="text-body-2 text-medium-emphasis mb-1" data-testid="imagefit-file-count">
            {{
              entries.length === 1
                ? $t('imageFit.input.countOne', { count: entries.length })
                : $t('imageFit.input.countMany', { count: entries.length })
            }}
          </p>
          <p v-if="lastAdd?.duplicates" class="text-caption text-medium-emphasis mb-1">
            {{ $t('imageFit.input.duplicates', { count: lastAdd.duplicates }) }}
          </p>
          <p v-if="lastAdd?.rejected" class="text-caption text-warning mb-1">
            {{ $t('imageFit.input.rejected', { count: lastAdd.rejected }) }}
          </p>

          <div v-if="entries.length" class="file-list" role="group" :aria-label="$t('imageFit.input.listLabel')">
            <div
              v-for="entry in entries"
              :key="entry.id"
              class="file-row d-flex align-center"
              :data-testid="`imagefit-file-${entry.id}`"
            >
              <v-icon size="18" icon="mdi-image-outline" class="mr-2 flex-shrink-0" />
              <span class="text-caption text-truncate flex-grow-1">{{ entry.file.name }}</span>
              <span class="text-caption text-medium-emphasis mx-2 flex-shrink-0">
                {{ formatBytes(entry.file.size) }}
              </span>
              <v-btn
                icon="mdi-close"
                size="x-small"
                variant="text"
                :disabled="isRunning"
                :aria-label="$t('imageFit.input.remove', { name: entry.file.name })"
                :data-testid="`imagefit-remove-${entry.id}`"
                @click="removeFile(entry.id)"
              />
            </div>
          </div>
          <p v-else class="text-body-2 text-medium-emphasis" data-testid="imagefit-empty-state">
            {{ $t('imageFit.input.empty') }}
          </p>
          <p class="text-caption text-medium-emphasis mt-3 mb-0">
            <v-icon size="14" icon="mdi-lock-outline" class="mr-1" />
            {{ $t('imageFit.input.privacyNote') }}
          </p>
        </v-card>

        <!-- 2. Preset -->
        <v-card variant="flat" class="glass-card pa-4 mb-4">
          <h2 class="text-h6 font-weight-bold mb-3">{{ $t('imageFit.preset.title') }}</h2>
          <v-text-field
            v-model="query"
            :label="$t('imageFit.preset.search')"
            prepend-inner-icon="mdi-magnify"
            density="compact"
            variant="outlined"
            hide-details
            class="mb-3"
            data-testid="imagefit-preset-search"
          />
          <div class="preset-groups mb-3" role="group">
            <button
              v-for="item in groups"
              :key="item.value"
              type="button"
              class="preset-chip"
              :class="{ active: group === item.value }"
              :aria-pressed="group === item.value"
              :data-testid="`imagefit-group-${item.value}`"
              @click="group = item.value"
            >
              {{ $t(item.labelKey) }}
            </button>
          </div>

          <div class="preset-grid">
            <button
              v-for="preset in filteredPresets"
              :key="preset.id"
              type="button"
              class="preset-card"
              :class="{ active: config.presetId === preset.id }"
              :aria-pressed="config.presetId === preset.id"
              :data-testid="`imagefit-preset-${preset.id}`"
              @click="selectPreset(preset)"
            >
              <span class="preset-name">{{ $t(preset.nameKey) }}</span>
              <span class="preset-size">{{ presetPrimarySize(preset) }}</span>
              <span class="preset-sub">{{ presetSecondarySize(preset) }}</span>
            </button>
            <button
              type="button"
              class="preset-card preset-custom"
              :class="{ active: config.presetId === 'custom' }"
              :aria-pressed="config.presetId === 'custom'"
              data-testid="imagefit-preset-custom"
              @click="selectCustom"
            >
              <span class="preset-name">
                <v-icon size="15" icon="mdi-tune-variant" class="mr-1" />
                {{ $t('imageFit.preset.custom') }}
              </span>
              <span class="preset-sub">{{ $t('imageFit.output.title') }}</span>
            </button>
          </div>
          <p
            v-if="filteredPresets.length === 0"
            class="text-caption text-medium-emphasis mt-2 mb-0"
            data-testid="imagefit-preset-empty"
          >
            {{ $t('imageFit.preset.noResults') }}
          </p>
          <div v-if="currentPreset?.sourceUrl" class="mt-3">
            <a
              :href="currentPreset.sourceUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="text-caption text-primary"
            >
              <v-icon size="14" icon="mdi-open-in-new" class="mr-1" />
              {{ $t('imageFit.preset.source') }}
            </a>
          </div>
          <p class="text-caption text-medium-emphasis mt-3 mb-0">
            {{
              kind === 'document'
                ? $t('imageFit.preset.documentNote')
                : $t('imageFit.preset.avatarNote')
            }}
          </p>
        </v-card>

        <!-- 3. Output -->
        <v-card variant="flat" class="glass-card pa-4">
          <h2 class="text-h6 font-weight-bold mb-3">{{ $t('imageFit.output.title') }}</h2>

          <div class="text-body-2 mb-1">{{ $t('imageFit.output.format') }}</div>
          <v-btn-toggle
            v-model="formatModel"
            mandatory
            divided
            density="comfortable"
            color="primary"
            variant="outlined"
            class="mb-3"
            data-testid="imagefit-format"
            role="group"
            :aria-label="$t('imageFit.output.format')"
          >
            <v-btn
              value="image/png"
              :aria-pressed="config.format === 'image/png'"
              data-testid="imagefit-format-png"
            >
              PNG
            </v-btn>
            <v-btn
              value="image/jpeg"
              :aria-pressed="config.format === 'image/jpeg'"
              data-testid="imagefit-format-jpeg"
            >
              JPEG
            </v-btn>
          </v-btn-toggle>

          <div v-if="config.format === 'image/jpeg'" class="mb-3">
            <div class="text-body-2 mb-1">
              {{ $t('imageFit.output.qualityValue', { quality: qualityModel }) }}
            </div>
            <v-slider
              v-model="qualityModel"
              :name="$t('imageFit.output.quality')"
              :min="50"
              :max="100"
              :step="1"
              color="primary"
              track-fill-color="on-surface"
              thumb-color="on-surface"
              density="compact"
              hide-details
              data-testid="imagefit-quality"
            />
          </div>

          <div class="text-body-2 mb-1">{{ $t('imageFit.output.fit') }}</div>
          <v-btn-toggle
            v-model="fitModel"
            mandatory
            divided
            density="comfortable"
            color="primary"
            variant="outlined"
            class="mb-1"
            data-testid="imagefit-fit"
            role="group"
            :aria-label="$t('imageFit.output.fit')"
          >
            <v-btn value="cover" :aria-pressed="config.fit === 'cover'" data-testid="imagefit-fit-cover">
              {{ $t('imageFit.output.cover') }}
            </v-btn>
            <v-btn
              value="contain"
              :aria-pressed="config.fit === 'contain'"
              data-testid="imagefit-fit-contain"
            >
              {{ $t('imageFit.output.contain') }}
            </v-btn>
          </v-btn-toggle>
          <p class="text-caption text-medium-emphasis mb-3">
            {{ config.fit === 'cover' ? $t('imageFit.output.coverHint') : $t('imageFit.output.containHint') }}
          </p>

          <div class="d-flex flex-wrap align-center ga-3 mb-1">
            <div class="text-body-2">{{ $t('imageFit.output.background') }}</div>
            <input
              v-model="backgroundModel"
              type="color"
              class="background-input"
              :disabled="config.transparent"
              :aria-label="$t('imageFit.output.background')"
              data-testid="imagefit-background"
            />
            <code class="text-caption">{{ config.background }}</code>
            <v-checkbox
              v-if="config.format === 'image/png'"
              v-model="transparentModel"
              :label="$t('imageFit.output.transparent')"
              density="compact"
              hide-details
              data-testid="imagefit-transparent"
            />
          </div>
          <p class="text-caption text-medium-emphasis mb-3">{{ $t('imageFit.output.backgroundHint') }}</p>

          <!-- Document-only controls -->
          <template v-if="kind === 'document'">
            <template v-if="config.presetId !== 'custom'">
              <div class="d-flex flex-wrap align-end ga-3 mb-2">
                <v-text-field
                  :model-value="dpiInput"
                  :label="$t('imageFit.output.dpi')"
                  type="number"
                  :min="MIN_DPI"
                  :max="MAX_DPI"
                  density="compact"
                  variant="outlined"
                  hide-details
                  hide-spin-buttons
                  style="max-width: 200px"
                  data-testid="imagefit-dpi"
                  @update:model-value="onDpiInput"
                  @blur="commitDpi"
                  @keydown.enter="commitDpi"
                />
                <span class="text-caption text-medium-emphasis mb-2" data-testid="imagefit-output-size">
                  {{ $t('imageFit.preset.pixels', { width: config.width, height: config.height }) }}
                </span>
              </div>
              <p class="text-caption text-medium-emphasis mb-3">{{ $t('imageFit.output.dpiHint') }}</p>
            </template>
            <template v-else>
              <div class="d-flex flex-wrap ga-3 mb-2">
                <v-text-field
                  v-model.number="customWidthMm"
                  :label="$t('imageFit.output.widthMm')"
                  type="number"
                  min="1"
                  :max="mmMax"
                  step="0.1"
                  density="compact"
                  variant="outlined"
                  hide-details
                  hide-spin-buttons
                  style="max-width: 160px"
                  data-testid="imagefit-custom-width-mm"
                  @update:model-value="applyCustomMm"
                />
                <v-text-field
                  v-model.number="customHeightMm"
                  :label="$t('imageFit.output.heightMm')"
                  type="number"
                  min="1"
                  :max="mmMax"
                  step="0.1"
                  density="compact"
                  variant="outlined"
                  hide-details
                  hide-spin-buttons
                  style="max-width: 160px"
                  data-testid="imagefit-custom-height-mm"
                  @update:model-value="applyCustomMm"
                />
              </div>
              <div class="d-flex flex-wrap align-end ga-3 mb-2">
                <v-text-field
                  :model-value="dpiInput"
                  :label="$t('imageFit.output.dpi')"
                  type="number"
                  :min="MIN_DPI"
                  :max="MAX_DPI"
                  density="compact"
                  variant="outlined"
                  hide-details
                  hide-spin-buttons
                  style="max-width: 200px"
                  data-testid="imagefit-dpi"
                  @update:model-value="onDpiInput"
                  @blur="commitDpi"
                  @keydown.enter="commitDpi"
                />
                <span class="text-caption text-medium-emphasis mb-2" data-testid="imagefit-output-size">
                  {{ $t('imageFit.preset.pixels', { width: config.width, height: config.height }) }}
                </span>
              </div>
              <p class="text-caption text-medium-emphasis mb-3">{{ $t('imageFit.output.dpiHint') }}</p>
            </template>
          </template>

          <!-- Avatar-only controls -->
          <template v-else>
            <v-text-field
              v-if="config.presetId === 'custom'"
              v-model.number="customSquare"
              :label="$t('imageFit.output.squareSize')"
              type="number"
              min="1"
              :max="MAX_EDGE"
              density="compact"
              variant="outlined"
              hide-details
              hide-spin-buttons
              style="max-width: 220px"
              class="mb-3"
              data-testid="imagefit-custom-square"
              @update:model-value="applyCustomSquare"
            />
            <p v-else class="text-body-2 text-medium-emphasis mb-3" data-testid="imagefit-output-size">
              {{ $t('imageFit.preset.pixels', { width: config.width, height: config.height }) }}
            </p>
          </template>

          <p class="text-caption text-medium-emphasis mb-3">{{ $t('imageFit.output.maxNote') }}</p>

          <div class="d-flex flex-wrap ga-2 align-center">
            <v-btn
              color="primary"
              :disabled="!canProcess"
              :loading="isRunning"
              data-testid="imagefit-process"
              @click="onProcess"
            >
              <v-icon start icon="mdi-auto-fix" />
              {{
                entries.length === 1
                  ? $t('imageFit.action.processOne')
                  : $t('imageFit.action.process', { count: entries.length })
              }}
            </v-btn>
            <v-btn
              v-if="isRunning"
              variant="tonal"
              data-testid="imagefit-cancel"
              @click="onCancel"
            >
              {{ $t('imageFit.action.cancel') }}
            </v-btn>
            <v-btn
              variant="text"
              :disabled="isRunning"
              data-testid="imagefit-reset"
              @click="resetSettings"
            >
              {{ $t('imageFit.output.reset') }}
            </v-btn>
          </div>
        </v-card>
      </v-col>

      <!-- Preview / results -->
      <v-col cols="12" md="5">
        <v-card variant="flat" class="glass-card pa-4" data-testid="imagefit-preview-card">
          <div class="d-flex align-center justify-space-between mb-2">
            <h2 class="text-h6 font-weight-bold">{{ $t('imageFit.results.title') }}</h2>
            <span v-if="isRunning" class="text-caption">{{ percent }}%</span>
          </div>
          <div
            class="modern-progress mb-3"
            :class="{ error: status === 'failed' }"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="Math.round(percent)"
            data-testid="imagefit-progress"
            :aria-label="$t('imageFit.results.title')"
          >
            <span :style="{ width: `${percent}%` }"></span>
          </div>
          <p class="text-body-2 text-medium-emphasis mb-3" aria-live="polite" data-testid="imagefit-status">
            {{ statusMessage }}
          </p>

          <template v-if="selectedResult && previewUrl">
            <div class="preview-stage mb-3">
              <img
                :src="previewUrl"
                :alt="$t('imageFit.results.preview')"
                data-testid="imagefit-preview"
              />
            </div>
            <div class="text-body-2 font-weight-medium text-truncate">{{ selectedResult.name }}</div>
            <div class="text-caption text-medium-emphasis mb-2">
              {{
                $t('imageFit.results.bytes', {
                  size: formatBytes(selectedResult.bytes),
                  width: selectedResult.width,
                  height: selectedResult.height,
                })
              }}
            </div>
            <div class="d-flex flex-wrap ga-2 mb-3">
              <v-btn
                color="success"
                variant="tonal"
                size="small"
                data-testid="imagefit-download-one"
                @click="downloadOne(selectedResult)"
              >
                <v-icon start icon="mdi-download" />
                {{ $t('imageFit.action.downloadOne') }}
              </v-btn>
              <v-btn
                variant="tonal"
                size="small"
                :loading="zipping"
                data-testid="imagefit-download-zip"
                @click="downloadZip"
              >
                <v-icon start icon="mdi-folder-zip-outline" />
                {{ $t('imageFit.action.downloadZip') }}
              </v-btn>
            </div>
          </template>
          <p v-else class="text-body-2 text-medium-emphasis" data-testid="imagefit-results-empty">
            {{ $t('imageFit.results.empty') }}
          </p>

          <div v-if="results.length > 1" class="result-list mt-3" role="group" :aria-label="$t('imageFit.results.title')">
            <div v-for="result in results" :key="result.id" class="result-row d-flex align-center">
              <button
                type="button"
                class="result-select text-left flex-grow-1"
                :aria-label="$t('imageFit.results.selectAria', { name: result.name })"
                :aria-pressed="selectedResult?.id === result.id"
                @click="selectedResultId = result.id"
              >
                <v-icon
                  :icon="selectedResult?.id === result.id ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank'"
                  size="16"
                  color="primary"
                  class="mr-1"
                />
                <span class="text-caption text-truncate">{{ result.name }}</span>
              </button>
              <v-btn
                icon="mdi-download"
                size="x-small"
                variant="text"
                :aria-label="$t('imageFit.results.downloadAria', { name: result.name })"
                :data-testid="`imagefit-download-${result.id}`"
                @click="downloadOne(result)"
              />
            </div>
          </div>

          <div v-if="failures.length" class="mt-4" data-testid="imagefit-failures">
            <h3 class="text-subtitle-2 font-weight-bold mb-2">{{ $t('imageFit.results.failedTitle') }}</h3>
            <div v-for="failure in failures" :key="failure.id" class="failure-row mb-2">
              <div class="text-caption font-weight-medium">{{ failure.name }}</div>
              <div class="text-caption text-error">{{ localizedFailure(failure) }}</div>
              <div class="text-caption text-medium-emphasis">
                {{ $t('imageFit.error.code', { code: failure.code }) }}
              </div>
            </div>
          </div>
          <v-alert
            v-if="zipFailed"
            type="error"
            variant="tonal"
            density="compact"
            class="mt-3 text-caption"
            role="alert"
            data-testid="imagefit-zip-error"
          >
            {{ $t('imageFit.error.zip') }}
          </v-alert>
        </v-card>
      </v-col>
    </v-row>

    <section class="mt-8">
      <h2 class="text-h5 font-weight-bold mb-3">{{ $t('imageFit.faq.title') }}</h2>
      <v-expansion-panels variant="accordion">
        <v-expansion-panel v-for="index in 4" :key="index">
          <v-expansion-panel-title>{{ $t(`${toolKey}.faq.q${index}`) }}</v-expansion-panel-title>
          <v-expansion-panel-text>{{ $t(`${toolKey}.faq.a${index}`) }}</v-expansion-panel-text>
        </v-expansion-panel>
      </v-expansion-panels>
    </section>

    <p class="text-caption text-medium-emphasis text-center mt-8 mb-0">
      {{ $t('imageFit.footer.privacy') }}
    </p>

    <AutomationDialog
      v-if="showApi"
      v-model="showApi"
      :namespace="apiNamespace"
      :slug="slug"
    />
  </v-container>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import '../i18n'
import { errorMessageKey } from '../core/errors'
import { MAX_DPI, MAX_EDGE, MIN_DPI, checkOutputSize, fitWithinLimits, mmToPixels } from '../core/limits'
import type { FitGroup, FitKind, FitPreset, ProcessedFile } from '../core/types'
import { findPreset, presetsForKind } from '../data/presets'
import { installImageFitApi, type InstalledFitApi } from '../automation/window-api'
import { useImageFitWorkbench, type FitFailure } from '../composables/useImageFitWorkbench'
import { buildZip, zipName } from '../browser/zip'
import { downloadBlob } from '../browser/download'

const AutomationDialog = defineAsyncComponent(() => import('./AutomationDialog.vue'))

const props = defineProps<{
  kind: FitKind
  toolKey: 'documentPhoto' | 'socialAvatar'
  namespace: string
  apiProperty: 'memejpgDocumentPhoto' | 'memejpgSocialAvatar'
  slug: string
}>()

const { t, locale } = useI18n()
const workbench = useImageFitWorkbench(props.kind)
const {
  config,
  entries,
  results,
  failures,
  status,
  jobId,
  completed,
  total,
  failed,
  percent,
  isRunning,
  canProcess,
  selectedResult,
  selectedResultId,
  previewUrl,
  lastError,
  dragActive,
  addFiles,
  removeFile,
  clearFiles,
  setDragActive,
  applyConfig,
  resetConfig,
  snapshot,
  startJob,
  cancelJob,
} = workbench

const fileInput = ref<HTMLInputElement | null>(null)
const folderInput = ref<HTMLInputElement | null>(null)
const showApi = ref(false)
const zipping = ref(false)
const zipFailed = ref(false)
const query = ref('')
const group = ref<'all' | FitGroup>(props.kind === 'document' ? 'china' : 'social')
const lastAdd = ref<{ duplicates: number; rejected: number } | null>(null)
const customWidthMm = ref(25)
const customHeightMm = ref(35)
const customSquare = ref(512)

const apiNamespace = computed(() => `window.${props.namespace}.v1`)
const currentPreset = computed(() => {
  if (config.value.presetId === 'custom') return undefined
  return findPreset(props.kind, config.value.presetId)
})
const mmMax = computed(() => Math.floor((MAX_EDGE * 25.4) / config.value.dpi))

const groupList = computed<Array<{ value: 'all' | FitGroup; labelKey: string }>>(() => {
  const base = [{ value: 'all' as const, labelKey: 'imageFit.preset.all' }]
  if (props.kind === 'document') {
    return [
      ...base,
      { value: 'china', labelKey: 'imageFit.preset.group.china' },
      { value: 'passport', labelKey: 'imageFit.preset.group.passport' },
      { value: 'print', labelKey: 'imageFit.preset.group.print' },
    ]
  }
  return [
    ...base,
    { value: 'social', labelKey: 'imageFit.preset.group.social' },
    { value: 'creator', labelKey: 'imageFit.preset.group.creator' },
    { value: 'developer', labelKey: 'imageFit.preset.group.developer' },
  ]
})
const groups = computed(() => groupList.value)

const filteredPresets = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return presetsForKind(props.kind).filter((preset) => {
    if (group.value !== 'all' && preset.group !== group.value) return false
    if (needle === '') return true
    return t(preset.nameKey).toLowerCase().includes(needle) || preset.id.includes(needle)
  })
})

const statusMessage = computed(() => {
  switch (status.value) {
    case 'running':
      return t('imageFit.status.running', { done: completed.value, total: total.value })
    case 'succeeded': {
      const success =
        results.value.length === 1
          ? t('imageFit.status.succeededOne')
          : t('imageFit.status.succeededMany', { count: results.value.length })
      return failed.value > 0 ? `${success} · ${t('imageFit.status.partial', { failed: failed.value })}` : success
    }
    case 'failed':
      return t('imageFit.status.failed')
    case 'cancelled':
      return t('imageFit.status.cancelled')
    default:
      return t('imageFit.status.idle')
  }
})

const formatModel = computed({
  get: () => config.value.format,
  set: (value: string) => {
    applyConfig({ format: value })
  },
})

const fitModel = computed({
  get: () => config.value.fit,
  set: (value: string) => {
    applyConfig({ fit: value })
  },
})

const qualityModel = computed({
  get: () => Math.round(config.value.quality * 100),
  set: (value: number | number[]) => {
    const next = Array.isArray(value) ? value[0] : value
    applyConfig({ quality: Number(next) / 100 })
  },
})

const transparentModel = computed({
  get: () => config.value.transparent,
  set: (value: boolean | null) => {
    applyConfig({ transparent: value === true })
  },
})

const backgroundModel = computed({
  get: () => config.value.background,
  set: (value: string) => {
    applyConfig({ background: value })
  },
})

// Keep the field's text separate from the committed config. Clamping every
// keystroke made normal entry impossible: typing "600" became 72 → 720 → 1200.
const dpiInput = ref(String(config.value.dpi))

watch(
  () => config.value.dpi,
  (dpi) => {
    if (Number(dpiInput.value) !== dpi) dpiInput.value = String(dpi)
  },
)

function applyDpi(dpi: number): void {
  if (dpi === config.value.dpi) return
  if (props.kind === 'document' && config.value.presetId === 'custom') {
    applyConfig({ dpi })
    applyConfig({
      width: mmToPixels(customWidthMm.value, dpi),
      height: mmToPixels(customHeightMm.value, dpi),
    })
  } else {
    applyConfig({ dpi })
  }
}

// Apply an in-range integer immediately so normal typing is not lost when the
// user goes straight to Process. Partial/out-of-range text waits for commitDpi.
function onDpiInput(value: string | number): void {
  dpiInput.value = String(value ?? '')
  const parsed = Number(dpiInput.value)
  if (dpiInput.value === '' || !Number.isFinite(parsed) || !Number.isInteger(parsed)) return
  if (parsed < MIN_DPI || parsed > MAX_DPI) return
  applyDpi(parsed)
}

function commitDpi(): void {
  const parsed = Number(dpiInput.value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    dpiInput.value = String(config.value.dpi)
    return
  }
  const dpi = Math.max(MIN_DPI, Math.min(MAX_DPI, Math.round(parsed)))
  dpiInput.value = String(dpi)
  applyDpi(dpi)
}

watch(
  () => props.kind,
  (kind) => {
    group.value = kind === 'document' ? 'china' : 'social'
    if (kind === 'document') {
      customWidthMm.value = 25
      customHeightMm.value = 35
    } else {
      customSquare.value = 512
    }
  },
)

watch(
  () => results.value.length,
  () => {
    zipFailed.value = false
  },
)

function formatDecimal(value: number, digits: number): string {
  return value.toLocaleString(locale.value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${formatDecimal(bytes / 1024, 1)} KB`
  return `${formatDecimal(bytes / 1024 / 1024, 2)} MB`
}

function numberText(value: number): string {
  return value.toLocaleString(locale.value)
}

function presetPrimarySize(preset: FitPreset): string {
  if (preset.kind === 'document') {
    return t('imageFit.preset.mm', { width: numberText(preset.widthMm), height: numberText(preset.heightMm) })
  }
  return t('imageFit.preset.pixels', { width: preset.width, height: preset.height })
}

function presetSecondarySize(preset: FitPreset): string {
  if (preset.kind === 'document') {
    return t('imageFit.preset.pixels', {
      width: mmToPixels(preset.widthMm, config.value.dpi),
      height: mmToPixels(preset.heightMm, config.value.dpi),
    })
  }
  return t(`imageFit.preset.group.${preset.group}`)
}

function selectPreset(preset: FitPreset): void {
  if (isRunning.value) return
  if (preset.kind === 'document') {
    applyConfig({ presetId: preset.id, dpi: preset.dpi })
  } else {
    applyConfig({ presetId: preset.id })
  }
}

function selectCustom(): void {
  if (isRunning.value) return
  if (props.kind === 'document') {
    const preset = currentPreset.value
    if (preset?.kind === 'document') {
      customWidthMm.value = preset.widthMm
      customHeightMm.value = preset.heightMm
    }
    applyConfig({ presetId: 'custom' })
  } else {
    customSquare.value = config.value.width
    applyConfig({ presetId: 'custom', width: customSquare.value })
  }
}

function applyCustomMm(): void {
  if (props.kind !== 'document') return
  const widthMm = Number(customWidthMm.value)
  const heightMm = Number(customHeightMm.value)
  if (!Number.isFinite(widthMm) || !Number.isFinite(heightMm) || widthMm <= 0 || heightMm <= 0) return
  customWidthMm.value = Math.min(mmMax.value, widthMm)
  customHeightMm.value = Math.min(mmMax.value, heightMm)
  const width = mmToPixels(customWidthMm.value, config.value.dpi)
  const height = mmToPixels(customHeightMm.value, config.value.dpi)
  if (!checkOutputSize(width, height).ok) {
    const bounded = fitWithinLimits(width, height)
    applyConfig({ presetId: 'custom', width: bounded.width, height: bounded.height })
    return
  }
  applyConfig({ presetId: 'custom', width, height })
}

function applyCustomSquare(): void {
  if (props.kind !== 'avatar') return
  const value = Number(customSquare.value)
  if (!Number.isFinite(value) || value < 1) return
  customSquare.value = Math.min(MAX_EDGE, Math.round(value))
  applyConfig({ presetId: 'custom', width: customSquare.value })
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement
  if (input.files && input.files.length > 0) {
    lastAdd.value = addFiles(input.files)
  }
  input.value = ''
}

function onDrop(event: DragEvent): void {
  setDragActive(false)
  const files = event.dataTransfer?.files
  if (files && files.length > 0) lastAdd.value = addFiles(files)
}

function onClearFiles(): void {
  lastAdd.value = null
  clearFiles()
}

function resetSettings(): void {
  resetConfig()
  lastAdd.value = null
}

function localizedFailure(failure: FitFailure): string {
  return t(errorMessageKey(failure.code), { name: failure.name })
}

function downloadOne(result: ProcessedFile): void {
  downloadBlob(result.blob, result.name)
}

async function downloadZip(): Promise<void> {
  if (zipping.value || results.value.length === 0) return
  zipping.value = true
  zipFailed.value = false
  try {
    const blob = await buildZip(results.value)
    downloadBlob(blob, zipName(props.kind))
  } catch {
    lastError.value = { code: 'FIT-9001', message: 'could not create ZIP' }
    zipFailed.value = true
  } finally {
    zipping.value = false
  }
}

async function onProcess(): Promise<void> {
  try {
    await startJob()
  } catch {
    // The button is disabled with no files; an unexpected error remains visible in
    // the results panel through the workbench snapshot.
  }
}

function onCancel(): void {
  cancelJob(jobId.value ?? undefined)
}

function listFiles() {
  return entries.value.map((entry) => ({
    id: entry.id,
    name: entry.file.name,
    size: entry.file.size,
    type: entry.file.type,
  }))
}

let installedApi: InstalledFitApi | null = null

function installApi(): void {
  installedApi = installImageFitApi(
    window,
    {
      kind: props.kind,
      listFiles,
      getConfig: () => ({ ...config.value }),
      applyConfig: (input) => applyConfig(input),
      getJob: (id) => snapshot(id),
      startJob: async () => startJob(),
      cancelJob: (id) => cancelJob(id),
      lastError: () => (lastError.value ? { ...lastError.value } : null),
    },
    props.apiProperty,
  )

}

onMounted(installApi)
onBeforeUnmount(() => {
  installedApi?.dispose()
  // Navigating away unmounts the page but not the async batch loop. Stop
  // between photos instead of continuing to decode files for a discarded view.
  if (isRunning.value) cancelJob(jobId.value ?? undefined)
})
</script>

<style scoped>
.image-fit-page {
  max-width: 1320px;
}

.glass-card {
  background: rgba(255, 255, 255, 0.76);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.5);
}

.dropzone {
  border: 1.5px dashed rgba(25, 118, 210, 0.32);
  border-radius: 14px;
  background: rgba(25, 118, 210, 0.035);
  transition: border-color 0.15s ease, background 0.15s ease;
}

.dropzone.active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(25, 118, 210, 0.1);
}

.file-list {
  max-height: 168px;
  overflow-y: auto;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 10px;
  padding: 4px 8px;
}

.file-row {
  min-height: 30px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}

.file-row:last-child {
  border-bottom: 0;
}

.preset-groups {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-chip,
.preset-card {
  border: 1px solid rgba(0, 0, 0, 0.12);
  background: rgba(255, 255, 255, 0.65);
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}

.preset-chip {
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 12px;
  line-height: 1.5;
}

.preset-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-height: 68px;
  padding: 9px 10px;
  border-radius: 10px;
  text-align: left;
}

.preset-chip:hover,
.preset-card:hover {
  border-color: rgba(var(--v-theme-primary), 0.55);
}

.preset-chip:focus-visible,
.preset-card:focus-visible,
.result-select:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.preset-chip.active,
.preset-card.active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(25, 118, 210, 0.1);
  box-shadow: 0 0 0 1px rgba(25, 118, 210, 0.18) inset;
}

.preset-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  max-height: 338px;
  overflow-y: auto;
  padding: 1px;
}

.preset-name {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
}

.preset-size {
  font-size: 12px;
  font-weight: 500;
}

.preset-sub {
  font-size: 11px;
  opacity: 0.7;
}

.background-input {
  width: 38px;
  height: 30px;
  padding: 0;
  border: 1px solid rgba(0, 0, 0, 0.16);
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
}

.preview-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  padding: 14px;
  border-radius: 12px;
  background-color: #eef1f5;
  background-image:
    linear-gradient(45deg, rgba(0, 0, 0, 0.045) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(0, 0, 0, 0.045) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(0, 0, 0, 0.045) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(0, 0, 0, 0.045) 75%);
  background-size: 18px 18px;
  background-position: 0 0, 0 9px, 9px -9px, -9px 0;
}

.preview-stage img {
  display: block;
  max-width: 100%;
  max-height: 360px;
  width: auto;
  height: auto;
  border-radius: 4px;
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.16);
}

.result-list {
  max-height: 190px;
  overflow-y: auto;
}

.result-row {
  min-height: 32px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.result-row:last-child {
  border-bottom: 0;
}

.result-select {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.failure-row {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(211, 47, 47, 0.06);
}

@media (max-width: 700px) {
  .preset-grid {
    grid-template-columns: 1fr;
    max-height: 300px;
  }
}
</style>
