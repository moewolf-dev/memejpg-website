<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('gifseq.note') }}</p>
      <p class="tk-muted">{{ $t('gifseq.order') }}</p>
      <div v-if="ctx.entries.length" class="tk-muted tk-mono" data-testid="gifseq-order">
        <div v-for="(entry, index) in ctx.entries" :key="entry.id">{{ index + 1 }}. {{ entry.file.name }}</div>
      </div>
      <p v-else class="tk-muted tk-mono" data-testid="gifseq-order">—</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="gifseq-delay">{{ $t('gifseq.delay') }}</label>
          <input id="gifseq-delay" class="tk-input" type="number" min="10" max="10000" step="10" :value="ctx.config.delayMs ?? 100" data-testid="gifseq-delay" @input="ctx.setNumber('delayMs', $event)" />
        </div>
        <div class="tk-field">
          <label for="gifseq-loop">{{ $t('gifseq.loop') }}</label>
          <input id="gifseq-loop" class="tk-input" type="number" min="0" max="65535" step="1" :value="ctx.config.loop ?? 0" data-testid="gifseq-loop" @input="ctx.setNumber('loop', $event)" />
        </div>
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="gifseq-transparent">
            <input id="gifseq-transparent" type="checkbox" :checked="Boolean(ctx.config.transparent)" data-testid="gifseq-transparent" @change="ctx.setBool('transparent', $event)" />
            {{ $t('gifseq.transparent') }}
          </label>
        </div>
        <div class="tk-field">
          <label for="gifseq-background">{{ $t('gifseq.background') }}</label>
          <input id="gifseq-background" class="tk-input" type="color" :disabled="Boolean(ctx.config.transparent)" :value="ctx.config.background ?? '#ffffff'" data-testid="gifseq-background" @input="ctx.setText('background', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/frames-to-gif'
import { framesToGifB34Catalog } from '../i18n'

mergeToolkitCatalog(framesToGifB34Catalog)
</script>
