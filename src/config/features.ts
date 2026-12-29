/**
 * Build-time feature flags (B-16).
 *
 * A Cloudflare Pages build with `VITE_COLLAGE_ENABLED=false` produces a site with
 * the tool route unregistered, which is a rollback path that does not require
 * reverting a commit.
 */

export interface FeatureEnvironment {
  VITE_COLLAGE_ENABLED?: string
  VITE_DOCUMENT_PHOTO_ENABLED?: string
  VITE_SOCIAL_AVATAR_ENABLED?: string
  VITE_IMAGE_TOOLKIT_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B2_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B3_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B4_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B5_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B6_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B7_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B8_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B9_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B10_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B11_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B12_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B13_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B14_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B15_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B16_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B17_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B18_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B19_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B20_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B21_ENABLED?: string
}

function flagEnabled(value: string | undefined): boolean {
  if (value === undefined || value === '') return true
  const normalized = String(value).trim().toLowerCase()
  if (normalized === 'false' || normalized === '0' || normalized === 'off') return false
  return true
}

/** Enabled unless explicitly disabled; an unknown value keeps the default. */
export function isCollageEnabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_COLLAGE_ENABLED)
}

/** Rollback switch for the document photo resizer (same semantics as collage). */
export function isDocumentPhotoEnabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_DOCUMENT_PHOTO_ENABLED)
}

/** Rollback switch for the social avatar maker. */
export function isSocialAvatarEnabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_SOCIAL_AVATAR_ENABLED)
}

/** Rollback switch for the B1 image-toolkit pages (EXIF cleaner, border trimmer, image diff). */
export function isImageToolkitEnabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_ENABLED)
}

/** Rollback switch for the B2 image-toolkit pages (size report, nine-grid slicer, colour-blind sim). */
export function isImageToolkitB2Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B2_ENABLED)
}

/** Rollback switch for the B3 image-toolkit pages (region mosaic, palette CSS, BlurHash). */
export function isImageToolkitB3Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B3_ENABLED)
}

/** Rollback switch for the B4 image-toolkit pages (ICC viewer, colour replace, animation frames). */
export function isImageToolkitB4Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B4_ENABLED)
}

/** Rollback switch for the B5 image-toolkit pages (EXIF thumbnail, histogram, watermark). */
export function isImageToolkitB5Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B5_ENABLED)
}

/** Rollback switch for the B6 image-toolkit pages (metadata compare, unsharp mask, chroma key). */
export function isImageToolkitB6Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B6_ENABLED)
}

/** Rollback switch for the B7 image-toolkit pages (EXIF rename, long image slicer, RGB split). */
export function isImageToolkitB7Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B7_ENABLED)
}

/** Rollback switch for the B8 image-toolkit pages (magic-byte detect, flatten background, pixel nearest). */
export function isImageToolkitB8Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B8_ENABLED)
}

/** Rollback switch for the B9 image-toolkit pages (circle crop, threshold, colour picker contrast). */
export function isImageToolkitB9Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B9_ENABLED)
}

/** Rollback switch for the B10 image-toolkit pages (EXIF copyright writer, batch flip, normal map). */
export function isImageToolkitB10Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B10_ENABLED)
}

/** Rollback switch for the B11 image-toolkit pages (add border, duotone gradient map, extract alpha mask). */
export function isImageToolkitB11Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B11_ENABLED)
}

/** Rollback switch for the B12 image-toolkit pages (reference color correction, PWA icon pack, blank/solid detector). */
export function isImageToolkitB12Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B12_ENABLED)
}

/** Rollback switch for the B13 image-toolkit pages (blend modes, sprite split, blur detector). */
export function isImageToolkitB13Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B13_ENABLED)
}

/** Rollback switch for the B14 image-toolkit pages (sprite packer, exposure detector, scale measure). */
export function isImageToolkitB14Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B14_ENABLED)
}

/** Rollback switch for the B15 image-toolkit pages (percent-crop, channel-merge). */
export function isImageToolkitB15Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B15_ENABLED)
}

/** Rollback switch for the B16 image-toolkit page (rotate-expand). */
export function isImageToolkitB16Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B16_ENABLED)
}

/** Rollback switch for the B17 image-toolkit page (mask-coverage). */
export function isImageToolkitB17Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B17_ENABLED)
}

/** Rollback switch for the B18 image-toolkit page (median-denoise). */
export function isImageToolkitB18Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B18_ENABLED)
}

/** Rollback switch for the B19 image-toolkit page (alpha-mask). */
export function isImageToolkitB19Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B19_ENABLED)
}

/** Rollback switch for the B20 image-toolkit page (histogram-equalize). */
export function isImageToolkitB20Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B20_ENABLED)
}

/** Rollback switch for the B21 image-toolkit page (emboss). */
export function isImageToolkitB21Enabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  return flagEnabled(env.VITE_IMAGE_TOOLKIT_B21_ENABLED)
}
