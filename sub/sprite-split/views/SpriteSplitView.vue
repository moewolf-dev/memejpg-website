<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <div class="tk-field">
        <label for="sprite-json">{{ $t('sprite.frames') }}</label>
        <textarea id="sprite-json" class="tk-input tk-i35" rows="5" spellcheck="false" :value="framesText" placeholder='{"frames":[{"name":"idle","x":0,"y":0,"w":16,"h":16}]}' data-testid="sprite-json" @input="onFramesInput($event, ctx)"></textarea>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { CATALOG as TOOLKIT_COPY } from '../../image-toolkit/i18n/tools/sprite-split'

mergeToolkitCatalog(TOOLKIT_COPY)
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { ref } from 'vue'
import { parseSpriteConfigText } from '../../image-toolkit/core/sprite-split'
import { spec } from '../../image-toolkit/tools/sprite-split'
const framesText = ref('')
function onFramesInput(event: Event, ctx: { applyConfig: (config: unknown) => unknown }): void {
  framesText.value = (event.target as HTMLTextAreaElement).value
  try {
    ctx.applyConfig(parseSpriteConfigText(framesText.value))
  } catch {
    ctx.applyConfig({ frames: [] })
  }
}
</script>
