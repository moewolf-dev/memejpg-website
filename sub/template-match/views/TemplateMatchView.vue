<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('match.note') }}</p>
      <div class="tk-field">
        <label for="match-threshold">{{ $t('match.threshold') }}</label>
        <input id="match-threshold" class="tk-input" type="number" min="0" max="1" step="0.01" :value="ctx.config.threshold" data-testid="match-threshold" @input="ctx.setNumber('threshold', $event)" />
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/template-match'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/template-match'
</script>
