/**
 * Tool-local i18n namespace (`collage.*`), merged into the shared instance at
 * import time. Keeping it out of the 177 KB `plugins/i18n.ts` prevents that file
 * from growing without bound as more sub-tools are added (D-17 / §15).
 *
 * Translation status: en and zh are complete. The remaining six locales are
 * tracked by K-38 / B-14 and currently fall back to English.
 */

import i18n from '@/plugins/i18n'

export type CollageLocale = 'en' | 'zh'

export const collageMessages: Record<CollageLocale, Record<string, unknown>> = {
  en: {
    collage: {
      title: 'Batch Image Collage Maker',
      subtitle: 'Combine many pictures into one social-media-ready image, entirely in your browser.',
      automation: {
        open: 'AI automation',
        title: 'Page API',
        note: 'Automation tools drive this page; they never bypass the file picker.',
        capabilities: 'Capabilities',
        methods: 'Methods',
        playwright: 'Playwright example',
        copy: 'Copy contract',
        copied: 'Copied',
      },
      layouts: {
        freeGrid: 'Free grid',
        ladder123: '1-2-3 ladder',
        nineGrid: 'Nine grid',
        horizontalStrip: 'Horizontal strip',
        verticalStrip: 'Vertical strip',
        masonry: 'Masonry',
        centerFocus: 'Center focus',
        radialRings: 'Concentric rings',
        spiral: 'Spiral',
        randomScatter: 'Random scatter',
        shapeStar: 'Star',
        shapeHeart: 'Heart',
        shapeCircle: 'Circle',
        shapeSquare: 'Square',
        shapeTriangle: 'Triangle',
      },
      input: {
        title: '1. Add images',
        pickFiles: 'Choose images',
        pickFolder: 'Choose a folder',
        accepted: '{count} images ready',
        skipped: '{count} files skipped',
        empty: 'No images yet — drag a folder or pick files above.',
        firstFrame: 'Animated files use their first frame.',
        downgraded: 'Large images are downscaled to the output size.',
      },
      layout: {
        title: '2. Layout',
        count: '{count} images',
      },
      output: {
        title: '3. Output',
        preset: 'Platform size',
        custom: 'Custom size',
        width: 'Width',
        height: 'Height',
        background: 'Background',
        none: 'Transparent',
        gap: 'Gap',
        padding: 'Padding',
        radius: 'Corner radius',
        allowDuplicate: 'Allow the same image more than once',
        format: 'Format',
        count: 'Number of images',
      },
      action: {
        generate: 'Generate',
        cancel: 'Cancel',
        download: 'Download',
        downloadAll: 'Download ZIP',
        reset: 'Reset',
      },
      status: {
        idle: 'Ready',
        queued: 'Queued',
        validating: 'Checking settings',
        preparing: 'Preparing images',
        rendering: 'Rendering',
        encoding: 'Encoding',
        writing: 'Saving',
        succeeded: 'Done',
        failed: 'Failed',
        cancelled: 'Cancelled',
      },
      limits: {
        note: 'Limit: up to 4096 px per side and {pixels} megapixels per image.',
      },
      error: {
        title: 'Something went wrong',
        code: 'Error code',
        retry: 'Try again',
      },
    },
  },
  zh: {
    collage: {
      title: '批量图片拼接器',
      subtitle: '把多张图片拼成一张适合社交平台发布的图，全程在浏览器本地完成。',
      layouts: {
        freeGrid: '自由网格',
        ladder123: '1-2-3 分层',
        nineGrid: '九宫格',
        horizontalStrip: '横向长条',
        verticalStrip: '纵向长条',
        masonry: '瀑布流',
        centerFocus: '中心聚焦',
        radialRings: '同心环',
        spiral: '螺旋',
        randomScatter: '随机散点',
        shapeStar: '星形',
        shapeHeart: '心形',
        shapeCircle: '圆形',
        shapeSquare: '方形',
        shapeTriangle: '三角形',
      },
      automation: {
        open: 'AI 自动化',
        title: '页面接口',
        note: '自动化工具通过本页面接口操作，不会绕过文件选择器。',
        capabilities: '能力清单',
        methods: '方法列表',
        playwright: 'Playwright 示例',
        copy: '复制接口说明',
        copied: '已复制',
      },
      input: {
        title: '1. 添加图片',
        pickFiles: '选择图片',
        pickFolder: '选择文件夹',
        accepted: '已就绪 {count} 张',
        skipped: '已跳过 {count} 个文件',
        empty: '还没有图片——拖入文件夹或在上方选择文件。',
        firstFrame: '动图将使用第一帧。',
        downgraded: '过大的图片会按输出尺寸降采样。',
      },
      layout: {
        title: '2. 布局',
        count: '{count} 张',
      },
      output: {
        title: '3. 输出',
        preset: '平台尺寸',
        custom: '自定义尺寸',
        width: '宽度',
        height: '高度',
        background: '背景',
        none: '透明',
        gap: '间距',
        padding: '边距',
        radius: '圆角',
        allowDuplicate: '允许同一张图片重复出现',
        format: '格式',
        count: '生成数量',
      },
      action: {
        generate: '开始生成',
        cancel: '取消',
        download: '下载',
        downloadAll: '下载 ZIP',
        reset: '重置',
      },
      status: {
        idle: '就绪',
        queued: '排队中',
        validating: '检查设置',
        preparing: '准备图片',
        rendering: '渲染中',
        encoding: '编码中',
        writing: '保存中',
        succeeded: '完成',
        failed: '失败',
        cancelled: '已取消',
      },
      limits: {
        note: '上限：单边 4096 px，单张 {pixels} 百万像素。',
      },
      error: {
        title: '出错了',
        code: '错误码',
        retry: '重试',
      },
    },
  },
}

let merged = false

/** Idempotent: safe to import from several entry points. */
export function mergeCollageMessages(): void {
  if (merged) return
  merged = true
  for (const [locale, messages] of Object.entries(collageMessages)) {
    i18n.global.mergeLocaleMessage(locale, messages)
  }
}

mergeCollageMessages()

export default collageMessages
