/**
 * SVG input sanitisation (C-07 / D-07).
 *
 * SVG is the only input format that can carry executable content, so it is
 * reduced to a static drawing before it ever reaches a canvas:
 * scripts, event handlers, foreignObject/iframe/embed and every external
 * reference are removed. What remains is rasterised, never injected as markup.
 *
 * The sanitiser is intentionally allow-list-free on *elements* (SVG has hundreds
 * of harmless ones) but strict on *behaviour*: anything that can execute,
 * navigate or fetch is stripped.
 */

export const MAX_SVG_BYTES = 512 * 1024

export type SvgSanitizeResult =
  | { ok: true; svg: string; removed: string[] }
  | { ok: false; reason: 'too-large' | 'parse-error' | 'not-svg'; detail: string }

const REMOVED_ELEMENTS = ['script', 'foreignObject', 'iframe', 'object', 'embed', 'audio', 'video', 'canvas']
const EXTERNAL_REF = /^\s*(?:javascript:|data:text\/html|https?:|\/\/)/i
const ALLOWED_DATA_REF = /^\s*data:image\//i
const EXTERNAL_URL_IN_STYLE = /url\(\s*['"]?\s*(?:https?:|\/\/|javascript:)/i
const STYLE_IMPORT = /@import/i

function isExternal(value: string): boolean {
  if (ALLOWED_DATA_REF.test(value)) return false
  return EXTERNAL_REF.test(value)
}

/**
 * Sanitises an SVG document string.
 * Returns `ok: false` for input we refuse to touch (too large, unparsable),
 * and `ok: true` with a cleaned serialisation otherwise.
 */
export function sanitizeSvg(source: string): SvgSanitizeResult {
  const text = source.trim()
  if (text === '') return { ok: false, reason: 'not-svg', detail: 'empty document' }
  if (new TextEncoder().encode(text).length > MAX_SVG_BYTES) {
    return { ok: false, reason: 'too-large', detail: `exceeds ${MAX_SVG_BYTES} bytes` }
  }
  if (!text.includes('<svg')) return { ok: false, reason: 'not-svg', detail: 'no <svg> element' }
  if (typeof DOMParser === 'undefined') {
    return { ok: false, reason: 'parse-error', detail: 'DOMParser unavailable in this environment' }
  }

  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const parseError = doc.querySelector('parsererror')
  if (parseError) {
    return { ok: false, reason: 'parse-error', detail: parseError.textContent?.slice(0, 200) ?? 'invalid XML' }
  }

  const root = doc.documentElement
  if (!root || root.nodeName.toLowerCase() !== 'svg') {
    return { ok: false, reason: 'not-svg', detail: `root element is <${root?.nodeName ?? 'none'}>` }
  }

  const removed: string[] = []

  for (const tag of REMOVED_ELEMENTS) {
    // querySelectorAll is case sensitive for XML documents; SVG uses lowercase.
    for (const node of Array.from(root.querySelectorAll(tag))) {
      removed.push(`<${tag}>`)
      node.parentNode?.removeChild(node)
    }
  }

  // Strip behaviour-carrying attributes from every remaining element.
  const elements = [root, ...Array.from(root.querySelectorAll('*'))]
  for (const element of elements) {
    for (const attribute of Array.from(element.attributes ?? [])) {
      const name = attribute.name.toLowerCase()
      const value = attribute.value

      if (name.startsWith('on')) {
        removed.push(`${element.nodeName}[${attribute.name}]`)
        element.removeAttribute(attribute.name)
        continue
      }

      if (name === 'href' || name === 'xlink:href' || name === 'src') {
        if (isExternal(value)) {
          removed.push(`${element.nodeName}[${attribute.name}=external]`)
          element.removeAttribute(attribute.name)
        }
        continue
      }

      if (name === 'style' && (EXTERNAL_URL_IN_STYLE.test(value) || STYLE_IMPORT.test(value))) {
        removed.push(`${element.nodeName}[style]`)
        element.removeAttribute(attribute.name)
        continue
      }

      // CSS in presentation attributes can also fetch external resources.
      if (EXTERNAL_URL_IN_STYLE.test(value)) {
        removed.push(`${element.nodeName}[${attribute.name}=external]`)
        element.removeAttribute(attribute.name)
      }
    }
  }

  for (const styleNode of Array.from(root.querySelectorAll('style'))) {
    const css = styleNode.textContent ?? ''
    if (STYLE_IMPORT.test(css) || EXTERNAL_URL_IN_STYLE.test(css)) {
      removed.push('<style>')
      styleNode.parentNode?.removeChild(styleNode)
    }
  }

  // Without a viewBox, rasterising at the intrinsic size produces a blurry or
  // cropped result. Derive one from width/height when both are numeric.
  if (!root.getAttribute('viewBox')) {
    const width = Number.parseFloat((root.getAttribute('width') ?? '').replace(/px$/i, ''))
    const height = Number.parseFloat((root.getAttribute('height') ?? '').replace(/px$/i, ''))
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      root.setAttribute('viewBox', `0 0 ${width} ${height}`)
    }
  }

  const serializer = new XMLSerializer()
  return { ok: true, svg: serializer.serializeToString(root), removed }
}

/** Convenience: a data URL ready for `img.src`, or null when rejected. */
export function sanitizeSvgToDataUrl(source: string): { ok: true; url: string } | { ok: false; reason: string } {
  const result = sanitizeSvg(source)
  if (!result.ok) return { ok: false, reason: result.reason }
  const encoded = encodeURIComponent(result.svg)
  return { ok: true, url: `data:image/svg+xml;charset=utf-8,${encoded}` }
}
