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

/**
 * What the image is for, expressed as a small closed set so the label can be
 * translated. The free-text `purpose` stays for documentation and automation, but the
 * UI renders `format` through i18n.
 */
export type PresetFormat =
  | 'feed-post'
  | 'story'
  | 'landscape'
  | 'portrait'
  | 'square'
  | 'thumbnail'
  | 'cover'
  | 'channel-art'
  | 'header'
  | 'banner'
  | 'icon'
  | 'screenshot'
  | 'product'
  | 'playlist'
  | 'album'
export type PresetSpecification = 'official' | 'recommended' | 'compatibility'
export type PresetStatus = 'active' | 'review' | 'deprecated'

export interface PlatformPreset {
  id: string
  platform: string
  category: PresetCategory
  purpose: string
  /** Translatable purpose; see `PresetFormat`. */
  format: PresetFormat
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

const VERIFIED_AT = '2026-12-06'

export const PLATFORM_PRESETS: PlatformPreset[] = [
  // ---------------------------------------------------------------- social
  {
    id: 'ig-feed',
    platform: 'Instagram',
    category: 'social',
    purpose: '竖版动态/广告图',
    format: 'feed-post',
    width: 1080,
    height: 1350,
    aspectRatio: '4:5',
    specification: 'recommended',
    sourceUrl: 'https://www.facebook.com/business/ads-guide/update/image/instagram-feed',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '2026 年 4:5 推荐尺寸；1440x1800 见 ig-feed-hires',
  },
  {
    id: 'ig-story',
    platform: 'Instagram',
    category: 'social',
    purpose: 'Story / Reels 全屏图',
    format: 'story',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    specification: 'recommended',
    sourceUrl: 'https://www.facebook.com/business/ads-guide/update/image/instagram-story',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: 'Story/Reels 9:16 画布；广告位允许更大的 1440x2560',
  },
  {
    id: 'fb-feed',
    platform: 'Facebook',
    category: 'social',
    purpose: '动态图片/广告图',
    format: 'feed-post',
    width: 1080,
    height: 1350,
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
    format: 'landscape',
    width: 1200,
    height: 628,
    aspectRatio: '1.91:1',
    specification: 'official',
    sourceUrl:
      'https://business.linkedin.com/advertise/ads/sponsored-content/single-image-ads/specs.html',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: 'LinkedIn 帮助页：横向 1200x628，最小 640x360',
  },
  {
    id: 'linkedin-square',
    platform: 'LinkedIn',
    category: 'social',
    purpose: '方形单图',
    format: 'square',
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
    format: 'portrait',
    width: 1080,
    height: 1350,
    aspectRatio: '4:5',
    specification: 'recommended',
    sourceUrl:
      'https://business.linkedin.com/advertise/ads/sponsored-content/single-image-ads/specs.html',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '信息流支持 4:5，但官方广告规格只列出 1.91:1 与 1:1',
  },
  {
    id: 'youtube-thumbnail',
    platform: 'YouTube',
    category: 'social',
    purpose: '标准视频缩略图',
    format: 'thumbnail',
    width: 1280,
    height: 720,
    aspectRatio: '16:9',
    specification: 'official',
    sourceUrl: 'https://support.google.com/youtube/answer/72431?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '官方要求 16:9、宽 >= 640、文件 < 2 MB；4K 画布对缩略图没有意义',
  },
  {
    id: 'youtube-shorts',
    platform: 'YouTube Shorts',
    category: 'social',
    purpose: 'Shorts 缩略图',
    format: 'story',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    specification: 'recommended',
    sourceUrl: 'https://support.google.com/youtube/answer/72431?hl=en',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '部分第三方指南给出 2160x3840；这里采用视频本身的 9:16 画布',
  },
  {
    id: 'youtube-podcast',
    platform: 'YouTube',
    category: 'social',
    purpose: '播客列表封面',
    format: 'cover',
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
    format: 'story',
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
    format: 'portrait',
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
    format: 'landscape',
    width: 1600,
    height: 900,
    aspectRatio: '16:9',
    specification: 'recommended',
    sourceUrl: 'https://docs.x.com/x-api/media/introduction.md',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '16:9 清晰版；1200x675 为同一比例的标准文件',
  },
  {
    id: 'wechat-post',
    platform: '微信',
    category: 'social',
    purpose: '内容配图兼容画布',
    format: 'portrait',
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
    format: 'portrait',
    width: 1080,
    height: 1440,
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
    format: 'portrait',
    width: 1080,
    height: 1440,
    aspectRatio: '3:4',
    specification: 'recommended',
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
    format: 'screenshot',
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
    format: 'screenshot',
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
    format: 'screenshot',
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
    format: 'icon',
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
    format: 'icon',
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
    format: 'banner',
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
    format: 'screenshot',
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
    format: 'screenshot',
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
    format: 'screenshot',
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
    format: 'banner',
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
    format: 'banner',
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
    format: 'icon',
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
    format: 'screenshot',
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
    format: 'banner',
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
    format: 'icon',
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
    format: 'product',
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
    format: 'product',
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
    format: 'landscape',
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
    format: 'product',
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
    format: 'product',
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
    format: 'product',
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
    format: 'banner',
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
    format: 'product',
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
    format: 'banner',
    width: 750,
    aspectRatio: '变高',
    specification: 'compatibility',
    sourceUrl: 'https://pro.jd.com/mall/active/4JYzprQ4zPBmFSjBKPc1J9uvsg2n/index.html',
    verifiedAt: VERIFIED_AT,
    status: 'review',
    notes: '高度由内容决定；本工具不提供该预设，仅保留记录。',
  },

  // ------------------------------------------------- 2026 additions (social)
  {
    id: 'ig-feed-hires',
    platform: 'Instagram',
    category: 'social',
    purpose: '竖版动态高清母版',
    format: 'feed-post',
    width: 1440,
    height: 1800,
    aspectRatio: '4:5',
    specification: 'compatibility',
    sourceUrl: 'https://www.facebook.com/business/ads-guide',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '同一 4:5 比例的高清导出，便于二次裁切',
  },
  {
    id: 'ig-story-hires',
    platform: 'Instagram',
    category: 'social',
    purpose: 'Story/Reels 高清母版',
    format: 'story',
    width: 1440,
    height: 2560,
    aspectRatio: '9:16',
    specification: 'compatibility',
    sourceUrl: 'https://www.facebook.com/business/ads-guide',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '广告位允许的上限尺寸',
  },
  {
    id: 'threads-square',
    platform: 'Threads',
    category: 'social',
    purpose: '方形动态图',
    format: 'square',
    width: 1080,
    height: 1080,
    aspectRatio: '1:1',
    specification: 'recommended',
    sourceUrl: 'https://sproutsocial.com/insights/social-media-image-sizes-guide/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '平台未公布固定画布，取 1:1 安全尺寸',
  },
  {
    id: 'threads-portrait',
    platform: 'Threads',
    category: 'social',
    purpose: '竖版动态图',
    format: 'portrait',
    width: 1080,
    height: 1350,
    aspectRatio: '4:5',
    specification: 'compatibility',
    sourceUrl: 'https://sproutsocial.com/insights/social-media-image-sizes-guide/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'bluesky-landscape',
    platform: 'Bluesky',
    category: 'social',
    purpose: '横版配图（卡片比例）',
    format: 'landscape',
    width: 1200,
    height: 630,
    aspectRatio: '1.91:1',
    specification: 'recommended',
    sourceUrl: 'https://recurpost.com/bluesky-scheduler/bluesky-post-size/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '单张图片上限 2 MB；横版按卡片比例导出最稳',
  },
  {
    id: 'bluesky-portrait',
    platform: 'Bluesky',
    category: 'social',
    purpose: '竖版配图',
    format: 'portrait',
    width: 1080,
    height: 1350,
    aspectRatio: '4:5',
    specification: 'compatibility',
    sourceUrl: 'https://recurpost.com/bluesky-scheduler/bluesky-post-size/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'snapchat-ad',
    platform: 'Snapchat',
    category: 'social',
    purpose: '全屏广告图',
    format: 'story',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    specification: 'official',
    sourceUrl: 'https://forbusiness.snapchat.com/advertising/ad-formats',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: 'Sponsored Snap 素材为 720x1280，全屏画布为 1080x1920',
  },
  {
    id: 'spotify-playlist',
    platform: 'Spotify',
    category: 'social',
    purpose: '歌单封面',
    format: 'playlist',
    width: 640,
    height: 640,
    aspectRatio: '1:1',
    specification: 'official',
    sourceUrl: 'https://support.spotify.com/us/artists/article/creating-a-playlist/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '最小 300x300，建议 640x640，单文件 <= 4 MB',
  },
  {
    id: 'spotify-album',
    platform: 'Spotify',
    category: 'social',
    purpose: '专辑/单曲封面母版',
    format: 'album',
    width: 3000,
    height: 3000,
    aspectRatio: '1:1',
    specification: 'recommended',
    sourceUrl: 'https://support.spotify.com/us/artists/article/creating-a-playlist/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '发行方通常要求 3000x3000 母版',
  },
  {
    id: 'twitch-offline',
    platform: 'Twitch',
    category: 'social',
    purpose: '离线横幅',
    format: 'banner',
    width: 1920,
    height: 1080,
    aspectRatio: '16:9',
    specification: 'recommended',
    sourceUrl: 'https://help.twitch.tv/s/article/player-panels?language=en_US',
    verifiedAt: VERIFIED_AT,
    status: 'review',
    notes: '帮助页未给固定像素，取 16:9 常用尺寸',
  },
  {
    id: 'discord-embed',
    platform: 'Discord',
    category: 'social',
    purpose: '链接预览图',
    format: 'landscape',
    width: 1200,
    height: 630,
    aspectRatio: '1.91:1',
    specification: 'compatibility',
    sourceUrl: 'https://support.discord.com/hc/en-us/articles/206346498',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'douyin-vertical',
    platform: '抖音',
    category: 'social',
    purpose: '竖版作品/封面',
    format: 'story',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    specification: 'recommended',
    sourceUrl: 'https://open.douyin.com/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },
  {
    id: 'bilibili-cover',
    platform: '哔哩哔哩',
    category: 'social',
    purpose: '视频封面',
    format: 'cover',
    width: 1146,
    height: 717,
    aspectRatio: '16:10',
    specification: 'recommended',
    sourceUrl: 'https://member.bilibili.com/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '上传后按 16:10 展示，避免关键内容贴边',
  },
  {
    id: 'wechat-cover',
    platform: '微信',
    category: 'social',
    purpose: '公众号头条封面',
    format: 'header',
    width: 900,
    height: 383,
    aspectRatio: '2.35:1',
    specification: 'compatibility',
    sourceUrl: 'https://mp.weixin.qq.com/',
    verifiedAt: VERIFIED_AT,
    status: 'review',
    notes: '公众号后台未公开固定像素，按 2.35:1 常用尺寸导出后核对预览',
  },
  {
    id: 'wechat-moments',
    platform: '微信',
    category: 'social',
    purpose: '朋友圈方图',
    format: 'square',
    width: 1080,
    height: 1080,
    aspectRatio: '1:1',
    specification: 'compatibility',
    sourceUrl: 'https://mp.weixin.qq.com/',
    verifiedAt: VERIFIED_AT,
    status: 'active',
  },

  // ------------------------------------------------- 2026-12 additions (headers)
  {
    id: 'x-header',
    platform: 'X',
    category: 'social',
    purpose: '个人主页头部图',
    format: 'header',
    width: 1500,
    height: 500,
    aspectRatio: '3:1',
    specification: 'official',
    sourceUrl: 'https://help.x.com/en/managing-your-account/how-to-customize-your-profile',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '3:1，JPG/PNG/GIF；关键内容避开边缘',
  },
  {
    id: 'youtube-banner',
    platform: 'YouTube',
    category: 'social',
    purpose: '频道横幅',
    format: 'channel-art',
    width: 2560,
    height: 1440,
    aspectRatio: '16:9',
    specification: 'official',
    sourceUrl: 'https://support.google.com/youtube/answer/2972003',
    verifiedAt: VERIFIED_AT,
    status: 'active',
    notes: '最小上传 2048x1152；文字安全区 1235x338（最小画布）/ 1546x423（标准）',
  },
  {
    id: 'kuaishou-cover',
    platform: '快手',
    category: 'social',
    purpose: '竖版作品封面',
    format: 'story',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    specification: 'compatibility',
    sourceUrl: 'https://cp.kuaishou.com/',
    verifiedAt: VERIFIED_AT,
    status: 'review',
    notes: '官方未公开固定像素；9:16 为通行画布，上传后请核对裁切',
  },
  {
    id: 'zhihu-cover',
    platform: '知乎',
    category: 'social',
    purpose: '文章封面',
    format: 'cover',
    width: 690,
    height: 280,
    aspectRatio: '约 2.46:1',
    specification: 'compatibility',
    sourceUrl: 'https://www.zhihu.com/',
    verifiedAt: VERIFIED_AT,
    status: 'review',
    notes: '列表卡片按 690x280 采集；手机预览会被裁为 408x280，重要内容居中',
  },

]

/**
 * First 20 presets shipped in P0 (plan §1.4): all social sizes plus the five
 * developer sizes most people need for store listings.
 */
/**
 * Presets the picker shows: every active social size plus the store sizes most people
 * need. Derived from the data so a new platform cannot be added but silently hidden.
 */
export const FEATURED_DEVELOPER_IDS: string[] = [
  'apple-iphone',
  'apple-ipad',
  'apple-mac',
  'apple-icon',
  'play-icon',
  'play-feature',
  'play-phone-portrait',
  'play-phone-landscape',
  'chrome-screenshot',
  'chrome-small-promo',
  'chrome-marquee',
  'chrome-icon',
  'ms-desktop',
  'ms-hero',
  'ms-icon',
]

export const P0_PRESET_IDS: string[] = [
  ...PLATFORM_PRESETS.filter((preset) => preset.category === 'social' && preset.status !== 'deprecated').map(
    (preset) => preset.id,
  ),
  ...FEATURED_DEVELOPER_IDS,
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
