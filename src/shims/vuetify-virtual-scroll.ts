import { defineComponent, h, Fragment, type PropType } from 'vue'

/** Lightweight VVirtualScroll for the small option lists used by VSelect. */
export const VVirtualScroll = defineComponent({
  name: 'VVirtualScroll',
  props: {
    items: { type: Array as PropType<unknown[]>, default: () => [] },
    renderless: Boolean,
    itemKey: [String, Function] as PropType<string | ((item: unknown) => unknown)>,
    itemHeight: [Number, String],
    height: [Number, String],
    maxHeight: [Number, String],
    minHeight: [Number, String],
  },
  setup(props, { slots, expose }) {
    expose({ calculateVisibleItems() {}, scrollToIndex() {} })
    return () => {
      const children = props.items.map((item, index) => slots.default?.({ item, index, itemRef: null }))
      return props.renderless
        ? h(Fragment, null, children)
        : h('div', { class: 'v-virtual-scroll' }, [h('div', { class: 'v-virtual-scroll__container' }, children)])
    }
  },
})
