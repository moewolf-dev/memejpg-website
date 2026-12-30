<template>
  <ImageFitWorkbench
    kind="avatar"
    tool-key="socialAvatar"
    namespace="memejpgSocialAvatar"
    api-property="memejpgSocialAvatar"
    slug="social-avatar-maker"
    note-key="imageFit.preset.avatarNote"
    default-group="social"
    :groups="groups"
  >
    <template #output-controls="ctx">
      <v-text-field
        v-if="ctx.config.presetId === 'custom'"
        :model-value="ctx.customSquare"
        :label="$t('imageFit.output.squareSize')"
        type="number"
        min="1"
        :max="MAX_EDGE"
        density="compact"
        variant="outlined"
        hide-details
        hide-spin-buttons
        class="mb-3 mj-g21"
        data-testid="imagefit-custom-square"
        @update:model-value="ctx.setCustomSquare"
      />
      <p v-else class="text-body-2 text-medium-emphasis mb-3" data-testid="imagefit-output-size">
        {{ $t('imageFit.preset.pixels', { width: ctx.config.width, height: ctx.config.height }) }}
      </p>
    </template>
  </ImageFitWorkbench>
</template>

<script setup lang="ts">
import '../i18n'
import ImageFitWorkbench from '../../image-fit-tools/components/ImageFitWorkbench.vue'
import { MAX_EDGE } from '../../image-fit-tools/core/limits'

const groups = [
  { value: 'all' as const, labelKey: 'imageFit.preset.all' },
  { value: 'social' as const, labelKey: 'imageFit.preset.group.social' },
  { value: 'creator' as const, labelKey: 'imageFit.preset.group.creator' },
  { value: 'developer' as const, labelKey: 'imageFit.preset.group.developer' },
]
</script>
