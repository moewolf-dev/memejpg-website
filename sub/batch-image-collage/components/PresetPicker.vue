<script setup lang="ts">
/**
 * Platform size picker: search, platform grouping and provenance.
 *
 * Loaded on demand: the list carries 50+ presets with translated labels, and it is one
 * of the heavier optional parts of the form. The search matches platform, translated
 * format, size and specification — the three things people actually remember.
 */
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import type { PlatformPreset } from '../data/platform-presets'
import type { CustomPreset } from '../composables/useCustomPresets'

const presetId = defineModel<string | undefined>({ default: undefined })
const props = defineProps<{
  presets: PlatformPreset[]
  /** User-saved sizes live in the view so the selection setter can resolve them. */
  custom: CustomPreset[]
  /** Recently used platform preset ids, newest first. */
  recent: string[]
  width: number
  height: number
}>()
const emit = defineEmits<{
  savePreset: [{ name: string; width: number; height: number }]
  removePreset: [string]
}>()

const { t } = useI18n()
const search = ref('')
const saveOpen = ref(false)
const saveName = ref('')
const savedHint = ref(false)

/** Saves the current size under a name; it then appears under "My sizes". */
function saveCustomSize(width: number, height: number): void {
  const name = saveName.value.trim()
  if (name === '') return
  emit('savePreset', { name, width, height })
  saveOpen.value = false
  saveName.value = ''
  savedHint.value = true
  setTimeout(() => (savedHint.value = false), 2000)
}

const specLabel = (specification: PlatformPreset['specification']) => t(`collage.output.spec.${specification}`)
const formatLabel = (preset: PlatformPreset) => t(`collage.presetFormat.${preset.format}`)

interface PresetItem {
  value: string
  title: string
  subtitle?: string
  subheader?: boolean
  haystack?: string
  platform?: string
}

const customItems = computed<PresetItem[]>(() =>
  props.custom.map((preset) => ({
    value: preset.id,
    title: `${preset.name} · ${preset.width}×${preset.height}`,
    subtitle: t('collage.output.customSize'),
    haystack: `${preset.name} ${preset.width}x${preset.height} ${t('collage.output.customSize')}`.toLowerCase(),
    platform: t('collage.output.mySizes'),
  })),
)

const recentItems = computed<PresetItem[]>(() => {
  const used = props.recent
    .map((id) => props.presets.find((preset) => preset.id === id))
    .filter((preset): preset is PlatformPreset => Boolean(preset))
  return used.map((preset) => ({
    value: preset.id,
    title: `${preset.platform} · ${preset.width}×${preset.height ?? '—'}`,
    subtitle: t('collage.output.recentlyUsed'),
    haystack: `${preset.platform} ${preset.width}x${preset.height} ${t('collage.output.recentlyUsed')}`.toLowerCase(),
    platform: t('collage.output.recentlyUsed'),
  }))
})

const items = computed<PresetItem[]>(() => [
  ...customItems.value,
  ...recentItems.value,
  ...props.presets.map((preset) => ({
    value: preset.id,
    title: `${preset.platform} · ${preset.width}×${preset.height ?? '—'}`,
    subtitle: `${specLabel(preset.specification)} · ${formatLabel(preset)}`,
    haystack: [
      preset.platform,
      preset.purpose,
      formatLabel(preset),
      `${preset.width}x${preset.height ?? ''}`,
      specLabel(preset.specification),
    ]
      .join(' ')
      .toLowerCase(),
    platform: preset.platform,
  })),
])

/** Grouped by platform; headers disappear while searching. */
const visibleItems = computed<PresetItem[]>(() => {
  const query = search.value.trim().toLowerCase()
  const matched = query === '' ? items.value : items.value.filter((item) => item.haystack?.includes(query))
  if (query !== '') return matched

  const out: PresetItem[] = []
  let current = ''
  for (const item of matched) {
    if (item.platform !== current) {
      current = item.platform ?? ''
      out.push({ value: `group-${current}`, title: current, subheader: true })
    }
    out.push(item)
  }
  return out
})

const selected = computed(() => props.presets.find((preset) => preset.id === presetId.value))

/**
 * This component is async, so the page-level label sync ran before it existed. Copy the
 * field label onto the element that carries `role="combobox"` here as well.
 */
function syncComboboxLabel(): void {
  const field = document.querySelector('[data-testid="collage-preset-select"]')
  const combobox = field?.querySelector('[role="combobox"]')
  const label = field?.getAttribute('data-field-label') ?? ''
  if (combobox && label !== '' && combobox.getAttribute('aria-label') === null) {
    combobox.setAttribute('aria-label', label)
  }
}

onMounted(() => {
  syncComboboxLabel()
  void nextTick(syncComboboxLabel)
})
const customId = computed(() => props.custom.find((preset) => preset.id === presetId.value)?.id ?? '')



function deleteCustom(): void {
  if (!customId.value) return
  emit('removePreset', customId.value)
  presetId.value = undefined
}
</script>

<template>
  <v-text-field
    v-model="search"
    :label="t('collage.output.presetSearch')"
    prepend-inner-icon="mdi-magnify"
    density="compact"
    variant="outlined"
    hide-details
    class="mb-2"
    data-testid="collage-preset-search"
  />

  <v-select
    v-model="presetId"
    :items="visibleItems"
    item-title="title"
    item-value="value"
    :label="t('collage.output.preset')"
    density="comfortable"
    variant="outlined"
    class="mb-3"
    :data-field-label="t('collage.output.preset')"
    data-testid="collage-preset-select"
  >
    <template #item="{ props: itemProps, item }">
      <v-list-subheader v-if="item.raw.subheader" class="preset-group">
        {{ item.title }}
      </v-list-subheader>
      <v-list-item
        v-else
        v-bind="itemProps"
        :subtitle="item.raw.subtitle"
        role="option"
        :data-testid="`collage-preset-option-${item.value}`"
      />
    </template>
  </v-select>

  <div class="d-flex align-center ga-2 mb-3">
    <v-text-field
      v-model="saveName"
      :label="t('collage.output.savePreset')"
      density="compact"
      variant="outlined"
      hide-details
      data-testid="collage-save-preset-name"
    />
    <v-btn
      variant="tonal"
      size="small"
      :disabled="saveName.trim() === ''"
      data-testid="collage-save-preset"
      @click="saveCustomSize(width, height)"
    >
      {{ t('collage.action.save') }}
    </v-btn>
  </div>
  <p v-if="savedHint" class="text-caption text-success mb-2" data-testid="collage-save-preset-done">
    {{ t('collage.output.savePresetDone') }}
  </p>

  <div v-if="customId" class="d-flex align-center mb-2">
    <span class="text-caption text-medium-emphasis">{{ t('collage.output.customSize') }}</span>
    <v-spacer />
    <v-btn variant="text" size="small" data-testid="collage-delete-preset" @click="deleteCustom">
      {{ t('collage.action.delete') }}
    </v-btn>
  </div>

  <p v-if="selected" class="text-caption text-medium-emphasis mb-3" data-testid="collage-preset-source">
    {{ specLabel(selected.specification) }} ·
    {{ t('collage.output.spec.verified', { date: selected.verifiedAt }) }} ·
    <a :href="selected.sourceUrl" target="_blank" rel="noopener noreferrer">
      {{ t('collage.output.spec.source') }}
    </a>
  </p>
</template>
