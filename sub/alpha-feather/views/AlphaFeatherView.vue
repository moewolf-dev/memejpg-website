<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('feather.note') }}</p>
      <div class="tk-field">
        <label for="feather-radius">{{ $t('feather.radius') }}</label>
        <input id="feather-radius" class="tk-input" type="number" min="1" max="16" step="1" :value="ctx.config.radius ?? 4" data-testid="feather-radius" @input="ctx.setNumber('radius', $event)" />
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/alpha-feather'
import { alphaFeatherB32Catalog } from '../i18n'

mergeToolkitCatalog(alphaFeatherB32Catalog)
</script>
