<template>
  <section class="tk-card">
    <div v-if="url" class="tk-preview">
      <img :src="url" alt="" :data-testid="testId" />
    </div>
    <p v-else class="tk-muted" style="margin: 0">{{ empty || '—' }}</p>
  </section>
</template>

<script setup lang="ts">
defineProps<{ url: string | null; testId: string; empty?: string }>()
</script>
