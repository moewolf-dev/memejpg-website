<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('reflection.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="reflect-gap">{{ $t('reflection.gap') }}</label>
          <input
            id="reflect-gap"
            class="tk-input"
            type="number"
            min="0"
            max="1024"
            step="1"
            :value="ctx.config.gap ?? 16"
            data-testid="reflect-gap"
            @input="ctx.setNumber('gap', $event)"
          />
        </div>
        <div class="tk-field">
          <label for="reflect-height">{{ $t('reflection.heightPercent') }}</label>
          <input
            id="reflect-height"
            class="tk-input"
            type="number"
            min="1"
            max="100"
            step="1"
            :value="ctx.config.heightPercent ?? 50"
            data-testid="reflect-height"
            @input="ctx.setNumber('heightPercent', $event)"
          />
        </div>
        <div class="tk-field">
          <label for="reflect-opacity">{{ $t('reflection.opacity') }}</label>
          <input
            id="reflect-opacity"
            class="tk-input"
            type="number"
            min="0"
            max="100"
            step="1"
            :value="ctx.config.opacity ?? 50"
            data-testid="reflect-opacity"
            @input="ctx.setNumber('opacity', $event)"
          />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/reflection'
import { reflectionB31Catalog } from '../i18n'

mergeToolkitCatalog(reflectionB31Catalog)
</script>
