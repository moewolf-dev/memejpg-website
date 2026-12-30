<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <label for="merge-alpha" class="tk-field tk-i38" >
        <input id="merge-alpha" type="checkbox" :checked="ctx.config.alpha" data-testid="merge-alpha" @change="ctx.setBool('alpha', $event)" />
        <span>{{ $t('merge.alpha') }}</span>
      </label>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/channel-merge'
</script>
