/**
 * Minimal Vuetify date composable surface for framework startup. No date/calendar
 * components are used, so the full locale table and date math are not bundled.
 */
import { reactive } from 'vue'

export const DateOptionsSymbol = Symbol.for('vuetify:date-options')
export const DateAdapterSymbol = Symbol.for('vuetify:date-adapter')

export class VuetifyDateAdapter {
  locale: string
  constructor(options: { locale?: string } = {}) {
    this.locale = options.locale ?? 'en-US'
  }
}

export function createDate(options: { adapter?: unknown; locale?: Record<string, string>; formats?: unknown } = {}, locale?: { current?: { value?: string } }) {
  const initial = locale?.current?.value ?? 'en-US'
  const adapter =
    typeof options.adapter === 'function'
      ? new (options.adapter as new (input: { locale?: string; formats?: unknown }) => { locale?: string })({ locale: initial, formats: options.formats })
      : options.adapter ?? new VuetifyDateAdapter({ locale: initial })
  return { options: { locale: {}, ...options }, instance: reactive(adapter) as { locale?: string } }
}

export function createDateRange(): unknown[] {
  return []
}

export function useDate(): never {
  throw new Error('[Vuetify] date components are not bundled')
}
