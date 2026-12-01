/**
 * Platform size presets (D-08 / E-05 / E-06 / E-09).
 *
 * Single source of truth for output sizes. The UI, the automation API and the
 * tests all read from here — never copy width/height constants into components.
 *
 * Each record must stay verifiable:
 * - `sourceUrl` points at the platform's own documentation;
 * - `verifiedAt` is the date the numbers were last checked;
 * - `specification` separates official specs from our compatibility guesses;
 * - `status: 'review'` marks sizes we have not confirmed recently.
 *
 * Source document: docs/PLATFORM_IMAGE_SIZES.md
 */

import { checkSize } from '../core/limits'

export type PresetCategory = 'social' | 'developer' | 'commerce'
export type PresetSpecification = 'official' | 'recommended' | 'compatibility'
export type PresetStatus = 'active' | 'review' | 'deprecated'

export interface PlatformPreset {
  id: string
  platform: string
  category: PresetCategory
  purpose: string
  /** Output width in pixels. */
  width: number
  /** Output height in pixels; undefined for "width fixed, height flexible" cases. */
  height?: number
  /** Human readable ratio, e.g. "4:5" or "约 1.91:1". */
  aspectRatio: string
  specification: PresetSpecification
  sourceUrl: string
  /** ISO date (YYYY-MM-DD). */
  verifiedAt: string
  status: PresetStatus
  notes?: string
}

const VERIFIED_AT = '2026-11-30'

export const PLATFORM_PRESETS: PlatformPreset[] = [
  // ---------------------------------------------------------------- social
  {
    id: 'ig-feed',
    platform: 'Instagram',
    category: 'social',
    purpose: '竖版动态/广告图',
    width: 1440,
    height: 1800,
    aspectRatio: '4:5',
    specification: 'recommended',
    sourceUrl: 'https://www.facebook.com/business/ads-guide/update/image/instagram-feed',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'ig-story',
    platform: 'Instagram',
    category: 'social',
    purpose: 'Story / Reels 全屏图',
    width: 1440,
    height: 2560,
    aspectRatio: '9:16',
    specification: 'recommended',
    sourceUrl: 'https://www.facebook.com/business/ads-guide/update/image/instagram-story',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'fb-feed',
    platform: 'Facebook',
    category: 'social',
    purpose: '动态图片/广告图',
    width: 1440,
    height: 1800,
    aspectRatio: '4:5',
    specification: 'recommended',
    sourceUrl: 'https://www.facebook.com/business/ads-guide/update/image/facebook-feed',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'linkedin-landscape',
    platform: 'LinkedIn',
    category: 'social',
    purpose: '横版单图',
    width: 1200,
    height: 628,
    aspectRatio: '1.91:1',
    specification: 'recommended',
    sourceUrl:
      'https://business.linkedin.com/advertise/ads/sponsored-content/single-image-ads/specs.html',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'linkedin-square',
    platform: 'LinkedIn',
    category: 'social',
    purpose: '方形单图',
    width: 1200,
    height: 1200,
    aspectRatio: '1:1',
    specification: 'recommended',
    sourceUrl:
      'https://business.linkedin.com/advertise/ads/sponsored-content/single-image-ads/specs.html',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'linkedin-portrait',
    platform: 'LinkedIn',
    category: 'social',
    purpose: '竖版移动端图片',
    width: 720,
    height: 900,
    aspectRatio: '4:5',
    specification: 'recommended',
    sourceUrl:
      'https://business.linkedin.com/advertise/ads/sponsored-content/single-image-ads/specs.html',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'youtube-thumbnail',
    platform: 'YouTube',
    category: 'social',
    purpose: '标准视频缩略图',
    width: 3840,
    height: 2160,
    aspectRatio: '16:9',
    specification: 'recommended',
    sourceUrl: 'https://support.google.com/youtube/answer/72431?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'youtube-shorts',
    platform: 'YouTube Shorts',
    category: 'social',
    purpose: 'Shorts 缩略图',
    width: 2160,
    height: 3840,
    aspectRatio: '9:16',
    specification: 'recommended',
    sourceUrl: 'https://support.google.com/youtube/answer/72431?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'youtube-podcast',
    platform: 'YouTube',
    category: 'social',
    purpose: '播客列表封面',
    width: 3000,
    height: 3000,
    aspectRatio: '1:1',
    specification: 'compatibility',
    sourceUrl: 'https://support.google.com/youtube/answer/72431?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '9 Mpx，仍在 4096 上限内，但已接近产品像素天花板。',
  },
  {
    id: 'tiktok-vertical',
    platform: 'TikTok',
    category: 'social',
    purpose: '竖版图片/封面兼容画布',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    specification: 'compatibility',
    sourceUrl: 'https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'pinterest-pin',
    platform: 'Pinterest',
    category: 'social',
    purpose: '标准 Pin',
    width: 1000,
    height: 1500,
    aspectRatio: '2:3',
    specification: 'recommended',
    sourceUrl: 'https://business.pinterest.com/creative-best-practices/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'x-post',
    platform: 'X',
    category: 'social',
    purpose: '原生图片兼容画布',
    width: 1600,
    height: 900,
    aspectRatio: '16:9',
    specification: 'compatibility',
    sourceUrl: 'https://docs.x.com/x-api/media/introduction.md',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'wechat-post',
    platform: '微信',
    category: 'social',
    purpose: '内容配图兼容画布',
    width: 1080,
    height: 1440,
    aspectRatio: '3:4',
    specification: 'compatibility',
    sourceUrl: 'https://developers.weixin.qq.com/doc/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'weibo-post',
    platform: '微博',
    category: 'social',
    purpose: '图片动态兼容画布',
    width: 1080,
    height: 1080,
    aspectRatio: '1:1',
    specification: 'compatibility',
    sourceUrl: 'https://open.weibo.com/wiki/2/statuses/upload',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'red-post',
    platform: '小红书',
    category: 'social',
    purpose: '图文笔记封面',
    width: 1080,
    height: 1440,
    aspectRatio: '3:4',
    specification: 'compatibility',
    sourceUrl: 'https://creator.xiaohongshu.com/creator-notes',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },

  // ------------------------------------------------------------- developer
  {
    id: 'apple-iphone',
    platform: 'Apple App Store',
    category: 'developer',
    purpose: 'iPhone 截图',
    width: 1206,
    height: 2622,
    aspectRatio: '约 9:19.5',
    specification: 'official',
    sourceUrl:
      'https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'apple-ipad',
    platform: 'Apple App Store',
    category: 'developer',
    purpose: 'iPad 13 英寸截图',
    width: 2064,
    height: 2752,
    aspectRatio: '3:4',
    specification: 'official',
    sourceUrl:
      'https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'apple-mac',
    platform: 'Mac App Store',
    category: 'developer',
    purpose: 'Mac 截图',
    width: 2880,
    height: 1800,
    aspectRatio: '16:10',
    specification: 'official',
    sourceUrl:
      'https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'apple-icon',
    platform: 'Apple App Store',
    category: 'developer',
    purpose: '应用商店主图标',
    width: 1024,
    height: 1024,
    aspectRatio: '1:1',
    specification: 'official',
    sourceUrl: 'https://developer.apple.com/design/human-interface-guidelines/app-icons.md',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'play-icon',
    platform: 'Google Play',
    category: 'developer',
    purpose: '应用图标',
    width: 512,
    height: 512,
    aspectRatio: '1:1',
    specification: 'official',
    sourceUrl: 'https://support.google.com/googleplay/android-developer/answer/9866151?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'play-feature',
    platform: 'Google Play',
    category: 'developer',
    purpose: 'Feature Graphic',
    width: 1024,
    height: 500,
    aspectRatio: '约 2.05:1',
    specification: 'official',
    sourceUrl: 'https://support.google.com/googleplay/android-developer/answer/9866151?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'play-phone-portrait',
    platform: 'Google Play',
    category: 'developer',
    purpose: '竖版手机截图',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    specification: 'recommended',
    sourceUrl: 'https://support.google.com/googleplay/android-developer/answer/9866151?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'play-phone-landscape',
    platform: 'Google Play',
    category: 'developer',
    purpose: '横版手机截图',
    width: 1920,
    height: 1080,
    aspectRatio: '16:9',
    specification: 'recommended',
    sourceUrl: 'https://support.google.com/googleplay/android-developer/answer/9866151?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'chrome-screenshot',
    platform: 'Chrome Web Store',
    category: 'developer',
    purpose: '商店截图',
    width: 1280,
    height: 800,
    aspectRatio: '8:5',
    specification: 'official',
    sourceUrl: 'https://developer.chrome.com/docs/webstore/images',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'chrome-small-promo',
    platform: 'Chrome Web Store',
    category: 'developer',
    purpose: '小型推广图',
    width: 440,
    height: 280,
    aspectRatio: '11:7',
    specification: 'official',
    sourceUrl: 'https://developer.chrome.com/docs/webstore/images',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'chrome-marquee',
    platform: 'Chrome Web Store',
    category: 'developer',
    purpose: 'Marquee 推广图',
    width: 1400,
    height: 560,
    aspectRatio: '5:2',
    specification: 'official',
    sourceUrl: 'https://developer.chrome.com/docs/webstore/images',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'chrome-icon',
    platform: 'Chrome Web Store',
    category: 'developer',
    purpose: '扩展图标',
    width: 128,
    height: 128,
    aspectRatio: '1:1',
    specification: 'official',
    sourceUrl: 'https://developer.chrome.com/docs/webstore/images',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'ms-desktop',
    platform: 'Microsoft Store',
    category: 'developer',
    purpose: '桌面截图',
    width: 1920,
    height: 1080,
    aspectRatio: '16:9',
    specification: 'official',
    sourceUrl:
      'https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'ms-hero',
    platform: 'Microsoft Store',
    category: 'developer',
    purpose: 'Super Hero 图',
    width: 1920,
    height: 1080,
    aspectRatio: '16:9',
    specification: 'official',
    sourceUrl:
      'https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'ms-icon',
    platform: 'Microsoft Store',
    category: 'developer',
    purpose: '应用图标',
    width: 300,
    height: 300,
    aspectRatio: '1:1',
    specification: 'recommended',
    sourceUrl:
      'https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },

  // -------------------------------------------------------------- commerce
  {
    id: 'amazon-main',
    platform: 'Amazon',
    category: 'commerce',
    purpose: '主图 / Zoom 图片',
    width: 1600,
    height: 1600,
    aspectRatio: '1:1',
    specification: 'compatibility',
    sourceUrl: 'https://sellercentral.amazon.com/help/hub/reference/external/G1881',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'shopify-product',
    platform: 'Shopify',
    category: 'commerce',
    purpose: '商品图母版',
    width: 2048,
    height: 2048,
    aspectRatio: '1:1',
    specification: 'recommended',
    sourceUrl:
      'https://help.shopify.com/en/manual/products/product-media/product-media-types',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'shopify-social',
    platform: 'Shopify',
    category: 'commerce',
    purpose: '社交分享图',
    width: 1200,
    height: 628,
    aspectRatio: '约 1.91:1',
    specification: 'recommended',
    sourceUrl:
      'https://help.shopify.com/en/manual/online-store/images/showing-social-media-thumbnail-images.md',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'etsy-listing',
    platform: 'Etsy',
    category: 'commerce',
    purpose: '商品列表图',
    width: 2000,
    height: 2000,
    aspectRatio: '1:1',
    specification: 'recommended',
    sourceUrl:
      'https://help.etsy.com/hc/en-us/articles/115015663347-Requirements-and-Best-Practices-for-Images-in-Your-Etsy-Shop',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'ebay-listing',
    platform: 'eBay',
    category: 'commerce',
    purpose: '主商品图',
    width: 1600,
    height: 1600,
    aspectRatio: '1:1',
    specification: 'recommended',
    sourceUrl: 'https://www.ebay.com/sellercenter/listings/photo-tips',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'taobao-main',
    platform: '淘宝/天猫',
    category: 'commerce',
    purpose: '主图',
    width: 800,
    height: 800,
    aspectRatio: '1:1',
    specification: 'compatibility',
    sourceUrl: 'https://helpcenter.taobao.com/servicehall/home',
    verifiedAt: VERIFIED_AT,
    status: 'review',
  },
  {
    id: 'taobao-detail',
    platform: '淘宝/天猫',
    category: 'commerce',
    purpose: '详情页切片宽度',
    width: 750,
    aspectRatio: '变高',
    specification: 'compatibility',
    sourceUrl: 'https://helpcenter.taobao.com/servicehall/home',
    verifiedAt: VERIFIED_AT,
    status: 'review',
    notes: '高度由内容决定；本工具不提供该预设，仅保留记录。',
  },
  {
    id: 'jd-main',
    platform: '京东',
    category: 'commerce',
    purpose: '主商品图',
    width: 800,
    height: 800,
    aspectRatio: '1:1',
    specification: 'compatibility',
    sourceUrl: 'https://pro.jd.com/mall/active/SLULn5voab5iB92t9ZLCDUCTBks/index.html',
    verifiedAt: VERIFIED_AT,
    status: 'review',
  },
  {
    id: 'jd-detail',
    platform: '京东',
    category: 'commerce',
    purpose: '详情页切片宽度',
    width: 750,
    aspectRatio: '变高',
    specification: 'compatibility',
    sourceUrl: 'https://pro.jd.com/mall/active/4JYzprQ4zPBmFSjBKPc1J9uvsg2n/index.html',
    verifiedAt: VERIFIED_AT,
    status: 'review',
    notes: '高度由内容决定；本工具不提供该预设，仅保留记录。',
  },
]

/**
 * First 20 presets shipped in P0 (plan §1.4): all social sizes plus the five
 * developer sizes most people need for store listings.
 */
export const P0_PRESET_IDS: string[] = [
  'ig-feed',
  'ig-story',
  'fb-feed',
  'linkedin-landscape',
  'linkedin-square',
  'linkedin-portrait',
  'youtube-thumbnail',
  'youtube-shorts',
  'youtube-podcast',
  'tiktok-vertical',
  'pinterest-pin',
  'x-post',
  'wechat-post',
  'weibo-post',
  'red-post',
  'apple-iphone',
  'apple-ipad',
  'apple-icon',
  'play-phone-portrait',
  'chrome-screenshot',
]

const BY_ID = new Map(PLATFORM_PRESETS.map((preset) => [preset.id, preset]))

export function getPreset(id: string): PlatformPreset | undefined {
  return BY_ID.get(id)
}

export interface ListPresetOptions {
  /** Defaults to every active preset (deprecated ones are never returned). */
  includeReview?: boolean
  p0Only?: boolean
  category?: PresetCategory
}

export function listPresets(options: ListPresetOptions = {}): PlatformPreset[] {
  const { includeReview = true, p0Only = false, category } = options
  return PLATFORM_PRESETS.filter((preset) => {
    if (preset.status === 'deprecated') return false
    if (!includeReview && preset.status === 'review') return false
    if (p0Only && !P0_PRESET_IDS.includes(preset.id)) return false
    if (category && preset.category !== category) return false
    return true
  })
}

export interface PresetSize {
  width: number
  height: number
}

/** Resolves a preset to concrete pixels; returns undefined for flexible heights. */
export function presetSize(id: string): PresetSize | undefined {
  const preset = getPreset(id)
  if (!preset || preset.height === undefined) return undefined
  return { width: preset.width, height: preset.height }
}

/** True when the preset fits inside the product hard limits. */
export function presetFitsLimits(id: string): boolean {
  const size = presetSize(id)
  return size ? checkSize(size).ok : false
}
