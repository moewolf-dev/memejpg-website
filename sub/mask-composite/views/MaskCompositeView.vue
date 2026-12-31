<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('maskComposite.note') }}</p>
      <p class="tk-muted tk-mono" data-testid="maskcomp-order">
        {{ ctx.entries.map((entry) => entry.file.name).join(' → ') || '—' }}
      </p>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/mask-composite'
import { maskCompositeB29Catalog } from '../i18n'

mergeToolkitCatalog(maskCompositeB29Catalog)
</script>
