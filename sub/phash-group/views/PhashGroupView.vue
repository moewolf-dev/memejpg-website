<template>
  <ToolkitB14Workbench :spec="spec">
    <template #controls="ctx">
      <p class="tk-note">{{ $t('phash.note') }}</p>
      <div class="tk-row">
        <div class="tk-field">
          <label for="phash-bits">{{ $t('phash.bits') }}</label>
          <select
            id="phash-bits"
            class="tk-input"
            :value="ctx.config.bits"
            data-testid="phash-bits"
            @change="ctx.setSelect('bits', $event)"
          >
            <option v-for="bits in bitsOptions" :key="bits" :value="bits">{{ bits }} × {{ bits }} ({{ bits * bits }} bits)</option>
          </select>
        </div>
        <div class="tk-field">
          <label for="phash-threshold">{{ $t('phash.threshold') }} (0–{{ maxThreshold(ctx.config.bits) }})</label>
          <input
            id="phash-threshold"
            class="tk-input"
            type="number"
            min="0"
            :max="maxThreshold(ctx.config.bits)"
            step="1"
            :value="ctx.config.threshold"
            data-testid="phash-threshold"
            @input="ctx.setNumber('threshold', $event)"
          />
        </div>
      </div>
    </template>
  </ToolkitB14Workbench>
</template>

<script setup lang="ts">
import ToolkitB14Workbench from '../../image-toolkit/components/ToolkitB14Workbench.vue'
import { mergeToolkitCatalog } from '../../image-toolkit/i18n/merge'
import { spec } from '../../image-toolkit/tools/phash-group'
import { PHASH_BITS_OPTIONS } from '../../image-toolkit/core/phash-group'
import { phashB29Catalog } from '../i18n'

mergeToolkitCatalog(phashB29Catalog)

const bitsOptions = PHASH_BITS_OPTIONS

function maxThreshold(bits: number | string | undefined): number {
  const value = Number(bits)
  return Number.isFinite(value) && value > 0 ? value * value : 64
}
</script>
