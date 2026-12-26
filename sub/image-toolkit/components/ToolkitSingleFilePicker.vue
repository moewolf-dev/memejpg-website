<template>
  <section class="tk-card">
    <div class="tk-dropzone" :data-testid="`${prefix}-drop-zone`">
      <p class="tk-muted">{{ $t('imageToolkit.inputHint') }}</p>
      <div class="tk-row" style="justify-content: center">
        <button type="button" class="tk-btn tk-btn-primary" @click="fileInput?.click()">{{ $t('imageToolkit.choose') }}</button>
        <button
          v-if="entries.length"
          type="button"
          class="tk-btn tk-btn-text"
          :disabled="isRunning"
          :data-testid="`${prefix}-clear-files`"
          @click="$emit('clear')"
        >
          {{ $t('imageToolkit.clear') }}
        </button>
      </div>
    </div>
    <input
      ref="fileInput"
      class="d-none"
      type="file"
      :multiple="multiple"
      :accept="accept"
      :data-testid="`${prefix}-file-input`"
      :aria-label="$t('imageToolkit.choose')"
      @change="onChange"
    />
    <p v-if="entries.length" class="tk-muted" style="margin: 8px 0 0" :data-testid="`${prefix}-file-count`">
      {{ $t('imageToolkit.count', { count: entries.length }) }}
    </p>
    <p v-if="rejected" class="tk-error" style="margin-top: 8px">{{ $t('imageToolkit.error.unsupported') }}</p>
    <div v-if="entries.length" class="tk-file-list" role="group">
      <div v-for="entry in entries" :key="entry.id" class="tk-file-row" style="cursor: default" :data-testid="`${prefix}-file-${entry.id}`">
        <span class="tk-name">{{ entry.file.name }}</span>
        <span class="tk-muted">{{ formatBytes(entry.file.size) }}</span>
        <button
          type="button"
          class="tk-btn tk-btn-xs"
          :disabled="isRunning"
          :aria-label="$t('imageToolkit.remove', { name: entry.file.name })"
          @click="multiple ? $emit('remove', entry.id) : $emit('clear')"
        >
          ×
        </button>
      </div>
    </div>
    <slot />
    <p class="tk-muted" style="margin: 8px 0 0">{{ $t('features.privacy.description') }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { formatBytes } from '../browser/image-io'

defineProps<{
  prefix: string
  accept: string
  entries: ReadonlyArray<{ id: string; file: File }>
  rejected?: number
  isRunning?: boolean
  multiple?: boolean
}>()
const emit = defineEmits<{ add: [files: File[]]; clear: []; remove: [id: string] }>()
const fileInput = ref<HTMLInputElement | null>(null)

function onChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  emit('add', files)
}
</script>
