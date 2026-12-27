import { defineComponent, type Component } from 'vue'

function pass(name: string): Component {
  return defineComponent({
    name,
    inheritAttrs: false,
    setup(_props, { slots }) {
      return () => slots.default?.()
    },
  })
}

export const VFabTransition = pass('VFabTransition')
export const VDialogBottomTransition = pass('VDialogBottomTransition')
export const VDialogTopTransition = pass('VDialogTopTransition')
export const VFadeTransition = pass('VFadeTransition')
export const VScaleTransition = pass('VScaleTransition')
export const VScrollXTransition = pass('VScrollXTransition')
export const VScrollXReverseTransition = pass('VScrollXReverseTransition')
export const VScrollYTransition = pass('VScrollYTransition')
export const VScrollYReverseTransition = pass('VScrollYReverseTransition')
export const VSlideXTransition = pass('VSlideXTransition')
export const VSlideXReverseTransition = pass('VSlideXReverseTransition')
export const VSlideYTransition = pass('VSlideYTransition')
export const VSlideYReverseTransition = pass('VSlideYReverseTransition')
export const VExpandTransition = pass('VExpandTransition')
export const VExpandXTransition = pass('VExpandXTransition')
export const VDialogTransition = pass('VDialogTransition')
