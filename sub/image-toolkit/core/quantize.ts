export interface QuantizePaletteEntry { r: number; g: number; b: number; a: number }

export interface QuantizeOptions {
  /** Include alpha in palette entries, palette binning and nearest-distance. */
  useAlpha?: boolean
  /** Reserve palette index 0 as fully transparent; pixels with alpha=0 map to it. */
  reserveTransparent?: boolean
  /** Composite alpha over white before quantization (ignored when useAlpha). */
  flattenWhite?: boolean
  /** Composite alpha over an explicit opaque RGB color before quantization (ignored when useAlpha). */
  flattenColor?: [number, number, number]
  /** When reserveTransparent is set without alpha palette, alpha < threshold is transparent and >= threshold opaque. */
  binaryThreshold?: number
}

export interface QuantizeResult {
  palette: QuantizePaletteEntry[]
  indices: Uint8Array
  transparentPixels: number
  operations: number
}

interface QuantizeBox {
  bins: number[]
  channelRange: number
  channel: number
}

/**
 * Deterministic independent median-cut palette quantizer over 4-bit RGBA histogram bins.
 * Never imports or copies UPNG/gifenc/NeuQuant; returns at most maxColors palette entries.
 */
export function quantizeRgbaPixels(
  data: Uint8Array | Uint8ClampedArray,
  pixelCount: number,
  maxColors: number,
  options: QuantizeOptions = {},
): QuantizeResult {
  if (!Number.isInteger(pixelCount) || pixelCount < 1) throw new Error('invalid pixel count')
  if (!Number.isInteger(maxColors) || maxColors < 2 || maxColors > 256) throw new Error('maxColors must be 2..256')
  if (data.length < pixelCount * 4) throw new Error('pixel buffer is too short')
  const useAlpha = Boolean(options.useAlpha)
  const reserveTransparent = Boolean(options.reserveTransparent)
  const binaryThreshold = options.binaryThreshold
  const flattenWhite = Boolean(options.flattenWhite) && !useAlpha && binaryThreshold === undefined
  const flattenColor = options.flattenColor && !useAlpha && binaryThreshold === undefined ? options.flattenColor : null
  const flattenTarget = flattenColor ?? (flattenWhite ? [255, 255, 255] : null)
  const isTransparent = (alpha: number): boolean => {
    if (useAlpha) return reserveTransparent && alpha === 0
    if (binaryThreshold !== undefined) return alpha < binaryThreshold
    return alpha === 0
  }
  const opaqueColors = reserveTransparent ? maxColors - 1 : maxColors
  const binCount = useAlpha ? 65536 : 4096
  const counts = new Uint32Array(binCount)
  const sumR = new Float64Array(binCount)
  const sumG = new Float64Array(binCount)
  const sumB = new Float64Array(binCount)
  const sumA = new Float64Array(binCount)
  let transparentPixels = 0
  const binFor = (r: number, g: number, b: number, a: number): number => {
    const rk = r >> 4
    const gk = g >> 4
    const bk = b >> 4
    if (!useAlpha) return rk | (gk << 4) | (bk << 8)
    return rk | (gk << 4) | (bk << 8) | ((a >> 4) << 12)
  }
  for (let i = 0; i < pixelCount; i += 1) {
    const at = i * 4
    const alpha = data[at + 3]
    if (reserveTransparent && isTransparent(alpha)) {
      transparentPixels += 1
      continue
    }
    let r = data[at]
    let g = data[at + 1]
    let b = data[at + 2]
    let a = 255
    if (useAlpha) {
      a = alpha
      if (a === 0) {
        r = 0
        g = 0
        b = 0
      }
    } else if (flattenTarget && alpha < 255) {
      const inverse = 255 - alpha
      r = Math.round((r * alpha + flattenTarget[0] * inverse) / 255)
      g = Math.round((g * alpha + flattenTarget[1] * inverse) / 255)
      b = Math.round((b * alpha + flattenTarget[2] * inverse) / 255)
    }
    const key = binFor(r, g, b, a)
    counts[key] += 1
    sumR[key] += r
    sumG[key] += g
    sumB[key] += b
    sumA[key] += a
  }
  const occupied: number[] = []
  for (let key = 0; key < binCount; key += 1) if (counts[key] > 0) occupied.push(key)
  const palette: QuantizePaletteEntry[] = []
  if (reserveTransparent) palette.push({ r: 0, g: 0, b: 0, a: 0 })
  if (occupied.length > 0) {
    const rangeOf = (box: number[], channel: number): number => {
      let min = 255
      let max = 0
      for (const key of box) {
        const count = counts[key]
        const value = channel === 4 ? sumA[key] / count : channel === 0 ? sumR[key] / count : channel === 1 ? sumG[key] / count : sumB[key] / count
        if (value < min) min = value
        if (value > max) max = value
      }
      return max - min
    }
    const makeBox = (bins: number[]): QuantizeBox => {
      const channels = useAlpha ? [0, 1, 2, 4] : [0, 1, 2]
      let bestChannel = 0
      let bestRange = -1
      for (const channel of channels) {
        const range = rangeOf(bins, channel)
        if (range > bestRange) {
          bestRange = range
          bestChannel = channel
        }
      }
      return { bins, channelRange: bestRange, channel: bestChannel }
    }
    const boxes: QuantizeBox[] = [makeBox(occupied)]
    while (boxes.length < opaqueColors) {
      let selected = -1
      let selectedScore = 0
      for (let i = 0; i < boxes.length; i += 1) {
        const box = boxes[i]
        if (box.bins.length < 2 || box.channelRange <= 0) continue
        let boxCount = 0
        for (const key of box.bins) boxCount += counts[key]
        const score = box.channelRange * boxCount
        if (score > selectedScore) {
          selectedScore = score
          selected = i
        }
      }
      if (selected < 0) break
      const box = boxes[selected]
      const channel = box.channel
      const sorted = [...box.bins].sort((a, b) => {
        const valueA = channel === 4 ? sumA[a] / counts[a] : channel === 0 ? sumR[a] / counts[a] : channel === 1 ? sumG[a] / counts[a] : sumB[a] / counts[a]
        const valueB = channel === 4 ? sumA[b] / counts[b] : channel === 0 ? sumR[b] / counts[b] : channel === 1 ? sumG[b] / counts[b] : sumB[b] / counts[b]
        return valueA - valueB || a - b
      })
      let total = 0
      for (const key of sorted) total += counts[key]
      let cumulative = 0
      let split = 1
      for (let i = 0; i < sorted.length - 1; i += 1) {
        cumulative += counts[sorted[i]]
        if (cumulative * 2 >= total) {
          split = i + 1
          break
        }
        split = i + 1
      }
      split = Math.max(1, Math.min(sorted.length - 1, split))
      boxes.splice(selected, 1, makeBox(sorted.slice(0, split)), makeBox(sorted.slice(split)))
    }
    for (const box of boxes) {
      let count = 0
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (const key of box.bins) {
        count += counts[key]
        r += sumR[key]
        g += sumG[key]
        b += sumB[key]
        a += useAlpha ? sumA[key] : counts[key] * 255
      }
      palette.push({
        r: Math.round(r / count),
        g: Math.round(g / count),
        b: Math.round(b / count),
        a: Math.round(a / count),
      })
    }
  }
  if (palette.length === 0) palette.push({ r: 0, g: 0, b: 0, a: useAlpha ? 0 : 255 })
  const paletteOffset = reserveTransparent ? 1 : 0
  const cache = new Int32Array(binCount).fill(-1)
  const indices = new Uint8Array(pixelCount)
  const findNearest = (r: number, g: number, b: number, a: number): number => {
    let best = paletteOffset
    let bestDistance = Number.POSITIVE_INFINITY
    const limit = Math.min(palette.length, opaqueColors + paletteOffset)
    for (let i = paletteOffset; i < limit; i += 1) {
      const entry = palette[i]
      const dr = r - entry.r
      const dg = g - entry.g
      const db = b - entry.b
      let distance = dr * dr + dg * dg + db * db
      if (useAlpha) {
        const da = a - entry.a
        distance += da * da
      }
      if (distance < bestDistance) {
        bestDistance = distance
        best = i
      }
    }
    return best
  }
  for (let i = 0; i < pixelCount; i += 1) {
    const at = i * 4
    const alpha = data[at + 3]
    if (reserveTransparent && isTransparent(alpha)) {
      indices[i] = 0
      continue
    }
    let r = data[at]
    let g = data[at + 1]
    let b = data[at + 2]
    let a = 255
    if (useAlpha) {
      a = alpha
      if (a === 0) {
        r = 0
        g = 0
        b = 0
      }
    } else if (flattenTarget && alpha < 255) {
      const inverse = 255 - alpha
      r = Math.round((r * alpha + flattenTarget[0] * inverse) / 255)
      g = Math.round((g * alpha + flattenTarget[1] * inverse) / 255)
      b = Math.round((b * alpha + flattenTarget[2] * inverse) / 255)
    }
    const key = binFor(r, g, b, a)
    let cached = cache[key]
    if (cached < 0) {
      cached = findNearest(r, g, b, a)
      cache[key] = cached
    }
    indices[i] = cached
  }
  return {
    palette,
    indices,
    transparentPixels,
    operations: pixelCount * 4 + occupied.length * palette.length,
  }
}
