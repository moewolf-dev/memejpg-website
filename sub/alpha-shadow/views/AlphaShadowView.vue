<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('shadow.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="shadow-color">{{ $t('shadow.color') }}</label>
          <input id="shadow-color" class="tk-input" type="color" :value="ctx.config.color" data-testid="shadow-color" @input="ctx.setText('color', $event)" />
        </div>
        <div class="tk-field">
          <label for="shadow-opacity">{{ $t('shadow.opacity') }}</label>
          <input id="shadow-opacity" class="tk-input" type="number" min="0" max="100" step="1" :value="ctx.config.opacity" data-testid="shadow-opacity" @input="ctx.setNumber('opacity', $event)" />
        </div>
        <div class="tk-field">
          <label for="shadow-blur">{{ $t('shadow.blurRadius') }}</label>
          <input id="shadow-blur" class="tk-input" type="number" min="0" max="10" step="1" :value="ctx.config.blurRadius" data-testid="shadow-blur" @input="ctx.setNumber('blurRadius', $event)" />
        </div>
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="shadow-offset-x">{{ $t('shadow.offsetX') }}</label>
          <input id="shadow-offset-x" class="tk-input" type="number" min="-1024" max="1024" step="1" :value="ctx.config.offsetX" data-testid="shadow-offset-x" @input="ctx.setNumber('offsetX', $event)" />
        </div>
        <div class="tk-field">
          <label for="shadow-offset-y">{{ $t('shadow.offsetY') }}</label>
          <input id="shadow-offset-y" class="tk-input" type="number" min="-1024" max="1024" step="1" :value="ctx.config.offsetY" data-testid="shadow-offset-y" @input="ctx.setNumber('offsetY', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import i18n from '@/plugins/i18n'
import { expandFitCatalog, FIT_LOCALES } from '../../image-fit-tools/i18n/base'
import { shadowB28Catalog } from '../i18n'

for (const locale of FIT_LOCALES) i18n.global.mergeLocaleMessage(locale, expandFitCatalog(shadowB28Catalog, locale))
import { spec } from '../../image-toolkit/tools/alpha-shadow'
</script>
