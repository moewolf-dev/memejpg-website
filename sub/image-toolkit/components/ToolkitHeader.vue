<template>
  <header class="toolkit-head">
    <h1>{{ $t(titleKey) }}</h1>
    <p class="tk-muted">{{ $t(descriptionKey) }}</p>
    <button type="button" class="tk-btn tk-btn-tonal" :data-testid="automationTestId" @click="$emit('open')">
      {{ $t('imageToolkit.automationOpen') }}
    </button>
  </header>
</template>

<script setup lang="ts">
defineProps<{ titleKey: string; descriptionKey: string; automationTestId: string }>()
defineEmits<{ open: [] }>()
</script>
