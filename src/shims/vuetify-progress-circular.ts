import { defineComponent, h } from 'vue'
import '../../node_modules/vuetify/lib/components/VProgressCircular/VProgressCircular.css'

const SIZES: Record<string, number> = { 'x-small': 16, small: 24, default: 32, large: 48, 'x-large': 64 }

/** Lightweight VProgressCircular preserving Vuetify markup/CSS without its composable tree. */
export const VProgressCircular = defineComponent({
  name: 'VProgressCircular',
  props: {
    color: String,
    indeterminate: [Boolean, String],
    width: [Number, String],
    size: [String, Number],
  },
  setup(props) {
    return () => {
      const size = typeof props.size === 'number' ? props.size : SIZES[props.size as string] ?? (Number(props.size) || 32)
      const width = Number(props.width ?? 4)
      const d = (40 * size) / (size - width)
      const sw = (width * d) / size
      return h(
        'div',
        {
          class: [
            'v-progress-circular',
            { 'v-progress-circular--indeterminate': !!props.indeterminate, 'v-progress-circular--visible': true },
            typeof props.size === 'string' && props.size in SIZES ? `v-progress-circular--size-${props.size}` : undefined,
            props.color && `text-${props.color}`,
          ],
          style: { width: `${size}px`, height: `${size}px` },
          role: 'progressbar',
        },
        [
          h('svg', { style: { transform: 'rotate(-90deg)' }, viewBox: `0 0 ${d} ${d}` }, [
            h('circle', { class: 'v-progress-circular__underlay', fill: 'transparent', cx: '50%', cy: '50%', r: 20, 'stroke-width': sw }),
            h('circle', { class: 'v-progress-circular__overlay', fill: 'transparent', cx: '50%', cy: '50%', r: 20, 'stroke-width': sw }),
          ]),
        ],
      )
    }
  },
})
