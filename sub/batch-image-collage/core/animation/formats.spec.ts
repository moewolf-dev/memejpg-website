import { describe, expect, it } from 'vitest'

import { animatedSupport, checkAnimatedExport } from './formats'

const environment = { readableCanvas: true, encodesStills: true, gifEncoder: true }

describe('animated format support (H-06)', () => {
  it('reports GIF as available and the others as unavailable with a fallback', () => {
    const support = animatedSupport(environment)
    const byMime = Object.fromEntries(support.map((entry) => [entry.mime, entry]))

    expect(byMime['image/gif'].supported).toBe(true)
    expect(byMime['image/apng'].supported).toBe(false)
    expect(byMime['image/apng'].fallback).toBe('image/gif')
    expect(byMime['image/webp'].supported).toBe(false)
    expect(byMime['image/webp'].reason).toBe('no-native-encoder')
  })

  it('blocks GIF when the canvas cannot be read back', () => {
    const support = animatedSupport({ ...environment, readableCanvas: false })
    const gif = support.find((entry) => entry.mime === 'image/gif')!
    expect(gif.supported).toBe(false)
    expect(gif.reason).toBe('canvas-unreadable')
    expect(gif.fallback).toBe('image/png')
  })

  it('answers the pre-export question without encoding anything', () => {
    expect(checkAnimatedExport('image/gif', environment)).toEqual({ ok: true })
    expect(checkAnimatedExport('image/apng', environment)).toEqual({
      ok: false,
      reason: 'not-implemented',
      fallback: 'image/gif',
    })
    expect(checkAnimatedExport('image/webp', environment)).toMatchObject({ ok: false })
  })

  it('treats an unknown format as unsupported rather than throwing', () => {
    const result = checkAnimatedExport('image/avif' as never, environment)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.fallback).toBe('image/png')
  })
})
