<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('vtrace.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="vtrace-colors">{{ $t('vtrace.colors') }}</label>
          <input id="vtrace-colors" class="tk-input" type="number" min="2" max="32" step="1" :value="ctx.config.colors ?? 8" data-testid="vtrace-colors" @input="ctx.setNumber('colors', $event)" />
        </div>
        <div class="tk-field">
          <label for="vtrace-simplify">{{ $t('vtrace.simplify') }}</label>
          <input id="vtrace-simplify" class="tk-input" type="number" min="0" max="8" step="0.1" :value="ctx.config.simplify ?? 0.5" data-testid="vtrace-simplify" @input="ctx.setNumber('simplify', $event)" />
        </div>
        <div class="tk-field">
          <label for="vtrace-minarea">{{ $t('vtrace.minArea') }}</label>
          <input id="vtrace-minarea" class="tk-input" type="number" min="0" max="1024" step="1" :value="ctx.config.minArea ?? 1" data-testid="vtrace-minarea" @input="ctx.setNumber('minArea', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/vector-trace'
import { vectorTraceB36Catalog } from '../i18n'

mergeToolkitCatalog(vectorTraceB36Catalog)
</script>
