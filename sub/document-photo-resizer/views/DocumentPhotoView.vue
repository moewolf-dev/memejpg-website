<template>
  <ImageFitWorkbench
    kind="document"
    tool-key="documentPhoto"
    namespace="memejpgDocumentPhoto"
    api-property="memejpgDocumentPhoto"
    slug="document-photo-resizer"
    note-key="imageFit.preset.documentNote"
    default-group="china"
    :groups="groups"
  >
    <template #output-controls="ctx">
      <template v-if="ctx.config.presetId !== 'custom'">
        <div class="d-flex flex-wrap align-end ga-3 mb-2">
          <v-text-field
            :model-value="ctx.dpiInput"
            :label="$t('imageFit.output.dpi')"
            type="number"
            :min="MIN_DPI"
            :max="MAX_DPI"
            density="compact"
            variant="outlined"
            hide-details
            hide-spin-buttons
            data-testid="imagefit-dpi"
            @update:model-value="ctx.onDpiInput"
            @blur="ctx.commitDpi"
            @keydown.enter="ctx.commitDpi" class="mj-g19" />
          <span class="text-caption text-medium-emphasis mb-2" data-testid="imagefit-output-size">
            {{ $t('imageFit.preset.pixels', { width: ctx.config.width, height: ctx.config.height }) }}
          </span>
        </div>
        <p class="text-caption text-medium-emphasis mb-3">{{ $t('imageFit.output.dpiHint') }}</p>
      </template>
      <template v-else>
        <div class="d-flex flex-wrap ga-3 mb-2">
          <v-text-field
            :model-value="ctx.customWidthMm"
            :label="$t('imageFit.output.widthMm')"
            type="number"
            min="1"
            :max="ctx.mmMax"
            step="0.1"
            density="compact"
            variant="outlined"
            hide-details
            hide-spin-buttons
            data-testid="imagefit-custom-width-mm"
            @update:model-value="ctx.setCustomWidthMm" class="mj-g20" />
          <v-text-field
            :model-value="ctx.customHeightMm"
            :label="$t('imageFit.output.heightMm')"
            type="number"
            min="1"
            :max="ctx.mmMax"
            step="0.1"
            density="compact"
            variant="outlined"
            hide-details
            hide-spin-buttons
            data-testid="imagefit-custom-height-mm"
            @update:model-value="ctx.setCustomHeightMm" class="mj-g20" />
        </div>
        <div class="d-flex flex-wrap align-end ga-3 mb-2">
          <v-text-field
            :model-value="ctx.dpiInput"
            :label="$t('imageFit.output.dpi')"
            type="number"
            :min="MIN_DPI"
            :max="MAX_DPI"
            density="compact"
            variant="outlined"
            hide-details
            hide-spin-buttons
            data-testid="imagefit-dpi"
            @update:model-value="ctx.onDpiInput"
            @blur="ctx.commitDpi"
            @keydown.enter="ctx.commitDpi" class="mj-g19" />
          <span class="text-caption text-medium-emphasis mb-2" data-testid="imagefit-output-size">
            {{ $t('imageFit.preset.pixels', { width: ctx.config.width, height: ctx.config.height }) }}
          </span>
        </div>
        <p class="text-caption text-medium-emphasis mb-3">{{ $t('imageFit.output.dpiHint') }}</p>
      </template>
    </template>
  </ImageFitWorkbench>
</template>

<script setup lang="ts">
import '../i18n'
import ImageFitWorkbench from '../../image-fit-tools/components/ImageFitWorkbench.vue'
import { MAX_DPI, MIN_DPI } from '../../image-fit-tools/core/limits'

const groups = [
  { value: 'all' as const, labelKey: 'imageFit.preset.all' },
  { value: 'china' as const, labelKey: 'imageFit.preset.group.china' },
  { value: 'passport' as const, labelKey: 'imageFit.preset.group.passport' },
  { value: 'print' as const, labelKey: 'imageFit.preset.group.print' },
]
</script>
