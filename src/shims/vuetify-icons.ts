import { computed, defineComponent, h, inject, toValue } from 'vue'

export const IconValue = [String, Function, Object, Array]
export const IconSymbol = Symbol.for('vuetify:icons')
const ALIASES: Record<string, string> = {
  collapse: 'chevron-up', complete: 'check', cancel: 'close-circle', close: 'close',
  delete: 'close-circle', clear: 'close-circle', success: 'check-circle', info: 'information',
  warning: 'alert-circle', error: 'close-circle', prev: 'chevron-left', next: 'chevron-right',
  checkboxOn: 'checkbox-marked', checkboxOff: 'checkbox-blank-outline', checkboxIndeterminate: 'minus-box',
  delimiter: 'circle', sortAsc: 'arrow-up', sortDesc: 'arrow-down', expand: 'chevron-down',
  menu: 'menu', subgroup: 'menu-down', dropdown: 'menu-down', radioOn: 'radiobox-marked',
  radioOff: 'radiobox-blank', edit: 'pencil', ratingEmpty: 'star-outline', ratingFull: 'star',
  ratingHalf: 'star-half-full', loading: 'cached', first: 'page-first', last: 'page-last',
  unfold: 'unfold-more-horizontal', file: 'paperclip', plus: 'plus', minus: 'minus',
  calendar: 'calendar', treeviewCollapse: 'menu-down', treeviewExpand: 'menu-right',
  eyeDropper: 'eyedropper', upload: 'cloud-upload', color: 'palette',
}
const ClassIcon = defineComponent({
  name: 'VClassIcon',
  inheritAttrs: false,
  props: { tag: { type: [String, Object, Function], default: 'i' }, icon: String },
  setup(props, { attrs }) {
    return () => h(props.tag as string, { ...attrs, class: [props.icon, 'mdi', (attrs as { class?: unknown }).class] })
  },
})
const EmptyIcon = defineComponent({
  name: 'VComponentIcon',
  props: { tag: { type: [String, Object, Function], default: 'i' }, icon: { default: null } },
  setup(props) {
    return () => h(props.tag as string)
  },
})
export function createIcons(options?: Record<string, unknown>) {
  const aliases: Record<string, string> = {}
  for (const [key, value] of Object.entries({ ...ALIASES, ...((options?.aliases as Record<string, string>) ?? {}) })) {
    aliases[key] = value.startsWith('mdi-') ? value : `mdi-${value}`
  }
  return {
    defaultSet: (options?.defaultSet as string) ?? 'mdi',
    sets: { mdi: { component: ClassIcon } },
    aliases,
    ...(options ?? {}),
  }
}
export function useIcon(props: unknown) {
  const icons = inject(IconSymbol, null) as { aliases?: Record<string, string> } | null
  const iconData = computed(() => {
    const value = toValue(props)
    if (!value) return { component: EmptyIcon, icon: null }
    if (typeof value !== 'string') return { component: EmptyIcon, icon: null }
    let icon = value.trim()
    if (icon.startsWith('$')) icon = icons?.aliases?.[icon.slice(1)] ?? ''
    if (!icon) return { component: EmptyIcon, icon: null }
    const idx = icon.indexOf(':')
    if (idx > 0) icon = icon.slice(idx + 1)
    return { component: ClassIcon, icon }
  })
  return { iconData }
}
export const makeIconProps = () => ({ icon: IconValue, tag: { type: [String, Object, Function], required: true } })
