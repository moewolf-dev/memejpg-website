<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('levels.note') }}</p>
      <LevelsHistogram :file="ctx.entries[0]?.file" />
      <div class="tk-row">
        <div class="tk-field">
          <label for="levels-input-min">{{ $t('levels.inputMin') }}</label>
          <input id="levels-input-min" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.inputMin" data-testid="levels-input-min" @input="ctx.setNumber('inputMin', $event)" />
        </div>
        <div class="tk-field">
          <label for="levels-input-max">{{ $t('levels.inputMax') }}</label>
          <input id="levels-input-max" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.inputMax" data-testid="levels-input-max" @input="ctx.setNumber('inputMax', $event)" />
        </div>
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="levels-gamma">{{ $t('levels.gamma') }}</label>
          <input id="levels-gamma" class="tk-input" type="number" min="0.1" max="10" step="0.01" :value="ctx.config.gamma" data-testid="levels-gamma" @input="ctx.setNumber('gamma', $event)" />
        </div>
        <div class="tk-field">
          <label for="levels-output-min">{{ $t('levels.outputMin') }}</label>
          <input id="levels-output-min" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.outputMin" data-testid="levels-output-min" @input="ctx.setNumber('outputMin', $event)" />
        </div>
        <div class="tk-field">
          <label for="levels-output-max">{{ $t('levels.outputMax') }}</label>
          <input id="levels-output-max" class="tk-input" type="number" min="0" max="255" step="1" :value="ctx.config.outputMax" data-testid="levels-output-max" @input="ctx.setNumber('outputMax', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/levels'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { spec } from '../../image-toolkit/tools/levels'
import LevelsHistogram from '../components/LevelsHistogram.vue'
</script>
