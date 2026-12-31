<template>
  <v-container v-if="collageLocaleReady" class="py-10 collage-page">
    <v-row class="mb-6">
      <v-col cols="12">
        <h1 class="text-h4 font-weight-bold text-high-emphasis font-modern mb-2">
          {{ $t('collage.title') }}
        </h1>
        <p class="text-body-1 text-medium-emphasis">{{ $t('collage.subtitle') }}</p>
        <p class="text-caption text-medium-emphasis mt-2">
          {{ $t('collage.limits.note', { pixels: (limits.maxPixels / 1_000_000).toFixed(1) }) }}
        </p>
        <v-btn
          variant="tonal"
          size="small"
          class="mt-3"
          data-testid="collage-automation-open"
          @click="showApi = true"
        >
          <v-icon start icon="mdi-robot-outline" />
          {{ $t('collage.automation.open') }}
        </v-btn>
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" md="7" class="collage-form-column">
        <!-- 1. Input -->
        <v-card
          variant="flat"
          class="glass-card pa-4 mb-4"
          :class="{ 'drop-active': dragging }"
          data-testid="collage-drop-zone"
          @dragenter.prevent="onDragEnter"
          @dragover.prevent="onDragOver"
          @dragleave.prevent="onDragLeave"
          @drop.prevent="onDrop"
        >
          <h2 class="text-h6 font-weight-bold mb-3">{{ $t('collage.input.title') }}</h2>

          <div class="d-flex flex-wrap ga-2 mb-3">
            <v-btn color="primary" :loading="inspecting" @click="fileInput?.click()">
              <v-icon start icon="mdi-image-plus" />
              {{ $t('collage.input.pickFiles') }}
            </v-btn>
            <v-btn variant="tonal" :loading="inspecting" @click="folderInput?.click()">
              <v-icon start icon="mdi-folder-image" />
              {{ $t('collage.input.pickFolder') }}
            </v-btn>
            <v-btn variant="text" :disabled="status === 'running'" @click="workbench.reset()">
              {{ $t('collage.action.reset') }}
            </v-btn>
          </div>

          <input
            ref="fileInput"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/apng,image/svg+xml,image/avif,image/bmp"
            multiple
            hidden
            data-testid="collage-file-input"
            :aria-label="$t('collage.input.pickFiles')"
            @change="onPick"
          />
          <input
            ref="folderInput"
            type="file"
            webkitdirectory
            multiple
            hidden
            data-testid="collage-folder-input"
            :aria-label="$t('collage.input.pickFolder')"
            @change="onPick"
          />

          <p v-if="dropError" class="text-caption text-error mb-1" data-testid="collage-drop-error">
            {{ dropError }}
          </p>
          <p v-if="dragging" class="text-body-2 font-weight-medium mb-1" data-testid="collage-drop-hint">
            {{ $t('collage.input.dropActive') }}
          </p>
          <p v-else class="text-caption text-medium-emphasis mb-1">{{ $t('collage.input.dropHint') }}</p>

          <p v-if="candidates.length" class="text-body-2 text-medium-emphasis mb-1">
            {{
              candidates.length === 1
                ? $t('collage.input.acceptedOne', { count: candidates.length })
                : $t('collage.input.acceptedMany', { count: candidates.length })
            }}
          </p>

          <div v-if="candidates.length" class="d-flex align-center ga-2 mb-2">
            <v-select
              :model-value="sortMode"
              :items="sortItems"
              item-title="title"
              item-value="value"
              :label="$t('collage.input.sort')"
              density="compact"
              variant="outlined"
              hide-details
              data-testid="collage-sort"
              @update:model-value="workbench.setSortMode($event)"
            />
          </div>

          <div v-if="notices.length" class="mb-2" data-testid="collage-notices">
            <div class="text-caption font-weight-bold mb-1">{{ $t('collage.notice.title') }}</div>
            <div
              v-for="(entry, index) in notices.slice(0, 8)"
              :key="`${entry.code}-${entry.name}-${index}`"
              class="text-caption text-medium-emphasis"
              :data-testid="`collage-notice-${entry.code}`"
            >
              • {{ entry.name }} — {{ $t(entry.messageKey, entry.detail ?? {}) }}
            </div>
          </div>

          <div v-if="candidates.length" class="candidate-list mb-2" data-testid="collage-candidate-list">
            <div
              v-for="candidate in candidates"
              :key="candidate.id"
              class="candidate-row d-flex align-center"
              :data-testid="`collage-candidate-${candidate.id}`"
            >
              <img
                v-if="thumbnails.get(candidate.id)"
                :src="thumbnails.get(candidate.id)"
                :alt="candidate.name"
                class="candidate-thumb mr-2"
                :data-testid="`collage-thumb-${candidate.id}`"
              />
              <v-icon v-else size="14" icon="mdi-image" class="mr-2" />
              <span class="text-caption text-truncate">{{ candidate.name }}</span>
              <v-spacer />
              <v-btn
                icon="mdi-close"
                size="x-small"
                variant="text"
                :data-testid="`collage-remove-${candidate.id}`"
                :aria-label="candidate.name"
                @click="workbench.removeCandidate(candidate.id)"
              />
            </div>
          </div>
          <p v-if="rejected.length" class="text-caption text-warning mb-1">
            {{ $t('collage.input.skipped', { count: rejected.length }) }}
          </p>
          <p v-if="!candidates.length" class="text-body-2 text-medium-emphasis" data-testid="collage-empty-state">
            {{ configSource === 'url' ? $t('collage.input.fromLink') : $t('collage.input.empty') }}
          </p>
          <p v-if="configSource === 'url'" class="text-caption text-primary" data-testid="collage-config-source">
            {{ $t('collage.input.fromLink') }}
          </p>
          <p
            v-else-if="configSource === 'recent' && !candidates.length"
            class="text-caption text-medium-emphasis"
            data-testid="collage-config-restored"
          >
            {{ $t('collage.input.restored') }}
          </p>
        </v-card>

        <!-- 2. Layout -->
        <v-card variant="flat" class="glass-card pa-4 mb-4">
          <h2 class="text-h6 font-weight-bold mb-3">{{ $t('collage.layout.title') }}</h2>

          <v-text-field
            v-model="layoutPreferences.search.value"
            :label="$t('collage.layout.searchLayouts')"
            prepend-inner-icon="mdi-magnify"
            density="compact"
            variant="outlined"
            hide-details
            class="mb-2"
            data-testid="collage-layout-search"
          />

          <v-select
            v-model="config.layoutId"
            :items="visibleLayoutItems"
            item-title="title"
            item-value="value"
            density="comfortable"
            variant="outlined"
            hide-details
            :data-field-label="$t('collage.layout.title')"
            data-testid="collage-layout-select"
          >
            <template #item="{ props: itemProps, item }">
              <!-- Custom items lose the default `role="option"`, so it is restored
                   explicitly: screen readers and the E2E both rely on it. -->
              <v-list-item v-bind="itemProps" role="option">
                <template #prepend>
                  <LayoutThumb :layout-id="layoutMeta(item).value" :size="36" class="mr-2" />
                </template>
                <template #append>
                  <v-btn
                    :icon="layoutPreferences.isFavorite(layoutMeta(item).value) ? 'mdi-star' : 'mdi-star-outline'"
                    :aria-label="$t('collage.layout.favorite')"
                    size="x-small"
                    variant="text"
                    :data-testid="`collage-favorite-${layoutMeta(item).value}`"
                    @click.stop.prevent="layoutPreferences.toggleFavorite(layoutMeta(item).value)"
                  />
                </template>
                <v-list-item-subtitle class="text-caption">
                  {{ $t(`collage.categories.${layoutMeta(item).category}`) }} · {{ layoutMeta(item).recommendedCount }}
                  {{ $t('collage.layout.recommended') }}
                </v-list-item-subtitle>
              </v-list-item>
            </template>
          </v-select>

          <p v-if="visibleLayoutItems.length === 0" class="text-caption text-medium-emphasis mt-2" data-testid="collage-layout-empty">
            {{ $t('collage.layout.searchLayouts') }}
          </p>
          <p class="text-caption text-medium-emphasis mt-2">
            {{
              $t(candidates.length === 1 ? 'collage.layout.countOne' : 'collage.layout.count', {
                count: candidates.length,
              })
            }}
          </p>
        </v-card>

        <!-- 3. Output -->
        <v-card variant="flat" class="glass-card pa-4">
          <h2 class="text-h6 font-weight-bold mb-3">{{ $t('collage.output.title') }}</h2>

          <PresetPicker
            v-model="presetId"
            :presets="workbench.presets.value"
            :custom="customPresets.presets.value"
            :recent="recentPresets.ids.value"
            :width="config.output.width"
            :height="config.output.height"
            @save-preset="saveCustomPreset($event)"
            @remove-preset="customPresets.remove($event)"
          />

          <div v-if="seedAffectsLayout" class="d-flex align-center ga-2 mb-2" data-testid="collage-seed-controls">
            <v-btn
              size="small"
              variant="tonal"
              :disabled="seedLocked"
              data-testid="collage-shuffle"
              @click="workbench.shuffleSeed()"
            >
              <v-icon start icon="mdi-dice-multiple" />
              {{ $t('collage.action.shuffle') }}
            </v-btn>
            <v-checkbox
              :model-value="seedLocked"
              :label="seedLocked ? $t('collage.action.seedLocked') : $t('collage.action.lockSeed')"
              density="compact"
              hide-details
              data-testid="collage-lock-seed"
              @update:model-value="workbench.setSeedLocked($event === true)"
            />
          </div>

          <div class="d-flex ga-3 mb-3">
            <v-text-field
              v-model.number="widthModel"
              :label="$t('collage.output.width')"
              :aria-label="$t('collage.output.width')"
              type="number"
              density="compact"
              variant="outlined"
              hide-details
              hide-spin-buttons
              data-testid="collage-width"
            />
            <v-text-field
              v-model.number="heightModel"
              :label="$t('collage.output.height')"
              :aria-label="$t('collage.output.height')"
              type="number"
              density="compact"
              variant="outlined"
              hide-details
              hide-spin-buttons
              data-testid="collage-height"
            />
          </div>

          <div class="d-flex align-center ga-3 mb-3">
            <label class="text-body-2">{{ $t('collage.output.background') }}</label>
            <input
              v-model="backgroundColorModel"
              type="color"
              :disabled="isTransparent"
              :aria-label="$t('collage.output.background')"
            />
            <v-checkbox
              v-model="isTransparent"
              :label="$t('collage.output.none')"
              density="compact"
              hide-details
              data-testid="collage-transparent"
            />
          </div>

          <!--
            Sliders used Vuetify's floating `thumb-label`, whose bubble is grey-on-grey
            and overlaps the row above. The value now sits in the row as text, which is
            readable at rest, does not cover other controls, and keeps the rows aligned.
          -->
          <div class="spacing-row">
            <span class="spacing-label">{{ $t('collage.output.gap') }}</span>
            <v-slider
              v-model="config.style.gap"
              :min="0"
              :max="gapMax"
              :step="1"
              color="primary"
              track-fill-color="on-surface"
              thumb-color="on-surface"
              density="compact"
              hide-details
              class="spacing-slider"
              data-testid="collage-gap-slider"
            />
            <span class="spacing-value" data-testid="collage-gap-value">
              {{ Math.round(config.style.gap) }}
              <span class="spacing-unit">{{ config.style.gapUnit === 'px' ? 'px' : '%' }}</span>
            </span>
            <v-btn-toggle v-model="config.style.gapUnit" density="compact" variant="outlined" divided mandatory>
              <v-btn value="px" size="small" data-testid="collage-gap-unit-px">px</v-btn>
              <v-btn value="%" size="small" data-testid="collage-gap-unit-percent">%</v-btn>
            </v-btn-toggle>
          </div>

          <div class="spacing-row">
            <span class="spacing-label">{{ $t('collage.output.padding') }}</span>
            <v-slider
              v-model="config.style.padding"
              :min="0"
              :max="paddingMax"
              :step="1"
              color="primary"
              track-fill-color="on-surface"
              thumb-color="on-surface"
              density="compact"
              hide-details
              class="spacing-slider"
              data-testid="collage-padding-slider"
            />
            <span class="spacing-value" data-testid="collage-padding-value">
              {{ Math.round(config.style.padding) }}
              <span class="spacing-unit">{{ config.style.paddingUnit === 'px' ? 'px' : '%' }}</span>
            </span>
            <v-btn-toggle
              v-model="config.style.paddingUnit"
              density="compact"
              variant="outlined"
              divided
              mandatory
            >
              <v-btn value="px" size="small" data-testid="collage-padding-unit-px">px</v-btn>
              <v-btn value="%" size="small" data-testid="collage-padding-unit-percent">%</v-btn>
            </v-btn-toggle>
          </div>

          <div class="spacing-row">
            <span class="spacing-label">{{ $t('collage.output.radius') }}</span>
            <v-slider
              v-model="config.style.radius"
              :min="0"
              :max="64"
              :step="1"
              color="primary"
              track-fill-color="on-surface"
              thumb-color="on-surface"
              density="compact"
              hide-details
              class="spacing-slider"
              data-testid="collage-radius-slider"
            />
            <span class="spacing-value" data-testid="collage-radius-value">{{ Math.round(config.style.radius) }}<span class="spacing-unit">px</span></span>
            <span class="spacing-spacer" />
          </div>

          <div class="mb-3">
            <div class="text-body-2 mb-1">{{ $t('collage.output.safeArea') }}</div>
            <div class="d-flex ga-2">
              <v-text-field
                v-for="side in safeAreaSides"
                :key="side"
                v-model.number="config.safeArea[side]"
                :label="side"
                :aria-label="side"
                type="number"
                min="0"
                density="compact"
                variant="outlined"
                hide-details
                hide-spin-buttons
                :data-testid="`collage-safe-${side}`"
              />
            </div>
          </div>

          <div class="d-flex align-center ga-4 mb-3">
            <v-select
              v-model="outputMime"
              :items="mimeItems"
              item-title="title"
              item-value="value"
              :label="$t('collage.output.format')"
              density="compact"
              variant="outlined"
              hide-details

              :data-field-label="$t('collage.output.format')"
            data-testid="collage-format" class="mj-g18" />
            <v-checkbox
              v-model="config.allowDuplicate"
              :label="$t('collage.output.allowDuplicate')"
              density="compact"
              hide-details
              data-testid="collage-allow-duplicate"
            />
          </div>

          <v-text-field
            v-model.number="config.count"
            :label="$t('collage.output.count')"
            :aria-label="$t('collage.output.count')"
            type="number"
            :min="1"
            :max="limits.batchMax"
            density="compact"
            variant="outlined"
            hide-details
            hide-spin-buttons
            class="mb-3"
            data-testid="collage-count"
          />

          <v-text-field
            v-model="config.naming.pattern"
            :label="$t('collage.output.naming')"
            :hint="$t('collage.output.namingHint')"
            :error-messages="namingError"
            persistent-hint
            density="compact"
            variant="outlined"
            class="mb-3"
            data-testid="collage-naming"
          />

          <p class="text-caption text-medium-emphasis mb-3" data-testid="collage-naming-preview">
            {{ namingPreview }}
          </p>

          <div v-if="supportsDirectory" class="d-flex flex-wrap align-center ga-2 mt-2">
            <v-btn variant="tonal" size="small" data-testid="collage-pick-directory" @click="workbench.pickDirectory()">
              <v-icon start icon="mdi-folder-open" />
              {{ $t('collage.directory.pick') }}
            </v-btn>
            <span v-if="outputDirectory" class="text-caption" data-testid="collage-directory-active">
              {{ $t('collage.directory.active', { name: outputDirectory.name ?? '—' }) }}
            </span>
            <v-btn
              v-if="outputDirectory"
              variant="text"
              size="small"
              data-testid="collage-clear-directory"
              @click="workbench.clearDirectory()"
            >
              {{ $t('collage.directory.clear') }}
            </v-btn>
          </div>
          <p v-else class="text-caption text-medium-emphasis mt-2">
            {{ $t('collage.directory.unsupported') }}
          </p>

          <v-divider class="my-3" />

          <div class="d-flex align-center justify-space-between">
            <div>
              <p class="text-body-2 font-weight-medium">{{ $t('collage.animation.enableAnimation') }}</p>
              <p class="text-caption text-medium-emphasis">{{ $t('collage.animation.animationHint') }}</p>
            </div>
            <v-switch
              v-model="config.animation.enabled"
              color="primary"
              hide-details
              density="compact"
              :aria-label="$t('collage.animation.enableAnimation')"
              data-testid="collage-animate"
            />
          </div>

          <AnimationSettings
            v-if="config.animation.enabled"
            v-model="config.animation"
            v-model:plan="animationPlan"
            v-model:degraded="animationMotionDegraded"
          />

          <div class="d-flex flex-wrap ga-2 mt-2">
            <v-btn
              color="primary"
              :disabled="!canGenerate"
              :loading="status === 'running'"
              data-testid="collage-generate"
              @click="config.animation.enabled ? workbench.generateAnimation() : workbench.generate()"
            >
              {{ $t('collage.action.generate') }}
            </v-btn>
            <v-btn
              variant="text"
              data-testid="collage-share"
              @click="workbench.copyShareLink()"
            >
              <v-icon start icon="mdi-link-variant" />
              {{ shareCopied ? $t('collage.action.shared') : $t('collage.action.share') }}
            </v-btn>
            <v-btn
              v-if="status === 'running'"
              variant="tonal"
              data-testid="collage-pause"
              @click="paused ? workbench.resume() : workbench.pause()"
            >
              {{ paused ? $t('collage.action.resume') : $t('collage.action.pause') }}
            </v-btn>
            <v-btn
              v-if="status === 'running'"
              variant="tonal"
              data-testid="collage-cancel"
              @click="workbench.cancel()"
            >
              {{ $t('collage.action.cancel') }}
            </v-btn>
            <v-btn
              v-if="canShareResult"
              variant="tonal"
              data-testid="collage-share-file"
              @click="workbench.shareResult()"
            >
              <v-icon start icon="mdi-share-variant" />
              {{ $t('collage.action.shareResult') }}
            </v-btn>
            <v-btn
              v-if="canDownload"
              variant="tonal"
              color="success"
              data-testid="collage-download"
              @click="workbench.downloadAll()"
            >
              <v-icon start icon="mdi-download" />
              {{ results.length > 1 ? $t('collage.action.downloadAll') : $t('collage.action.download') }}
            </v-btn>
          </div>
        </v-card>
      </v-col>

      <!-- Preview -->
      <v-col cols="12" md="5" class="collage-preview-column">
        <v-card variant="flat" class="glass-card pa-4">
          <div class="d-flex align-center justify-space-between mb-2">
            <span class="text-body-2 text-medium-emphasis">{{ $t(`collage.status.${status}`) }}</span>
            <span v-if="progress?.percent !== null && progress?.percent !== undefined" class="text-caption">
              {{ progress.percent }}%
            </span>
          </div>
          <div class="modern-progress mb-4" role="progressbar" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(progress?.percent ?? 0)">
            <span
              :class="{ indeterminate: status === 'running' && progress?.percent === null }"
              :style="{ width: status === 'running' && progress?.percent === null ? undefined : `${progress?.percent ?? 0}%` }"
            ></span>
          </div>

          <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mb-3">
            <div class="font-weight-bold">{{ $t('collage.error.title') }}</div>
            <div class="text-caption">{{ $t('collage.error.code') }}: {{ error.code }}</div>
            <div class="text-caption">{{ error.message }}</div>
          </v-alert>

          <v-menu v-model="slotMenuOpen" :activator="slotMenuAnchor" location="bottom">
            <v-card min-width="240" data-testid="collage-slot-menu">
              <v-list density="compact">
                <!-- Always present so the menu has a stable shape; disabled when the
                     slot is already automatic. -->
                <v-list-item
                  data-testid="collage-slot-reset"
                  :disabled="!slotIsPinned()"
                  @click="resetSlot()"
                >
                  <v-list-item-title>{{ $t('collage.slot.reset') }}</v-list-item-title>
                </v-list-item>
                <v-list-item
                  v-for="candidate in candidates"
                  :key="candidate.id"
                  :data-testid="`collage-slot-choice-${candidate.id}`"
                  :data-current="currentSlotCandidate() === candidate.id ? 'true' : 'false'"
                  @click="chooseSlotCandidate(candidate.id)"
                >
                  <v-list-item-title>{{ candidate.name }}</v-list-item-title>
                  <template v-if="currentSlotCandidate() === candidate.id" #append>
                    <v-icon icon="mdi-check" size="small" />
                  </template>
                </v-list-item>
              </v-list>
            </v-card>
          </v-menu>

          <div v-if="previewUrl" class="preview-frame">
            <div class="preview-stage">
              <img :src="previewUrl" :alt="$t('collage.title')" data-testid="collage-preview" />

              <!--
                Slot overlay: each placed image gets a button so the user can pin a
                different image to that slot without re-running the composition.
              -->
              <button
                v-for="(slot, index) in previewSlotBoxes"
                :key="index"
                type="button"
                class="slot-hit"
                :style="slot"
                :aria-label="$t('collage.slot.replace', { index: index + 1 })"
                :data-testid="`collage-slot-${index}`"
                @click.stop="openSlotMenu(index)"
              />
            </div>
          </div>
          <p v-else class="text-body-2 text-medium-emphasis">
            {{ $t('collage.input.empty') }}
          </p>
        </v-card>

        <div v-if="shareState === 'failed'" class="modern-toast" role="alert" data-testid="collage-share-error">
          {{ $t('collage.action.shareFailed') }}
          <button type="button" aria-label="close" @click="shareState = 'idle'">×</button>
        </div>

        <DiagnosticsPanel
          :job-id="jobId ?? ''"
          :status="status"
          :progress="progress"
          :error="error"
          :logs="logs"
          :stalled="stalled"
          :downgrade="downgrade"
          :paused="paused"
          :retry="retryDecision"
          :retry-wait-ms="retryWaitMs"
          :aria-live="'polite'"
          :retries-left="2 - attempts"
          :build-id="buildId"
          :errors="capturedErrors"
          :device="{
            tier: workbench.device.tier,
            deviceMemory: workbench.device.probe.deviceMemory,
            hardwareConcurrency: workbench.device.probe.hardwareConcurrency,
          }"
          :build="buildId"
          @retry="workbench.retry()"
          @downgrade="workbench.applyDowngrade()"
        />
      </v-col>
    </v-row>

    <AutomationDialog
      v-if="showApi"
      v-model="showApi"
      :capabilities="capabilitiesPayload"
      :build-id="buildId"
    />

    <ToolFaq />
  </v-container>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { collageLocaleReady } from '../i18n/runtime'
import { useCollageWorkbench } from '../composables/useCollageWorkbench'
import { defineAsyncComponent } from 'vue'

// The diagnostics panel is below the fold and only needed once a task runs; loading it
// on demand keeps the tool's initial chunk inside its gzip budget.
const DiagnosticsPanel = defineAsyncComponent(() => import('../components/DiagnosticsPanel.vue'))
// Animation controls are opt-in; most visitors never open them.
const AnimationSettings = defineAsyncComponent(() => import('../components/AnimationSettings.vue'))
// The automation dialog carries the method table and the Playwright example; only
// opened on demand.
const AutomationDialog = defineAsyncComponent(() => import('../components/AutomationDialog.vue'))
// The preset list is large (58 entries with translated labels); load it on demand.
const PresetPicker = defineAsyncComponent(() => import('../components/PresetPicker.vue'))
// The FAQ sits at the bottom of the page and is not needed for first paint.
const ToolFaq = defineAsyncComponent(() => import('../components/ToolFaq.vue'))
import LayoutThumb from '../components/LayoutThumb.vue'
import { useLayoutPreferences } from '../composables/useLayoutPreferences'
import { collectDroppedFiles } from '../browser/drop'
import { formatFileName, validatePattern } from '../core/naming'
import { presetSize } from '../data/platform-presets'
import { safeStorage, useCustomPresets } from '../composables/useCustomPresets'
import { useRecentPresets } from '../composables/useRecentPresets'
import { ErrorCollector } from '../core/observability'
import { installWindowApi } from '../automation/window-api'
import { buildCapabilitiesPayload } from '../automation/payload'

const { t } = useI18n()
const workbench = useCollageWorkbench()
const {
  config,
  jobId,
  logs,
  supportsDirectory,
  outputDirectory,
  stalled,
  paused,
  seedLocked,
  seedAffectsLayout,
  animationPlan,
  animationMotionDegraded,
  downgrade,
  retryDecision,
  retryWaitMs,
  attempts,
  canShareResult,
  shareState,
  sortMode,
  notices,
  thumbnails,
  shareCopied,
  configSource,
  candidates,
  rejected,
  inspecting,
  status,
  progress,
  error,
  previewUrl,
  results,
  outputMime,
  limits,
  canGenerate,
  canDownload,
} = workbench

const fileInput = ref<HTMLInputElement | null>(null)
const showApi = ref(false)
const sortItems = computed(() =>
  (['manual', 'name', 'natural', 'modified', 'random'] as const).map((value) => ({
    value,
    title: t(`collage.input.sortModes.${value}`),
  })),
)
const buildId = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev'
const deviceInfo = computed(() => ({
  tier: workbench.device.tier,
  batchMax: workbench.limits.batchMax,
  residentInputPixels: workbench.device.profile.residentInputPixels,
  deviceMemory: workbench.device.probe.deviceMemory,
  hardwareConcurrency: workbench.device.probe.hardwareConcurrency,
}))

const capabilitiesPayload = computed(() => buildCapabilitiesPayload(workbench.capabilities, deviceInfo.value))

// Expose the page API (J-01). The host closes over the workbench, so the API and
// the UI always operate on the same state.
const installedApi = installWindowApi({
  capabilities: () => buildCapabilitiesPayload(workbench.capabilities, deviceInfo.value),
  applyConfig: (input) => workbench.applyConfig(input),
  getConfig: () => workbench.getConfig(),
  getJob: (id) => workbench.snapshot(id),
  startJob: async (options) => {
    void workbench.generate(options)
    return { jobId: workbench.jobId.value ?? '' }
  },
  cancelJob: (id) => {
    if (id !== workbench.jobId.value) return false
    workbench.cancel()
    return true
  },
  lastError: () => workbench.error.value,
  hasImages: () => workbench.candidates.value.length > 0,
})

const folderInput = ref<HTMLInputElement | null>(null)
/**
 * The selected preset is derived from the config, not a parallel ref: a stale local
 * value let the dropdown show one preset while `config.output` held another size (that
 * is how "pick my custom size" ended up doing nothing).
 */
const customPresets = useCustomPresets()
const recentPresets = useRecentPresets(safeStorage())

const presetId = computed<string | undefined>({
  get: () => config.output.presetId,
  set: (id) => {
    if (!id) return
    // Platform presets and user-saved sizes both resolve here, so the dropdown and
    // `config.output` can never disagree about which size is selected.
    const platform = presetSize(id)
    if (platform) {
      workbench.applyPreset(id)
      recentPresets.remember(id)
      return
    }
    const custom = customPresets.presets.value.find((entry) => entry.id === id)
    if (custom) workbench.applySize(custom.id, custom.width, custom.height)
  },
})

/** Saves the current size and selects it. */
function saveCustomPreset(payload: { name: string; width: number; height: number }): void {
  const entry = customPresets.add(payload.name, payload.width, payload.height)
  if (entry) workbench.applySize(entry.id, entry.width, entry.height)
}

const layoutPreferences = useLayoutPreferences()

/** Live validation and preview for the filename template. */
const namingError = computed(() => {
  const result = validatePattern(config.naming.pattern)
  if (result.ok) return ''
  return result.unknown.length > 0
    ? t('collage.output.namingUnknown', { names: result.unknown.join(', ') })
    : t('collage.output.namingEmpty')
})

const namingPreview = computed(() =>
  formatFileName(config.naming.pattern, {
    job: jobId.value || 'job',
    index: 1,
    total: Math.max(1, Math.min(config.count, limits.batchMax)),
    width: config.output.width,
    height: config.output.height,
    preset: config.output.presetId,
    layout: config.layoutId,
    date: new Date(),
    extension: 'png',
  }),
)

/**
 * Vuetify puts `role="combobox"` on the field wrapper, not on an input that receives
 * forwarded attributes, so a `:label` alone leaves the combobox unnamed (J-08).
 * This copies each field's `data-field-label` onto the element with the role.
 */
function syncFieldLabels(): void {
  for (const field of Array.from(document.querySelectorAll<HTMLElement>('[data-field-label]'))) {
    const combobox = field.querySelector('[role="combobox"]')
    const label = field.dataset.fieldLabel ?? ''
    if (combobox && label !== '' && combobox.getAttribute('aria-label') === null) {
      combobox.setAttribute('aria-label', label)
    }
  }
}

/**
 * Local observability (no telemetry): window errors and unhandled rejections are
 * captured so the diagnostics panel can explain a failure that never reached the task
 * state machine. Messages are redacted before they are stored.
 */
const errorCollector = new ErrorCollector()
const capturedErrors = ref<ReturnType<ErrorCollector['list']>>([])

function refreshErrors(): void {
  capturedErrors.value = errorCollector.list()
}

function onWindowError(event: ErrorEvent): void {
  errorCollector.record('error', event.message, event.filename, event.error instanceof Error ? event.error.stack : undefined)
  refreshErrors()
}

function onUnhandledRejection(event: PromiseRejectionEvent): void {
  const reason = event.reason
  errorCollector.record('unhandledrejection', reason instanceof Error ? reason.message : String(reason), undefined, reason instanceof Error ? reason.stack : undefined)
  refreshErrors()
}

/**
 * When the collage route is entered through the SPA with an already-active SW,
 * no navigation fetch occurs. Ask the active worker (fixed message, no paths) to
 * fill the current build's collage offline graph. If a new worker is waiting
 * behind an old one, controllerchange notifies the new worker once it actually
 * takes control; a first uncontrolled visit is covered by the SW activate path.
 */
function setupCollageOfflineSync(): () => void {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => undefined
  const serviceWorker = navigator.serviceWorker
  // The active SW validates this exact current-build route entry against its
  // fixed manifest; it is never accepted as an arbitrary asset path. Using the
  // loaded view module URL also survives browsers whose WindowClient.url stays
  // at the initial document URL after a SPA pushState navigation.
  const entry = new URL(import.meta.url).pathname
  let notifiedController: ServiceWorker | null = null
  const notify = (): void => {
    const controller = serviceWorker.controller
    if (!controller || controller === notifiedController) return
    notifiedController = controller
    try {
      controller.postMessage({ type: 'collage-ensure-offline', entry })
    } catch {
      // Offline support is an enhancement; never break the tool over it.
    }
  }
  const onControllerChange = (): void => {
    notifiedController = null
    notify()
  }
  serviceWorker.addEventListener('controllerchange', onControllerChange)
  notify()
  void serviceWorker.ready.then(notify).catch(() => undefined)
  return () => serviceWorker.removeEventListener('controllerchange', onControllerChange)
}

let stopCollageOfflineSync: (() => void) | null = null

onMounted(() => {
  syncFieldLabels()
  requestAnimationFrame(syncFieldLabels)
  window.addEventListener('error', onWindowError)
  window.addEventListener('unhandledrejection', onUnhandledRejection)
  stopCollageOfflineSync = setupCollageOfflineSync()
})

onBeforeUnmount(() => {
  window.removeEventListener('error', onWindowError)
  window.removeEventListener('unhandledrejection', onUnhandledRejection)
  stopCollageOfflineSync?.()
  stopCollageOfflineSync = null
})

const layoutItems = computed(() =>
  workbench.layouts.value.map((layout) => ({
    value: layout.value,
    title: t(layout.titleKey),
    category: layout.category,
    recommendedCount: layout.recommendedCount,
  })),
)

/**
 * Search filters on the localised name; pins are ranked first. A filtered-out
 * selection stays selected — the select just shows the stored value.
 */
/**
 * Vuetify's `#item` slot types the item as a generic `ListItem`, which drops the
 * extra fields we pass through. Narrowing here keeps the template type-safe.
 */
function layoutMeta(item: unknown): { value: string; category: string; recommendedCount: number } {
  // Vuetify wraps the entry as `{ title, value, raw }`; the original object (with our
  // extra fields) is under `raw`.
  const source = (item as { raw?: unknown }).raw ?? item
  return source as { value: string; category: string; recommendedCount: number }
}

const visibleLayoutItems = computed(() => {
  const query = layoutPreferences.search.value ?? ''
  const matched = layoutItems.value.filter((item) => layoutPreferences.matches(item.value, item.title, query))
  return layoutPreferences.rank(matched)
})

// Only offer what this browser can actually encode; the encoder would otherwise
// reject the job after the user has already committed to it.
const mimeItems = computed(() => {
  const encodable = workbench.capabilities.encodable
  const items = [{ value: 'image/png', title: 'PNG' }]
  if (encodable['image/jpeg']) items.push({ value: 'image/jpeg', title: 'JPEG' })
  if (encodable['image/webp']) items.push({ value: 'image/webp', title: 'WebP' })
  return items
})

const widthModel = computed({
  get: () => config.output.width,
  set: (value: number) => workbench.setCustomSize(Number(value) || 1, config.output.height),
})
const heightModel = computed({
  get: () => config.output.height,
  set: (value: number) => workbench.setCustomSize(config.output.width, Number(value) || 1),
})
// Percentage spacing is capped at 100% of the shorter side; pixels at 128.
const gapMax = computed(() => (config.style.gapUnit === '%' ? 100 : 64))
const paddingMax = computed(() => (config.style.paddingUnit === '%' ? 50 : 128))
const safeAreaSides = ['top', 'right', 'bottom', 'left'] as const

const isTransparent = computed({
  get: () => config.background.kind === 'transparent',
  set: (value: boolean) => {
    config.background = value ? { kind: 'transparent' } : { kind: 'solid', color: '#ffffff' }
  },
})
const backgroundColorModel = computed({
  get: () => (config.background.kind === 'solid' ? config.background.color : '#ffffff'),
  set: (value: string) => {
    config.background = { kind: 'solid', color: value }
  },
})

// Live preview (F-01): debounced inside the workbench, so dragging a slider
// does not queue one render per pixel of movement.
watch(config, () => workbench.schedulePreview(), { deep: true })

/** True while a drag is over the card, to show the drop affordance. */
const dragging = ref(false)
/** Slot overlay geometry, in percentages of the preview image. */
const previewSlotBoxes = computed(() => {
  const size = workbench.previewSize.value
  if (size.width === 0 || size.height === 0) return []
  return workbench.previewSlots.value.map((slot) => ({
    // Centre of the slot, then translate back by half its size: keeps rotation
    // around the slot's own centre.
    left: `${((slot.x + slot.width / 2) / size.width) * 100}%`,
    top: `${((slot.y + slot.height / 2) / size.height) * 100}%`,
    width: `${(slot.width / size.width) * 100}%`,
    height: `${(slot.height / size.height) * 100}%`,
    transform: `translate(-50%, -50%) rotate(${slot.rotation}deg)`,
  }))
})

const slotMenuOpen = ref(false)
const slotMenuIndex = ref<number | null>(null)
const slotMenuAnchor = ref<Element | undefined>(undefined)

function openSlotMenu(index: number): void {
  slotMenuIndex.value = index
  slotMenuAnchor.value = document.querySelector(`[data-testid="collage-slot-${index}"]`) ?? undefined
  // Vuetify emits `update:modelValue(false)` while the previous close animation runs,
  // which would overwrite a `true` set in the same tick; reopen on the next frame.
  slotMenuOpen.value = false
  requestAnimationFrame(() => {
    slotMenuOpen.value = true
  })
}

/** True when the open slot has an override. */
function slotIsPinned(): boolean {
  if (slotMenuIndex.value === null) return false
  return Boolean(workbench.slotOverrides.value[slotMenuIndex.value])
}

/** Candidate currently filling the open slot, so the menu can mark it. */
function currentSlotCandidate(): string {
  if (slotMenuIndex.value === null) return ''
  return workbench.previewAssignments.value[slotMenuIndex.value] ?? ''
}

function chooseSlotCandidate(candidateId: string): void {
  if (slotMenuIndex.value !== null) workbench.setSlotOverride(slotMenuIndex.value, candidateId)
  slotMenuOpen.value = false
}

function resetSlot(): void {
  if (slotMenuIndex.value !== null) workbench.setSlotOverride(slotMenuIndex.value, null)
  slotMenuOpen.value = false
}

/** Shown when a drop carried nothing usable (wrong type, empty folder). */
const dropError = ref('')
let dragDepth = 0

function onDragEnter(): void {
  dragDepth += 1
  dragging.value = true
}

function onDragOver(): void {
  dragging.value = true
}

function onDragLeave(): void {
  // dragleave fires for every child element, so only the outermost exit clears it.
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) dragging.value = false
}

async function onDrop(event: DragEvent): Promise<void> {
  dragDepth = 0
  dragging.value = false
  const dropped = await collectDroppedFiles(event.dataTransfer)
  if (dropped.length === 0) {
    dropError.value = t('collage.input.dropEmpty')
    return
  }
  dropError.value = ''
  await workbench.addFiles(dropped)
}

async function onPick(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  if (input.files) await workbench.addFiles(input.files)
  input.value = ''
}

onBeforeUnmount(() => {
  installedApi.dispose()
  workbench.reset()
})
</script>

<style scoped>
.glass-card {
  /* Theme-aware surfaces: the hard-coded white card disappeared in dark mode, and the
     black-tinted list backgrounds vanished on it. */
  background: rgba(var(--v-theme-surface), 0.72);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}

/* Keep the preview in view while the (much taller) form scrolls. Sticky only when the
   two columns sit side by side; stacking them on small screens keeps normal flow. */
@media (min-width: 960px) {
  .collage-preview-column {
    position: sticky;
    top: 88px;
    align-self: flex-start;
  }
}

.preview-frame {
  display: flex;
  justify-content: center;
  border-radius: 12px;
  overflow: hidden;
  background: repeating-conic-gradient(#eee 0% 25%, #fff 0% 50%) 50% / 16px 16px;
}

.preview-stage {
  position: relative;
  display: block;
  line-height: 0;
}

/* Invisible hit area over each slot; it becomes visible on hover/focus so the user can
   see what is clickable without cluttering the preview. */
.slot-hit {
  position: absolute;
  padding: 0;
  border: 2px dashed transparent;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
}

.slot-hit:hover,
.slot-hit:focus-visible {
  border-color: rgba(var(--v-theme-primary), 0.8);
  background: rgba(var(--v-theme-primary), 0.08);
  outline: none;
}

.drop-active {
  outline: 2px dashed rgb(var(--v-theme-primary));
  outline-offset: -6px;
  background: rgba(var(--v-theme-primary), 0.04) !important;
}

.spacing-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) 56px auto;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}

.spacing-label {
  font-size: 13px;
}

/* The value is text, not a floating bubble: it must be readable against the card in
   both themes and must never cover the control above it. */
.spacing-value {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  text-align: right;
  color: rgb(var(--v-theme-on-surface));
}

.spacing-unit {
  margin-left: 2px;
  font-weight: 400;
  /* 60% on-surface is Vuetify's medium-emphasis, which clears 4.5:1 on both themes;
     the previous 0.7 opacity on a muted token dropped the unit below that. */
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.spacing-slider {
  min-width: 0;
}

.spacing-spacer {
  width: 96px;
}

@media (max-width: 600px) {
  .preview-stage {
  position: relative;
  display: block;
  line-height: 0;
}

/* Invisible hit area over each slot; it becomes visible on hover/focus so the user can
   see what is clickable without cluttering the preview. */
.slot-hit {
  position: absolute;
  padding: 0;
  border: 2px dashed transparent;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
}

.slot-hit:hover,
.slot-hit:focus-visible {
  border-color: rgba(var(--v-theme-primary), 0.8);
  background: rgba(var(--v-theme-primary), 0.08);
  outline: none;
}

.drop-active {
  outline: 2px dashed rgb(var(--v-theme-primary));
  outline-offset: -6px;
  background: rgba(var(--v-theme-primary), 0.04) !important;
}

.spacing-row {
    grid-template-columns: 80px minmax(0, 1fr) 48px auto;
    gap: 6px;
  }
}

.candidate-list {
  max-height: 160px;
  overflow: auto;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.05);
  padding: 4px 8px;
}

.candidate-thumb {
  width: 24px;
  height: 24px;
  object-fit: cover;
  border-radius: 4px;
  flex-shrink: 0;
}

.candidate-row + .candidate-row {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}

.api-block {
  max-height: 260px;
  overflow: auto;
  padding: 12px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  font-size: 12px;
  line-height: 1.5;
}

.preview-frame img {
  max-width: 100%;
  height: auto;
  display: block;
}
</style>
