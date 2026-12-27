import { defineComponent, h, type PropType } from 'vue'
import '../../node_modules/vuetify/lib/components/VCard/VCard.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'

const unit = (v: unknown) => (typeof v === 'number' ? `${v}px` : String(v))
const cardProps = {
  variant: { type: String as PropType<string>, default: 'elevated' },
  color: String,
  elevation: [Number, String] as PropType<number | string>,
  rounded: [Boolean, String, Number] as PropType<boolean | string | number>,
  density: { type: String as PropType<string>, default: 'default' },
  tag: { type: String as PropType<string>, default: 'div' },
  theme: String,
  disabled: Boolean,
  flat: Boolean,
  hover: Boolean,
  link: { type: Boolean as PropType<boolean | undefined>, default: undefined },
  loading: [Boolean, String] as PropType<boolean | string>,
  width: [Number, String] as PropType<number | string>,
  minWidth: [Number, String] as PropType<number | string>,
  maxWidth: [Number, String] as PropType<number | string>,
  height: [Number, String] as PropType<number | string>,
  minHeight: [Number, String] as PropType<number | string>,
  maxHeight: [Number, String] as PropType<number | string>,
  ripple: { type: [Boolean, Object], default: true },
}
export const VCard = defineComponent({
  name: 'VCard',
  inheritAttrs: false,
  props: cardProps,
  setup(props, { attrs, slots }) {
    const theme = useTheme()
    return () => {
      const styles: Record<string, string> = {}
      for (const key of ['width', 'minWidth', 'maxWidth', 'height', 'minHeight', 'maxHeight'] as const) {
        if (props[key] !== undefined) styles[key] = unit(props[key])
      }
      const color = props.color
      const isCss = color && /^(#|rgb|hsl|var\()/.test(color)
      const colorClass = color && !isCss ? (['elevated', 'flat'].includes(props.variant) ? `bg-${color}` : `text-${color}`) : null
      if (isCss && color) {
        if (['elevated', 'flat'].includes(props.variant)) styles.background = color
        else styles.color = color
      }
      const classes = [
        'v-card',
        {
          'v-card--disabled': props.disabled,
          'v-card--flat': props.flat,
          'v-card--hover': props.hover && !(props.disabled || props.flat),
          'v-card--link': false,
          [`v-card--loading`]: props.loading,
        },
        `v-theme--${theme.name.value}`,
        colorClass,
        `v-card--density-${props.density}`,
        props.elevation !== undefined ? `elevation-${props.elevation}` : null,
        props.rounded !== undefined && props.rounded !== false ? (props.rounded === true ? 'rounded' : `rounded-${props.rounded}`) : null,
        `v-card--variant-${props.variant}`,
        (attrs as { class?: unknown }).class,
      ]
      const children = [
        props.loading ? h('div', { class: 'v-card__loader' }, [h('span', { class: 'v-progress-linear__determinate' })]) : null,
        slots.default?.(),
        h('span', { class: 'v-card__underlay' }),
      ]
      return h(props.tag, { ...attrs, class: classes, style: [styles, (attrs as { style?: unknown }).style] }, children)
    }
  },
})

export const VCardItem = defineComponent({
  name: 'VCardItem',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('div', { ...attrs, class: ['v-card-item', (attrs as { class?: unknown }).class] }, [h('div', { class: 'v-card-item__content' }, [slots.default?.()])])
  },
})

function simple(name: string, cssVar?: string) {
  return defineComponent({
    name,
    inheritAttrs: false,
    props: {
      tag: { type: String as PropType<string>, default: 'div' },
      opacity: [Number, String] as PropType<number | string>,
    },
    setup(props, { attrs, slots }) {
      return () => {
        const style: Record<string, unknown> = { ...(attrs as { style?: Record<string, unknown> }).style }
        if (cssVar && props.opacity !== undefined) style[cssVar] = props.opacity
        return h(props.tag, { ...attrs, class: [name, (attrs as { class?: unknown }).class], style }, slots.default?.())
      }
    },
  })
}
export const VCardTitle = simple('v-card-title')
export const VCardSubtitle = simple('v-card-subtitle', '--v-card-subtitle-opacity')
export const VCardText = simple('v-card-text', '--v-card-text-opacity')

export const VCardActions = simple('v-card-actions')
