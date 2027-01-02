import { useI18n } from 'vue-i18n'
import { watch } from 'vue'
import { useRoute } from 'vue-router'

import { alternateLinks, canonicalUrl } from './seo-utils'
import { htmlLangFor, isSupportedLocale } from '../config/locale'

interface SEOData {
  title: string
  description: string
  keywords: string
  ogTitle?: string
  ogDescription?: string
  ogImage?: string
  twitterTitle?: string
  twitterDescription?: string
  twitterImage?: string
}

const TOOL_SEO: Record<string, string> = {
  'exif-cleaner': 'remove exif, remove gps, metadata cleaner, EXIF 隐私清理',
  'trim-image-borders': 'trim border, autocrop, remove white border, 自动裁边',
  'image-diff': 'image diff, compare images, diff heatmap, 图片对比',
  'image-size-report': 'image size report, image dimensions csv, batch image size, 图片尺寸清单',
  'nine-grid-slice': 'nine grid slice, 3x3 image splitter, instagram grid, 九宫格切图',
  'colorblind-sim': 'color blindness simulator, deuteranopia, protanopia, tritanopia, 色觉模拟',
  'region-mosaic': 'redact image, mosaic privacy mask, hide image area, 图片打码',
  'palette-css': 'color palette from image, dominant colors css, css variables, 主色提取',
  blurhash: 'blurhash generator, image placeholder, blurhash encode, BlurHash 占位符',
  'icc-viewer': 'icc profile viewer, colour profile, jpeg icc, png icc, 色彩配置查看',
  'color-replace': 'replace color, color tolerance, recolor image, 指定颜色替换',
  'animation-frames': 'gif frame extractor, apng frames, animation to png, 动图逐帧导出',
  'extract-thumbnail': 'exif thumbnail extractor, embedded thumbnail, jpeg thumbnail, EXIF 缩略图提取',
  'histogram-view': 'histogram viewer, luminance histogram, exposure check, 直方图检查',
  watermark: 'add watermark, image watermark, text watermark, batch watermark, 批量加水印',
  'metadata-compare': 'metadata compare, exif comparison, image metadata diff, 元数据对比',
  'unsharp-mask': 'unsharp mask, sharpen image, usm radius amount threshold, USM 锐化',
  'chroma-key': 'chroma key, color key transparency, green screen removal, 手动色键透明化',
  'exif-rename': 'batch rename exif date, photo rename, DateTimeOriginal, EXIF 时间批量重命名',
  'long-image-slice': 'long screenshot slicer, split long image, tall image split, 长图等宽分片',
  'rgb-split': 'rgb channel split, grayscale channels, channel extractor, RGB 通道拆分',
  'magic-format-detect': 'magic bytes, file signature, image format detector, 文件签名识别',
  'flatten-background': 'flatten transparent png, solid background, composite alpha, 透明图合成背景',
  'pixel-nearest': 'nearest neighbor upscale, pixel art upscaler, integer scale, 像素画最近邻放大',
  'circle-crop': 'circle crop, rounded corners, transparent png crop, 圆形圆角裁切',
  threshold: 'black white threshold, otsu threshold, binary image, 黑白阈值化',
  'color-picker-contrast': 'color picker, wcag contrast checker, accessibility contrast, 取色器对比度',
  'exif-copyright': 'write exif artist, copyright exif, jpeg metadata writer, 写入作者版权 EXIF',
  'batch-flip': 'flip image, mirror image, batch flip, 批量翻转镜像',
  'normal-map': 'normal map generator, height to normal, tangent space normal, 法线贴图生成',
  'add-border': 'add border to image, image padding, transparent border, 添加边框留白',
  duotone: 'duotone gradient map, shadow highlight colors, duotone effect, 双色调渐变映射',
  'alpha-extract': 'extract alpha channel, alpha mask, transparency mask, 提取 Alpha 蒙版',
  'color-correct': 'reference color correction, white balance reference, neutral color cast, 参考色卡白平衡 色彩校正',
  'pwa-icons': 'pwa icons, maskable icon generator, manifest json, PWA 图标包 manifest',
  'blank-detect': 'blank image detector, solid color check, near blank tolerance, 纯色 空白图片检测',
  'blend-modes': 'blend modes, multiply screen overlay, two image compositing, 两图混合模式',
  'sprite-split': 'sprite sheet splitter, frame json, sprite frames zip, 精灵表 帧表拆分',
  'blur-detect': 'blur detector, laplacian variance, batch sharpness filter, 批量失焦筛选',
  'sprite-pack': 'sprite sheet packer, json atlas, sprite frames zip, 精灵表打包 帧表',
  'exposure-detect': 'overexposure detector, underexposure detection, highlight shadow mask, 过曝 欠曝 区域检测',
  'scale-measure': 'calibrated distance measure, reference line scale, image ruler, 标尺校准 图像距离测量',
  'percent-crop': 'percentage rectangle crop, explicit crop region, 百分比矩形裁剪',
  'channel-merge': 'merge rgb channels, grayscale channel combine, 通道重新组合',
  'rotate-expand': 'rotate image, expand canvas, arbitrary angle rotation, transparent background, 任意角度旋转 扩画布',
  'mask-coverage': 'alpha coverage, transparency statistics, mask coverage, bounding box, 蒙版覆盖率 透明面积统计',
  'median-denoise': 'median filter, median denoise, salt and pepper noise, 中值降噪 椒盐噪点',
  'alpha-mask': 'grayscale alpha mask, apply mask transparency, alpha multiply, 灰度图 透明蒙版',
  'histogram-equalize': 'histogram equalization, contrast enhancement, cdf remap, 直方图均衡 对比度增强',
  emboss: 'emboss filter, 3x3 emboss, grayscale relief, 浮雕滤镜 边缘浮雕',
  'connected-components': 'connected components, 4-connectivity, 连通域标记 组件计数',
  dither: 'image dithering, bayer, floyd-steinberg, error diffusion, 图片抖动 降色 灰度级',
  clahe: 'CLAHE, local contrast enhancement, limited adaptive histogram equalization, 局部对比度增强',
  'sha256-dedupe': 'SHA-256 duplicate image finder, exact byte dedupe, deduplicate images, 图片去重 SHA-256 完全相同',
  'warp-polar': 'polar coordinate warp, cartesian to polar, polar transform, 极坐标变换',
  'cmyk-separation': 'CMYK separation, CMYK channels, cmyk preview, CMYK 分色 印刷预览',
  'damaged-detect': 'damaged image check, image decode test, batch image validation, 批量图片损坏检测 可解码性',
  levels: 'levels, histogram, black point, white point, gamma, output levels, 色阶 直方图 输入黑点 白点 gamma 输出色阶',
  defringe: 'defringe, remove color fringe, transparent edge color, alpha edge cleanup, 去色溢 透明边缘 颜色去边',
  'template-match': 'template matching, normalized cross-correlation, NCC, find image region, 模板匹配 归一化相关 找小图位置',
  'edge-detect': 'Canny edge, 边缘检测',
  'alpha-shadow': 'drop shadow, 透明投影',
  ssim: 'SSIM, 结构相似度',
  'perspective-straighten': 'document scanner, perspective correction, straighten documents, 文档扫描 透视校正 拉直',
  'mask-composite': 'mask composite, three image mask, source-over alpha, 蒙版合成 三图 source-over',
  'phash-group': 'perceptual hash, block hash, Hamming distance, image grouping, 感知哈希 汉明距离 相似分组',
  'responsive-pack': 'responsive images, srcset, picture, multiple widths, 响应式图片 srcset 多宽度',
  deskew: 'deskew, scan skew, text line angle, affine correction, 扫描纠偏 倾斜校正 文字行',
  posterize: 'posterize, color levels, per channel, 色调分离 海报化 逐通道',
  'multipage-tiff': 'multipage TIFF, TIFF merge, IFD chain, RGBA alpha, 多页TIFF 合并 IFD 链 透明通道',
  'oil-paint': 'oil paint filter, painterly effect, luminance buckets, 油画滤镜 绘画效果 亮度分桶',
  reflection: 'image reflection, mirror fade, canvas extension, 图片倒影 镜像渐隐 扩画布',
  'images-to-pdf': 'images to PDF, print layout, A4 Letter, effective DPI, 图片合并 PDF 打印排版 有效DPI',
  'alpha-feather': 'alpha feather, feathered edge, transparent contour, 透明边缘 羽化 颜色传播',
  'adaptive-threshold': 'adaptive threshold, local binarization, uneven lighting, Gaussian threshold, 局部自适应二值化 光照不均 高斯阈值',
  'tiff-split': 'TIFF split, multi-page TIFF, PNG ZIP, strip decode, 多页TIFF 拆分 PNG ZIP 条带',
  'motion-blur': 'motion blur, directional blur, linear kernel, premultiplied alpha, 定向运动模糊 线性核 预乘透明',
  sketch: 'pencil sketch, color dodge, grayscale inversion, Gaussian blur, 铅笔素描 颜色减淡 灰度反相',
  'png-palette-quantize': 'indexed PNG, palette quantization, color type 3, tRNS, 索引色PNG 调色板量化 PLTE tRNS',
  'frames-to-gif': 'animated GIF, image sequence, GIF89a, frame delay, loop, 序列图合成 GIF 动画 帧延时 循环',
  'pixel-grid': 'pixel grid, coordinate ruler, RGBA inspector, grid PNG export, 像素网格 坐标标尺 RGBA 检查',
  'png-lossless-optimize': 'lossless PNG optimizer, PNG compression, metadata preserved, true lossless, PNG 无损优化 元数据保留',
  'blur-background': 'blur background, blurred background canvas, portrait background blur, 模糊背景 虚化背景画布',
  'gaussian-blur': 'Gaussian blur, separable blur, sigma radius boundary, premultiplied alpha, 高斯模糊 可分离卷积 预乘透明',
  'gif-edit': 'GIF editor, animated GIF, trim reverse speed loop frame decimation, GIF 动画编辑 调速 倒放 循环 截取 降帧',
  'vector-trace': 'raster to SVG, vector trace, contour tracing, holes simplification, 图片转SVG 矢量轮廓 孔洞 简化',
  thumbhash: 'ThumbHash, placeholder, blurhash alternative, base64 preview PNG, ThumbHash 占位符 编解码 预览PNG',
  'svg-rasterize': 'SVG',
  'svg-optimize': 'SVG',
  'date-stamp': 'EXIF',
}

export function useSEO() {
  const { locale, t } = useI18n()
  const route = useRoute()

  const seoData = {
    en: {
      title: 'MemeJPG - Free Batch Image Editing Tools | Background Remover, Compressor & More',
      description: 'Free batch image editing tools. Remove backgrounds, compress images, rename files, resize photos, convert to ICO, beautify images, and compress fonts - all in your browser. Privacy-first, fast, and completely free.',
      keywords: 'batch image editor, background remover, image compression, font compressor, image renamer, image resizer, ICO converter, image beautifier, image enhancement, batch processing, free image tools, online image editor, privacy-first image tools, browser-based image editing',
      ogTitle: 'MemeJPG - Free Batch Image Editing Tools',
      ogDescription: 'Free batch image editing tools. Remove backgrounds, compress images, rename files, resize photos, convert to ICO, beautify images, and compress fonts - all in your browser.',
      ogImage: '/favicon.ico',
    },
    zh: {
      title: 'MemeJPG - 免费批量图片编辑工具 | 背景移除、压缩等',
      description: '免费批量图片编辑工具。移除背景、压缩图片、重命名文件、调整照片尺寸、转换ICO、美化图片和压缩字体 - 全部在浏览器中完成。隐私优先、快速且完全免费。',
      keywords: '批量图片编辑器, 背景移除器, 图片压缩, 字体压缩器, 图片重命名器, 图片调整器, ICO转换器, 图片美化器, AI增强, 批量处理, 免费图片工具, 在线图片编辑器, 隐私优先图片工具, 浏览器图片编辑',
      ogTitle: 'MemeJPG - 免费批量图片编辑工具',
      ogDescription: '免费批量图片编辑工具。移除背景、压缩图片、重命名文件、调整照片尺寸、转换ICO、美化图片和压缩字体 - 全部在浏览器中完成。',
      ogImage: '/favicon.ico',
    },
    ja: {
      title: 'MemeJPG - 無料バッチ画像編集ツール | 背景除去、圧縮など',
      description: '無料バッチ画像編集ツール。背景除去、画像圧縮、ファイルリネーム、写真リサイズ、ICO変換、画像美化、フォント圧縮 - すべてブラウザで完結。プライバシー第一、高速、完全無料。',
      keywords: 'バッチ画像エディタ, 背景除去ツール, 画像圧縮, フォント圧縮ツール, 画像リネームツール, 画像リサイズツール, ICOコンバーター, 画像美化ツール, AI強化, バッチ処理, 無料画像ツール, オンライン画像エディタ, プライバシー第一画像ツール, ブラウザベース画像編集',
      ogTitle: 'MemeJPG - 無料バッチ画像編集ツール',
      ogDescription: '無料バッチ画像編集ツール。背景除去、画像圧縮、ファイルリネーム、写真リサイズ、ICO変換、画像美化、フォント圧縮 - すべてブラウザで完結。',
      ogImage: '/favicon.ico',
    },
    es: {
      title: 'MemeJPG - Herramientas gratuitas de edición de imágenes por lotes | Quitar fondos, comprimir y más',
      description: 'Herramientas gratuitas para editar imágenes por lotes. Quita fondos, comprime imágenes, renombra archivos, cambia el tamaño de fotos, convierte a ICO, embellece imágenes y comprime fuentes, todo en tu navegador. Privado, rápido y completamente gratis.',
      keywords: 'editor de imágenes por lotes, quitar fondo, compresión de imágenes, compresor de fuentes, renombrar imágenes, redimensionar fotos, convertidor ICO, embellecer imágenes, mejora con IA, procesamiento por lotes, herramientas de imagen gratis, editor de imágenes online',
      ogTitle: 'MemeJPG - Herramientas gratuitas de edición de imágenes por lotes',
      ogDescription: 'Herramientas gratuitas para editar imágenes por lotes. Quita fondos, comprime imágenes, renombra archivos, cambia tamaños, convierte a ICO, embellece fotos y comprime fuentes en tu navegador.',
      ogImage: '/favicon.ico',
    },
    nl: {
      title: 'MemeJPG - Gratis batch-bewerkingstools voor afbeeldingen | Achtergrond verwijderen, comprimeren en meer',
      description: "Gratis tools om afbeeldingen in batches te bewerken. Verwijder achtergronden, comprimeer afbeeldingen, hernoem bestanden, wijzig fotoformaten, converteer naar ICO, verbeter foto's en comprimeer lettertypen — allemaal in je browser. Privacyvriendelijk, snel en volledig gratis.",
      keywords: "batch-afbeeldingseditor, achtergrond verwijderen, afbeeldingen comprimeren, lettertypecompressie, afbeeldingen hernoemen, foto's verkleinen, ICO-converter, foto's verbeteren, beeldverbetering, batchverwerking, gratis beeldtools, online afbeeldingseditor, privacyvriendelijke tools",
      ogTitle: 'MemeJPG - Gratis batch-bewerkingstools voor afbeeldingen',
      ogDescription: "Gratis afbeeldingen in batches bewerken. Verwijder achtergronden, comprimeer afbeeldingen, hernoem bestanden, wijzig formaten, converteer naar ICO, verbeter foto's en comprimeer lettertypen in je browser.",
      ogImage: '/favicon.ico',
    },
    ko: {
      title: 'MemeJPG - 무료 일괄 이미지 편집 도구 | 배경 제거, 압축 등',
      description: '무료 일괄 이미지 편집 도구입니다. 배경 제거, 이미지 압축, 파일 이름 변경, 사진 크기 조정, ICO 변환, 사진 보정, 글꼴 압축을 모두 브라우저에서 처리합니다. 개인정보 보호, 빠른 처리, 완전 무료.',
      keywords: '일괄 이미지 편집기, 배경 제거, 이미지 압축, 글꼴 압축기, 이미지 이름 변경, 사진 크기 조정, ICO 변환기, 사진 보정, 이미지 개선, 일괄 처리, 무료 이미지 도구, 온라인 이미지 편집기, 개인정보 보호 이미지 도구',
      ogTitle: 'MemeJPG - 무료 일괄 이미지 편집 도구',
      ogDescription: '무료 일괄 이미지 편집 도구입니다. 배경 제거, 이미지 압축, 이름 변경, 크기 조정, ICO 변환, 사진 보정, 글꼴 압축을 브라우저에서 처리합니다.',
      ogImage: '/favicon.ico',
    },
    fr: {
      title: 'MemeJPG - Outils gratuits d’édition d’images par lots | Supprimer l’arrière-plan, compresser et plus',
      description: 'Outils gratuits d’édition d’images par lots. Supprimez des arrière-plans, compressez des images, renommez des fichiers, redimensionnez des photos, convertissez en ICO, embellissez des images et compressez des polices — le tout dans votre navigateur. Confidentialité, rapidité et gratuité totale.',
      keywords: 'éditeur d’images par lots, supprimer l’arrière-plan, compression d’images, compresseur de polices, renommer des images, redimensionner des photos, convertisseur ICO, embellir une image, amélioration IA, traitement par lots, outils d’image gratuits, éditeur d’images en ligne',
      ogTitle: 'MemeJPG - Outils gratuits d’édition d’images par lots',
      ogDescription: 'Outils gratuits d’édition d’images par lots. Supprimez des arrière-plans, compressez des images, renommez des fichiers, redimensionnez des photos, convertissez en ICO, embellissez des images et compressez des polices dans votre navigateur.',
      ogImage: '/favicon.ico',
    },
    de: {
      title: 'MemeJPG - Kostenlose Stapelwerkzeuge für Bilder | Hintergrund entfernen, komprimieren und mehr',
      description: 'Kostenlose Werkzeuge für die Stapelbearbeitung von Bildern. Entferne Hintergründe, komprimiere Bilder, benenne Dateien um, ändere Bildgrößen, konvertiere in ICO, verschönere Fotos und komprimiere Schriften – alles in deinem Browser. Datenschutzfreundlich, schnell und völlig kostenlos.',
      keywords: 'Stapel-Bildeditor, Hintergrund entfernen, Bildkomprimierung, Schriftkomprimierung, Bilder umbenennen, Fotos verkleinern, ICO-Konverter, Bilder verschönern, KI-Verbesserung, Stapelverarbeitung, kostenlose Bildwerkzeuge, Online-Bildeditor, datenschutzfreundliche Bildwerkzeuge',
      ogTitle: 'MemeJPG - Kostenlose Stapelwerkzeuge für Bilder',
      ogDescription: 'Kostenlose Werkzeuge für die Stapelbearbeitung von Bildern. Entferne Hintergründe, komprimiere Bilder, benenne Dateien um, ändere Größen, konvertiere in ICO, verschönere Fotos und komprimiere Schriften in deinem Browser.',
      ogImage: '/favicon.ico',
    },
  }

  const updateCanonical = () => {
    // Remove existing canonical link
    const existingCanonical = document.querySelector('link[rel="canonical"]')
    if (existingCanonical) {
      existingCanonical.remove()
    }

    // Create new canonical link
    const canonical = document.createElement('link')
    canonical.setAttribute('rel', 'canonical')
    
    // Canonical strips tracking and collage share parameters, keeping only `lang`.
    const baseUrl = 'https://memejpg.com'
    canonical.setAttribute('href', canonicalUrl({ baseUrl, pathname: route.path, search: window.location.search }))
    document.head.appendChild(canonical)

    // Alternates for the languages the sitemap already publishes.
    for (const existing of Array.from(document.querySelectorAll('link[rel="alternate"][hreflang]'))) {
      existing.remove()
    }
    for (const alternate of alternateLinks(baseUrl, route.path)) {
      const link = document.createElement('link')
      link.setAttribute('rel', 'alternate')
      link.setAttribute('hreflang', alternate.hreflang)
      link.setAttribute('href', alternate.href)
      document.head.appendChild(link)
    }
  }

  const updateSEO = (customData?: Partial<SEOData>) => {
    const currentLocale = locale.value as keyof typeof seoData
    const data = { ...(seoData[currentLocale] ?? seoData.en), ...customData }

    // 更新页面标题
    document.title = data.title

    // 更新canonical链接
    updateCanonical()

    // 更新或创建meta标签
    updateMetaTag('description', data.description)
    updateMetaTag('keywords', data.keywords)
    updateMetaTag('author', 'MemeJPG')

    // Open Graph标签
    updateMetaProperty('og:type', 'website')
    // Use canonical URL for og:url instead of window.location.href
    const canonicalLink = document.querySelector('link[rel="canonical"]')
    const canonicalUrl = canonicalLink?.getAttribute('href') || window.location.href
    updateMetaProperty('og:url', canonicalUrl)
    updateMetaProperty('og:title', data.ogTitle || data.title)
    updateMetaProperty('og:description', data.ogDescription || data.description)
    updateMetaProperty('og:image', data.ogImage || '/favicon.ico')
    updateMetaProperty('og:site_name', 'MemeJPG')
    updateMetaProperty('og:locale', getOGLocale(currentLocale))

    // Twitter标签
    updateMetaProperty('twitter:card', 'summary_large_image')
    updateMetaProperty('twitter:url', canonicalUrl)
    updateMetaProperty('twitter:title', data.twitterTitle || data.title)
    updateMetaProperty('twitter:description', data.twitterDescription || data.description)
    updateMetaProperty('twitter:image', data.twitterImage || data.ogImage || '/favicon.ico')

    // 更新HTML lang属性
    document.documentElement.lang = getHTMLLang(currentLocale)

    // 添加结构化数据
    updateStructuredData(data, currentLocale)
  }

  const updateMetaTag = (name: string, content: string) => {
    let meta = document.querySelector(`meta[name="${name}"]`)
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', name)
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', content)
  }

  const updateMetaProperty = (property: string, content: string) => {
    let meta = document.querySelector(`meta[property="${property}"]`)
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('property', property)
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', content)
  }

  const getOGLocale = (locale: string) => {
    const localeMap: Record<string, string> = {
      en: 'en_US',
      zh: 'zh_CN',
      ja: 'ja_JP',
      es: 'es_ES',
      nl: 'nl_NL',
      ko: 'ko_KR',
      fr: 'fr_FR',
      de: 'de_DE',
    }
    return localeMap[locale] || 'en_US'
  }

  // Single source with main.ts: only Chinese needs a region subtag.
  const getHTMLLang = (locale: string) => htmlLangFor(isSupportedLocale(locale) ? locale : 'en')

  const updateStructuredData = (
    data: SEOData,
    locale: string,
    options: { type?: 'WebSite' | 'SoftwareApplication'; name?: string; featureList?: string[]; url?: string } = {},
  ) => {
    // 移除现有的结构化数据
    const existingScript = document.querySelector('script[type="application/ld+json"]')
    if (existingScript) {
      existingScript.remove()
    }

    const isApp = options.type === 'SoftwareApplication'

    const structuredData = {
      '@context': 'https://schema.org',
      '@type': isApp ? 'SoftwareApplication' : 'WebSite',
      name: isApp ? (options.name ?? 'MemeJPG') : 'MemeJPG',
      ...(isApp
        ? {
            applicationCategory: 'MultimediaApplication',
            operatingSystem: 'Any',
            browserRequirements: 'Requires JavaScript and a modern browser',
            ...(options.featureList ? { featureList: options.featureList } : {}),
          }
        : {}),
      description: data.description,
      url: isApp ? (options.url ?? 'https://memejpg.com/tools/batch-image-collage') : 'https://memejpg.com',
      inLanguage: getHTMLLang(locale),
      ...(isApp
        ? {}
        : {
            potentialAction: {
              '@type': 'SearchAction',
              target: 'https://memejpg.com/?q={search_term_string}',
              'query-input': 'required name=search_term_string',
            },
          }),
      publisher: {
        '@type': 'Organization',
        name: 'MemeJPG',
        url: 'https://memejpg.com',
        logo: {
          '@type': 'ImageObject',
          url: 'https://memejpg.com/favicon.ico',
        },
      },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      },
    }

    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.textContent = JSON.stringify(structuredData)
    document.head.appendChild(script)
  }

  // 监听路由和语言变化
  watch([() => route.fullPath, locale], () => {
    // 为404页面设置特殊的SEO处理
    if (route.name === 'batch-image-collage') {
      // The tool page owns its metadata (B-11): title/description come from the
      // tool's own 8-language namespace, and the structured data is an app, not a
      // website with a search action.
      const title = `${t('collage.title')} | MemeJPG`
      const description = t('collage.subtitle')
      updateSEO({
        title,
        description,
        keywords: 'image collage maker, batch collage, photo grid, social media image sizes, 九宫格拼图, 批量拼图',
        ogTitle: title,
        ogDescription: description,
        twitterTitle: title,
        twitterDescription: description,
      })
      updateStructuredData(
        { title, description, keywords: '' },
        String(locale.value),
        {
          type: 'SoftwareApplication',
          name: t('collage.title'),
          featureList: ['15 layouts', '20 platform presets', 'PNG/JPEG/WebP export', 'offline capable'],
        },
      )
    } else if (route.name === 'document-photo-resizer' || route.name === 'social-avatar-maker') {
      const isDocument = route.name === 'document-photo-resizer'
      const name = t(isDocument ? 'tools.documentPhotoResizer.name' : 'tools.socialAvatarMaker.name')
      const description = t(
        isDocument ? 'tools.documentPhotoResizer.description' : 'tools.socialAvatarMaker.description',
      )
      const title = `${name} | MemeJPG`
      updateSEO({
        title,
        description,
        keywords: isDocument
          ? 'document photo resizer, 1 inch photo, 2.5 inch photo, 3 inch photo, passport photo, visa photo, batch photo resize'
          : 'social avatar maker, profile picture cropper, square avatar, instagram avatar, tiktok avatar, batch avatar resize',
        ogTitle: title,
        ogDescription: description,
        twitterTitle: title,
        twitterDescription: description,
      })
      updateStructuredData(
        { title, description, keywords: '' },
        String(locale.value),
        {
          type: 'SoftwareApplication',
          name,
          featureList: isDocument
            ? ['1-inch, 2.5-inch and 3-inch photo sizes', 'Passport and visa presets', 'PNG/JPG batch export', 'MCP / agent API']
            : ['Square social avatar presets', 'Batch crop and resize', 'PNG/JPG batch export', 'MCP / agent API'],
          url: `https://memejpg.com${route.path}`,
        },
      )
    } else if (typeof route.name === 'string' && TOOL_SEO[route.name]) {
      const slug = route.name
      const toolKey = slug === 'trim-image-borders' ? 'trimBorders' : slug.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase())
      const name = t(`tools.${toolKey}.name`)
      const description = t(`tools.${toolKey}.description`)
      const title = `${name} | MemeJPG`
      updateSEO({
        title,
        description,
        keywords: TOOL_SEO[slug],
        ogTitle: title,
        ogDescription: description,
        twitterTitle: title,
        twitterDescription: description,
      })
      updateStructuredData(
        { title, description, keywords: '' },
        String(locale.value),
        { type: 'SoftwareApplication', name, featureList: ['Local-only browser tool', 'MCP / agent API'], url: `https://memejpg.com${route.path}` },
      )
    } else if (route.name === 'about') {
      const title = `${t('about.title')} | MemeJPG`
      const description = t('about.subtitle')
      updateSEO({
        title,
        description,
        keywords: 'about memejpg, image editing tools, privacy-first tools, browser-based editing, free image tools',
        ogTitle: title,
        ogDescription: description,
        twitterTitle: title,
        twitterDescription: description,
      })
    } else if (route.name === 'NotFound') {
      updateSEO({
        title: '404 - Page Not Found | MemeJPG',
        description: 'The page you are looking for could not be found. Please check the URL or return to our homepage for free image editing tools.',
        keywords: '404, page not found, error, memejpg'
      })
    } else {
      updateSEO()
    }
  }, { immediate: true })

  return {
    updateSEO,
    seoData,
  }
}
