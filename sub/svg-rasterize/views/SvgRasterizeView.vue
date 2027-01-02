<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('sgra.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="svgraster-width">{{ $t('sgra.width') }}</label>
          <input id="svgraster-width" class="tk-input" type="number" min="1" max="4096" step="1" :value="ctx.config.width ?? 512" data-testid="svgraster-width" @input="ctx.setNumber('width', $event)" />
        </div>
        <div class="tk-field">
          <label for="svgraster-scale">{{ $t('sgra.scale') }}</label>
          <input id="svgraster-scale" class="tk-input" type="number" min="0.1" max="8" step="0.1" :value="ctx.config.scale ?? 1" data-testid="svgraster-scale" @input="ctx.setNumber('scale', $event)" />
        </div>
        <div class="tk-field">
          <label for="svgraster-background">{{ $t('sgra.background') }}</label>
          <input id="svgraster-background" class="tk-input" type="text" maxlength="11" :value="ctx.config.background ?? 'transparent'" data-testid="svgraster-background" @input="ctx.setText('background', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/svg-rasterize'
import { svgRasterizeB37Catalog } from '../i18n'

mergeToolkitCatalog(svgRasterizeB37Catalog)
</script>
