// Global unit-test setup.
//
// jsdom is missing a few browser APIs that Vuetify components touch during
// mount. They are stubbed here instead of inside each test so component tests
// stay readable.

// Always override: jsdom's own matchMedia varies between versions and some
// Vuetify components call it with optional chaining before reading `.matches`.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
})

if (!globalThis.ResizeObserver) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub
}

// jsdom has no canvas implementation and logs a loud "Not implemented" error on
// every getContext call. Returning null keeps capability probing quiet; tests
// that need a context stub the method themselves.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = function getContext() {
    return null
  } as typeof HTMLCanvasElement.prototype.getContext
}
