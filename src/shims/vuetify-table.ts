import { defineComponent, h } from 'vue'
import '../../node_modules/vuetify/lib/components/VTable/VTable.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'

/** Lightweight VTable preserving Vuetify wrapper, density/theme classes and slots. */
export const VTable = defineComponent({
  name: 'VTable',
  inheritAttrs: false,
  props: {
    density: { type: String, default: 'default' },
    tag: { type: String, default: 'div' },
  },
  setup(props, { attrs, slots }) {
    const theme = useTheme()
    return () =>
      h(
        props.tag,
        {
          ...attrs,
          class: ['v-table', theme.themeClasses.value, `v-table--density-${props.density}`, attrs.class],
        },
        [h('div', { class: 'v-table__wrapper' }, [h('table', null, [slots.default?.()])])],
      )
  },
})

export default VTable
