import { describe, expect, it } from 'vitest'

import { MAX_SVG_BYTES, sanitizeSvg, sanitizeSvgToDataUrl } from './svg-sanitize'

const SAFE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" /></svg>'

describe('sanitizeSvg', () => {
  it('keeps a harmless drawing intact', () => {
    const result = sanitizeSvg(SAFE)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.svg).toContain('<circle')
    expect(result.removed).toEqual([])
  })

  it('removes scripts and reports what it removed', () => {
    const result = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect width="1" height="1"/></svg>',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.svg).not.toContain('script')
    expect(result.removed).toContain('<script>')
  })

  it('strips event handler attributes', () => {
    const result = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" onload="alert(1)" onclick="x()"/></svg>',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.svg).not.toContain('onload')
    expect(result.svg).not.toContain('onclick')
    expect(result.removed.length).toBeGreaterThanOrEqual(2)
  })

  it('removes external references but keeps inline data images', () => {
    const external = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image xlink:href="https://evil.example/a.png"/></svg>',
    )
    expect(external.ok).toBe(true)
    if (external.ok) expect(external.svg).not.toContain('evil.example')

    const inline = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/png;base64,iVBORw0KGgo="/></svg>',
    )
    expect(inline.ok).toBe(true)
    if (inline.ok) expect(inline.svg).toContain('data:image/png')
  })

  it('rejects javascript: and protocol-relative references', () => {
    const result = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><rect width="1" height="1"/></a><use href="//cdn.example/x.svg#a"/></svg>',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.svg).not.toContain('javascript:')
    expect(result.svg).not.toContain('//cdn.example')
  })

  it('drops foreignObject, iframe, object and embed', () => {
    const result = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject><iframe src="https://x"></iframe><object data="a"></object><embed src="b"/></svg>',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    for (const tag of ['foreignObject', 'iframe', 'object', 'embed']) {
      expect(result.svg.toLowerCase()).not.toContain(`<${tag.toLowerCase()}`)
    }
  })

  it('removes style blocks that import or fetch', () => {
    const result = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><style>@import url(https://evil.example/x.css);</style><rect width="1" height="1"/></svg>',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.svg).not.toContain('@import')
    expect(result.removed).toContain('<style>')
  })

  it('drops style attributes with external url()', () => {
    const result = sanitizeSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1" style="fill:url(https://evil.example/p.svg#g)"/></svg>',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.svg).not.toContain('evil.example')
  })

  it('derives a viewBox from numeric width and height', () => {
    const result = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg" width="120px" height="80"><rect width="1" height="1"/></svg>')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.svg).toContain('viewBox="0 0 120 80"')
  })

  it('rejects malformed, empty and non-svg input', () => {
    const malformed = sanitizeSvg('<svg><rect></svg>')
    expect(malformed.ok).toBe(false)
    if (!malformed.ok) expect(['parse-error', 'not-svg']).toContain(malformed.reason)

    expect(sanitizeSvg('').ok).toBe(false)
    expect(sanitizeSvg('<html></html>').ok).toBe(false)
  })

  it('rejects documents above the size cap', () => {
    const huge = `<svg xmlns="http://www.w3.org/2000/svg">${'<rect/>'.repeat(MAX_SVG_BYTES / 3)}</svg>`
    const result = sanitizeSvg(huge)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('too-large')
  })

  it('is idempotent on already clean input', () => {
    const once = sanitizeSvg(SAFE)
    expect(once.ok).toBe(true)
    if (!once.ok) return
    const twice = sanitizeSvg(once.svg)
    expect(twice.ok).toBe(true)
    if (!twice.ok) return
    expect(twice.removed).toEqual([])
  })
})

describe('sanitizeSvgToDataUrl', () => {
  it('produces a data URL for safe input', () => {
    const result = sanitizeSvgToDataUrl(SAFE)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true)
  })

  it('reports a reason instead of a URL for unsafe input', () => {
    const result = sanitizeSvgToDataUrl('not svg at all')
    expect(result.ok).toBe(false)
  })
})
