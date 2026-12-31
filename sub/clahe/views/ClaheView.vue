<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <div class="tk-row tk-i36" >
        <div class="tk-field tk-i32" >
          <label for="clahe-clip-limit">{{ $t('clahe.clipLimit') }}</label>
          <input id="clahe-clip-limit" class="tk-input" type="number" min="1" max="10" step="0.5" :value="ctx.config.clipLimit" data-testid="clahe-clip-limit" @input="ctx.setNumber('clipLimit', $event)" />
        </div>
        <div class="tk-field tk-i32" >
          <label for="clahe-tiles">{{ $t('clahe.tiles') }}</label>
          <input id="clahe-tiles" class="tk-input" type="number" min="2" max="16" step="1" :value="ctx.config.tiles" data-testid="clahe-tiles" @input="ctx.setNumber('tiles', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/clahe'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/clahe'
</script>
