import { computed, inject, ref, shallowRef, toRef, watch, type Ref } from 'vue'

export const LocaleSymbol = Symbol.for('vuetify:locale')
export const RtlSymbol = Symbol.for('vuetify:rtl')

const EN: Record<string, unknown> = {
  open: 'Open', close: 'Close', loading: 'Loading...', noDataText: 'No data available',
  input: { clear: 'Clear {0}', prependAction: 'Prepend {0}', appendAction: 'Append {0}' },
}
const replace = (str: string, params: unknown[]) => str.replace(/\{(\d+)\}/g, (_m, i) => String(params[Number(i)]))

function createTranslate(current: Ref<string>, fallback: Ref<string>, messages: Ref<Record<string, unknown>>) {
  return (key: string, ...params: unknown[]): string => {
    if (!key.startsWith('$vuetify.')) return replace(key, params)
    const path = key.slice(10).split('.')
    const lookup = (locale: string) => {
      let node: unknown = messages.value[locale]
      for (const part of path) node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined
      return typeof node === 'string' ? node : undefined
    }
    const str = lookup(current.value) ?? lookup(fallback.value) ?? key
    return replace(str, params)
  }
}
function createProvide(state: { current: Ref<string>; fallback: Ref<string>; messages: Ref<Record<string, unknown>> }) {
  return (props: Record<string, unknown>) => {
    const current = shallowRef((props.locale as string) ?? state.current.value)
    const fallback = shallowRef((props.fallback as string) ?? state.fallback.value)
    const messages = ref({ ...state.messages.value, ...(props.messages as Record<string, unknown> | undefined) })
    watch(state.current, (v) => { if (props.locale == null) current.value = v })
    const base = { name: 'vuetify', current, fallback, messages, t: createTranslate(current, fallback, messages), n: (v: number, o?: Intl.NumberFormatOptions) => new Intl.NumberFormat([current.value, fallback.value], o).format(v) }
    return { ...base, provide: createProvide({ current, fallback, messages }) }
  }
}
function createAdapter(options: Record<string, unknown>) {
  const current = shallowRef((options.locale as string) ?? 'en')
  const fallback = shallowRef((options.fallback as string) ?? 'en')
  const messages = ref({ en: EN, ...(options.messages as Record<string, unknown> | undefined) })
  const base = { name: 'vuetify', current, fallback, messages, t: createTranslate(current, fallback, messages), n: (v: number, o?: Intl.NumberFormatOptions) => new Intl.NumberFormat([current.value, fallback.value], o).format(v) }
  return { ...base, provide: createProvide({ current, fallback, messages }) }
}
const isLocaleInstance = (obj: unknown): boolean => typeof obj === 'object' && obj !== null && (obj as { name?: unknown }).name != null
const RTL_LOCALES = new Set(['ar', 'ckb', 'fa', 'he'])
export function createRtl(i18n: { current: Ref<string> }, options?: Record<string, unknown>) {
  const rtl = ref<Record<string, boolean>>((options?.rtl as Record<string, boolean> | undefined) ?? Object.fromEntries(['af', 'ar', 'bg', 'ca', 'ckb', 'cs', 'de', 'el', 'en', 'es', 'et', 'fa', 'fi', 'fr', 'hr', 'he', 'hu', 'id', 'it', 'ja', 'km', 'ko', 'lv', 'lt', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'srCyrl', 'srLatn', 'sv', 'th', 'tr', 'az', 'uk', 'vi', 'zhHans', 'zhHant'].map((k) => [k, RTL_LOCALES.has(k)])) as Record<string, boolean>)
  const isRtl = computed(() => Boolean(rtl.value[i18n.current.value] ?? false))
  return { isRtl, rtl, rtlClasses: toRef(() => `v-locale--is-${isRtl.value ? 'rtl' : 'ltr'}`) }
}
export function createLocale(options?: Record<string, unknown>) {
  const adapter = options?.adapter && isLocaleInstance(options.adapter) ? (options.adapter as ReturnType<typeof createAdapter>) : createAdapter(options ?? {})
  return { ...adapter, ...createRtl(adapter, options) }
}
export function useLocale() {
  const locale = inject(LocaleSymbol, null)
  if (!locale) throw new Error('[Vuetify] Could not find injected locale instance')
  return locale as ReturnType<typeof createLocale>
}
export function provideRtl(locale: { current: Ref<string> }, rtl: Ref<Record<string, boolean>>, props: Record<string, unknown>) {
  const isRtl = computed(() => (props.rtl as boolean | undefined) ?? rtl.value[locale.current.value] ?? false)
  return { isRtl, rtl, rtlClasses: toRef(() => `v-locale--is-${isRtl.value ? 'rtl' : 'ltr'}`) }
}
export function provideLocale(props: Record<string, unknown>) {
  const locale = useLocale()
  const i18n = locale.provide(props)
  return { ...i18n, ...provideRtl(i18n, locale.rtl, props) }
}
export function useRtl() {
  const locale = inject(LocaleSymbol, null) as ReturnType<typeof createLocale> | null
  if (!locale) throw new Error('[Vuetify] Could not find injected rtl instance')
  return { isRtl: locale.isRtl, rtlClasses: locale.rtlClasses }
}
