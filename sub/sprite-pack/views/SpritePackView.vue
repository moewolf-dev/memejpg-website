<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <template v-if="true">
        <div class="tk-row tk-i37" >
          <div class="tk-field tk-i32" >
            <label for="pack-max-width">{{ $t('pack.maxWidth') }}</label>
            <input id="pack-max-width" class="tk-input" type="number" min="4" max="8192" step="1" :value="ctx.config.maxWidth" data-testid="pack-max-width" @input="ctx.setNumber('maxWidth', $event)" />
          </div>
          <div class="tk-field tk-i32" >
            <label for="pack-padding">{{ $t('pack.padding') }}</label>
            <input id="pack-padding" class="tk-input" type="number" min="0" max="16" step="1" :value="ctx.config.padding" data-testid="pack-padding" @input="ctx.setNumber('padding', $event)" />
          </div>
        </div>
      </template>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/sprite-pack'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/sprite-pack'
</script>
