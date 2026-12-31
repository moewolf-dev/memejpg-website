<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
    <template v-if="true">
      <div class="tk-row tk-i31" >
        <div v-for="side in sides" :key="side" class="tk-field tk-i32" >
          <label :for="`border-${side}`">{{ $t(`border.${side}`) }}</label>
          <input :id="`border-${side}`" :value="ctx.config[side] ?? 0" class="tk-input" type="number" min="0" max="4096" step="1" :data-testid="`border-${side}`" @input="ctx.setNumber(side, $event)" />
        </div>
      </div>
      <div class="tk-row tk-i33" >
        <div class="tk-field tk-i32" >
          <label for="border-color">{{ $t('border.color') }}</label>
          <input id="border-color" :value="ctx.config.color ?? '#ffffff'" type="color" class="tk-color" :disabled="Boolean(ctx.config.transparent)" data-testid="border-color" @input="ctx.setText('color', $event)" />
        </div>
        <label class="tk-row tk-i34" >
          <input type="checkbox" :checked="Boolean(ctx.config.transparent)" data-testid="border-transparent" @change="ctx.setBool('transparent', $event)" />
          <span>{{ $t('border.transparent') }}</span>
        </label>
      </div>
    </template>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/add-border'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/add-border'
const sides = ['top', 'right', 'bottom', 'left'] as const
</script>
