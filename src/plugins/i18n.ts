import { createI18n } from 'vue-i18n'

import de from '../locales/de.ts'
import en from '../locales/en.ts'
import es from '../locales/es.ts'
import fr from '../locales/fr.ts'
import ja from '../locales/ja.ts'
import ko from '../locales/ko.ts'
import nl from '../locales/nl.ts'
import zh from '../locales/zh.ts'

/**
 * Site i18n.
 *
 * Each language lives in its own file under `src/locales/`. This module only wires
 * them together; edit translations there, never here.
 *
 * `tests/unit/i18n-site.spec.ts` checks key parity, empty values and placeholders
 * across the eight files, and `check:hardcoded` stops new English literals from
 * appearing in templates.
 */

export const messages = {
  en,
  zh,
  ja,
  es,
  nl,
  ko,
  fr,
  de,
}

export type SiteLocale = keyof typeof messages

const i18n = createI18n({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages,
})

export default i18n
