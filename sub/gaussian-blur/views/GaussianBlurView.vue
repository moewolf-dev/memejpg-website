<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('gauss.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="gauss-sigma">{{ $t('gauss.sigma') }}</label>
          <input id="gauss-sigma" class="tk-input" type="number" min="0.1" max="16" step="0.1" :value="ctx.config.sigma ?? 2" data-testid="gauss-sigma" @input="ctx.setNumber('sigma', $event)" />
        </div>
        <div class="tk-field">
          <label for="gauss-radius">{{ $t('gauss.radius') }}</label>
          <input id="gauss-radius" class="tk-input" type="number" min="1" max="32" step="1" :value="ctx.config.radius ?? 6" data-testid="gauss-radius" @input="ctx.setNumber('radius', $event)" />
        </div>
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="gauss-boundary">{{ $t('gauss.boundary') }}</label>
          <select id="gauss-boundary" class="tk-input" :value="ctx.config.boundary ?? 'clamp'" data-testid="gauss-boundary" @change="ctx.setSelect('boundary', $event)">
            <option value="clamp">{{ $t('gauss.clamp') }}</option>
            <option value="reflect">{{ $t('gauss.reflect') }}</option>
            <option value="wrap">{{ $t('gauss.wrap') }}</option>
          </select>
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/gaussian-blur'
import { gaussianBlurB35Catalog } from '../i18n'

mergeToolkitCatalog(gaussianBlurB35Catalog)
</script>
