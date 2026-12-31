<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('oilPaint.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="oil-radius">{{ $t('oilPaint.radius') }}</label>
          <input
            id="oil-radius"
            class="tk-input"
            type="number"
            min="1"
            max="8"
            step="1"
            :value="ctx.config.radius ?? 2"
            data-testid="oil-radius"
            @input="ctx.setNumber('radius', $event)"
          />
        </div>
        <div class="tk-field">
          <label for="oil-intensity">{{ $t('oilPaint.intensity') }}</label>
          <input
            id="oil-intensity"
            class="tk-input"
            type="number"
            min="2"
            max="64"
            step="1"
            :value="ctx.config.intensity ?? 20"
            data-testid="oil-intensity"
            @input="ctx.setNumber('intensity', $event)"
          />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/oil-paint'
import { oilPaintB31Catalog } from '../i18n'

mergeToolkitCatalog(oilPaintB31Catalog)
</script>
