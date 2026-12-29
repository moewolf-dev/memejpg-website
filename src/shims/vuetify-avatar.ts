import { defineComponent, h, type PropType } from 'vue'
import '../../node_modules/vuetify/lib/components/VAvatar/VAvatar.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'

/** Lightweight VAvatar preserving Vuetify size/color classes, slots and underlay. */
export const VAvatar = defineComponent({
  name: 'VAvatar',
  inheritAttrs: false,
  props: {
    color: String,
    size: { type: [String, Number] as PropType<string | number>, default: 'default' },
  },
  setup(props, { attrs, slots }) {
    const theme = useTheme()
    return () => {
      const size = props.size
      const numeric = typeof size === 'number' || (typeof size === 'string' && size !== '' && Number.isFinite(Number(size)))
      const unit = numeric ? `${Number(size)}px` : undefined
      return h(
        'div',
        {
          ...attrs,
          class: [
            'v-avatar',
            theme.themeClasses.value,
            props.color ? `bg-${props.color}` : undefined,
            'v-avatar--density-default',
            numeric ? undefined : `v-avatar--size-${size}`,
            'v-avatar--variant-flat',
            attrs.class,
          ],
          style: [unit ? { width: unit, height: unit } : undefined, attrs.style],
        },
        [slots.default?.(), h('span', { class: 'v-avatar__underlay' })],
      )
    }
  },
})

export default VAvatar
