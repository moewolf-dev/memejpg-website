import { defineComponent, h, type PropType } from 'vue'
import '../../node_modules/vuetify/lib/components/VGrid/VGrid.css'

const BREAKPOINTS = ['xs', 'sm', 'md', 'lg', 'xl', 'xxl']
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
function rowProps() {
  const props: Record<string, unknown> = {
    dense: Boolean,
    noGutters: Boolean,
    tag: { type: String, default: 'div' },
  }
  for (const bp of BREAKPOINTS) {
    const suffix = cap(bp)
    props[`align${suffix}`] = { type: String, default: null }
    props[`justify${suffix}`] = { type: String, default: null }
    props[`alignContent${suffix}`] = { type: String, default: null }
  }
  for (const key of ['align', 'justify', 'alignContent']) props[key] = { type: String, default: null }
  return props
}
function colProps() {
  const props: Record<string, unknown> = {
    cols: { type: [Boolean, String, Number], default: false },
    alignSelf: { type: String, default: null },
    offset: { type: [String, Number], default: null },
    order: { type: [String, Number], default: null },
    tag: { type: String, default: 'div' },
  }
  for (const bp of BREAKPOINTS) {
    const suffix = cap(bp)
    props[bp] = { type: [Boolean, String, Number], default: false }
    props[`offset${suffix}`] = { type: [String, Number], default: null }
    props[`order${suffix}`] = { type: [String, Number], default: null }
  }
  return props
}
export const VRow = defineComponent({
  name: 'VRow',
  inheritAttrs: false,
  props: rowProps() as Record<string, PropType<unknown>>,
  setup(props, { attrs, slots }) {
    return () => {
      const classes: Array<string | Record<string, unknown>> = []
      for (const key of ['align', 'justify', 'alignContent']) {
        const base = key
        const mapped = base === 'alignContent' ? 'align-content' : base
        const plain = props[base] as string | null
        if (plain) classes.push(`${mapped}-${plain}`)
        for (const bp of BREAKPOINTS) {
          const val = props[`${base}${cap(bp)}`] as string | null
          if (val) classes.push(`${mapped}-${bp}-${val}`)
        }
      }
      classes.push({ 'v-row--no-gutters': Boolean(props.noGutters), 'v-row--dense': Boolean(props.dense) })
      return h(props.tag as string, { ...attrs, class: ['v-row', classes, (attrs as { class?: unknown }).class], style: (attrs as { style?: unknown }).style }, slots.default?.())
    }
  },
})
function colBreakpointClass(type: 'col' | 'offset' | 'order', prop: string, val: unknown): string | undefined {
  if (val == null || val === false) return undefined
  let name: string = type
  if (prop) name += `-${prop.replace(type, '')}`
  if (type === 'col') {
    name = `v-${name}`
    if (val === '' || val === true) return name.toLowerCase()
  }
  return `${name}-${val}`.toLowerCase()
}
export const VCol = defineComponent({
  name: 'VCol',
  inheritAttrs: false,
  props: colProps() as Record<string, PropType<unknown>>,
  setup(props, { attrs, slots }) {
    return () => {
      const classes: string[] = []
      for (const bp of BREAKPOINTS) {
        const fromBp = colBreakpointClass('col', bp, props[bp])
        if (fromBp) classes.push(fromBp)
      }
      for (const type of ['offset', 'order'] as const) {
        for (const bp of BREAKPOINTS) {
          const val = colBreakpointClass(type, `${type}${cap(bp)}`, props[`${type}${cap(bp)}`])
          if (val) classes.push(val)
        }
      }
      const hasCol = classes.some((c) => c.startsWith('v-col-'))
      const colValue = props.cols
      const extra: Record<string, unknown> = {
        'v-col': !hasCol || !colValue,
        [`v-col-${colValue}`]: colValue,
        [`offset-${props.offset}`]: props.offset,
        [`order-${props.order}`]: props.order,
        [`align-self-${props.alignSelf}`]: props.alignSelf,
      }
      return h(props.tag as string, { ...attrs, class: [classes, extra, (attrs as { class?: unknown }).class], style: (attrs as { style?: unknown }).style }, slots.default?.())
    }
  },
})
