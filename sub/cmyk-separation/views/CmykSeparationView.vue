<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls>
      <p class="tk-note">{{ $t('cmyk.note') }}</p>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/cmyk-separation'
</script>
