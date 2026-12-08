<template>
  <v-container fluid class="text-center">
    <v-row>
      <v-col>
        <h1>{{ $t('notFound.title') }}</h1>
        <p>{{ $t('notFound.body') }}</p>
        <v-btn color="primary" @click="$router.push('/')">{{ $t('notFound.home') }}</v-btn>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
// No additional scripts needed for this simple 404 page.
</script>

<style scoped>
/* Custom styles for 404 page */
</style>

