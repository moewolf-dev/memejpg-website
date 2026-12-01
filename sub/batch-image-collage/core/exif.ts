/**
 * EXIF orientation (C-11).
 *
 * Browsers disagree: `createImageBitmap` applies orientation in Chrome, needs
 * `imageOrientation: 'from-image'` in some versions, and `drawImage` of an
 * `<img>` applies it already. Rather than trusting the pipeline, we read the tag
 * ourselves and normalise explicitly, so the same file lands upright everywhere.
 */

export type Orientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export interface OrientationTransform {
  /** Clockwise rotation in degrees, applied after flipping. */
  rotate: 0 | 90 | 180 | 270
  flipX: boolean
  flipY: boolean
}

const ORIENTATION_TAG = 0x0112

function readUint16(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint16(offset, littleEndian)
}

function readUint32(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint32(offset, littleEndian)
}

/**
 * Reads the orientation tag from a JPEG's APP1/EXIF segment.
 * Returns null for non-JPEG input, missing EXIF, or malformed data — callers
 * must treat null as "assume upright", never as an error.
 */
export function readJpegOrientation(bytes: Uint8Array): Orientation | null {
  if (bytes.length < 4) return null
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 2

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null
    const marker = bytes[offset + 1]

    // Standalone markers carry no length.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    // Start of scan / end of image: no EXIF beyond this point.
    if (marker === 0xda || marker === 0xd9) return null

    const segmentLength = view.getUint16(offset + 2, false)
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) return null

    if (marker === 0xe1) {
      const payload = offset + 4
      const isExif =
        payload + 6 <= bytes.length &&
        bytes[payload] === 0x45 && // E
        bytes[payload + 1] === 0x78 && // x
        bytes[payload + 2] === 0x69 && // i
        bytes[payload + 3] === 0x66 && // f
        bytes[payload + 4] === 0x00 &&
        bytes[payload + 5] === 0x00

      if (isExif) {
        const tiff = payload + 6
        const orientation = readOrientationFromTiff(view, tiff)
        if (orientation !== null) return orientation
      }
    }

    offset += 2 + segmentLength
  }
  return null
}

function readOrientationFromTiff(view: DataView, tiffStart: number): Orientation | null {
  if (tiffStart + 8 > view.byteLength) return null

  const byteOrder = readUint16(view, tiffStart, false)
  let littleEndian: boolean
  if (byteOrder === 0x4949) littleEndian = true
  else if (byteOrder === 0x4d4d) littleEndian = false
  else return null

  const magic = readUint16(view, tiffStart + 2, littleEndian)
  if (magic !== 42) return null

  const ifdOffset = readUint32(view, tiffStart + 4, littleEndian)
  const ifd = tiffStart + ifdOffset
  if (ifd + 2 > view.byteLength) return null

  const entries = readUint16(view, ifd, littleEndian)
  for (let index = 0; index < entries; index += 1) {
    const entry = ifd + 2 + index * 12
    if (entry + 12 > view.byteLength) return null
    const tag = readUint16(view, entry, littleEndian)
    if (tag !== ORIENTATION_TAG) continue
    const type = readUint16(view, entry + 2, littleEndian)
    if (type !== 3) return null // SHORT
    const value = readUint16(view, entry + 8, littleEndian)
    return normalizeOrientation(value)
  }
  return null
}

export function normalizeOrientation(value: number): Orientation | null {
  if (Number.isInteger(value) && value >= 1 && value <= 8) return value as Orientation
  return null
}

/**
 * Maps an EXIF orientation to the canvas transform needed to display it upright.
 * Values 5–8 swap axes, so consumers must also swap width/height afterwards.
 */
export function orientationTransform(orientation: Orientation): OrientationTransform {
  switch (orientation) {
    case 2:
      return { rotate: 0, flipX: true, flipY: false }
    case 3:
      return { rotate: 180, flipX: false, flipY: false }
    case 4:
      return { rotate: 0, flipX: false, flipY: true }
    case 5:
      return { rotate: 90, flipX: true, flipY: false }
    case 6:
      return { rotate: 90, flipX: false, flipY: false }
    case 7:
      return { rotate: 270, flipX: true, flipY: false }
    case 8:
      return { rotate: 270, flipX: false, flipY: false }
    case 1:
    default:
      return { rotate: 0, flipX: false, flipY: false }
  }
}

/** True when width and height swap after applying the orientation. */
export function swapsAxes(orientation: Orientation): boolean {
  return orientation >= 5 && orientation <= 8
}

/**
 * Builds the 6-byte EXIF orientation payload used by tests and by the fixture
 * generator. Kept in the module so the reader and writer cannot drift apart.
 */
export function buildJpegWithOrientation(
  orientation: Orientation,
  body: Uint8Array = new Uint8Array([0xff, 0xd9]),
): Uint8Array {
  const exifHeader = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00] // "Exif\0\0"

  // TIFF header (8) + IFD entry count (2) + one entry (12) + next IFD (4) = 26.
  const tiff = new Uint8Array(26)
  tiff.set([0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08], 0) // big endian, magic 42, IFD0 at 8
  tiff.set([0x00, 0x01], 8) // one entry
  tiff.set([0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01], 10) // tag 0x0112, SHORT, count 1
  tiff.set([0x00, 0x00, 0x00, 0x00], 18) // value field (SHORT stored in the first two bytes)
  tiff[19] = orientation

  const payloadLength = exifHeader.length + tiff.length // 32
  const segment = new Uint8Array(4 + payloadLength)
  segment[0] = 0xff
  segment[1] = 0xe1
  segment[2] = ((payloadLength + 2) >> 8) & 0xff
  segment[3] = (payloadLength + 2) & 0xff
  segment.set(exifHeader, 4)
  segment.set(tiff, 4 + exifHeader.length)

  const output = new Uint8Array(2 + segment.length + body.length)
  output[0] = 0xff
  output[1] = 0xd8
  output.set(segment, 2)
  output.set(body, 2 + segment.length)
  return output
}
