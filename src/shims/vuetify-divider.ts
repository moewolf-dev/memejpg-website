import { defineComponent, h } from 'vue'
import '../../node_modules/vuetify/lib/components/VDivider/VDivider.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'

/** Lightweight VDivider preserving Vuetify separator classes and aria semantics. */
export const VDivider = defineComponent({
  name: 'VDivider',
  inheritAttrs: false,
  setup(_, { attrs }) {
    const theme = useTheme()
    return () =>
      h('hr', {
        ...attrs,
        class: ['v-divider', theme.themeClasses.value, attrs.class],
        role: 'separator',
        'aria-orientation': 'horizontal',
      })
  },
})

export default VDivider
