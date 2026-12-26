import { Teleport, defineComponent, h, mergeProps, onBeforeUnmount, onMounted, ref, useAttrs, watch, type PropType } from 'vue'
import '../../node_modules/vuetify/lib/components/VMenu/VMenu.css'
import '../../node_modules/vuetify/lib/components/VOverlay/VOverlay.css'

/** Lightweight VMenu preserving activator/content slots and v-model open state. */
export const VMenu = defineComponent({
  name: 'VMenu',
  props: {
    modelValue: { type: Boolean as PropType<boolean | undefined>, default: undefined },
    activator: { type: [String, Object] as PropType<string | object | undefined>, default: undefined },
    contentClass: String,
    closeOnContentClick: { type: Boolean, default: true },
    openOnClick: { type: Boolean, default: true },
    location: String,
    offsetY: [Boolean, Number, String],
    maxHeight: [Number, String],
    eager: Boolean,
    transition: [String, Boolean, Object],
    activatorProps: Object,
    onAfterEnter: Function,
    onAfterLeave: Function,
  },
  emits: { 'update:modelValue': (_value: boolean) => true },
  setup(props, { slots, emit, expose }) {
    const attrs = useAttrs()
    const open = ref(Boolean(props.modelValue))
    const openChildren = new Set<unknown>()
    expose({ ΨopenChildren: openChildren })
    watch(() => props.modelValue, (value) => { if (value !== undefined) open.value = value })
    const setOpen = (value: boolean) => {
      open.value = value
      emit('update:modelValue', value)
    }
    const toggle = () => setOpen(!open.value)
    const onDocumentKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open.value) setOpen(false)
    }
    onMounted(() => document.addEventListener('keydown', onDocumentKeydown))
    onBeforeUnmount(() => document.removeEventListener('keydown', onDocumentKeydown))
    return () => {
      const activatorProps = { onClick: toggle, 'aria-haspopup': 'menu', 'aria-expanded': open.value }
      const content = open.value
        ? h(Teleport, { to: 'body' }, [
            h(
              'div',
              {
                class: ['v-overlay__content', 'v-menu__content', props.contentClass],
                style: { position: 'fixed', top: '64px', left: '16px', zIndex: 2000, maxHeight: props.maxHeight ? `${props.maxHeight}px` : undefined, overflow: 'auto' },
                onClick: () => { if (props.closeOnContentClick) setOpen(false) },
              },
              [slots.default?.()],
            ),
          ])
        : null
      return h('div', mergeProps(attrs, { class: 'v-menu' }), [
        slots.activator ? slots.activator({ props: activatorProps }) : null,
        content,
      ])
    }
  },
})
