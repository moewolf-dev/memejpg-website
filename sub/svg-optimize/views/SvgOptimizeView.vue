<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('sopt.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="svgopt-precision">{{ $t('sopt.precision') }}</label>
          <input id="svgopt-precision" class="tk-input" type="number" min="0" max="4" step="1" :value="ctx.config.precision ?? 3" data-testid="svgopt-precision" @input="ctx.setNumber('precision', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/svg-optimize'
import { svgOptimizeB37Catalog } from '../i18n'

mergeToolkitCatalog(svgOptimizeB37Catalog)
</script>
