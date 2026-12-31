<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <div class="tk-row">
        <div class="tk-field tk-i32" >
          <label for="duotone-shadow-input">{{ $t('duotone.shadow') }}</label>
          <input id="duotone-shadow-input" :value="ctx.config.shadow ?? '#1b1b3a'" type="color" class="tk-color" data-testid="duotone-shadow" @input="ctx.setText('shadow', $event)" />
        </div>
        <div class="tk-field tk-i32" >
          <label for="duotone-highlight-input">{{ $t('duotone.highlight') }}</label>
          <input id="duotone-highlight-input" :value="ctx.config.highlight ?? '#ffd166'" type="color" class="tk-color" data-testid="duotone-highlight" @input="ctx.setText('highlight', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/duotone'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/duotone'
</script>
