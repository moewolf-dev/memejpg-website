import { computed, defineComponent, h, inject, provide, type PropType, type VNodeChild } from 'vue'
import { RouterLink } from 'vue-router'
import '../../node_modules/vuetify/lib/components/VBtn/VBtn.css'
import '../../node_modules/vuetify/lib/components/VBtnGroup/VBtnGroup.css'
import '../../node_modules/vuetify/lib/components/VBtnToggle/VBtnToggle.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'

const GroupKey = Symbol('mjpg-btn-group')
interface GroupState {
  model: { readonly value: unknown }
  mandatory: boolean
  multiple: boolean
  defaults: { density?: string; variant?: string; color?: string; baseColor?: string; flat?: boolean }
  toggle: (value: unknown) => void
}
const linkHook = (RouterLink as unknown as { useLink?: (props: { to: unknown }) => { href: { value: string }; isActive: { value: boolean }; navigate: (e?: MouseEvent) => void } }).useLink

function iconNode(icon: unknown, themeClass: string) {
  if (typeof icon !== 'string' || !icon) return null
  return h('i', { class: [icon, 'mdi', 'v-icon', 'notranslate', themeClass, 'v-icon--size-default'], 'aria-hidden': 'true' })
}

export const VBtn = defineComponent({
  name: 'VBtn',
  inheritAttrs: false,
  props: {
    variant: { type: String as PropType<string>, default: undefined },
    color: { type: String as PropType<string>, default: undefined },
    baseColor: { type: String as PropType<string>, default: undefined },
    size: { type: String as PropType<string>, default: undefined },
    density: { type: String as PropType<string>, default: undefined },
    rounded: { type: [String, Number, Boolean] as PropType<string | number | boolean>, default: undefined },
    block: Boolean,
    disabled: Boolean,
    loading: { type: [Boolean, String] as PropType<boolean | string>, default: false },
    flat: Boolean,
    icon: { type: [Boolean, String] as PropType<boolean | string>, default: false },
    prependIcon: String,
    appendIcon: String,
    to: { type: [String, Object] as PropType<string | Record<string, unknown>>, default: undefined },
    href: { type: String as PropType<string>, default: undefined },
    target: String,
    rel: String,
    tag: { type: String as PropType<string>, default: 'button' },
    type: { type: String as PropType<string>, default: undefined },
    value: { type: null as unknown as PropType<unknown>, default: undefined },
  },
  setup(props, { attrs, slots }) {
    const theme = useTheme()
    const group = inject<GroupState | null>(GroupKey, null)
    const themeClass = computed(() => `v-theme--${theme.name.value}`)
    const link = linkHook && props.to !== undefined ? linkHook({ to: props.to }) : null
    return () => {
      const variant = props.variant ?? group?.defaults.variant ?? 'elevated'
      const density = props.density ?? group?.defaults.density ?? 'default'
      const flat = props.flat || Boolean(group?.defaults.flat)
      const isSelected = group ? (group.multiple ? (Array.isArray(group.model.value) && group.model.value.includes(props.value)) : group.model.value === props.value) : false
      const active = props.to !== undefined || props.href ? Boolean(link?.isActive.value) : isSelected
      const color = group ? (isSelected ? (props.color ?? group.defaults.color) : (props.baseColor ?? group.defaults.baseColor)) : props.color
      const isCss = color && /^(#|rgb|hsl|var\()/.test(color)
      const styles: Record<string, string> = {}
      if (group) styles.height = 'auto'
      if (isCss && color) {
        if (['elevated', 'flat'].includes(variant)) styles.background = color
        else styles.color = color
      }
      const colorClass = color && !isCss ? (['elevated', 'flat'].includes(variant) ? `bg-${color}` : `text-${color}`) : null
      const isDisabled = props.disabled
      const tag = props.to !== undefined || props.href !== undefined ? 'a' : props.tag
      const attrClick = (attrs as { onClick?: unknown }).onClick
      const classes = [
        'v-btn',
        {
          'v-btn--active': active,
          'v-btn--block': props.block,
          'v-btn--disabled': isDisabled,
          'v-btn--elevated': variant === 'elevated' && !(isDisabled || flat),
          'v-btn--flat': flat,
          'v-btn--icon': Boolean(props.icon),
          'v-btn--loading': Boolean(props.loading),
        },
        themeClass.value,
        colorClass,
        `v-btn--density-${density}`,
        props.rounded !== undefined && props.rounded !== false ? (props.rounded === true ? 'rounded' : `rounded-${props.rounded}`) : null,
        `v-btn--size-${props.size ?? 'default'}`,
        `v-btn--variant-${variant}`,
        (attrs as { class?: unknown }).class,
      ]
      const children = [h('span', { class: 'v-btn__overlay' }), h('span', { class: 'v-btn__underlay' })]
      const hasPrepend = Boolean(props.prependIcon && !props.icon)
      const hasAppend = Boolean(props.appendIcon && !props.icon)
      if (hasPrepend) children.push(h('span', { class: 'v-btn__prepend' }, [iconNode(props.prependIcon, themeClass.value)]))
      const content: VNodeChild[] = []
      if (slots.default) content.push(slots.default())
      else if (props.icon && typeof props.icon === 'string') content.push(iconNode(props.icon, themeClass.value))
      children.push(h('span', { class: 'v-btn__content', 'data-no-activator': '' }, content))
      if (hasAppend) children.push(h('span', { class: 'v-btn__append' }, [iconNode(props.appendIcon, themeClass.value)]))
      if (props.loading) children.push(h('span', { class: 'v-btn__loader' }, [h('div', { class: ['v-progress-circular', 'v-progress-circular--indeterminate', themeClass.value, 'v-progress-circular--size-default'], role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' })]))
      const onClick = (event: MouseEvent) => {
        if (isDisabled) return
        if (link) link.navigate(event)
        group?.toggle(props.value)
        if (typeof attrClick === 'function') attrClick(event)
        else if (Array.isArray(attrClick)) for (const fn of attrClick) if (typeof fn === 'function') fn(event)
      }
      const rest = { ...attrs } as Record<string, unknown>
      delete rest.onClick
      return h(
        tag,
        {
          ...rest,
          ...(props.to !== undefined && link ? { href: link.href.value } : { href: props.href }),
          ...(props.target !== undefined ? { target: props.target } : {}),
          ...(props.rel !== undefined ? { rel: props.rel } : {}),
          ...(tag === 'button' ? { type: props.type ?? 'button' } : {}),
          ...(props.value !== undefined && (typeof props.value === 'string' || typeof props.value === 'number') ? { value: props.value } : {}),
          class: classes,
          style: [styles, (attrs as { style?: unknown }).style],
          disabled: tag === 'button' && isDisabled ? true : undefined,
          'aria-busy': props.loading ? true : undefined,
          tabindex: props.loading ? -1 : undefined,
          onClick,
        },
        children,
      )
    }
  },
})

export const VBtnToggle = defineComponent({
  name: 'VBtnToggle',
  inheritAttrs: false,
  props: {
    modelValue: { type: null as unknown as PropType<unknown>, default: null },
    density: { type: String as PropType<string>, default: 'default' },
    color: String,
    baseColor: String,
    variant: { type: String as PropType<string>, default: 'elevated' },
    divided: Boolean,
    mandatory: Boolean,
    multiple: Boolean,
    rounded: [String, Number, Boolean] as PropType<string | number | boolean>,
    elevation: [String, Number] as PropType<string | number>,
    border: [Boolean, String] as PropType<boolean | string>,
    tag: { type: String as PropType<string>, default: 'div' },
  },
  emits: { 'update:modelValue': (_v: unknown) => true },
  setup(props, { attrs, slots, emit }) {
    const theme = useTheme()
    const state: GroupState = {
      model: computed(() => props.modelValue),
      mandatory: props.mandatory,
      multiple: props.multiple,
      defaults: { density: props.density, variant: props.variant, color: props.color, baseColor: props.baseColor, flat: true },
      toggle: (value) => {
        let next: unknown
        if (props.multiple) {
          const current: unknown[] = Array.isArray(props.modelValue) ? [...props.modelValue] : []
          next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
        } else {
          next = props.modelValue === value ? (props.mandatory ? value : null) : value
        }
        emit('update:modelValue', next)
      },
    }
    provide(GroupKey, state)
    return () => h(
      props.tag,
      {
        ...attrs,
        class: [
          'v-btn-group',
          { 'v-btn-group--divided': props.divided },
          `v-theme--${theme.name.value}`,
          `v-btn-group--density-${props.density}`,
          'v-btn-toggle',
          (attrs as { class?: unknown }).class,
        ],
        style: (attrs as { style?: unknown }).style,
      },
      slots.default?.(),
    )
  },
})
