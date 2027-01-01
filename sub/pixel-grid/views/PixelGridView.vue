<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('pixelGrid.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="pgrid-scale">{{ $t('pixelGrid.scale') }}</label>
          <input id="pgrid-scale" class="tk-input" type="number" min="4" max="64" step="1" :value="ctx.config.scale ?? 16" data-testid="pgrid-scale" @input="ctx.setNumber('scale', $event)" />
        </div>
        <div class="tk-field">
          <label for="pgrid-label-every">{{ $t('pixelGrid.labelEvery') }}</label>
          <input id="pgrid-label-every" class="tk-input" type="number" min="1" max="16" step="1" :value="ctx.config.labelEvery ?? 1" data-testid="pgrid-label-every" @input="ctx.setNumber('labelEvery', $event)" />
        </div>
      </div>
    </template>
    <template #preview="{ entries, previewUrl, selectedResult }">
      <PixelGridPreview :file="entries[0]?.file ?? null" :preview-url="previewUrl" :result="selectedResult" />
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/pixel-grid'
import PixelGridPreview from '../components/PixelGridPreview.vue'
import { pixelGridB34Catalog } from '../i18n'

mergeToolkitCatalog(pixelGridB34Catalog)
</script>
