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
    flat: Boolean,
    tile: Boolean,
    tag: { type: String, default: 'div' },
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
        props.tag,
        mergeProps(attrs, {
          class: [
            'v-expansion-panels',
            themeClasses.value,
            { 'v-expansion-panels--flat': props.flat, 'v-expansion-panels--tile': props.tile },
            `v-expansion-panels--variant-${props.variant}`,
          ],
        }),
        slots.default?.(),
      )
  },
})

const VExpansionPanel = defineComponent({
  name: 'VExpansionPanel',
  props: {
    title: String,
    text: String,
    disabled: Boolean,
    readonly: Boolean,
    hideActions: Boolean,
    tag: { type: String, default: 'div' },
  },
  setup(props, { slots }) {
    const attrs = useAttrs()
    const panels = inject(KEY) as { selected: { value: number[] }; toggle: (id: number) => void; themeClasses: { value?: string } }
    const id = ++sequence
    const selected = computed(() => panels.selected.value.includes(id))
    const toggle = () => {
      if (!props.disabled && !props.readonly) panels.toggle(id)
    }
    provide(KEY, { ...panels, selected, toggle, disabled: computed(() => props.disabled), themeClasses: panels.themeClasses })
    return () =>
      h(
        props.tag,
        mergeProps(attrs, {
          class: [
            'v-expansion-panel',
            panels.themeClasses.value,
            { 'v-expansion-panel--active': selected.value, 'v-expansion-panel--disabled': props.disabled },
          ],
        }),
        [
          h('div', { class: 'v-expansion-panel__shadow' }),
          (slots.title || props.title) &&
            h(VExpansionPanelTitle, null, { default: () => (slots.title ? slots.title() : props.title) }),
          (slots.text || props.text) &&
            h(VExpansionPanelText, null, { default: () => (slots.text ? slots.text() : props.text) }),
          slots.default?.(),
        ],
      )
  },
})

const VExpansionPanelTitle = defineComponent({
  name: 'VExpansionPanelTitle',
  props: {
    hideActions: Boolean,
    focusable: Boolean,
    static: Boolean,
    readonly: Boolean,
    tag: { type: String, default: 'button' },
  },
  setup(props, { slots }) {
    const attrs = useAttrs()
    const panel = inject(KEY) as {
      selected: { value: boolean }
      toggle: () => void
      disabled: { value: boolean }
      themeClasses: { value?: string }
    }
    return () =>
      h(
        'button',
        mergeProps(attrs, {
          class: [
            'v-expansion-panel-title',
            panel.themeClasses.value,
            {
              'v-expansion-panel-title--active': panel.selected.value,
              'v-expansion-panel-title--focusable': props.focusable,
              'v-expansion-panel-title--static': props.static,
            },
          ],
          type: 'button',
          disabled: panel.disabled.value,
          'aria-expanded': panel.selected.value,
          onClick: panel.toggle,
        }),
        [
          h('span', { class: 'v-expansion-panel-title__overlay' }),
          slots.default?.(),
          !props.hideActions &&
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
  props: { tag: { type: String, default: 'div' } },
  setup(props, { slots }) {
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
