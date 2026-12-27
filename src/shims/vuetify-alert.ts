import { defineComponent, h, type PropType } from 'vue'
import '../../node_modules/vuetify/lib/components/VAlert/VAlert.css'

const ICONS: Record<string, string> = { info: 'information', success: 'check-circle', warning: 'alert', error: 'alert-circle' }

/** Lightweight VAlert keeping Vuetify classes, tonal tone, slots and close emit. */
export const VAlert = defineComponent({
  name: 'VAlert',
  inheritAttrs: false,
  props: {
    type: { type: String as PropType<string>, default: 'info' },
    variant: { type: String as PropType<string>, default: 'tonal' },
    density: { type: String as PropType<string>, default: 'default' },
    closable: Boolean,
    icon: [Boolean, String],
    title: String,
    text: String,
    modelValue: { type: Boolean, default: true },
  },
  emits: { 'update:modelValue': (_value: boolean) => true, 'click:close': () => true },
  setup(props, { attrs, slots, emit }) {
    return () => {
      if (!props.modelValue) return null
      const type = props.type || 'info'
      return h(
        'div',
        {
          ...attrs,
          class: ['v-alert', `v-alert--variant-${props.variant}`, `v-alert--density-${props.density}`, `text-${type}`],
          role: attrs.role ?? 'alert',
        },
        [
          h('div', { class: 'v-alert__underlay' }),
          props.icon === false ? null : h('div', { class: 'v-alert__prepend' }, h('i', { class: ['v-icon', 'mdi', typeof props.icon === 'string' ? props.icon : 'mdi-' + (ICONS[type] ?? ICONS.info)], 'aria-hidden': 'true' })),
          h('div', { class: 'v-alert__content' }, [
            props.title ? h('div', { class: 'v-alert__title' }, props.title) : null,
            slots.default?.() ?? (props.text ? [props.text] : []),
          ]),
          props.closable
            ? h('div', { class: 'v-alert__close' }, h('button', { type: 'button', class: 'v-btn v-btn--icon v-btn--variant-text', 'aria-label': 'close', onClick: () => { emit('update:modelValue', false); emit('click:close') } }, '×'))
            : null,
        ],
      )
    }
  },
})
