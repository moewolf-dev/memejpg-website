import { defineComponent, h, shallowRef, type PropType, type VNode } from 'vue'
import '../../node_modules/vuetify/lib/components/VIcon/VIcon.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'
import { useTextColor } from '../../node_modules/vuetify/lib/composables/color.js'
import { useIcon } from './vuetify-icons'

function textOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(textOf).join('')
  if (value && typeof value === 'object') {
    const node = value as VNode
    return typeof node.children === 'string' ? node.children : textOf(node.children)
  }
  return ''
}

const SIZES = ['x-small', 'small', 'default', 'large', 'x-large']

/** Lightweight VIcon preserving Vuetify useIcon aliases, classes, attrs and clickable semantics. */
export const VIcon = defineComponent({
  name: 'VIcon',
  props: {
    icon: [String, Function, Object, Array] as PropType<unknown>,
    color: String,
    disabled: Boolean,
    start: Boolean,
    end: Boolean,
    size: { type: [String, Number] as PropType<string | number>, default: 'default' },
    class: [String, Array, Object] as PropType<unknown>,
    style: { type: [String, Array, Object] as PropType<unknown>, default: null },
  },
  setup(props, { attrs, slots }) {
    const theme = useTheme()
    const { textColorClasses, textColorStyles } = useTextColor(() => props.color)
    const slotIcon = shallowRef<string>()
    const { iconData } = useIcon(() => slotIcon.value || props.icon)
    return () => {
      const slotValue = slots.default?.()
      if (slotValue) slotIcon.value = textOf(slotValue)
      const icon = iconData.value.icon
      const hasClick = !!((attrs as { onClick?: unknown; onClickOnce?: unknown }).onClick || (attrs as { onClickOnce?: unknown }).onClickOnce)
      const size = props.size
      const preset = typeof size === 'string' && SIZES.includes(size)
      const unit = preset ? undefined : typeof size === 'number' ? `${size}px` : size
      return h('i', {
        class: [
          icon,
          icon ? 'mdi' : undefined,
          'v-icon',
          'notranslate',
          theme.themeClasses.value,
          preset ? `v-icon--size-${size}` : undefined,
          textColorClasses.value,
          {
            'v-icon--clickable': hasClick,
            'v-icon--disabled': props.disabled,
            'v-icon--start': props.start,
            'v-icon--end': props.end,
          },
          props.class,
        ],
        style: [unit ? { fontSize: unit, height: unit, width: unit } : undefined, textColorStyles.value, props.style],
        role: hasClick ? 'button' : undefined,
        'aria-hidden': !hasClick,
        tabindex: hasClick ? (props.disabled ? -1 : 0) : undefined,
      })
    }
  },
})

export default VIcon
