<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('edge.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="edge-low-threshold">{{ $t('edge.lowThreshold') }}</label>
          <input id="edge-low-threshold" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.lowThreshold" data-testid="edge-low-threshold" @input="ctx.setNumber('lowThreshold', $event)" />
        </div>
        <div class="tk-field">
          <label for="edge-high-threshold">{{ $t('edge.highThreshold') }}</label>
          <input id="edge-high-threshold" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.highThreshold" data-testid="edge-high-threshold" @input="ctx.setNumber('highThreshold', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import i18n from '@/plugins/i18n'
import { expandFitCatalog, FIT_LOCALES } from '../../image-fit-tools/i18n/base'
import { edgeB28Catalog } from '../i18n'

for (const locale of FIT_LOCALES) i18n.global.mergeLocaleMessage(locale, expandFitCatalog(edgeB28Catalog, locale))
import { spec } from '../../image-toolkit/tools/edge-detect'
</script>
