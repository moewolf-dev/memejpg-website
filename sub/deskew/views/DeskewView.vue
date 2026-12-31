<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('deskew.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="deskew-auto">{{ $t('deskew.auto') }}</label>
          <input
            id="deskew-auto"
            type="checkbox"
            :checked="Boolean(ctx.config.auto)"
            data-testid="deskew-auto"
            @change="ctx.setBool('auto', $event)"
          />
        </div>
        <div class="tk-field">
          <label for="deskew-angle">{{ $t('deskew.angle') }}</label>
          <input
            id="deskew-angle"
            class="tk-input"
            type="number"
            min="-45"
            max="45"
            step="0.1"
            :value="ctx.config.angle ?? 0"
            data-testid="deskew-angle"
            @input="ctx.setNumber('angle', $event)"
          />
        </div>
        <div class="tk-field">
          <label for="deskew-background">{{ $t('deskew.background') }}</label>
          <input
            id="deskew-background"
            class="tk-input"
            type="color"
            :value="ctx.config.background ?? '#ffffff'"
            data-testid="deskew-background"
            @input="ctx.setText('background', $event)"
          />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/deskew'
import { deskewB30Catalog } from '../i18n'

mergeToolkitCatalog(deskewB30Catalog)
</script>
