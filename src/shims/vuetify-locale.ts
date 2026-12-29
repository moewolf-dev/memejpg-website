import { inject, ref, shallowRef, toRef } from 'vue'

export const LocaleSymbol = Symbol.for('vuetify:locale')

const EN: Record<string, unknown> = {
  open: 'Open',
  close: 'Close',
  noDataText: 'No data available',
  input: { clear: 'Clear {0}', prependAction: 'Prepend {0}', appendAction: 'Append {0}' },
}
const replace = (str: string, params: unknown[]) => str.replace(/\{(\d+)\}/g, (_m, i) => String(params[Number(i)]))

export function createLocale() {
  const current = shallowRef('en')
  const isRtl = ref(false)
  const t = (key: string, ...params: unknown[]): string => {
    if (!key.startsWith('$vuetify.')) return replace(key, params)
    let node: unknown = EN
    for (const part of key.slice(10).split('.')) node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined
    return replace(typeof node === 'string' ? node : key, params)
  }
  return { current, isRtl, rtlClasses: toRef(() => 'v-locale--is-ltr'), t }
}

export function useLocale() {
  const locale = inject(LocaleSymbol, null)
  if (!locale) throw new Error('Missing Vuetify locale')
  return locale as ReturnType<typeof createLocale>
}

export function useRtl() {
  const locale = useLocale()
  return { isRtl: locale.isRtl, rtlClasses: locale.rtlClasses }
}
