import { ToolkitError as E } from './errors'

export const MASK_ALPHA_SEMANTICS = 'alpha 0=transparent, 1..254=semi-transparent, 255=opaque; no alpha=opaque'

export interface MaskBoundingBox {
  x: number
  y: number
  width: number
  height: number
}

export interface MaskCoverageResult {
  width: number
  height: number
  totalPixels: number
  transparentPixels: number
  semiTransparentPixels: number
  opaquePixels: number
  transparentRatio: number
  semiTransparentRatio: number
  opaqueRatio: number
  nonzeroAlphaPixels: number
  nonzeroRatio: number
  boundingBox: MaskBoundingBox | null
}

/** Read-only alpha histogram and nonzero-alpha bounding box; alpha=0 transparent, 1..254 semi, 255 opaque. */
export function analyzeMaskCoverage(data: Uint8ClampedArray | Uint8Array, width: number, height: number): MaskCoverageResult {
  const totalPixels = width * height
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length < totalPixels * 4) {
    throw new E('MASK-1001', 'invalid pixels')
  }
  let transparentPixels = 0
  let semiTransparentPixels = 0
  let opaquePixels = 0
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let index = 0; index < totalPixels; index += 1) {
    const alpha = data[index * 4 + 3]
    if (alpha === 0) {
      transparentPixels += 1
      continue
    }
    if (alpha === 255) opaquePixels += 1
    else semiTransparentPixels += 1
    const x = index % width
    const y = Math.floor(index / width)
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const nonzeroAlphaPixels = semiTransparentPixels + opaquePixels
  return {
    width,
    height,
    totalPixels,
    transparentPixels,
    semiTransparentPixels,
    opaquePixels,
    transparentRatio: transparentPixels / totalPixels,
    semiTransparentRatio: semiTransparentPixels / totalPixels,
    opaqueRatio: opaquePixels / totalPixels,
    nonzeroAlphaPixels,
    nonzeroRatio: nonzeroAlphaPixels / totalPixels,
    boundingBox: nonzeroAlphaPixels === 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
  }
}
