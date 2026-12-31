<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <div class="tk-row tk-i36" >
        <div class="tk-field tk-i32" >
          <label for="dither-mode">{{ $t('dither.mode') }}</label>
          <select id="dither-mode" class="tk-input" :value="ctx.config.mode" data-testid="dither-mode" @change="ctx.setSelect('mode', $event)">
            <option v-for="mode in DITHER_MODES" :key="mode" :value="mode">{{ mode === 'bayer' ? 'Bayer' : 'Floyd–Steinberg' }}</option>
          </select>
        </div>
        <div class="tk-field tk-i32" >
          <label for="dither-levels">{{ $t('dither.levels') }}</label>
          <select id="dither-levels" class="tk-input" :value="ctx.config.levels" data-testid="dither-levels" @change="ctx.setNumber('levels', $event)">
            <option v-for="level in DITHER_LEVELS" :key="level" :value="level">{{ level }}</option>
          </select>
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/dither'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { DITHER_LEVELS, DITHER_MODES } from '../../image-toolkit/core/dither'
import { spec } from '../../image-toolkit/tools/dither'
</script>
