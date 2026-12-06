<script setup lang="ts">
/**
 * The FAQ block, loaded on demand.
 *
 * It sits at the very bottom of the page, so shipping it in the initial chunk costs
 * first paint for every visitor who never scrolls that far.
 */
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const faqIndexes = [1, 2, 3, 4, 5, 6]
</script>

<template>
  <v-row class="mt-6">
    <v-col cols="12" md="8" class="mx-auto">
      <h2 class="text-h6 font-weight-bold mb-3">{{ t('collage.faq.title') }}</h2>
      <v-expansion-panels variant="accordion" multiple data-testid="collage-faq">
        <v-expansion-panel
          v-for="index in faqIndexes"
          :key="index"
          :title="t(`collage.faq.q${index}`)"
          :data-testid="`collage-faq-${index}`"
        >
          <v-expansion-panel-text>{{ t(`collage.faq.a${index}`) }}</v-expansion-panel-text>
        </v-expansion-panel>
      </v-expansion-panels>
    </v-col>
  </v-row>
</template>
