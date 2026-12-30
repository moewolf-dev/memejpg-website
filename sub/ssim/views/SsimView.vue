<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('ssim.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="ssim-window-size">{{ $t('ssim.windowSize') }}</label>
          <input id="ssim-window-size" class="tk-input" type="number" min="3" max="15" step="2" :value="ctx.config.windowSize" data-testid="ssim-window-size" @input="ctx.setNumber('windowSize', $event)" />
        </div>
        <div class="tk-field">
          <label for="ssim-background">{{ $t('ssim.background') }}</label>
          <input id="ssim-background" class="tk-input" type="color" :value="ctx.config.background" data-testid="ssim-background" @input="ctx.setText('background', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import i18n from '@/plugins/i18n'
import { expandFitCatalog, FIT_LOCALES } from '../../image-fit-tools/i18n/base'
import { ssimB28Catalog } from '../i18n'

for (const locale of FIT_LOCALES) i18n.global.mergeLocaleMessage(locale, expandFitCatalog(ssimB28Catalog, locale))
import { spec } from '../../image-toolkit/tools/ssim'
</script>
