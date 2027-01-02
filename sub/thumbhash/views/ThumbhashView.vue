<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls>
      <p class="tk-note">{{ $t('thash.note') }}</p>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/thumbhash'
import { thumbhashB36Catalog } from '../i18n'

mergeToolkitCatalog(thumbhashB36Catalog)
</script>
