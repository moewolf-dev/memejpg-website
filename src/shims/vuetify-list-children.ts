import { defineComponent, type PropType } from 'vue'

/** Lightweight VListChildren: all in-site lists render their items through the default slot. */
export const VListChildren = defineComponent({
  name: 'VListChildren',
  props: { items: { type: Array as PropType<unknown[]>, default: () => [] }, returnObject: Boolean },
  setup(_props, { slots }) {
    return () => slots.default?.() ?? null
  },
})
