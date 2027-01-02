<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('blurbg.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="blurbg-width">{{ $t('blurbg.width') }}</label>
          <input id="blurbg-width" class="tk-input" type="number" min="1" max="4096" step="1" :value="ctx.config.width ?? 1080" data-testid="blurbg-width" @input="ctx.setNumber('width', $event)" />
        </div>
        <div class="tk-field">
          <label for="blurbg-height">{{ $t('blurbg.height') }}</label>
          <input id="blurbg-height" class="tk-input" type="number" min="1" max="4096" step="1" :value="ctx.config.height ?? 1080" data-testid="blurbg-height" @input="ctx.setNumber('height', $event)" />
        </div>
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="blurbg-radius">{{ $t('blurbg.radius') }}</label>
          <input id="blurbg-radius" class="tk-input" type="number" min="0" max="64" step="1" :value="ctx.config.blurRadius ?? 16" data-testid="blurbg-radius" @input="ctx.setNumber('blurRadius', $event)" />
        </div>
        <div class="tk-field">
          <label for="blurbg-background">{{ $t('blurbg.background') }}</label>
          <input id="blurbg-background" class="tk-input" type="color" :value="ctx.config.background ?? '#ffffff'" data-testid="blurbg-background" @input="ctx.setText('background', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/blur-background'
import { blurBackgroundB35Catalog } from '../i18n'

mergeToolkitCatalog(blurBackgroundB35Catalog)
</script>
