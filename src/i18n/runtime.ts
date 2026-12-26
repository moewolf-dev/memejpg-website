import { ref, type App, type Ref } from 'vue'

type Tree = Record<string, unknown>
type Params = Record<string, unknown>
interface I18nOptions {
  locale?: string
  fallbackLocale?: string
  messages?: Record<string, Tree>
}

function resolve(tree: Tree | undefined, key: string): unknown {
  if (!tree) return undefined
  return key.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Tree)[part] : undefined), tree)
}

function merge(target: Tree, source: Tree): void {
  for (const [name, value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const child = target[name] && typeof target[name] === 'object' ? (target[name] as Tree) : {}
      target[name] = child
      merge(child, value as Tree)
    } else {
      target[name] = value
    }
  }
}

/**
 * Compact browser i18n runtime for the site's actual usage: nested message trees,
 * `{placeholder}` interpolation, English fallback, `te`, and reactive locale. The
 * full vue-i18n compiler is not needed because no message uses plural/linked/HTML
 * syntax (enforced by scripts/check-i18n.mjs); dropping it keeps the frozen JS budget.
 */
export function createI18n(options: I18nOptions = {}) {
  const locale = ref(options.locale ?? 'en')
  const fallback = options.fallbackLocale ?? 'en'
  const messages: Record<string, Tree> = {}
  for (const [code, tree] of Object.entries(options.messages ?? {})) messages[code] = tree
  const lookup = (code: string, key: string): string | undefined => {
    const value = resolve(messages[code], key)
    return typeof value === 'string' ? value : undefined
  }
  const t = (key: string, params?: Params, opts?: { locale?: string }): string => {
    const template = lookup(opts?.locale ?? locale.value, key) ?? lookup(fallback, key) ?? key
    if (!params) return template
    return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match))
  }
  const te = (key: string, code?: string): boolean =>
    lookup(code ?? locale.value, key) !== undefined || lookup(fallback, key) !== undefined
  const global = {
    locale,
    t,
    te,
    mergeLocaleMessage(code: string, tree: Tree): void {
      messages[code] ??= {}
      merge(messages[code], tree)
    },
  }
  active = { global }
  return {
    global,
    install(app: App): void {
      const props = app.config.globalProperties as Record<string, unknown>
      props.$t = t
      props.$te = te
    },
  }
}

let active: {
  global: {
    t: (key: string, params?: Params, opts?: { locale?: string }) => string
    te: (key: string, code?: string) => boolean
    locale: Ref<string>
  }
} | null = null

export function useI18n() {
  if (!active) throw new Error('i18n is not created')
  return { t: active.global.t, te: active.global.te, locale: active.global.locale }
}
