import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'

import { collageMessages } from '../i18n'
import ImageCollageView from './ImageCollageView.vue'

// Vuetify needs explicit component registration in tests (the app relies on the
// auto-import plugin, which is not part of the unit-test pipeline).
const vuetify = createVuetify({ components, directives })

function mountView() {
  const i18n = createI18n({ legacy: false, locale: 'en', fallbackLocale: 'en' })
  // `as never`: our message tree is intentionally loosely typed (it is merged
  // into the app instance at runtime), while vue-i18n wants a narrow shape.
  i18n.global.mergeLocaleMessage('en', collageMessages.en as never)

  return mount(ImageCollageView, {
    global: {
      plugins: [vuetify, i18n],
      stubs: { transition: false },
    },
  })
}

describe('ImageCollageView', () => {
  it('renders the three configuration sections', () => {
    const wrapper = mountView()
    const text = wrapper.text()
    expect(text).toContain('Batch Image Collage Maker')
    expect(text).toContain('1. Add images')
    expect(text).toContain('2. Layout')
    expect(text).toContain('3. Output')
  })

  it('exposes the file pickers and the disabled generate button', () => {
    const wrapper = mountView()
    expect(wrapper.find('[data-testid="collage-file-input"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="collage-folder-input"]').exists()).toBe(true)

    const generate = wrapper.find('[data-testid="collage-generate"]')
    expect(generate.exists()).toBe(true)
    // Nothing to generate before images are added.
    expect(generate.attributes('disabled')).toBeDefined()
  })

  it('lists the P0 layouts and presets', () => {
    const wrapper = mountView()
    // 15 layouts are offered; the select renders its selected label only, so
    // assert via the component's item source instead of the DOM.
    const selects = wrapper.findAllComponents({ name: 'VSelect' })
    expect(selects.length).toBeGreaterThanOrEqual(2)
    const layoutSelect = selects[0]
    const items = layoutSelect.props('items') as Array<{ title: string }>
    expect(items).toHaveLength(15)
    expect(items.map((item) => item.title)).toContain('Nine grid')
  })

  it('shows the pixel limit note', () => {
    const wrapper = mountView()
    expect(wrapper.text()).toMatch(/4096/)
  })
})
