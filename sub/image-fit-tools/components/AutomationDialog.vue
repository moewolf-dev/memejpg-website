<template>
  <v-dialog
    :model-value="modelValue"
    max-width="760"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="fit-api-dialog" data-testid="imagefit-api-dialog">
      <v-card-title class="d-flex align-center ga-2">
        <v-icon icon="mdi-robot-outline" color="primary" />
        <span class="text-h6 font-weight-bold">{{ $t('imageFit.automation.title') }}</span>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          :aria-label="$t('imageFit.automation.close')"
          @click="emit('update:modelValue', false)"
        />
      </v-card-title>
      <v-divider />
      <v-card-text>
        <p class="text-body-2 mb-3">{{ $t('imageFit.automation.intro') }}</p>
        <div class="api-namespace d-flex flex-wrap align-center ga-2 mb-4">
          <code class="api-code">{{ $t('imageFit.automation.namespace', { namespace }) }}</code>
          <v-btn size="small" variant="tonal" data-testid="imagefit-api-copy" @click="copyNamespace">
            {{ copied ? $t('imageFit.automation.copied') : $t('imageFit.automation.copy') }}
          </v-btn>
        </div>

        <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ $t('imageFit.automation.quickStart') }}</h3>
        <pre class="api-example mb-4" data-testid="imagefit-api-example"><code>{{ example }}</code></pre>

        <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ $t('imageFit.automation.methods') }}</h3>
        <div class="api-methods mb-4">
          <div v-for="method in methods" :key="method.name" class="api-method d-flex align-start ga-3">
            <code class="api-method-name">{{ method.name }}()</code>
            <span class="text-caption text-medium-emphasis">{{ method.summary }}</span>
          </div>
        </div>

        <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ $t('imageFit.automation.selectors') }}</h3>
        <ul class="api-selectors text-caption mb-4">
          <li><code>[data-testid="imagefit-file-input"]</code> — {{ $t('imageFit.automation.selector.files') }}</li>
          <li><code>[data-testid="imagefit-folder-input"]</code> — {{ $t('imageFit.automation.selector.folder') }}</li>
          <li><code>[data-testid="imagefit-preset-&lt;id&gt;"]</code> — {{ $t('imageFit.automation.selector.preset') }}</li>
          <li><code>[data-testid="imagefit-process"]</code> — {{ $t('imageFit.automation.selector.process') }}</li>
          <li><code>[data-testid="imagefit-cancel"]</code> — {{ $t('imageFit.automation.selector.cancel') }}</li>
          <li><code>[data-testid="imagefit-download-zip"]</code> — {{ $t('imageFit.automation.selector.download') }}</li>
        </ul>

        <v-alert type="info" variant="tonal" density="compact" class="mb-3 text-caption">
          {{ $t('imageFit.automation.note') }}
        </v-alert>
        <a
          class="text-primary text-body-2"
          :href="`/docs#${slug}`"
          target="_blank"
          rel="noopener"
        >
          {{ $t('imageFit.automation.docs', { path: `/docs#${slug}` }) }}
        </a>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import { IMAGE_FIT_METHODS } from '../automation/schema'

const props = defineProps<{
  modelValue: boolean
  namespace: string
  slug: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const methods = IMAGE_FIT_METHODS
const copied = ref(false)

const example = computed(
  () =>
    `// 1. Inspect capabilities\nawait window.${props.namespace}.v1.capabilities()\n\n` +
    `// 2. Inject files with Playwright, then configure and process\n` +
    `await page.setInputFiles('[data-testid="imagefit-file-input"]', ['./photo.jpg'])\n` +
    `await page.evaluate(() => window.${props.namespace}.v1.configure({ format: 'image/jpeg', quality: 0.92 }))\n` +
    `const started = await page.evaluate(() => window.${props.namespace}.v1.process())\n` +
    `await page.click('[data-testid="imagefit-process"]') // only if you did not call process()\n` +
    `const job = await page.evaluate((id) => window.${props.namespace}.v1.getJob({ jobId: id }), started.value.jobId)\n` +
    `await page.click('[data-testid="imagefit-download-zip"]')`,
)

async function copyNamespace(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.namespace)
    copied.value = true
  } catch {
    copied.value = false
  }
}
</script>

<style scoped>
.api-code,
.api-example,
.api-method-name {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.api-code {
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.06);
  overflow-wrap: anywhere;
}

.api-example {
  margin: 0;
  padding: 12px 14px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.6;
  overflow-x: auto;
  background: rgba(0, 0, 0, 0.06);
}

.api-methods {
  display: grid;
  gap: 6px;
}

.api-method {
  display: grid;
  grid-template-columns: minmax(120px, 170px) 1fr;
}

.api-method-name {
  font-size: 12px;
  overflow-wrap: anywhere;
}

.api-selectors {
  display: grid;
  gap: 4px;
  padding-left: 18px;
}

@media (max-width: 600px) {
  .api-method {
    grid-template-columns: 1fr;
    gap: 2px;
  }
}
</style>
