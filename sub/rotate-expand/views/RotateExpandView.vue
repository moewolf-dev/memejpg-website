<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <div>
        <div v-for="field in b15Fields" :key="field" class="tk-field">
          <label :for="`b15-${field}`">{{ $t(`rotate.${field}`) }}</label>
          <input :id="`b15-${field}`" class="tk-input" type="number" step="any" :value="ctx.config[field]" :data-testid="`rotate-${field}`" @input="ctx.setNumber(field, $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/rotate-expand'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/rotate-expand'
const b15Fields = ['angle'] as const
</script>
