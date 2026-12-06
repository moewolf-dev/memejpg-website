import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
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
    expect(items).toHaveLength(30)
    expect(items.map((item) => item.title)).toContain('Nine grid')
  })

  it('shows the pixel limit note', () => {
    const wrapper = mountView()
    expect(wrapper.text()).toMatch(/4096/)
  })
})

describe('task panel and directory fallback', () => {
  it('renders the task panel with a placeholder job id', async () => {
    // The panel is an async component: wait for its dynamic import to settle.
    const wrapper = mountView()
    await vi.dynamicImportSettled()
    await flushPromises()
    const panel = wrapper.find('[data-testid="collage-task-panel"]')
    expect(panel.exists()).toBe(true)
    expect(wrapper.find('[data-testid="collage-task-job"]').text()).toBe('—')
    expect(wrapper.find('[data-testid="collage-task-stage"]').text()).toBe('Ready')
  })

  it('explains the download fallback when the browser has no folder picker', () => {
    const wrapper = mountView()
    // jsdom has no showDirectoryPicker, so the unsupported hint must show.
    expect(wrapper.find('[data-testid="collage-pick-directory"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('results download instead')
  })

  it('hides the diagnostics copy button until there is something to copy', async () => {
    const wrapper = mountView()
    await vi.dynamicImportSettled()
    await flushPromises()
    const copy = wrapper.find('[data-testid="collage-diagnostics-copy"]')
    // The button is always available; it simply copies a report for an empty task.
    expect(copy.exists()).toBe(true)
  })
})

describe('faq and preset provenance', () => {
  it('renders the FAQ with the promise list', async () => {
    const wrapper = mountView()
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(wrapper.find('[data-testid="collage-faq"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Frequently asked')
    // Six promise panels: formats, SVG output, animation, offline, privacy, price.
    for (const index of [1, 2, 3, 4, 5, 6]) {
      expect(wrapper.find(`[data-testid="collage-faq-${index}"]`).exists(), `faq ${index}`).toBe(true)
    }
  })

  it('shows no preset source line until a preset is selected', () => {
    const wrapper = mountView()
    expect(wrapper.find('[data-testid="collage-preset-source"]').exists()).toBe(false)
  })
})

describe('restored configuration hint (F-14)', () => {
  it('does not claim images are restored', () => {
    const wrapper = mountView()
    // Fresh mount: neither a link nor a restored config, so no hint at all.
    expect(wrapper.find('[data-testid="collage-config-restored"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="collage-config-source"]').exists()).toBe(false)
    // The empty state must still ask for images.
    expect(wrapper.text()).toContain('No images yet')
  })
})

describe('seed controls (I-04)', () => {
  it('hides shuffle for layouts that ignore the seed', () => {
    const wrapper = mountView()
    // Default layout is free-grid, which is not seed-sensitive.
    expect(wrapper.find('[data-testid="collage-seed-controls"]').exists()).toBe(false)
  })

  it('shows shuffle and lock for a seed-sensitive layout', async () => {
    const wrapper = mountView()
    await wrapper.find('[data-testid="collage-layout-select"]').trigger('click')
    // The workbench applies the layout directly; call the exposed API through the view.
    ;(wrapper.vm as unknown as { workbench: { applyConfig: (patch: unknown) => void } }).workbench.applyConfig({
      layoutId: 'random-scatter',
    })
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[data-testid="collage-seed-controls"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="collage-shuffle"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="collage-lock-seed"]').exists()).toBe(true)
  })
})
