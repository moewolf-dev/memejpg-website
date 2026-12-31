<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <template v-if="true">
        <div class="tk-field">
          <label for="blend-mode">{{ $t('blend.mode') }}</label>
          <select id="blend-mode" class="tk-input" :value="ctx.config.mode" data-testid="blend-mode" @change="ctx.setSelect('mode', $event)">
            <option v-for="mode in BLEND_MODES" :key="mode" :value="mode">{{ $t(`blend.${mode}`) }}</option>
          </select>
        </div>
        <div class="tk-field">
          <label for="blend-align">{{ $t('blend.align') }}</label>
          <select id="blend-align" class="tk-input" :value="ctx.config.align" data-testid="blend-align" @change="ctx.setSelect('align', $event)">
            <option value="center">{{ $t('blend.center') }}</option>
            <option value="top-left">{{ $t('blend.topLeft') }}</option>
            <option value="bottom-right">{{ $t('blend.bottomRight') }}</option>
          </select>
        </div>
      </template>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/blend-modes'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { BLEND_MODES } from '../../image-toolkit/core/blend-modes'
import { spec } from '../../image-toolkit/tools/blend-modes'
</script>
