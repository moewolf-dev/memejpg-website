import { defineComponent, h, mergeProps, ref, useAttrs, type PropType } from 'vue'
import '../../node_modules/vuetify/lib/components/VSlider/VSlider.css'
import '../../node_modules/vuetify/lib/components/VSlider/VSliderThumb.css'
import '../../node_modules/vuetify/lib/components/VSlider/VSliderTrack.css'
import { useTheme } from '../../node_modules/vuetify/lib/composables/theme.js'

/** Lightweight VSlider preserving Vuetify slider markup/CSS and pointer/keyboard input. */
export const VSlider = defineComponent({
  name: 'VSlider',
  props: {
    modelValue: { type: [Number, String] as PropType<number | string>, default: 0 },
    min: { type: [Number, String] as PropType<number | string>, default: 0 },
    max: { type: [Number, String] as PropType<number | string>, default: 100 },
    step: { type: [Number, String] as PropType<number | string>, default: 1 },
    color: String,
    trackFillColor: String,
    thumbColor: String,
    density: { type: String, default: 'default' },
    hideDetails: Boolean,
    name: String,
    disabled: Boolean,
    readonly: Boolean,
  },
  emits: { 'update:modelValue': (_value: number) => true },
  setup(props, { emit }) {
    const attrs = useAttrs()
    const theme = useTheme()
    const root = ref<HTMLElement | null>(null)
    const min = () => Number(props.min) || 0
    const max = () => Number(props.max) || 100
    const step = () => Number(props.step) || 1
    const clamp = (value: number) => Math.min(max(), Math.max(min(), value))
    const round = (value: number) => {
      const s = step()
      return Math.round((value - min()) / s) * s + min()
    }
    const value = () => clamp(Number(props.modelValue ?? min()))
    const percent = () => (max() === min() ? 0 : ((value() - min()) / (max() - min())) * 100)
    const setFromClientX = (clientX: number) => {
      const element = root.value
      if (!element) return
      const rect = element.getBoundingClientRect()
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
      emit('update:modelValue', clamp(round(min() + ratio * (max() - min()))))
    }
    const onPointerDown = (event: PointerEvent) => {
      if (props.disabled || props.readonly) return
      event.preventDefault()
      setFromClientX(event.clientX)
      const move = (next: PointerEvent) => setFromClientX(next.clientX)
      const up = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
    }
    const onKeydown = (event: KeyboardEvent) => {
      if (props.disabled || props.readonly) return
      let next = value()
      if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next += step()
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next -= step()
      else if (event.key === 'Home') next = min()
      else if (event.key === 'End') next = max()
      else return
      event.preventDefault()
      emit('update:modelValue', clamp(round(next)))
    }
    return () => {
      const current = value()
      const position = percent()
      const density = props.density || 'default'
      return h(
        'div',
        mergeProps(attrs, {
          class: [
            'v-input',
            'v-input--horizontal',
            'v-input--center-affix',
            `v-input--density-${density}`,
            theme.themeClasses.value,
            'v-locale--is-ltr',
            'v-input--dirty',
            'v-slider',
            'v-locale--is-ltr',
            { 'v-input--disabled': props.disabled },
          ],
        }),
        [
          h('div', { class: 'v-input__control' }, [
            h('div', { class: 'v-slider__container', ref: root, onPointerdown: onPointerDown }, [
              h('input', { id: props.name ? `input-${props.name}` : undefined, name: props.name, tabindex: '-1', value: String(current), readonly: true }),
              h('div', { class: 'v-slider-track', style: { '--v-slider-track-size': '4px', '--v-slider-tick-size': '2px' } }, [
                h('div', { class: ['v-slider-track__background', props.color && `bg-${props.color}`, 'v-slider-track__background--opacity'], style: { insetInlineStart: '0%', width: '100%' } }),
                h('div', { class: ['v-slider-track__fill', props.trackFillColor && `bg-${props.trackFillColor}`], style: { insetInlineStart: '0%', width: `${position}%` } }),
              ]),
              h(
                'div',
                {
                  class: ['v-slider-thumb', 'v-locale--is-ltr'],
                  role: 'slider',
                  tabindex: props.disabled ? -1 : 0,
                  'aria-valuemin': String(min()),
                  'aria-valuemax': String(max()),
                  'aria-valuenow': String(current),
                  'aria-readonly': String(Boolean(props.readonly)),
                  'aria-orientation': 'horizontal',
                  'aria-label': props.name,
                  elevation: '2',
                  style: { '--v-slider-thumb-position': `${position}%`, '--v-slider-thumb-size': '20px' },
                  onKeydown,
                },
                [
                  h('div', { class: ['v-slider-thumb__surface', props.thumbColor && `text-${props.thumbColor}`, 'elevation-2'] }),
                  h('div', { class: ['v-slider-thumb__ripple', props.thumbColor && `text-${props.thumbColor}`] }),
                  h('div', { class: 'v-slider-thumb__label-container', style: { display: 'none' } }, [
                    h('div', { class: ['v-slider-thumb__label', props.thumbColor && `text-${props.thumbColor}`] }, [h('div', null, String(current))]),
                  ]),
                ],
              ),
            ]),
          ]),
        ],
      )
    }
  },
})
