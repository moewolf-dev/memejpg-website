import { computed, defineComponent, h, reactive, ref, unref, type App, type Component } from 'vue'

import { claimChunkRecovery, isChunkRecoveryInProgress, navigateForChunkRecovery } from './chunk-recovery'

/**
 * Compact browser router for the site's actual needs: static routes plus a
 * catch-all, lazy route components, query/hash/params, RouterLink/RouterView and
 * programmatic push/replace. Replaces the ~20 kB vue-router runtime in the frozen
 * JS budget; the public API mirrors the subset used by the app and Vuetify.
 */

type RouteComponent = Component | (() => Promise<{ default?: Component } | Component>)

interface RouteRecordInput {
  path: string
  name?: string
  component?: RouteComponent
  meta?: Record<string, unknown>
}

interface RouteRecord extends RouteRecordInput {
  regex: RegExp
  keys: string[]
  resolved?: Component
  resolving?: Promise<Component>
}

export interface RouteLocation {
  path: string
  fullPath: string
  name?: string
  query: Record<string, string | string[]>
  params: Record<string, string>
  hash: string
  meta: Record<string, unknown>
  matched: RouteRecord[]
}

const currentRoute = reactive<RouteLocation>({
  path: '/',
  fullPath: '/',
  name: undefined,
  query: {},
  params: {},
  hash: '',
  meta: {},
  matched: [],
})

export interface RouteLoadFailure {
  fullPath: string
}

const routeLoadFailure = ref<RouteLoadFailure | null>(null)
export function useRouteLoadError() {
  return routeLoadFailure
}

let pendingRouteFullPath: string | null = null
/** Requested route path for the in-flight lazy load; used by SPA recovery. */
export function peekPendingRouteFullPath(): string | null {
  return pendingRouteFullPath
}

/** Full navigation retry avoids the browser's cached rejected module fetch. */
export function retryRouteLoad(): void {
  const failure = routeLoadFailure.value
  routeLoadFailure.value = null
  navigateForChunkRecovery(failure?.fullPath ?? currentRoute.fullPath)
}

let activeRouter: RouterLike | null = null

function parseQuery(search: string): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {}
  for (const [key, value] of new URLSearchParams(search)) {
    const existing = query[key]
    if (existing === undefined) query[key] = value
    else if (Array.isArray(existing)) existing.push(value)
    else query[key] = [existing, value]
  }
  return query
}

function stringifyQuery(query: Record<string, unknown>): string {
  const params = new URLSearchParams()
  for (const [key, raw] of Object.entries(query)) {
    if (raw === undefined || raw === null) continue
    if (Array.isArray(raw)) for (const item of raw) params.append(key, String(item))
    else params.append(key, String(raw))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

function normalizePath(path: string): string {
  const trimmed = path.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

function compilePath(path: string): { regex: RegExp; keys: string[] } {
  if (path === '/:pathMatch(.*)*') return { regex: /^\/.*$/, keys: ['pathMatch'] }
  if (path === '/') return { regex: /^\/$/, keys: [] }
  const keys: string[] = []
  const segments = path.split('/').filter((segment, index) => index > 0 || segment !== '')
  const pattern = segments
    .map((segment) => {
      if (segment.startsWith(':')) {
        keys.push(segment.slice(1))
        return '/([^/]+)'
      }
      return `/${segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`
    })
    .join('')
  return { regex: new RegExp(`^${pattern}/?$`), keys }
}

function normalizeTo(to: unknown): { path: string; query: Record<string, string | string[]>; hash: string } {
  if (typeof to === 'string') {
    try {
      const url = new URL(to, 'http://local')
      return { path: normalizePath(url.pathname), query: parseQuery(url.search), hash: url.hash }
    } catch {
      return { path: '/', query: {}, hash: '' }
    }
  }
  const input = (to ?? {}) as { path?: string; query?: Record<string, unknown>; hash?: string }
  return {
    path: normalizePath(input.path ?? '/'),
    query: parseQuery(stringifyQuery(input.query ?? {})),
    hash: input.hash ? (input.hash.startsWith('#') ? input.hash : `#${input.hash}`) : '',
  }
}

function samePath(a: string, b: string): boolean {
  return normalizePath(a) === normalizePath(b)
}

function sameQuery(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  return stringifyQuery(a) === stringifyQuery(b)
}

function resolveLocation(to: unknown): RouteLocation {
  const base = normalizeTo(to)
  const matched = activeRouter?.match(base.path) ?? []
  const record = matched[matched.length - 1]
  const params: Record<string, string> = {}
  if (record) {
    const result = record.regex.exec(base.path === '/' ? '/' : `${base.path}/`) ?? record.regex.exec(base.path)
    if (result) record.keys.forEach((key, index) => (params[key] = decodeURIComponent(result[index + 1] ?? '')))
  }
  return {
    path: base.path,
    fullPath: `${base.path}${stringifyQuery(base.query)}${base.hash}`,
    name: record?.name,
    query: base.query,
    params,
    hash: base.hash,
    meta: record?.meta ?? {},
    matched,
  }
}

function applyLocation(location: RouteLocation): void {
  currentRoute.path = location.path
  currentRoute.fullPath = location.fullPath
  currentRoute.name = location.name
  currentRoute.query = location.query
  currentRoute.params = location.params
  currentRoute.hash = location.hash
  currentRoute.meta = location.meta
  currentRoute.matched = location.matched
}

function loadComponent(record: RouteRecord): Promise<Component> {
  if (record.resolved) return Promise.resolve(record.resolved)
  if (!record.resolving) {
    const loader = record.component as () => Promise<{ default?: Component } | Component>
    record.resolving = Promise.resolve(loader())
      .then((module) => {
        const loaded = module as { default?: Component }
        const resolved = (loaded.default ?? module) as Component
        if (!resolved) throw new Error('route module did not export a component')
        record.resolved = resolved
        return resolved
      })
      .catch((error) => {
        // Clear the rejected promise so a later navigation attempt can retry.
        record.resolving = undefined
        throw error
      })
  }
  return record.resolving
}

let navigationToken = 0

async function navigate(to: unknown, replace: boolean, writeHistory = true): Promise<void> {
  const token = ++navigationToken
  const location = resolveLocation(to)
  const record = location.matched[location.matched.length - 1]
  if (record && typeof record.component === 'function' && !('render' in record.component) && !('setup' in record.component)) {
    pendingRouteFullPath = location.fullPath
    try {
      await loadComponent(record)
    } catch {
      if (token !== navigationToken) return
      if (claimChunkRecovery()) {
        pendingRouteFullPath = null
        navigateForChunkRecovery(location.fullPath)
        return
      }
      if (isChunkRecoveryInProgress()) return
      pendingRouteFullPath = null
      routeLoadFailure.value = { fullPath: location.fullPath }
      return
    }
    if (token !== navigationToken) return
    pendingRouteFullPath = null
  } else if (token === navigationToken) {
    pendingRouteFullPath = null
  }
  routeLoadFailure.value = null
  if (writeHistory && typeof window !== 'undefined') {
    const state = window.history.state ?? {}
    if (replace) window.history.replaceState(state, '', location.fullPath)
    else window.history.pushState(state, '', location.fullPath)
  }
  applyLocation(location)
}

interface RouterLike {
  options: { routes: RouteRecord[] }
  currentRoute: RouteLocation
  push(to: unknown): Promise<void>
  replace(to: unknown): Promise<void>
  back(): void
  forward(): void
  go(delta: number): void
  resolve(to: unknown): RouteLocation & { href: string }
  match(path: string): RouteRecord[]
  install(app: App): void
}

export function createWebHistory(base = '/'): { base: string } {
  return { base: base || '/' }
}

export function createRouter(options: { history: unknown; routes: RouteRecordInput[] }): RouterLike {
  const records: RouteRecord[] = options.routes.map((route) => ({
    ...route,
    ...compilePath(route.path),
  }))
  const match = (path: string): RouteRecord[] => {
    for (const record of records) {
      if (record.regex.test(path)) return [record]
    }
    return []
  }
  const router: RouterLike = {
    options: { routes: records },
    currentRoute,
    push: (to) => navigate(to, false),
    replace: (to) => navigate(to, true),
    back: () => window.history.back(),
    forward: () => window.history.forward(),
    go: (delta) => window.history.go(delta),
    resolve: (to) => {
      const location = resolveLocation(to)
      return { ...location, href: location.fullPath }
    },
    match,
    install(app: App) {
      activeRouter = router
      app.component('RouterLink', RouterLink)
      app.component('RouterView', RouterView)
      Object.defineProperty(app.config.globalProperties, '$router', { get: () => router, configurable: true })
      Object.defineProperty(app.config.globalProperties, '$route', { get: () => currentRoute, configurable: true })
      if (typeof window !== 'undefined') {
        void navigate(`${window.location.pathname}${window.location.search}${window.location.hash}`, true)
        window.addEventListener('popstate', () => {
          void navigate(`${window.location.pathname}${window.location.search}${window.location.hash}`, true, false)
        })
      }
    },
  }
  return router
}

export function useRoute(): RouteLocation {
  return currentRoute
}

export function useRouter(): RouterLike {
  if (!activeRouter) throw new Error('router is not installed')
  return activeRouter
}

function useLink(props: { to: unknown; replace?: unknown }) {
  const resolved = computed(() => {
    const href = activeRouter ? activeRouter.resolve(unref(props.to)).fullPath : '/'
    const location = activeRouter ? activeRouter.resolve(unref(props.to)) : { path: '/', query: {}, fullPath: href }
    return { ...location, href }
  })
  const isActive = computed(() => samePath(currentRoute.path, resolved.value.path))
  const isExactActive = computed(() => isActive.value && sameQuery(currentRoute.query, resolved.value.query))
  const navigate = (event?: MouseEvent) => {
    if (event) {
      if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.defaultPrevented || (event.button && event.button !== 0)) return
      event.preventDefault()
    }
    if (activeRouter) void activeRouter.push(unref(props.to))
  }
  return { route: resolved, href: computed(() => resolved.value.href), isActive, isExactActive, navigate }
}

const RouterLink = defineComponent({
  name: 'RouterLink',
  props: {
    to: { type: [String, Object], required: true },
    replace: { type: Boolean, default: false },
    activeClass: { type: String, default: '' },
    exactActiveClass: { type: String, default: '' },
    custom: { type: Boolean, default: false },
    ariaCurrentValue: { type: String, default: 'page' },
  },
  setup(props, { slots }) {
    const link = useLink(props as { to: unknown; replace?: unknown })
    return () => {
      const content = slots.default?.({
        isActive: link.isActive.value,
        isExactActive: link.isExactActive.value,
        href: link.href.value,
        navigate: link.navigate,
        route: link.route.value,
      })
      if (props.custom) return content
      return h(
        'a',
        {
          href: link.href.value,
          'aria-current': link.isExactActive.value ? props.ariaCurrentValue : undefined,
          class: {
            [props.activeClass || 'router-link-active']: link.isActive.value,
            [props.exactActiveClass || 'router-link-exact-active']: link.isExactActive.value,
          },
          onClick: link.navigate,
        },
        content,
      )
    }
  },
})

;(RouterLink as unknown as { useLink: typeof useLink }).useLink = useLink

const RouterView = defineComponent({
  name: 'RouterView',
  setup() {
    return () => {
      const record = currentRoute.matched[0]
      if (!record) return null
      const component = record.resolved ?? (typeof record.component === 'function' ? null : record.component)
      return component ? h(component as Component) : null
    }
  },
})

export { RouterLink, RouterView }
