<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('gifedit.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="gifedit-start">{{ $t('gifedit.startFrame') }}</label>
          <input id="gifedit-start" class="tk-input" type="number" min="1" max="100" step="1" :value="ctx.config.startFrame ?? 1" data-testid="gifedit-start" @input="ctx.setNumber('startFrame', $event)" />
        </div>
        <div class="tk-field">
          <label for="gifedit-end">{{ $t('gifedit.endFrame') }}</label>
          <input id="gifedit-end" class="tk-input" type="number" min="0" max="100" step="1" :value="ctx.config.endFrame ?? 0" data-testid="gifedit-end" @input="ctx.setNumber('endFrame', $event)" />
        </div>
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="gifedit-speed">{{ $t('gifedit.speed') }}</label>
          <input id="gifedit-speed" class="tk-input" type="number" min="0.25" max="4" step="0.25" :value="ctx.config.speed ?? 1" data-testid="gifedit-speed" @input="ctx.setNumber('speed', $event)" />
        </div>
        <div class="tk-field">
          <label for="gifedit-step">{{ $t('gifedit.frameStep') }}</label>
          <input id="gifedit-step" class="tk-input" type="number" min="1" max="10" step="1" :value="ctx.config.frameStep ?? 1" data-testid="gifedit-step" @input="ctx.setNumber('frameStep', $event)" />
        </div>
        <div class="tk-field">
          <label for="gifedit-loop">{{ $t('gifedit.loop') }}</label>
          <input id="gifedit-loop" class="tk-input" type="number" min="0" max="65535" step="1" :value="ctx.config.loop ?? 0" data-testid="gifedit-loop" @input="ctx.setNumber('loop', $event)" />
        </div>
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="gifedit-reverse">
            <input id="gifedit-reverse" type="checkbox" :checked="Boolean(ctx.config.reverse)" data-testid="gifedit-reverse" @change="ctx.setBool('reverse', $event)" />
            {{ $t('gifedit.reverse') }}
          </label>
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/gif-edit'
import { gifEditB36Catalog } from '../i18n'

mergeToolkitCatalog(gifEditB36Catalog)
</script>
