import { defineComponent, h, type PropType } from 'vue'

/** Lightweight VDialog preserving v-model visibility and slot content. */
export const VDialog = defineComponent({
  name: 'VDialog',
  props: {
    modelValue: Boolean,
    maxWidth: { type: [Number, String] as PropType<number | string>, default: undefined },
    width: { type: [Number, String] as PropType<number | string>, default: undefined },
    scrollable: Boolean,
    persistent: Boolean,
    fullscreen: Boolean,
    transition: [String, Boolean, Object],
  },
  emits: { 'update:modelValue': (_value: boolean) => true },
  setup(props, { slots, emit }) {
    const close = () => {
      if (!props.persistent) emit('update:modelValue', false)
    }
    return () => {
      if (!props.modelValue) return null
      const maxWidth = props.maxWidth === undefined ? '90vw' : typeof props.maxWidth === 'number' ? `${props.maxWidth}px` : props.maxWidth
      const width = props.width === undefined ? undefined : typeof props.width === 'number' ? `${props.width}px` : props.width
      return h(
        'div',
        {
          class: ['v-overlay', 'v-overlay--active', 'v-dialog', 'v-dialog--active'],
          style: { position: 'fixed', inset: '0', zIndex: 2400, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.32)' },
          onClick: (event: MouseEvent) => { if (event.target === event.currentTarget) close() },
        },
        [
          h(
            'div',
            {
              class: ['v-overlay__content', 'v-dialog__content'],
              style: { width, maxWidth, maxHeight: props.fullscreen ? '100vh' : '90vh', overflow: props.scrollable ? 'auto' : undefined, background: '#fff', borderRadius: '8px', boxShadow: '0 12px 40px rgba(0,0,0,0.28)' },
            },
            [slots.default?.()],
          ),
        ],
      )
    }
  },
})
