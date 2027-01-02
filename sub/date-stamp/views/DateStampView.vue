<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('dstamp.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="datestamp-position">{{ $t('dstamp.position') }}</label>
          <select id="datestamp-position" class="tk-input" :value="ctx.config.position ?? 'bottom-right'" data-testid="datestamp-position" @change="ctx.setSelect('position', $event)">
            <option value="bottom-right">{{ $t('dstamp.posBottomRight') }}</option>
            <option value="bottom-left">{{ $t('dstamp.posBottomLeft') }}</option>
            <option value="top-right">{{ $t('dstamp.posTopRight') }}</option>
            <option value="top-left">{{ $t('dstamp.posTopLeft') }}</option>
          </select>
        </div>
        <div class="tk-field">
          <label for="datestamp-fontsize">{{ $t('dstamp.fontSize') }}</label>
          <input id="datestamp-fontsize" class="tk-input" type="number" min="8" max="128" step="1" :value="ctx.config.fontSize ?? 24" data-testid="datestamp-fontsize" @input="ctx.setNumber('fontSize', $event)" />
        </div>
        <div class="tk-field">
          <label for="datestamp-color">{{ $t('dstamp.color') }}</label>
          <input id="datestamp-color" class="tk-input" type="text" maxlength="7" :value="ctx.config.color ?? '#ffffff'" data-testid="datestamp-color" @input="ctx.setText('color', $event)" />
        </div>
        <div class="tk-field">
          <label for="datestamp-opacity">{{ $t('dstamp.opacity') }}</label>
          <input id="datestamp-opacity" class="tk-input" type="number" min="10" max="100" step="1" :value="ctx.config.opacity ?? 85" data-testid="datestamp-opacity" @input="ctx.setNumber('opacity', $event)" />
        </div>
        <div class="tk-field">
          <label for="datestamp-quality">{{ $t('dstamp.quality') }}</label>
          <input id="datestamp-quality" class="tk-input" type="number" min="50" max="100" step="1" :value="ctx.config.quality ?? 92" data-testid="datestamp-quality" @input="ctx.setNumber('quality', $event)" />
        </div>
        <div class="tk-field">
          <label for="datestamp-manualdate">{{ $t('dstamp.manualDate') }}</label>
          <input id="datestamp-manualdate" class="tk-input" type="text" maxlength="10" placeholder="YYYY-MM-DD" :value="ctx.config.manualDate ?? ''" data-testid="datestamp-manualdate" @input="ctx.setText('manualDate', $event)" />
        </div>
      </div>
      <label class="tk-row tk-muted" for="datestamp-confirm">
        <input id="datestamp-confirm" type="checkbox" :checked="Boolean(ctx.config.confirmManualDate)" data-testid="datestamp-confirm" @change="ctx.setBool('confirmManualDate', $event)" />
        <span>{{ $t('dstamp.confirmManual') }}</span>
      </label>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/date-stamp'
import { dateStampB37Catalog } from '../i18n'

mergeToolkitCatalog(dateStampB37Catalog)
</script>
