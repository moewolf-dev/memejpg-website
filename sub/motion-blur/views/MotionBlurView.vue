<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('motion.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="motion-angle">{{ $t('motion.angle') }}</label>
          <input id="motion-angle" class="tk-input" type="number" min="0" max="180" step="1" :value="ctx.config.angle ?? 0" data-testid="motion-angle" @input="ctx.setNumber('angle', $event)" />
        </div>
        <div class="tk-field">
          <label for="motion-length">{{ $t('motion.length') }}</label>
          <input id="motion-length" class="tk-input" type="number" min="1" max="64" step="1" :value="ctx.config.length ?? 9" data-testid="motion-length" @input="ctx.setNumber('length', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/motion-blur'
import { motionBlurB33Catalog } from '../i18n'

mergeToolkitCatalog(motionBlurB33Catalog)
</script>
