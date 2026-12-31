<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('posterize.note') }}</p>
      <div class="tk-field">
        <label for="posterize-levels">{{ $t('posterize.levels') }}</label>
        <input
          id="posterize-levels"
          class="tk-input"
          type="number"
          min="2"
          max="8"
          step="1"
          :value="ctx.config.levels ?? 4"
          data-testid="posterize-levels"
          @input="ctx.setNumber('levels', $event)"
        />
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/posterize'
import { posterizeB30Catalog } from '../i18n'

mergeToolkitCatalog(posterizeB30Catalog)
</script>
