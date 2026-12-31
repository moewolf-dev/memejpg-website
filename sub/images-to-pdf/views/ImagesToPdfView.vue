<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('pdf.note') }}</p>
      <p class="tk-muted">{{ $t('pdf.order') }}</p>
      <div v-if="ctx.entries.length" class="tk-muted tk-mono" data-testid="pdf-order">
        <div v-for="(entry, index) in ctx.entries" :key="entry.id">{{ index + 1 }}. {{ entry.file.name }}</div>
      </div>
      <p v-else class="tk-muted tk-mono" data-testid="pdf-order">—</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="pdf-page-size">{{ $t('pdf.pageSize') }}</label>
          <select id="pdf-page-size" class="tk-input" :value="ctx.config.pageSize ?? 'a4'" data-testid="pdf-page-size" @change="ctx.setSelect('pageSize', $event)">
            <option value="a4">A4</option>
            <option value="letter">{{ $t('pdf.letter') }}</option>
          </select>
        </div>
        <div class="tk-field">
          <label for="pdf-orientation">{{ $t('pdf.orientation') }}</label>
          <select id="pdf-orientation" class="tk-input" :value="ctx.config.orientation ?? 'portrait'" data-testid="pdf-orientation" @change="ctx.setSelect('orientation', $event)">
            <option value="portrait">{{ $t('pdf.portrait') }}</option>
            <option value="landscape">{{ $t('pdf.landscape') }}</option>
          </select>
        </div>
        <div class="tk-field">
          <label for="pdf-margin">{{ $t('pdf.marginMm') }}</label>
          <input id="pdf-margin" class="tk-input" type="number" min="0" max="50" step="1" :value="ctx.config.marginMm ?? 10" data-testid="pdf-margin" @input="ctx.setNumber('marginMm', $event)" />
        </div>
        <div class="tk-field">
          <label for="pdf-quality">{{ $t('pdf.quality') }}</label>
          <input id="pdf-quality" class="tk-input" type="number" min="0.5" max="1" step="0.05" :value="ctx.config.quality ?? 0.9" data-testid="pdf-quality" @input="ctx.setNumber('quality', $event)" />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/images-to-pdf'
import { imagesToPdfB32Catalog } from '../i18n'

mergeToolkitCatalog(imagesToPdfB32Catalog)
</script>
