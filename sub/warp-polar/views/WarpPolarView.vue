<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('polar.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="polar-center-x">{{ $t('polar.centerX') }}</label>
          <input id="polar-center-x" class="tk-input" type="number" min="0" max="100" step="1" :value="ctx.config.centerX" data-testid="polar-center-x" @input="ctx.setNumber('centerX', $event)" />
        </div>
        <div class="tk-field">
          <label for="polar-center-y">{{ $t('polar.centerY') }}</label>
          <input id="polar-center-y" class="tk-input" type="number" min="0" max="100" step="1" :value="ctx.config.centerY" data-testid="polar-center-y" @input="ctx.setNumber('centerY', $event)" />
        </div>
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="polar-out-width">{{ $t('polar.width') }}</label>
          <input id="polar-out-width" class="tk-input" type="number" min="1" max="2048" step="1" :value="ctx.config.outWidth" data-testid="polar-width" @input="ctx.setNumber('outWidth', $event)" />
        </div>
        <div class="tk-field">
          <label for="polar-out-height">{{ $t('polar.height') }}</label>
          <input id="polar-out-height" class="tk-input" type="number" min="1" max="2048" step="1" :value="ctx.config.outHeight" data-testid="polar-height" @input="ctx.setNumber('outHeight', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/warp-polar'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/warp-polar'
</script>
