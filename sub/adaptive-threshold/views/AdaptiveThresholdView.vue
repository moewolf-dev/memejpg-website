<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('adaptive.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="adaptive-block">{{ $t('adaptive.blockSize') }}</label>
          <input id="adaptive-block" class="tk-input" type="number" min="3" max="31" step="2" :value="ctx.config.blockSize ?? 11" data-testid="adaptive-block" @input="ctx.setNumber('blockSize', $event)" />
        </div>
        <div class="tk-field">
          <label for="adaptive-offset">{{ $t('adaptive.offset') }}</label>
          <input id="adaptive-offset" class="tk-input" type="number" min="-20" max="20" step="1" :value="ctx.config.offset ?? 2" data-testid="adaptive-offset" @input="ctx.setNumber('offset', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/adaptive-threshold'
import { adaptiveThresholdB32Catalog } from '../i18n'

mergeToolkitCatalog(adaptiveThresholdB32Catalog)
</script>
