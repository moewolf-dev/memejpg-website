import { computed, defineComponent, h, inject, mergeProps, provide, ref, useAttrs } from 'vue'
import '../../node_modules/vuetify/lib/components/VExpansionPanel/VExpansionPanel.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'

const KEY = Symbol('expansion-panels')
let sequence = 0

const VExpansionPanels = defineComponent({
  name: 'VExpansionPanels',
  props: {
    variant: { type: String, default: 'default' },
    multiple: Boolean,
  },
  setup(props, { slots }) {
    const attrs = useAttrs()
    const { themeClasses } = useTheme()
    const selected = ref<number[]>([])
    const toggle = (id: number) => {
      const index = selected.value.indexOf(id)
      if (index >= 0) selected.value.splice(index, 1)
      else if (props.multiple) selected.value.push(id)
      else selected.value = [id]
    }
    provide(KEY, { selected, toggle, themeClasses })
    return () =>
      h(
        'div',
        mergeProps(attrs, {
          class: ['v-expansion-panels', themeClasses.value, `v-expansion-panels--variant-${props.variant}`],
        }),
        slots.default?.(),
      )
  },
})

const VExpansionPanel = defineComponent({
  name: 'VExpansionPanel',
  props: { title: String },
  setup(props, { slots }) {
    const attrs = useAttrs()
    const panels = inject(KEY) as { selected: { value: number[] }; toggle: (id: number) => void; themeClasses: { value?: string } }
    const id = ++sequence
    const selected = computed(() => panels.selected.value.includes(id))
    const toggle = () => panels.toggle(id)
    provide(KEY, { ...panels, selected, toggle, themeClasses: panels.themeClasses })
    return () =>
      h(
        'div',
        mergeProps(attrs, {
          class: ['v-expansion-panel', panels.themeClasses.value, { 'v-expansion-panel--active': selected.value }],
        }),
        [
          h('div', { class: 'v-expansion-panel__shadow' }),
          (slots.title || props.title) &&
            h(VExpansionPanelTitle, null, { default: () => (slots.title ? slots.title() : props.title) }),
          slots.text && h(VExpansionPanelText, null, { default: () => slots.text?.() }),
          slots.default?.(),
        ],
      )
  },
})

const VExpansionPanelTitle = defineComponent({
  name: 'VExpansionPanelTitle',
  setup(_props, { slots }) {
    const attrs = useAttrs()
    const panel = inject(KEY) as {
      selected: { value: boolean }
      toggle: () => void
      themeClasses: { value?: string }
    }
    return () =>
      h(
        'button',
        mergeProps(attrs, {
          class: [
            'v-expansion-panel-title',
            panel.themeClasses.value,
            { 'v-expansion-panel-title--active': panel.selected.value },
          ],
          type: 'button',
          'aria-expanded': panel.selected.value,
          onClick: panel.toggle,
        }),
        [
          h('span', { class: 'v-expansion-panel-title__overlay' }),
          slots.default?.(),
          h('span', { class: 'v-expansion-panel-title__icon' }, [
            h('i', {
              class: [
                panel.selected.value ? 'mdi-chevron-up' : 'mdi-chevron-down',
                'mdi',
                'v-icon',
                'notranslate',
                panel.themeClasses.value,
                'v-icon--size-default',
              ],
              'aria-hidden': 'true',
            }),
          ]),
        ],
      )
  },
})

const VExpansionPanelText = defineComponent({
  name: 'VExpansionPanelText',
  setup(_props, { slots }) {
    const attrs = useAttrs()
    const panel = inject(KEY) as { selected: { value: boolean } }
    return () =>
      h(
        'div',
        mergeProps(attrs, {
          class: 'v-expansion-panel-text',
          style: panel.selected.value ? undefined : { display: 'none' },
        }),
        panel.selected.value ? [h('div', { class: 'v-expansion-panel-text__wrapper' }, slots.default?.())] : [],
      )
  },
})

export { VExpansionPanels, VExpansionPanel, VExpansionPanelTitle, VExpansionPanelText }
