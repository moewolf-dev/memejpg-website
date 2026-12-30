import { describe, expect, it } from 'vitest'

import {
  DEFAULT_MATCH_CONFIG,
  MATCH_ALPHA_RULE,
  MATCH_MARKER_COLOR,
  MATCH_MARKER_THICKNESS,
  MATCH_NOTICE,
  MATCH_PAIR_YIELD_ITERATIONS,
  MATCH_TEMPLATE_YIELD_PIXELS,
  MAX_MATCH_EDGE,
  MAX_MATCH_OPERATIONS,
  MAX_MATCH_WINDOWS,
  normalizeTemplateMatchConfig,
  parseTemplateMatchConfig,
  templateMatchPixels,
  type TemplateMatchResult,
} from './template-match'

const noYield = { yieldEvery: async () => undefined }

/** Fast gray RGBA fixture builder for large yield/cancellation regressions (no per-pixel arrays). */
function grayImage(width: number, height: number, luma: (x: number, y: number) => number, alpha = 255): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = luma(x, y)
      const at = (y * width + x) * 4
      data[at] = value
      data[at + 1] = value
      data[at + 2] = value
      data[at + 3] = alpha
    }
  }
  return data
}

function copyPatch(
  source: Uint8ClampedArray,
  sourceWidth: number,
  x: number,
  y: number,
  width: number,
  height: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let row = 0; row < height; row += 1) {
    const from = ((y + row) * sourceWidth + x) * 4
    out.set(source.subarray(from, from + width * 4), row * width * 4)
  }
  return out
}

function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}

function gray(luma: number, alpha = 255): number[] {
  return [luma, luma, luma, alpha]
}

function makeImage(width: number, height: number, luma: (x: number, y: number) => number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = luma(x, y)
      data.set(gray(value), (y * width + x) * 4)
    }
  }
  return data
}

function patch(data: Uint8ClampedArray, imageWidth: number, x: number, y: number, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let ty = 0; ty < height; ty += 1) {
    for (let tx = 0; tx < width; tx += 1) {
      const source = ((y + ty) * imageWidth + x + tx) * 4
      out.set(data.subarray(source, source + 4), (ty * width + tx) * 4)
    }
  }
  return out
}

describe('same-scale template match', () => {
  it('finds the exact same-scale location with NCC score 1, reports the box and marks only the 2px inside border', async () => {
    const width = 10
    const height = 9
    const image = makeImage(width, height, (x, y) => (x * 37 + y * 53 + 20) % 256)
    const template = patch(image, width, 3, 2, 5, 5)
    const result = await templateMatchPixels(image, width, height, template, 5, 5, { threshold: 0.8 }, { ...noYield, imageName: 'scene.png', templateName: 'patch.png' })
    expect(result.report).toMatchObject({
      tool: 'template-match',
      version: '1.0',
      method: 'same-scale-grayscale-ncc',
      image: { name: 'scene.png', width: 10, height: 9 },
      template: { name: 'patch.png', width: 5, height: 5 },
      config: { threshold: 0.8 },
      luma: 'round(Rec.709 R,G,B)',
      alphaRule: MATCH_ALPHA_RULE,
      windowsTotal: 30,
      evaluatedWindows: 30,
      validWindows: 30,
      degenerateWindows: 0,
      matched: true,
      reason: 'matched',
      marker: { color: MATCH_MARKER_COLOR, thickness: MATCH_MARKER_THICKNESS },
      notice: MATCH_NOTICE,
    })
    expect(result.report.best).toMatchObject({ x: 3, y: 2, width: 5, height: 5, validPairs: 25 })
    expect(result.report.best?.score).toBeCloseTo(1, 12)
    expect(result.report.box).toEqual({ x: 3, y: 2, width: 5, height: 5 })
    // Border pixels are opaque red; the single inner pixel (5,4) stays untouched.
    expect(pixel(result.marked, width, 3, 2)).toEqual([255, 0, 0, 255])
    expect(pixel(result.marked, width, 7, 6)).toEqual([255, 0, 0, 255])
    expect(pixel(result.marked, width, 5, 4)).toEqual(pixel(image, width, 5, 4))
    // Outside the box is preserved.
    expect(pixel(result.marked, width, 0, 0)).toEqual(pixel(image, width, 0, 0))
    // Core does not mutate the source.
    expect(pixel(image, width, 3, 2)).toEqual(gray((3 * 37 + 2 * 53 + 20) % 256))
  })

  it('applies transparent alpha rules, ignores transparent template RGB and counts degenerate windows', async () => {
    const image = new Uint8ClampedArray([
      ...gray(10, 255),
      ...gray(250, 255),
      ...gray(125, 0),
      ...gray(40, 255),
    ])
    const template = new Uint8ClampedArray([
      ...gray(10, 255),
      ...gray(250, 255),
    ])
    const result = await templateMatchPixels(image, 4, 1, template, 2, 1, { threshold: 0.8 }, noYield)
    expect(result.report).toMatchObject({
      windowsTotal: 3,
      evaluatedWindows: 3,
      validWindows: 1,
      degenerateWindows: 2,
      matched: true,
      reason: 'matched',
      box: { x: 0, y: 0, width: 2, height: 1 },
    })
    expect(result.report.best?.score).toBeCloseTo(1, 12)
    expect(result.report.best?.validPairs).toBe(2)

    // Template alpha=0 ignores a wildly different hidden RGB value and is not part of pairs.
    const hiddenTemplate = new Uint8ClampedArray([
      ...gray(10, 255),
      ...gray(250, 0),
      ...gray(250, 255),
    ])
    const hiddenImage = new Uint8ClampedArray([
      ...gray(10, 255),
      ...gray(0, 255),
      ...gray(250, 255),
    ])
    const hiddenResult = await templateMatchPixels(hiddenImage, 3, 1, hiddenTemplate, 3, 1, { threshold: 0.8 }, noYield)
    expect(hiddenResult.report).toMatchObject({ matched: true, box: { x: 0, y: 0, width: 3, height: 1 }, validWindows: 1 })
    expect(hiddenResult.report.best?.validPairs).toBe(2)
    expect(hiddenResult.report.best?.score).toBeCloseTo(1, 12)
  })

  it('handles constant/empty templates, constant images, thresholds and exact tie scan order', async () => {
    const image = makeImage(5, 1, (x) => [0, 255, 0, 255, 0][x])
    const template = new Uint8ClampedArray([...gray(0), ...gray(255)])
    const constantTemplate = new Uint8ClampedArray([...gray(42), ...gray(42)])
    const emptyTemplate = new Uint8ClampedArray([...gray(10, 255), ...gray(250, 0)])
    const constantResult = await templateMatchPixels(image, 5, 1, constantTemplate, 2, 1, { threshold: 0.5 }, noYield)
    expect(constantResult.report).toMatchObject({
      matched: false,
      reason: 'constant-template',
      evaluatedWindows: 0,
      validWindows: 0,
      degenerateWindows: 0,
      best: null,
      box: null,
    })
    const emptyResult = await templateMatchPixels(image, 5, 1, emptyTemplate, 2, 1, { threshold: 0.5 }, noYield)
    expect(emptyResult.report).toMatchObject({ matched: false, reason: 'empty-template', evaluatedWindows: 0, best: null })

    // Exactly equal scores at x=0 and x=2: first top-to-bottom, left-to-right window wins.
    const tieString = makeImage(4, 1, (x) => [0, 255, 0, 255][x])
    const tieResult = await templateMatchPixels(tieString, 4, 1, template, 2, 1, { threshold: 1 }, noYield)
    expect(tieResult.report).toMatchObject({
      matched: true,
      reason: 'matched',
      validWindows: 3,
      box: { x: 0, y: 0, width: 2, height: 1 },
    })
    expect(tieResult.report.best?.score).toBeCloseTo(1, 12)

    // Below threshold still reports the best candidate but does not mark a box.
    const belowImage = makeImage(3, 1, (x) => [0, 0, 255][x])
    const below = await templateMatchPixels(belowImage, 3, 1, new Uint8ClampedArray([...gray(0), ...gray(128), ...gray(255)]), 3, 1, { threshold: 0.95 }, noYield)
    expect(below.report).toMatchObject({
      matched: false,
      reason: 'below-threshold',
      box: null,
      best: { x: 0, y: 0, width: 3, height: 1 },
    })
    expect(below.report.best?.score).toBeLessThan(0.95)
    expect(below.marked).toEqual(belowImage)
  })

  it('returns no-valid-window for a constant image with a varying template and for transparent image windows', async () => {
    const constantImage = makeImage(4, 1, () => 100)
    const template = new Uint8ClampedArray([...gray(0), ...gray(255)])
    const result = await templateMatchPixels(constantImage, 4, 1, template, 2, 1, { threshold: 0.5 }, noYield)
    expect(result.report).toMatchObject({
      matched: false,
      reason: 'no-valid-window',
      windowsTotal: 3,
      evaluatedWindows: 3,
      validWindows: 0,
      degenerateWindows: 3,
      best: null,
      box: null,
    })
    const transparentImage = new Uint8ClampedArray(4 * 4).fill(0)
    const transparentResult = await templateMatchPixels(transparentImage, 4, 1, template, 2, 1, { threshold: 0.5 }, noYield)
    expect(transparentResult.report).toMatchObject({ matched: false, reason: 'no-valid-window', validWindows: 0, degenerateWindows: 3 })
  })

  it('normalizes threshold patches with warnings and rejects illegal config, template bounds and limits early', async () => {
    expect(DEFAULT_MATCH_CONFIG).toEqual({ threshold: 0.8 })
    expect(normalizeTemplateMatchConfig(undefined)).toEqual({ config: DEFAULT_MATCH_CONFIG, warnings: [] })
    expect(normalizeTemplateMatchConfig('bad')).toMatchObject({
      config: DEFAULT_MATCH_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
    expect(normalizeTemplateMatchConfig({ threshold: 0.25 })).toEqual({ config: { threshold: 0.25 }, warnings: [] })
    expect(normalizeTemplateMatchConfig({ threshold: 1.2 })).toEqual({
      config: { threshold: 0.8 },
      warnings: [{ field: 'threshold', reason: 'expected-0-1' }],
    })
    expect(parseTemplateMatchConfig(undefined)).toEqual(DEFAULT_MATCH_CONFIG)
    for (const bad of ['bad', { threshold: -0.1 }, { threshold: 1.1 }, { threshold: Number.NaN }]) {
      expect(() => parseTemplateMatchConfig(bad), JSON.stringify(bad)).toThrowError(expect.objectContaining({ code: 'MATCH-1001' }))
    }

    const smallImage = makeImage(4, 2, () => 50)
    await expect(templateMatchPixels(smallImage, 4, 2, new Uint8ClampedArray(5 * 2 * 4), 5, 2, undefined, noYield)).rejects.toMatchObject({ code: 'MATCH-1009' })
    await expect(templateMatchPixels(smallImage, 4, 2, new Uint8ClampedArray(3 * 3 * 4), 3, 3, undefined, noYield)).rejects.toMatchObject({ code: 'MATCH-1009' })
    await expect(templateMatchPixels(new Uint8ClampedArray(4), 0, 1, new Uint8ClampedArray(4), 1, 1, undefined, noYield)).rejects.toMatchObject({ code: 'MATCH-1001' })
    await expect(templateMatchPixels(smallImage, 4, 2, new Uint8ClampedArray(3), 2, 1, undefined, noYield)).rejects.toMatchObject({ code: 'MATCH-1001' })
    await expect(
      templateMatchPixels(new Uint8ClampedArray(4), MAX_MATCH_EDGE + 1, 1, new Uint8ClampedArray(4), 1, 1, undefined, noYield),
    ).rejects.toMatchObject({ code: 'MATCH-1004' })
    await expect(
      templateMatchPixels(new Uint8ClampedArray(4), 1000, 1000, new Uint8ClampedArray(4), 1000, 1001, undefined, noYield),
    ).rejects.toMatchObject({ code: 'MATCH-1004' })

    // 256x256 image + 64x64 template exceeds 100M worst-case operations before scanning.
    const imageSide = 256
    const templateSide = 64
    const image = new Uint8ClampedArray(imageSide * imageSide * 4)
    const template = new Uint8ClampedArray(templateSide * templateSide * 4)
    await expect(templateMatchPixels(image, imageSide, imageSide, template, templateSide, templateSide, undefined, noYield)).rejects.toMatchObject({ code: 'MATCH-1004' })
    expect(MAX_MATCH_WINDOWS).toBe(1_000_000)
    expect(MAX_MATCH_OPERATIONS).toBe(100_000_000)
  })

  it('is deterministic, yields between row blocks and supports cancellation', async () => {
    const width = 64
    const height = 64
    const image = makeImage(width, height, (x, y) => (x * x * 37 + y * y * 53 + x * y * 29 + x * 17 + y * 11 + 7) % 256)
    const template = patch(image, width, 9, 7, 8, 8)
    let yields = 0
    const a = await templateMatchPixels(image, width, height, template, 8, 8, { threshold: 0.8 }, { yieldEvery: async () => { yields += 1 } })
    const b = await templateMatchPixels(image, width, height, template, 8, 8, { threshold: 0.8 }, noYield)
    expect(a.report).toEqual(b.report)
    expect(Array.from(a.marked)).toEqual(Array.from(b.marked))
    expect(a.report.box).toEqual({ x: 9, y: 7, width: 8, height: 8 })
    expect(yields).toBeGreaterThan(0)

    let cancel = false
    await expect(
      templateMatchPixels(image, width, height, template, 8, 8, { threshold: 0.8 }, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          yields += 1
          cancel = true
        },
      }),
    ).rejects.toMatchObject({ code: 'MATCH-9001' })
  })

  it('yields on template preprocessing iterations even when every template pixel is transparent and cancels mid-preprocessing', async () => {
    const width = 4096
    const height = 16
    const image = grayImage(width, height, (x, y) => (x + y) % 256)
    const transparentTemplate = grayImage(width, height, (x, y) => (x * 7 + y * 13) % 256, 0)
    expect(width * height).toBe(MATCH_TEMPLATE_YIELD_PIXELS)

    let yields = 0
    const full = await templateMatchPixels(image, width, height, transparentTemplate, width, height, { threshold: 0.5 }, {
      yieldEvery: async () => {
        yields += 1
      },
    })
    expect(yields).toBe(1)
    expect(full.report).toMatchObject({
      matched: false,
      reason: 'empty-template',
      windowsTotal: 1,
      evaluatedWindows: 0,
      validWindows: 0,
      degenerateWindows: 0,
      best: null,
      box: null,
    })

    let cancel = false
    let cancelYields = 0
    let result: TemplateMatchResult | null = null
    await expect(
      templateMatchPixels(image, width, height, transparentTemplate, width, height, { threshold: 0.5 }, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          cancelYields += 1
          cancel = true
        },
      }).then((value) => {
        result = value
        return value
      }),
    ).rejects.toMatchObject({ code: 'MATCH-9001' })
    expect(cancelYields).toBe(1)
    expect(result).toBeNull()
  })

  it('yields inside the NCC inner loop for a single same-size window and cancels before producing a result', async () => {
    const side = 1000
    const image = grayImage(side, side, (x, y) => (x * 37 + y * 53 + (x % 17) * 11 + (y % 13) * 7 + 20) % 256)
    const template = copyPatch(image, side, 0, 0, side, side)
    // 62 image-row yields + 15 template preprocessing yields + 1 pair-block yield.
    const templateYields = Math.floor((side * side) / MATCH_TEMPLATE_YIELD_PIXELS)
    const preMatchYields = 62 + templateYields
    const pairIterations = side * side
    const pairYields = Math.floor(pairIterations / MATCH_PAIR_YIELD_ITERATIONS)
    expect(pairYields).toBe(1)

    let fullYields = 0
    const full = await templateMatchPixels(image, side, side, template, side, side, { threshold: 0.8 }, {
      yieldEvery: async () => {
        fullYields += 1
      },
    })
    expect(fullYields).toBe(preMatchYields + pairYields)
    expect(full.report).toMatchObject({
      windowsTotal: 1,
      evaluatedWindows: 1,
      validWindows: 1,
      degenerateWindows: 0,
      matched: true,
      reason: 'matched',
      box: { x: 0, y: 0, width: side, height: side },
    })
    expect(full.report.best).toMatchObject({ x: 0, y: 0, width: side, height: side, validPairs: side * side })
    expect(full.report.best?.score).toBeCloseTo(1, 12)
    // Center pixel is interior (border is 2px) and stays unchanged; corner is marker red.
    expect(Array.from(full.marked.subarray((500 * side + 500) * 4, (500 * side + 500) * 4 + 4))).toEqual(
      Array.from(template.subarray((500 * side + 500) * 4, (500 * side + 500) * 4 + 4)),
    )
    expect(Array.from(full.marked.subarray(0, 4))).toEqual([255, 0, 0, 255])

    let cancel = false
    let observedYields = 0
    let cancelledResult: TemplateMatchResult | null = null
    await expect(
      templateMatchPixels(image, side, side, template, side, side, { threshold: 0.8 }, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          observedYields += 1
          if (observedYields === preMatchYields + 1) cancel = true
        },
      }).then((value) => {
        cancelledResult = value
        return value
      }),
    ).rejects.toMatchObject({ code: 'MATCH-9001' })
    expect(observedYields).toBe(preMatchYields + 1)
    expect(cancelledResult).toBeNull()
  })

  it('yields by attempted pairs even when image pixels are transparent and every window is degenerate, cancelling without a result', async () => {
    const width = 4096
    const templateWidth = 1024
    const image = grayImage(width, 1, (x) => (x * 29 + 11) % 256, 0)
    const template = grayImage(templateWidth, 1, (x) => (x * 197 + (x % 7) * 31 + 11) % 256)
    const windows = width - templateWidth + 1
    const pairIterations = windows * templateWidth
    const expectedYields = Math.floor(pairIterations / MATCH_PAIR_YIELD_ITERATIONS)
    expect(expectedYields).toBe(3)

    let yields = 0
    const full = await templateMatchPixels(image, width, 1, template, templateWidth, 1, { threshold: 0.8 }, {
      yieldEvery: async () => {
        yields += 1
      },
    })
    expect(yields).toBe(expectedYields)
    expect(full.report).toMatchObject({
      windowsTotal: windows,
      evaluatedWindows: windows,
      validWindows: 0,
      degenerateWindows: windows,
      matched: false,
      reason: 'no-valid-window',
      best: null,
      box: null,
    })
    expect(full.marked.every((value) => value === 0)).toBe(true)

    let cancel = false
    let cancelYields = 0
    let cancelledResult: TemplateMatchResult | null = null
    await expect(
      templateMatchPixels(image, width, 1, template, templateWidth, 1, { threshold: 0.8 }, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          cancelYields += 1
          cancel = true
        },
      }).then((value) => {
        cancelledResult = value
        return value
      }),
    ).rejects.toMatchObject({ code: 'MATCH-9001' })
    expect(cancelYields).toBe(1)
    expect(cancelledResult).toBeNull()
  })

  it('cancels mid-match on the 1096x1000 source with a same-height 1000x1000 opaque template (97 windows), while full matching stays exact', async () => {
    const width = 1096
    const height = 1000
    const side = 1000
    const image = grayImage(width, height, (x, y) => (x * x * 3 + y * y * 5 + x * y * 7 + x * 37 + y * 53 + 20) % 256)
    const template = copyPatch(image, width, 50, 0, side, side)
    const windows = (width - side + 1) * (height - side + 1)
    expect(windows).toBe(97)
    // 62 image-row yields + 15 template preprocessing yields; one pair yield per 1,000,000-pair window.
    const preMatchYields = 62 + Math.floor((side * side) / MATCH_TEMPLATE_YIELD_PIXELS)
    const pairYields = windows * Math.floor((side * side) / MATCH_PAIR_YIELD_ITERATIONS)

    let boundaryYields = 0
    let cancel = false
    let cancelledResult: TemplateMatchResult | null = null
    await expect(
      templateMatchPixels(image, width, height, template, side, side, { threshold: 0.8 }, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          boundaryYields += 1
          if (boundaryYields === preMatchYields + 1) cancel = true
        },
      }).then((value) => {
        cancelledResult = value
        return value
      }),
    ).rejects.toMatchObject({ code: 'MATCH-9001' })
    expect(boundaryYields).toBe(preMatchYields + 1)
    expect(cancelledResult).toBeNull()

    let fullYields = 0
    const full = await templateMatchPixels(image, width, height, template, side, side, { threshold: 0.8 }, {
      yieldEvery: async () => {
        fullYields += 1
      },
    })
    expect(fullYields).toBe(preMatchYields + pairYields)
    expect(full.report).toMatchObject({
      windowsTotal: 97,
      evaluatedWindows: 97,
      validWindows: 97,
      degenerateWindows: 0,
      matched: true,
      reason: 'matched',
      best: { x: 50, y: 0, width: side, height: side, validPairs: side * side },
      box: { x: 50, y: 0, width: side, height: side },
    })
    expect(full.report.best?.score).toBeCloseTo(1, 12)
  }, 30_000)
})
