<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls>
      <p class="tk-note">{{ $t('pngopt.note') }}</p>
      <p class="tk-muted" data-testid="pngopt-privacy">{{ $t('pngopt.privacy') }}</p>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/png-lossless-optimize'
import { pngLosslessOptimizeB35Catalog } from '../i18n'

mergeToolkitCatalog(pngLosslessOptimizeB35Catalog)
</script>
