<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <div class="tk-field">
        <label for="components-threshold">{{ $t('threshold.value', { value: ctx.config.threshold ?? 128 }) }}</label>
        <input id="components-threshold" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.threshold ?? 128" data-testid="components-threshold" @input="ctx.setNumber('threshold', $event)" />
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/connected-components'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/connected-components'
</script>
