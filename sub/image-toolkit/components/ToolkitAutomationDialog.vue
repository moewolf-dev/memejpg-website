<template>
  <div
    v-if="modelValue"
    class="tk-modal-backdrop"
    role="presentation"
    @click.self="emit('update:modelValue', false)"
  >
    <div class="tk-modal" role="dialog" aria-modal="true" :aria-label="$t('imageToolkit.automationOpen')" :data-testid="`${testIdPrefix}-api-dialog`">
      <div class="tk-modal-head">
        <h2>{{ $t('imageToolkit.automationOpen') }}</h2>
        <button type="button" class="tk-btn tk-btn-sm" :aria-label="$t('imageToolkit.cancel')" @click="emit('update:modelValue', false)">
          ×
        </button>
      </div>
      <div class="tk-row" style="margin: 10px 0">
        <code class="tk-mono" :data-testid="`${testIdPrefix}-api-namespace`">{{ namespace }}</code>
      </div>
      <pre :data-testid="`${testIdPrefix}-api-example`"><code>{{ example }}</code></pre>
      <p class="tk-muted">capabilities · getConfig · configure · listFiles · process · getJob · cancel · getLastError · schema</p>
      <a class="tk-mono" :href="`/docs#${slug}`" target="_blank" rel="noopener">{{ `/docs#${slug}` }}</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type { ToolkitApiTool } from '../automation/schema'

const props = defineProps<{
  modelValue: boolean
  namespace: string
  slug: string
  tool: ToolkitApiTool
  testIdPrefix: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const example = computed(() => {
  const ns = `window.${props.namespace}.v1`
  if (props.tool === 'image-diff') {
    return (
      `await page.setInputFiles('[data-testid="diff-file-a"]', ['./before.png'])\n` +
      `await page.setInputFiles('[data-testid="diff-file-b"]', ['./after.png'])\n` +
      `await page.evaluate(() => ${ns}.configure({ threshold: 0.1 }))\n` +
      `const started = await page.evaluate(() => ${ns}.process())\n` +
      `const job = await page.evaluate((id) => ${ns}.getJob({ jobId: id }), started.value.jobId)\n` +
      `await page.click('[data-testid="diff-download"]')`
    )
  }
  const prefix = props.tool === 'exif-cleaner' ? 'exif' : 'trim'
  const config = props.tool === 'exif-cleaner' ? `{ mode: 'gps' }` : `{ mode: 'transparent', tolerance: 16 }`
  return (
    `await page.setInputFiles('[data-testid="${prefix}-file-input"]', ['./photo.png'])\n` +
    `await page.evaluate(() => ${ns}.configure(${config}))\n` +
    `const started = await page.evaluate(() => ${ns}.process())\n` +
    `const job = await page.evaluate((id) => ${ns}.getJob({ jobId: id }), started.value.jobId)\n` +
    `await page.click('[data-testid="${prefix}-download-zip"]')`
  )
})

</script>
