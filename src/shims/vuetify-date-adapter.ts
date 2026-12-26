/**
 * Build-time stand-in for Vuetify's full date adapter. This site uses no Vuetify
 * date/calendar components; only the framework's startup date instance is created.
 * Keeping the constructor/locale surface avoids bundling ~17 kB of unused date code.
 */
export class VuetifyDateAdapter {
  locale: string

  constructor(options: { locale?: string } = {}) {
    this.locale = options.locale ?? 'en-US'
  }
}
