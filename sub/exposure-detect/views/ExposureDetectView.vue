<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <template v-if="true">
        <div class="tk-row tk-i37" >
          <div class="tk-field tk-i32" >
            <label for="exposure-low">{{ $t('exposure.low') }}</label>
            <input id="exposure-low" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.low" data-testid="exposure-low" @input="ctx.setNumber('low', $event)" />
          </div>
          <div class="tk-field tk-i32" >
            <label for="exposure-high">{{ $t('exposure.high') }}</label>
            <input id="exposure-high" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.high" data-testid="exposure-high" @input="ctx.setNumber('high', $event)" />
          </div>
        </div>
      </template>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/exposure-detect'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/exposure-detect'
</script>
