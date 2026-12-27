import { defineComponent, h, type PropType } from 'vue'
import '../../node_modules/vuetify/lib/components/VChip/VChip.css'

/** Lightweight VChip keeping Vuetify classes, label text and closable emit. */
export const VChip = defineComponent({
  name: 'VChip',
  inheritAttrs: false,
  props: {
    color: { type: String as PropType<string>, default: undefined },
    variant: { type: String as PropType<string>, default: 'tonal' },
    size: { type: String as PropType<string>, default: 'default' },
    label: Boolean,
    closable: Boolean,
    prependIcon: String,
    appendIcon: String,
    modelValue: { type: Boolean, default: true },
  },
  emits: { 'update:modelValue': (_value: boolean) => true, 'click:close': () => true },
  setup(props, { attrs, slots, emit }) {
    return () => {
      if (!props.modelValue) return null
      const color = props.color ? [props.variant === 'flat' ? `bg-${props.color}` : `text-${props.color}`] : []
      return h(
        'span',
        { ...attrs, class: ['v-chip', `v-chip--variant-${props.variant}`, `v-chip--size-${props.size}`, { 'v-chip--label': props.label }, color] },
        [
          props.prependIcon ? h('i', { class: ['v-icon', 'mdi', props.prependIcon], 'aria-hidden': 'true' }) : null,
          slots.default?.(),
          props.closable
            ? h('button', { type: 'button', class: 'v-chip__close', onClick: () => { emit('update:modelValue', false); emit('click:close') } }, '×')
            : null,
        ],
      )
    }
  },
})
