<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('quant.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="quant-colors">{{ $t('quant.colors') }}</label>
          <input id="quant-colors" class="tk-input" type="number" min="2" max="256" step="1" :value="ctx.config.colors ?? 64" data-testid="quant-colors" @input="ctx.setNumber('colors', $event)" />
        </div>
        <div class="tk-field">
          <label for="quant-transparency">{{ $t('quant.transparency') }}</label>
          <select id="quant-transparency" class="tk-input" :value="ctx.config.transparency ?? 'keep'" data-testid="quant-transparency" @change="ctx.setSelect('transparency', $event)">
            <option value="keep">{{ $t('quant.keep') }}</option>
            <option value="binary">{{ $t('quant.binary') }}</option>
            <option value="flatten">{{ $t('quant.flatten') }}</option>
          </select>
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/png-palette-quantize'
import { pngPaletteQuantizeB34Catalog } from '../i18n'

mergeToolkitCatalog(pngPaletteQuantizeB34Catalog)
</script>
