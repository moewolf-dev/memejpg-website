<template>
  <div class="defringe-compare">
    <section v-if="sourceUrl" class="tk-card" data-testid="defringe-source-card">
      <p class="defringe-label">{{ $t('defringe.before') }}</p>
      <div class="tk-preview">
        <img :src="sourceUrl" alt="" data-testid="defringe-source-preview" />
      </div>
    </section>
    <section v-if="resultUrl" class="tk-card" data-testid="defringe-result-card">
      <p class="defringe-label">{{ $t('defringe.after') }}</p>
      <div class="tk-preview">
        <img :src="resultUrl" alt="" data-testid="defringe-preview" />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{ file?: File | null; resultUrl?: string | null }>()
const sourceUrl = ref<string | null>(null)

watch(
  () => props.file,
  (file) => {
    if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
    sourceUrl.value = file ? URL.createObjectURL(file) : null
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = null
})
</script>

<style scoped>
.defringe-compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.defringe-label {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 700;
}
@media (max-width: 640px) {
  .defringe-compare {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
