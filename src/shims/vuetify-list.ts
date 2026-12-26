import { defineComponent, h, mergeProps, useAttrs, type PropType } from 'vue'
import { RouterLink } from 'vue-router'
import '../../node_modules/vuetify/lib/components/VList/VList.css'
import '../../node_modules/vuetify/lib/components/VList/VListItem.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'
import { VListItemSubtitle } from '../../node_modules/vuetify/lib/components/VList/VListItemSubtitle.js'
import { VListItemTitle } from '../../node_modules/vuetify/lib/components/VList/VListItemTitle.js'

/** Lightweight VList/VListItem for the simple in-site lists and VSelect options. */
export const VList = defineComponent({
  name: 'VList',
  props: {
    density: { type: String, default: 'default' },
    lines: { type: [Boolean, String], default: 'one' },
    nav: Boolean,
    slim: Boolean,
    disabled: Boolean,
    tag: { type: String, default: 'div' },
    selected: { type: Array as PropType<unknown[]>, default: () => [] },
    selectStrategy: String,
    mandatory: [Boolean, String],
    multiple: Boolean,
    color: String,
    activeColor: String,
    baseColor: String,
    items: { type: Array as PropType<unknown[]>, default: () => [] },
    returnObject: Boolean,
    variant: String,
    rounded: [Boolean, String],
    border: [Boolean, String],
    elevation: [Number, String],
    bgColor: String,
    activeClass: String,
    openStrategy: String,
    activated: null,
    opened: null,
    itemType: String,
    expandIcon: [String, Function, Object],
    collapseIcon: [String, Function, Object],
  },
  setup(props, { slots }) {
    const attrs = useAttrs()
    const { themeClasses } = useTheme()
    return () =>
      h(
        props.tag,
        mergeProps(
          { role: 'listbox', tabindex: props.disabled ? -1 : 0 },
          attrs,
          {
            class: [
              'v-list',
              themeClasses.value,
              `v-list--density-${props.density}`,
              props.lines && `v-list--${props.lines}-line`,
              { 'v-list--nav': props.nav, 'v-list--slim': props.slim, 'v-list--disabled': props.disabled },
            ],
          },
        ),
        slots.default?.(),
      )
  },
})

export const VListItem = defineComponent({
  name: 'VListItem',
  props: {
    title: { type: [String, Number, Boolean] as PropType<string | number | boolean | undefined>, default: undefined },
    subtitle: { type: [String, Number, Boolean] as PropType<string | number | boolean | undefined>, default: undefined },
    prependIcon: String,
    appendIcon: String,
    prependAvatar: String,
    appendAvatar: String,
    to: [String, Object],
    href: String,
    disabled: Boolean,
    density: { type: String, default: 'default' },
    lines: { type: [Boolean, String], default: 'one' },
    nav: Boolean,
    slim: Boolean,
    active: Boolean,
    value: null,
    tag: { type: String, default: 'div' },
  },
  setup(props, { slots }) {
    const attrs = useAttrs()
    const { themeClasses } = useTheme()
    return () => {
      const clickable = Boolean(props.to || props.href || attrs.onClick)
      const slotProps = { isActive: props.active, isSelected: false, isOpen: false, isIndeterminate: false, select: () => undefined }
      const hasPrepend = Boolean(slots.prepend || props.prependIcon || props.prependAvatar)
      const hasAppend = Boolean(slots.append || props.appendIcon || props.appendAvatar)
      const hasTitle = Boolean(slots.title || props.title != null)
      const hasSubtitle = Boolean(slots.subtitle || props.subtitle != null)
      const tag = props.to ? RouterLink : props.href ? 'a' : props.tag
      const linkProps = props.to ? { to: props.to } : props.href ? { href: props.href } : {}
      return h(
        tag as string,
        mergeProps(linkProps, attrs, {
          class: [
            'v-list-item',
            themeClasses.value,
            `v-list-item--density-${props.density}`,
            props.lines && `v-list-item--${props.lines}-line`,
            {
              'v-list-item--active': props.active,
              'v-list-item--disabled': props.disabled,
              'v-list-item--link': clickable,
              'v-list-item--nav': props.nav,
              'v-list-item--slim': props.slim,
            },
          ],
        }),
        [
          (clickable || props.active) && h('span', { class: 'v-list-item__overlay' }),
          (clickable || props.active) && h('span', { class: 'v-list-item__underlay' }),
          hasPrepend &&
            h('div', { class: 'v-list-item__prepend' }, [
              slots.prepend
                ? slots.prepend(slotProps)
                : [
                    props.prependAvatar && h('img', { class: 'v-avatar v-avatar--size-default', src: props.prependAvatar, alt: '' }),
                    props.prependIcon && h('i', { class: ['mdi', props.prependIcon, 'v-icon', 'v-icon--size-default'], 'aria-hidden': 'true' }),
                  ],
              h('div', { class: 'v-list-item__spacer' }),
            ]),
          h('div', { class: 'v-list-item__content', 'data-no-activator': '' }, [
            hasTitle && h(VListItemTitle, null, { default: () => (slots.title ? slots.title({ title: props.title }) : String(props.title)) }),
            hasSubtitle && h(VListItemSubtitle, null, { default: () => (slots.subtitle ? slots.subtitle({ subtitle: props.subtitle }) : String(props.subtitle)) }),
            slots.default?.(slotProps),
          ]),
          hasAppend &&
            h('div', { class: 'v-list-item__append' }, [
              slots.append
                ? slots.append(slotProps)
                : [
                    props.appendIcon && h('i', { class: ['mdi', props.appendIcon, 'v-icon', 'v-icon--size-default'], 'aria-hidden': 'true' }),
                    props.appendAvatar && h('img', { class: 'v-avatar v-avatar--size-default', src: props.appendAvatar, alt: '' }),
                  ],
              h('div', { class: 'v-list-item__spacer' }),
            ]),
        ],
      )
    }
  },
})
