/**
 * Pure geometry helpers. All rectangles use source-pixel coordinates.
 *
 * `cover` fills the frame (cropping evenly from the centre); `contain` keeps the
 * whole image visible and leaves padding for the background colour.
 */

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface DrawGeometry {
  sx: number
  sy: number
  sw: number
  sh: number
  dx: number
  dy: number
  dw: number
  dh: number
}

/** Centre-crop rectangle in source pixels to match a target aspect ratio. */
export function coverCrop(sourceWidth: number, sourceHeight: number, targetWidth: number, targetHeight: number): Rect {
  const sw = Math.max(1, Math.round(sourceWidth))
  const sh = Math.max(1, Math.round(sourceHeight))
  const tw = Math.max(1, Math.round(targetWidth))
  const th = Math.max(1, Math.round(targetHeight))
  if (sw / sh > tw / th) {
    const width = Math.max(1, Math.min(sw, Math.round(sh * (tw / th))))
    return { x: Math.floor((sw - width) / 2), y: 0, width, height: sh }
  }
  const height = Math.max(1, Math.min(sh, Math.round(sw * (th / tw))))
  return { x: 0, y: Math.floor((sh - height) / 2), width: sw, height }
}

/** Destination rectangle for drawing a source bitmap into the target frame. */
export function containRect(sourceWidth: number, sourceHeight: number, targetWidth: number, targetHeight: number): Rect {
  const sw = Math.max(1, sourceWidth)
  const sh = Math.max(1, sourceHeight)
  const tw = Math.max(1, targetWidth)
  const th = Math.max(1, targetHeight)
  const scale = Math.min(tw / sw, th / sh)
  const width = Math.max(1, Math.min(tw, Math.round(sw * scale)))
  const height = Math.max(1, Math.min(th, Math.round(sh * scale)))
  return { x: Math.floor((tw - width) / 2), y: Math.floor((th - height) / 2), width, height }
}

/** The source-rect → destination-rect pair for one drawImage call. */
export function drawGeometry(
  bitmapWidth: number,
  bitmapHeight: number,
  targetWidth: number,
  targetHeight: number,
  fit: 'cover' | 'contain',
): DrawGeometry {
  const bw = Math.max(1, bitmapWidth)
  const bh = Math.max(1, bitmapHeight)
  if (fit === 'cover') {
    const crop = coverCrop(bw, bh, targetWidth, targetHeight)
    return {
      sx: crop.x,
      sy: crop.y,
      sw: crop.width,
      sh: crop.height,
      dx: 0,
      dy: 0,
      dw: targetWidth,
      dh: targetHeight,
    }
  }
  const dest = containRect(bw, bh, targetWidth, targetHeight)
  return {
    sx: 0,
    sy: 0,
    sw: bw,
    sh: bh,
    dx: dest.x,
    dy: dest.y,
    dw: dest.width,
    dh: dest.height,
  }
}

export interface DecodePlan {
  mode: 'resize' | 'crop'
  /** Used when mode === 'resize'; both dimensions preserve the source aspect. */
  resizeWidth?: number
  resizeHeight?: number
  /** Used when mode === 'crop': a centre crop in source pixels. */
  crop?: Rect
  /** What drawGeometry needs after decoding. */
  outputWidth: number
  outputHeight: number
}

/**
 * Pick a decode size this is no larger than needed for the target.
 *
 * `maxDecodeEdge` protects against decoded bitmaps in the tens of megapixels. Once
 * the preserve-aspect decode would exceed it, a source crop is done by the browser
 * before resizing, so a 100 MP panorama still produces a 256 px avatar cheaply.
 */
export function planDecode(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  fit: 'cover' | 'contain',
  maxDecodeEdge = 8192,
): DecodePlan {
  const sw = Math.max(1, Math.round(sourceWidth))
  const sh = Math.max(1, Math.round(sourceHeight))
  const tw = Math.max(1, Math.round(targetWidth))
  const th = Math.max(1, Math.round(targetHeight))

  if (fit === 'cover') {
    const scale = Math.max(tw / sw, th / sh)
    const dw = Math.max(1, Math.ceil(sw * scale))
    const dh = Math.max(1, Math.ceil(sh * scale))
    if (dw <= maxDecodeEdge && dh <= maxDecodeEdge) {
      return { mode: 'resize', resizeWidth: dw, resizeHeight: dh, outputWidth: tw, outputHeight: th }
    }
    return {
      mode: 'crop',
      crop: coverCrop(sw, sh, tw, th),
      resizeWidth: tw,
      resizeHeight: th,
      outputWidth: tw,
      outputHeight: th,
    }
  }

  const scale = Math.min(tw / sw, th / sh)
  return {
    mode: 'resize',
    resizeWidth: Math.max(1, Math.floor(sw * scale)),
    resizeHeight: Math.max(1, Math.floor(sh * scale)),
    outputWidth: tw,
    outputHeight: th,
  }
}
