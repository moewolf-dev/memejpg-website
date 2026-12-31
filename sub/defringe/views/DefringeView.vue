<template>
  <ToolkitB14Workbench :spec="spec">
    <template #preview="{ entries, previewUrl }">
      <DefringeCompare :file="entries[0]?.file" :result-url="previewUrl" />
    </template>
    <template #controls="ctx">
      <p class="tk-note">{{ $t('defringe.note') }}</p>
      <div class="tk-field">
        <label for="defringe-radius">{{ $t('defringe.radius') }}</label>
        <input id="defringe-radius" class="tk-input" type="number" min="1" max="8" step="1" :value="ctx.config.radius" data-testid="defringe-radius" @input="ctx.setNumber('radius', $event)" />
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/defringe'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/defringe'
import DefringeCompare from '../components/DefringeCompare.vue'
</script>
