<template>
  <v-container class="py-16">
    <!-- Header Section -->
    <v-row>
      <v-col cols="12" class="text-center mb-8">
        <h1 class="text-h2 font-weight-bold text-primary mb-4">
          {{ $t('about.title') }}
        </h1>
        <p class="text-h6 text-medium-emphasis max-w-3xl mx-auto">
          {{ $t('about.subtitle') }}
        </p>
      </v-col>
    </v-row>

    <!-- Mission Section -->
    <v-row class="mb-16">
      <v-col cols="12" md="6" class="d-flex align-center">
        <div>
          <h2 class="text-h3 font-weight-bold mb-4">{{ $t('about.mission.title') }}</h2>
          <p class="text-body-1 text-medium-emphasis mb-4">
            {{ $t('about.mission.description1') }}
          </p>
          <p class="text-body-1 text-medium-emphasis">
            {{ $t('about.mission.description2') }}
          </p>
        </div>
      </v-col>
      <v-col cols="12" md="6" class="d-flex justify-center">
        <v-card class="pa-8" elevation="4" max-width="400">
          <v-icon size="120" color="primary" class="d-block mx-auto mb-4"> mdi-image-edit </v-icon>
          <h3 class="text-h5 text-center font-weight-bold">{{ $t('about.mission.tagline') }}</h3>
        </v-card>
      </v-col>
    </v-row>

    <!-- Tools Overview Section -->
    <v-row class="mb-16">
      <v-col cols="12">
        <h2 class="text-h3 font-weight-bold text-center mb-8">{{ $t('about.tools.title') }}</h2>
      </v-col>

      <v-col v-for="tool in tools" :key="tool.id" cols="12" md="6" class="mb-8">
        <v-card elevation="2" class="h-100">
          <v-card-item>
            <div class="d-flex align-center mb-4">
              <v-avatar size="60" color="primary" class="mr-4">
                <v-icon size="30">{{ tool.icon }}</v-icon>
              </v-avatar>
              <div>
                <v-card-title class="pa-0">{{ $t(tool.nameKey) }}</v-card-title>
                <v-chip
                  :color="tool.available ? 'success' : 'warning'"
                  size="small"
                  variant="flat"
                >
                  {{
                    tool.available
                      ? $t('about.tools.available')
                      : $t('about.tools.comingSoon')
                  }}
                </v-chip>
              </div>
            </div>

            <v-card-text class="px-0 pb-0">
              <p class="text-body-1 mb-4">{{ $t(tool.descriptionKey) }}</p>
            </v-card-text>
          </v-card-item>

          <v-card-actions class="justify-center pb-4">
            <v-btn
              v-if="tool.available"
              :to="tool.route"
              v-bind="tool.route ? {} : { href: tool.url, target: '_blank', rel: 'noopener' }"
              color="primary"
              variant="elevated"
              prepend-icon="mdi-open-in-new"
            >
              {{ $t('about.tools.tryNow') }}
            </v-btn>
            <v-chip v-else color="surface-variant" variant="flat">
              {{ $t('tools.comingSoon') }}
            </v-chip>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>

    <!-- Values Section -->
    <v-row class="py-16 bg-surface-variant rounded-lg">
      <v-col cols="12">
        <h2 class="text-h3 font-weight-bold text-center mb-12">{{ $t('about.values.title') }}</h2>
      </v-col>

      <v-col v-for="value in values" :key="value.titleKey" cols="12" md="4" class="text-center">
        <v-avatar size="80" :color="value.color" class="mb-4">
          <v-icon size="40" color="white">{{ value.icon }}</v-icon>
        </v-avatar>

        <h3 class="text-h5 font-weight-bold mb-3">{{ $t(value.titleKey) }}</h3>
        <p class="text-body-1 text-medium-emphasis">{{ $t(value.descriptionKey) }}</p>
      </v-col>
    </v-row>

    <!-- Contact Section -->
    <v-row class="mt-16">
      <v-col cols="12" class="text-center">
        <h2 class="text-h3 font-weight-bold mb-4">{{ $t('about.contact.title') }}</h2>
        <p class="text-body-1 text-medium-emphasis mb-6">
          {{ $t('about.contact.description') }}
        </p>

        <div class="d-flex justify-center flex-wrap gap-4">
          <v-btn
            color="primary"
            variant="outlined"
            prepend-icon="mdi-github"
            href="https://github.com"
            target="_blank"
          >
            {{ $t('about.contact.github') }}
          </v-btn>

          <v-btn
            color="primary"
            variant="outlined"
            prepend-icon="mdi-email"
            href="mailto:contact@memejpg.com"
          >
            {{ $t('about.contact.email') }}
          </v-btn>

          <v-btn
            color="primary"
            variant="outlined"
            prepend-icon="mdi-twitter"
            href="https://twitter.com"
            target="_blank"
          >
            {{ $t('about.contact.twitter') }}
          </v-btn>
        </div>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { tools } from '../data/tools'

const values = ref([
  {
    titleKey: 'about.values.privacy.title',
    descriptionKey: 'about.values.privacy.description',
    icon: 'mdi-shield-lock',
    color: 'success',
  },
  {
    titleKey: 'about.values.free.title',
    descriptionKey: 'about.values.free.description',
    icon: 'mdi-heart',
    color: 'error',
  },
  {
    titleKey: 'about.values.noInstall.title',
    descriptionKey: 'about.values.noInstall.description',
    icon: 'mdi-web',
    color: 'info',
  },
])

</script>

<style scoped>
.max-w-3xl {
  max-width: 48rem;
}

.gap-4 {
  gap: 1rem;
}
</style>
