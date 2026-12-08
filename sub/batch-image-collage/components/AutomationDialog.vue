<script setup lang="ts">
/**
 * The "AI automation" dialog, loaded on demand.
 *
 * It carries the full method table and the Playwright example — several kB of strings
 * that no visitor needs until they open the dialog. Keeping it eager pushed the tool's
 * chunk over its gzip budget.
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import { API_METHODS, PLAYWRIGHT_EXAMPLE, buildAutomationDoc } from '../automation/schema'

const show = defineModel<boolean>({ required: true })
const props = defineProps<{
  capabilities: object
  buildId: string
}>()

const { t } = useI18n()
const copied = ref(false)

const methods = API_METHODS
const playwrightExample = PLAYWRIGHT_EXAMPLE
const capabilitiesJson = computed(() => JSON.stringify(props.capabilities, null, 2))

async function copyContract(): Promise<void> {
  try {
    await navigator.clipboard.writeText(buildAutomationDoc())
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <v-dialog v-model="show" max-width="880" scrollable>
    <v-card data-testid="collage-automation-panel">
      <v-card-title class="d-flex align-center">
        <span>{{ t('collage.automation.title') }}</span>
        <v-spacer />
        <v-btn variant="text" size="small" @click="copyContract()">
          {{ copied ? t('collage.automation.copied') : t('collage.automation.copy') }}
        </v-btn>
      </v-card-title>
      <v-card-subtitle class="pb-2">
        {{ t('collage.automation.note') }}
        <span class="text-caption d-block mt-1" data-testid="collage-build-id">{{ t('collage.automation.build') }}: {{ buildId }}</span>
      </v-card-subtitle>
      <v-card-text>
        <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ t('collage.automation.capabilities') }}</h3>
        <pre class="api-block" data-testid="collage-api-capabilities">{{ capabilitiesJson }}</pre>

        <h3 class="text-subtitle-1 font-weight-bold mt-4 mb-2">{{ t('collage.automation.methods') }}</h3>
        <v-table density="compact">
          <thead>
            <tr>
              <th>{{ t('collage.automation.method') }}</th>
              <th>{{ t('collage.automation.kind') }}</th>
              <th>{{ t('collage.automation.retryable') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="method in methods" :key="method.name">
              <td><code>{{ method.name }}</code></td>
              <td>{{ method.kind }}</td>
              <td>{{ method.retryable ? t('collage.automation.yes') : t('collage.automation.no') }}</td>
            </tr>
          </tbody>
        </v-table>

        <h3 class="text-subtitle-1 font-weight-bold mt-4 mb-2">{{ t('collage.automation.playwright') }}</h3>
        <pre class="api-block" data-testid="collage-api-playwright">{{ playwrightExample }}</pre>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.api-block {
  max-height: 260px;
  overflow: auto;
  padding: 12px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
  font-size: 12px;
  line-height: 1.5;
  white-space: pre-wrap;
}
</style>
