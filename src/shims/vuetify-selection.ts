import { computed, defineComponent, h, ref, type PropType } from 'vue'
import '../../node_modules/vuetify/lib/components/VCheckbox/VCheckbox.css'
import '../../node_modules/vuetify/lib/components/VSwitch/VSwitch.css'
import '../../node_modules/vuetify/lib/components/VSelectionControl/VSelectionControl.css'
import '../../node_modules/vuetify/lib/components/VLabel/VLabel.css'
import { useTheme } from 'vuetify'

let sequence = 0
function useThemeClass() {
  try {
    const theme = useTheme()
    return computed(() => `v-theme--${theme.name.value}`)
  } catch {
    return computed(() => 'v-theme--light')
  }
}
function fieldAttrs(attrs: Record<string, unknown>) {
  const { class: cls, style, 'aria-label': ariaLabel, ...rest } = attrs
  return { rootClass: cls, style, rest, ariaLabel: typeof ariaLabel === 'string' ? ariaLabel : undefined }
}

export const VCheckbox = defineComponent({
  name: 'VCheckbox',
  inheritAttrs: false,
  props: {
    modelValue: { type: null as unknown as PropType<unknown>, default: false },
    label: String,
    density: { type: String, default: 'default' },
    hideDetails: [Boolean, String],
  },
  emits: { 'update:modelValue': (_value: unknown) => true },
  setup(props, { attrs, slots, emit }) {
    const themeClass = useThemeClass()
    const id = `checkbox-v-${sequence++}`
    const inputEl = ref<HTMLInputElement | null>(null)
    return () => {
      const { rootClass, style, rest, ariaLabel } = fieldAttrs(attrs)
      const checked = Boolean(props.modelValue)
      return h(
        'div',
        {
          ...rest,
          class: ['v-input', 'v-input--horizontal', 'v-input--center-affix', `v-input--density-${props.density}`, themeClass.value, 'v-locale--is-ltr', { 'v-input--dirty': true }, 'v-checkbox', rootClass],
          style,
          onClick: (event: MouseEvent) => {
            const target = event.target as HTMLElement
            if (target === inputEl.value || target.closest('input, label')) return
            event.preventDefault()
            inputEl.value?.click()
          },
        },
        [
          h('div', { class: 'v-input__control' }, [
            h('div', { class: ['v-selection-control', { 'v-selection-control--dirty': checked }, `v-selection-control--density-${props.density}`, 'v-checkbox-btn'] }, [
              h('div', { class: 'v-selection-control__wrapper' }, [
                h('div', { class: 'v-selection-control__input' }, [
                  h('i', { class: ['mdi-' + (checked ? 'checkbox-marked' : 'checkbox-blank-outline'), 'mdi', 'v-icon', 'notranslate', themeClass.value, 'v-icon--size-default'], 'aria-hidden': 'true' }),
                  h('input', {
                    ref: inputEl,
                    type: 'checkbox',
                    id,
                    checked: checked || undefined,
                    'aria-disabled': 'false',
                    'aria-label': props.label ?? ariaLabel,
                    'aria-describedby': `${id}-messages`,
                    value: 'true',
                    onChange: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).checked),
                  }),
                ]),
              ]),
              props.label || slots.label
                ? h('label', { class: 'v-label v-label--clickable', for: id }, slots.label ? slots.label() : props.label)
                : null,
            ]),
          ]),
        ],
      )
    }
  },
})

export const VCheckboxBtn = VCheckbox

export const VSwitch = defineComponent({
  name: 'VSwitch',
  inheritAttrs: false,
  props: {
    modelValue: { type: null as unknown as PropType<unknown>, default: false },
    density: { type: String, default: 'default' },
    color: String,
    hideDetails: [Boolean, String],
  },
  emits: { 'update:modelValue': (_value: unknown) => true },
  setup(props, { attrs, emit }) {
    const themeClass = useThemeClass()
    const id = `switch-v-${sequence++}`
    const inputEl = ref<HTMLInputElement | null>(null)
    return () => {
      const { rootClass, style, rest, ariaLabel } = fieldAttrs(attrs)
      const checked = Boolean(props.modelValue)
      const fill = props.color ? [`bg-${props.color}`] : []
      return h(
        'div',
        {
          ...rest,
          class: ['v-input', 'v-input--horizontal', 'v-input--center-affix', `v-input--density-${props.density}`, themeClass.value, 'v-locale--is-ltr', { 'v-input--dirty': true }, 'v-switch', rootClass],
          style,
          onClick: (event: MouseEvent) => {
            const target = event.target as HTMLElement
            if (target === inputEl.value || target.closest('input')) return
            event.preventDefault()
            inputEl.value?.click()
          },
        },
        [
          h('div', { class: 'v-input__control' }, [
            h('div', { class: ['v-selection-control', { 'v-selection-control--dirty': checked }, `v-selection-control--density-${props.density}`] }, [
              h('div', { class: ['v-selection-control__wrapper', checked && props.color ? [`text-${props.color}`] : []] }, [
                h('div', { class: ['v-switch__track', checked ? fill : []] }),
                h('div', { class: 'v-selection-control__input' }, [
                  h('input', {
                    ref: inputEl,
                    type: 'checkbox',
                    id,
                    checked: checked || undefined,
                    'aria-disabled': 'false',
                    'aria-label': ariaLabel,
                    'aria-describedby': `${id}-messages`,
                    value: 'true',
                    onChange: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).checked),
                  }),
                  h('div', { class: ['v-switch__thumb', checked ? fill : []] }),
                ]),
              ]),
            ]),
          ]),
        ],
      )
    }
  },
})
