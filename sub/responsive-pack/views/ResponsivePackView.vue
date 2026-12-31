<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('responsive.note') }}</p>
      <div class="tk-field">
        <label for="resp-widths">{{ $t('responsive.widths') }}</label>
        <input
          id="resp-widths"
          class="tk-input"
          type="text"
          :value="(ctx.config.widths ?? []).join(', ')"
          data-testid="resp-widths"
          @input="onWidths(ctx, $event)"
        />
      </div>
      <div class="tk-row">
        <div class="tk-field">
          <label for="resp-format">{{ $t('responsive.format') }}</label>
          <select id="resp-format" class="tk-input" :value="ctx.config.format ?? 'png'" data-testid="resp-format" @change="ctx.setSelect('format', $event)">
            <option value="png">PNG</option>
            <option value="jpeg">JPEG</option>
            <option value="webp">WebP</option>
          </select>
        </div>
        <div class="tk-field">
          <label for="resp-quality">{{ $t('responsive.quality') }}</label>
          <input
            id="resp-quality"
            class="tk-input"
            type="number"
            min="0.1"
            max="1"
            step="0.05"
            :value="ctx.config.quality ?? 0.85"
            data-testid="resp-quality"
            @input="ctx.setNumber('quality', $event)"
          />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/responsive-pack'
import { responsiveB30Catalog } from '../i18n'

mergeToolkitCatalog(responsiveB30Catalog)

function onWidths(ctx: { applyConfig: (input: unknown) => unknown }, event: Event): void {
  const raw = (event.target as HTMLInputElement).value
  const parts = raw.split(',').map((part) => part.trim()).filter((part) => part !== '')
  if (parts.length < 1 || parts.length > 8) return
  const widths = parts.map(Number)
  if (widths.every((value) => Number.isInteger(value) && value >= 1 && value <= 4096)) ctx.applyConfig({ widths })
}
</script>
