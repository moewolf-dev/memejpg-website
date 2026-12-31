<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('multipageTiff.note') }}</p>
      <p class="tk-muted">{{ $t('multipageTiff.order') }}</p>
      <div v-if="ctx.entries.length" class="tk-muted tk-mono" data-testid="tiff-order">
        <div v-for="(entry, index) in ctx.entries" :key="entry.id">{{ index + 1 }}. {{ entry.file.name }}</div>
      </div>
      <p v-else class="tk-muted tk-mono" data-testid="tiff-order">—</p>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/multipage-tiff'
import { multipageTiffB31Catalog } from '../i18n'

mergeToolkitCatalog(multipageTiffB31Catalog)
</script>
