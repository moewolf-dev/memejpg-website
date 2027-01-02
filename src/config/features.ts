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
  VITE_IMAGE_TOOLKIT_B22_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B23_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B24_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B25_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B26_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B27_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B28_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B29_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B30_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B31_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B32_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B33_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B34_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B35_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B36_ENABLED?: string
  VITE_IMAGE_TOOLKIT_B37_ENABLED?: string
}

const flagEnabled = (value?: string): boolean => !value || !/^(?:false|0|off)$/i.test(String(value).trim())

const flag = (key: keyof FeatureEnvironment) =>
  (env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean => flagEnabled(env[key])

export const isCollageEnabled = flag('VITE_COLLAGE_ENABLED')
export const isDocumentPhotoEnabled = flag('VITE_DOCUMENT_PHOTO_ENABLED')
export const isSocialAvatarEnabled = flag('VITE_SOCIAL_AVATAR_ENABLED')
export const isImageToolkitEnabled = flag('VITE_IMAGE_TOOLKIT_ENABLED')
export const isImageToolkitB2Enabled = flag('VITE_IMAGE_TOOLKIT_B2_ENABLED')
export const isImageToolkitB3Enabled = flag('VITE_IMAGE_TOOLKIT_B3_ENABLED')
export const isImageToolkitB4Enabled = flag('VITE_IMAGE_TOOLKIT_B4_ENABLED')
export const isImageToolkitB5Enabled = flag('VITE_IMAGE_TOOLKIT_B5_ENABLED')
export const isImageToolkitB6Enabled = flag('VITE_IMAGE_TOOLKIT_B6_ENABLED')
export const isImageToolkitB7Enabled = flag('VITE_IMAGE_TOOLKIT_B7_ENABLED')
export const isImageToolkitB8Enabled = flag('VITE_IMAGE_TOOLKIT_B8_ENABLED')
export const isImageToolkitB9Enabled = flag('VITE_IMAGE_TOOLKIT_B9_ENABLED')
export const isImageToolkitB10Enabled = flag('VITE_IMAGE_TOOLKIT_B10_ENABLED')
export const isImageToolkitB11Enabled = flag('VITE_IMAGE_TOOLKIT_B11_ENABLED')
export const isImageToolkitB12Enabled = flag('VITE_IMAGE_TOOLKIT_B12_ENABLED')
export const isImageToolkitB13Enabled = flag('VITE_IMAGE_TOOLKIT_B13_ENABLED')
export const isImageToolkitB14Enabled = flag('VITE_IMAGE_TOOLKIT_B14_ENABLED')
export const isImageToolkitB15Enabled = flag('VITE_IMAGE_TOOLKIT_B15_ENABLED')
export const isImageToolkitB16Enabled = flag('VITE_IMAGE_TOOLKIT_B16_ENABLED')
export const isImageToolkitB17Enabled = flag('VITE_IMAGE_TOOLKIT_B17_ENABLED')
export const isImageToolkitB18Enabled = flag('VITE_IMAGE_TOOLKIT_B18_ENABLED')
export const isImageToolkitB19Enabled = flag('VITE_IMAGE_TOOLKIT_B19_ENABLED')
export const isImageToolkitB20Enabled = flag('VITE_IMAGE_TOOLKIT_B20_ENABLED')
export const isImageToolkitB21Enabled = flag('VITE_IMAGE_TOOLKIT_B21_ENABLED')
export const isImageToolkitB22Enabled = flag('VITE_IMAGE_TOOLKIT_B22_ENABLED')
export const isImageToolkitB23Enabled = flag('VITE_IMAGE_TOOLKIT_B23_ENABLED')
export const isImageToolkitB24Enabled = flag('VITE_IMAGE_TOOLKIT_B24_ENABLED')
export const isImageToolkitB25Enabled = flag('VITE_IMAGE_TOOLKIT_B25_ENABLED')
export const isImageToolkitB26Enabled = flag('VITE_IMAGE_TOOLKIT_B26_ENABLED')
export const isImageToolkitB27Enabled = flag('VITE_IMAGE_TOOLKIT_B27_ENABLED')
export const isImageToolkitB28Enabled = flag('VITE_IMAGE_TOOLKIT_B28_ENABLED')
export const isImageToolkitB29Enabled = flag('VITE_IMAGE_TOOLKIT_B29_ENABLED')
export const isImageToolkitB30Enabled = flag('VITE_IMAGE_TOOLKIT_B30_ENABLED')
export const isImageToolkitB31Enabled = flag('VITE_IMAGE_TOOLKIT_B31_ENABLED')
export const isImageToolkitB32Enabled = flag('VITE_IMAGE_TOOLKIT_B32_ENABLED')
export const isImageToolkitB33Enabled = flag('VITE_IMAGE_TOOLKIT_B33_ENABLED')
export const isImageToolkitB34Enabled = flag('VITE_IMAGE_TOOLKIT_B34_ENABLED')
export const isImageToolkitB35Enabled = flag('VITE_IMAGE_TOOLKIT_B35_ENABLED')
export const isImageToolkitB36Enabled = flag('VITE_IMAGE_TOOLKIT_B36_ENABLED')
export const isImageToolkitB37Enabled = flag('VITE_IMAGE_TOOLKIT_B37_ENABLED')
