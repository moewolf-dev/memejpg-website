import { getCurrentInstance, h, toRef, type VNodeChild } from 'vue'

/** Lightweight loader helper: avoids Vuetify's unused VProgressLinear component tree. */
export function makeLoaderProps() {
  return { loading: [Boolean, String] as [BooleanConstructor, StringConstructor] }
}

export function useLoader(props: { loading?: boolean | string }, name?: string) {
  const vm = getCurrentInstance()
  const type = vm?.type as { aliasName?: string; name?: string } | undefined
  const base = name ?? (type?.aliasName || type?.name || 'component').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
  return { loaderClasses: toRef(() => ({ [`${base}--loading`]: props.loading })) }
}

export function LoaderSlot(
  props: { name?: string; active?: boolean; color?: string },
  { slots }: { slots: { default?: (arg: { color?: string; isActive?: boolean }) => VNodeChild } },
) {
  if (!props.active) return null
  return h('div', { class: `${props.name ?? 'loader'}__loader` }, [
    slots.default?.({ color: props.color, isActive: true }) ?? h('span', { class: 'v-progress-linear__determinate' }),
  ])
}
