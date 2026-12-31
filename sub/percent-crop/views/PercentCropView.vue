<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <div class="tk-row tk-i37">
        <div v-for="field in b15Fields" :key="field" class="tk-field tk-i32">
          <label :for="`b15-${field}`">{{ $t(`crop.${field}`) }}</label>
          <input :id="`b15-${field}`" class="tk-input" type="number" step="any" :value="ctx.config[field]" :data-testid="`crop-${field}`" @input="ctx.setNumber(field, $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/percent-crop'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/percent-crop'
const b15Fields = ['x', 'y', 'width', 'height'] as const
</script>
