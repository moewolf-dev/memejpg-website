<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('straighten.note') }}</p>
      <PerspectiveEditor
        :file="ctx.entries[0]?.file ?? null"
        :config="ctx.config"
        :apply-config="ctx.applyConfig"
        :is-running="ctx.isRunning"
      />
      <div class="tk-row">
        <div class="tk-field">
          <label for="straighten-output-width">{{ $t('straighten.outputWidth') }}</label>
          <input
            id="straighten-output-width"
            class="tk-input"
            type="number"
            min="0"
            max="4096"
            step="1"
            :value="ctx.config.outputWidth"
            data-testid="straighten-output-width"
            @input="ctx.setNumber('outputWidth', $event)"
          />
        </div>
        <div class="tk-field">
          <label for="straighten-output-height">{{ $t('straighten.outputHeight') }}</label>
          <input
            id="straighten-output-height"
            class="tk-input"
            type="number"
            min="0"
            max="4096"
            step="1"
            :value="ctx.config.outputHeight"
            data-testid="straighten-output-height"
            @input="ctx.setNumber('outputHeight', $event)"
          />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/perspective-straighten'
import PerspectiveEditor from '../components/PerspectiveEditor.vue'
import { straightenB29Catalog } from '../i18n'

mergeToolkitCatalog(straightenB29Catalog)

</script>
