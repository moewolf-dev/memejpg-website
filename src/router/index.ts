import { createRouter, createWebHistory } from 'vue-router'

import {
  isCollageEnabled,
  isDocumentPhotoEnabled,
  isImageToolkitB2Enabled,
  isImageToolkitB3Enabled,
  isImageToolkitB4Enabled,
  isImageToolkitB5Enabled,
  isImageToolkitB6Enabled,
  isImageToolkitB7Enabled,
  isImageToolkitB8Enabled,
  isImageToolkitB9Enabled,
  isImageToolkitB10Enabled,
  isImageToolkitB11Enabled,
  isImageToolkitB12Enabled,
  isImageToolkitB13Enabled,
  isImageToolkitB14Enabled,
  isImageToolkitB15Enabled,
  isImageToolkitB16Enabled,
  isImageToolkitB17Enabled,
  isImageToolkitB18Enabled,
  isImageToolkitB19Enabled,
  isImageToolkitB20Enabled,
  isImageToolkitB21Enabled,
  isImageToolkitB22Enabled,
  isImageToolkitB23Enabled,
  isImageToolkitB24Enabled,
  isImageToolkitB25Enabled,
  isImageToolkitB26Enabled,
  isImageToolkitB27Enabled,
  isImageToolkitB28Enabled,
  isImageToolkitB29Enabled,
  isImageToolkitB30Enabled,
  isImageToolkitB31Enabled,
  isImageToolkitB32Enabled,
  isImageToolkitB33Enabled,
  isImageToolkitB34Enabled,
  isImageToolkitB35Enabled,
  isImageToolkitB36Enabled,
  isImageToolkitB37Enabled,
  isImageToolkitEnabled,
  isSocialAvatarEnabled,
} from '../config/features'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/about',
      name: 'about',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/AboutView.vue'),
    },
    {
      path: '/download',
      name: 'download',
      component: () => import('../views/DownloadView.vue'),
    },
    {
      path: '/pricing',
      name: 'pricing',
      component: () => import('../views/PricingView.vue'),
    },
    {
      path: '/tools',
      name: 'tools',
      component: () => import('../views/ToolsView.vue'),
    },
    {
      path: '/history',
      name: 'history',
      component: () => import('../views/HistoryView.vue'),
    },
    {
      path: '/docs',
      name: 'docs',
      component: () => import('../views/DocsView.vue'),
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('../views/PrivacyView.vue'),
    },
    {
      path: '/terms',
      name: 'terms',
      component: () => import('../views/TermsView.vue'),
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('../views/LoginView.vue'),
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('../views/RegisterView.vue'),
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('../views/ProfileView.vue'),
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: () => import('../views/ForgotPasswordView.vue'),
    },
    {
      path: '/auth/client',
      name: 'client-auth',
      component: () => import('../views/ClientAuthView.vue'),
    },
    // In-site tool (source: sub/batch-image-collage). Lazy-loaded so the marketing
    // pages never pay for the collage bundle. Registered conditionally so
    // VITE_COLLAGE_ENABLED=false is a real rollback switch (B-16).
    ...(isCollageEnabled()
      ? [
          {
            path: '/tools/batch-image-collage',
            name: 'batch-image-collage',
            component: () => import('../../sub/batch-image-collage/views/ImageCollageView.vue'),
          },
        ]
      : []),
    ...(isDocumentPhotoEnabled()
      ? [
          {
            path: '/tools/document-photo-resizer',
            name: 'document-photo-resizer',
            component: () => import('../../sub/document-photo-resizer/views/DocumentPhotoView.vue'),
          },
        ]
      : []),
    ...(isSocialAvatarEnabled()
      ? [
          {
            path: '/tools/social-avatar-maker',
            name: 'social-avatar-maker',
            component: () => import('../../sub/social-avatar-maker/views/SocialAvatarView.vue'),
          },
        ]
      : []),
    // B1 image toolkit pages (source: sub/exif-cleaner, sub/trim-image-borders, sub/image-diff).
    // One build-time flag disables the whole batch as a no-code rollback path.
    ...(isImageToolkitEnabled()
      ? [
          {
            path: '/tools/exif-cleaner',
            name: 'exif-cleaner',
            component: () => import('../../sub/exif-cleaner/views/ExifCleanerView.vue'),
          },
          {
            path: '/tools/trim-image-borders',
            name: 'trim-image-borders',
            component: () => import('../../sub/trim-image-borders/views/TrimBordersView.vue'),
          },
          {
            path: '/tools/image-diff',
            name: 'image-diff',
            component: () => import('../../sub/image-diff/views/ImageDiffView.vue'),
          },
        ]
      : []),
    // B2 image toolkit pages (source: sub/image-size-report, sub/nine-grid-slice, sub/colorblind-sim).
    ...(isImageToolkitB2Enabled()
      ? [
          {
            path: '/tools/image-size-report',
            name: 'image-size-report',
            component: () => import('../../sub/image-size-report/views/ImageSizeReportView.vue'),
          },
          {
            path: '/tools/nine-grid-slice',
            name: 'nine-grid-slice',
            component: () => import('../../sub/nine-grid-slice/views/NineGridSliceView.vue'),
          },
          {
            path: '/tools/colorblind-sim',
            name: 'colorblind-sim',
            component: () => import('../../sub/colorblind-sim/views/ColorblindSimView.vue'),
          },
        ]
      : []),
    // B3 image toolkit pages (source: sub/region-mosaic, sub/palette-css, sub/blurhash).
    ...(isImageToolkitB3Enabled()
      ? [
          {
            path: '/tools/region-mosaic',
            name: 'region-mosaic',
            component: () => import('../../sub/region-mosaic/views/RegionMosaicView.vue'),
          },
          {
            path: '/tools/palette-css',
            name: 'palette-css',
            component: () => import('../../sub/palette-css/views/PaletteCssView.vue'),
          },
          {
            path: '/tools/blurhash',
            name: 'blurhash',
            component: () => import('../../sub/blurhash/views/BlurhashView.vue'),
          },
        ]
      : []),
    // B4 image toolkit pages (source: sub/icc-viewer, sub/color-replace, sub/animation-frames).
    ...(isImageToolkitB4Enabled()
      ? [
          {
            path: '/tools/icc-viewer',
            name: 'icc-viewer',
            component: () => import('../../sub/icc-viewer/views/IccViewerView.vue'),
          },
          {
            path: '/tools/color-replace',
            name: 'color-replace',
            component: () => import('../../sub/color-replace/views/ColorReplaceView.vue'),
          },
          {
            path: '/tools/animation-frames',
            name: 'animation-frames',
            component: () => import('../../sub/animation-frames/views/AnimationFramesView.vue'),
          },
        ]
      : []),
    // B5 image toolkit pages (source: sub/extract-thumbnail, sub/histogram-view, sub/watermark).
    ...(isImageToolkitB5Enabled()
      ? [
          {
            path: '/tools/extract-thumbnail',
            name: 'extract-thumbnail',
            component: () => import('../../sub/extract-thumbnail/views/ExtractThumbnailView.vue'),
          },
          {
            path: '/tools/histogram-view',
            name: 'histogram-view',
            component: () => import('../../sub/histogram-view/views/HistogramView.vue'),
          },
          {
            path: '/tools/watermark',
            name: 'watermark',
            component: () => import('../../sub/watermark/views/WatermarkView.vue'),
          },
        ]
      : []),
    // B6 image toolkit pages (source: sub/metadata-compare, sub/unsharp-mask, sub/chroma-key).
    ...(isImageToolkitB6Enabled()
      ? [
          {
            path: '/tools/metadata-compare',
            name: 'metadata-compare',
            component: () => import('../../sub/metadata-compare/views/MetadataCompareView.vue'),
          },
          {
            path: '/tools/unsharp-mask',
            name: 'unsharp-mask',
            component: () => import('../../sub/unsharp-mask/views/UnsharpMaskView.vue'),
          },
          {
            path: '/tools/chroma-key',
            name: 'chroma-key',
            component: () => import('../../sub/chroma-key/views/ChromaKeyView.vue'),
          },
        ]
      : []),
    // B7 image toolkit pages (source: sub/exif-rename, sub/long-image-slice, sub/rgb-split).
    ...(isImageToolkitB7Enabled()
      ? [
          {
            path: '/tools/exif-rename',
            name: 'exif-rename',
            component: () => import('../../sub/exif-rename/views/ExifRenameView.vue'),
          },
          {
            path: '/tools/long-image-slice',
            name: 'long-image-slice',
            component: () => import('../../sub/long-image-slice/views/LongImageSliceView.vue'),
          },
          {
            path: '/tools/rgb-split',
            name: 'rgb-split',
            component: () => import('../../sub/rgb-split/views/RgbSplitView.vue'),
          },
        ]
      : []),
    // B8 image toolkit pages (source: sub/magic-format-detect, sub/flatten-background, sub/pixel-nearest).
    ...(isImageToolkitB8Enabled()
      ? [
          {
            path: '/tools/magic-format-detect',
            name: 'magic-format-detect',
            component: () => import('../../sub/magic-format-detect/views/MagicFormatDetectView.vue'),
          },
          {
            path: '/tools/flatten-background',
            name: 'flatten-background',
            component: () => import('../../sub/flatten-background/views/FlattenBackgroundView.vue'),
          },
          {
            path: '/tools/pixel-nearest',
            name: 'pixel-nearest',
            component: () => import('../../sub/pixel-nearest/views/PixelNearestView.vue'),
          },
        ]
      : []),
    // B9 image toolkit pages (source: sub/circle-crop, sub/threshold, sub/color-picker-contrast).
    ...(isImageToolkitB9Enabled()
      ? [
          {
            path: '/tools/circle-crop',
            name: 'circle-crop',
            component: () => import('../../sub/circle-crop/views/CircleCropView.vue'),
          },
          {
            path: '/tools/threshold',
            name: 'threshold',
            component: () => import('../../sub/threshold/views/ThresholdView.vue'),
          },
          {
            path: '/tools/color-picker-contrast',
            name: 'color-picker-contrast',
            component: () => import('../../sub/color-picker-contrast/views/ColorPickerContrastView.vue'),
          },
        ]
      : []),
    // B10 image toolkit pages (source: sub/exif-copyright, sub/batch-flip, sub/normal-map).
    ...(isImageToolkitB10Enabled()
      ? [
          {
            path: '/tools/exif-copyright',
            name: 'exif-copyright',
            component: () => import('../../sub/exif-copyright/views/ExifCopyrightView.vue'),
          },
          {
            path: '/tools/batch-flip',
            name: 'batch-flip',
            component: () => import('../../sub/batch-flip/views/BatchFlipView.vue'),
          },
          {
            path: '/tools/normal-map',
            name: 'normal-map',
            component: () => import('../../sub/normal-map/views/NormalMapView.vue'),
          },
        ]
      : []),
    // B11 image toolkit pages (source: sub/add-border, sub/duotone, sub/alpha-extract).
    ...(isImageToolkitB11Enabled()
      ? [
          {
            path: '/tools/add-border',
            name: 'add-border',
            component: () => import('../../sub/add-border/views/AddBorderView.vue'),
          },
          {
            path: '/tools/duotone',
            name: 'duotone',
            component: () => import('../../sub/duotone/views/DuotoneView.vue'),
          },
          {
            path: '/tools/alpha-extract',
            name: 'alpha-extract',
            component: () => import('../../sub/alpha-extract/views/AlphaExtractView.vue'),
          },
        ]
      : []),
    // B12 image toolkit pages (source: sub/color-correct, sub/pwa-icons, sub/blank-detect).
    ...(isImageToolkitB12Enabled()
      ? [
          {
            path: '/tools/color-correct',
            name: 'color-correct',
            component: () => import('../../sub/color-correct/views/ColorCorrectView.vue'),
          },
          {
            path: '/tools/pwa-icons',
            name: 'pwa-icons',
            component: () => import('../../sub/pwa-icons/views/PwaIconsView.vue'),
          },
          {
            path: '/tools/blank-detect',
            name: 'blank-detect',
            component: () => import('../../sub/blank-detect/views/BlankDetectView.vue'),
          },
        ]
      : []),
    // B13 image toolkit pages (source: sub/blend-modes, sub/sprite-split, sub/blur-detect).
    ...(isImageToolkitB13Enabled()
      ? [
          {
            path: '/tools/blend-modes',
            name: 'blend-modes',
            component: () => import('../../sub/blend-modes/views/BlendModesView.vue'),
          },
          {
            path: '/tools/sprite-split',
            name: 'sprite-split',
            component: () => import('../../sub/sprite-split/views/SpriteSplitView.vue'),
          },
          {
            path: '/tools/blur-detect',
            name: 'blur-detect',
            component: () => import('../../sub/blur-detect/views/BlurDetectView.vue'),
          },
        ]
      : []),
    // B14 image toolkit pages (source: sub/sprite-pack, sub/exposure-detect, sub/scale-measure).
    ...(isImageToolkitB14Enabled()
      ? [
          {
            path: '/tools/sprite-pack',
            name: 'sprite-pack',
            component: () => import('../../sub/sprite-pack/views/SpritePackView.vue'),
          },
          {
            path: '/tools/exposure-detect',
            name: 'exposure-detect',
            component: () => import('../../sub/exposure-detect/views/ExposureDetectView.vue'),
          },
          {
            path: '/tools/scale-measure',
            name: 'scale-measure',
            component: () => import('../../sub/scale-measure/views/ScaleMeasureView.vue'),
          },
        ]
      : []),
    // B15 image toolkit pages (source: sub/percent-crop, sub/channel-merge).
    ...(isImageToolkitB15Enabled()
      ? [
          {
            path: '/tools/percent-crop',
            name: 'percent-crop',
            component: () => import('../../sub/percent-crop/views/PercentCropView.vue'),
          },
          {
            path: '/tools/channel-merge',
            name: 'channel-merge',
            component: () => import('../../sub/channel-merge/views/ChannelMergeView.vue'),
          },
        ]
      : []),
    // B16 image toolkit page (source: sub/rotate-expand).
    ...(isImageToolkitB16Enabled()
      ? [
          {
            path: '/tools/rotate-expand',
            name: 'rotate-expand',
            component: () => import('../../sub/rotate-expand/views/RotateExpandView.vue'),
          },
        ]
      : []),
    // B17 image toolkit page (source: sub/mask-coverage).
    ...(isImageToolkitB17Enabled()
      ? [
          {
            path: '/tools/mask-coverage',
            name: 'mask-coverage',
            component: () => import('../../sub/mask-coverage/views/MaskCoverageView.vue'),
          },
        ]
      : []),
    // B18 image toolkit page (source: sub/median-denoise).
    ...(isImageToolkitB18Enabled()
      ? [
          {
            path: '/tools/median-denoise',
            name: 'median-denoise',
            component: () => import('../../sub/median-denoise/views/MedianDenoiseView.vue'),
          },
        ]
      : []),
    // B19 image toolkit page (source: sub/alpha-mask).
    ...(isImageToolkitB19Enabled()
      ? [
          {
            path: '/tools/alpha-mask',
            name: 'alpha-mask',
            component: () => import('../../sub/alpha-mask/views/AlphaMaskView.vue'),
          },
        ]
      : []),
    // B20 image toolkit page (source: sub/histogram-equalize).
    ...(isImageToolkitB20Enabled()
      ? [
          {
            path: '/tools/histogram-equalize',
            name: 'histogram-equalize',
            component: () => import('../../sub/histogram-equalize/views/HistogramEqualizeView.vue'),
          },
        ]
      : []),
    // B21 image toolkit page (source: sub/emboss).
    ...(isImageToolkitB21Enabled()
      ? [
          {
            path: '/tools/emboss',
            name: 'emboss',
            component: () => import('../../sub/emboss/views/EmbossView.vue'),
          },
        ]
      : []),
    // B22 image toolkit page (source: sub/connected-components).
    ...(isImageToolkitB22Enabled()
      ? [
          {
            path: '/tools/connected-components',
            name: 'connected-components',
            component: () => import('../../sub/connected-components/views/ConnectedComponentsView.vue'),
          },
        ]
      : []),
    // B23 image toolkit page (source: sub/dither).
    ...(isImageToolkitB23Enabled()
      ? [
          {
            path: '/tools/dither',
            name: 'dither',
            component: () => import('../../sub/dither/views/DitherView.vue'),
          },
        ]
      : []),
    // B24 image toolkit page (source: sub/clahe).
    ...(isImageToolkitB24Enabled()
      ? [
          {
            path: '/tools/clahe',
            name: 'clahe',
            component: () => import('../../sub/clahe/views/ClaheView.vue'),
          },
        ]
      : []),
    // B25 image toolkit page (source: sub/sha256-dedupe).
    ...(isImageToolkitB25Enabled()
      ? [
          {
            path: '/tools/sha256-dedupe',
            name: 'sha256-dedupe',
            component: () => import('../../sub/sha256-dedupe/views/Sha256DedupeView.vue'),
          },
        ]
      : []),
    // B26 image toolkit pages (source: sub/warp-polar, sub/cmyk-separation, sub/damaged-detect).
    ...(isImageToolkitB26Enabled()
      ? [
          {
            path: '/tools/warp-polar',
            name: 'warp-polar',
            component: () => import('../../sub/warp-polar/views/WarpPolarView.vue'),
          },
          {
            path: '/tools/cmyk-separation',
            name: 'cmyk-separation',
            component: () => import('../../sub/cmyk-separation/views/CmykSeparationView.vue'),
          },
          {
            path: '/tools/damaged-detect',
            name: 'damaged-detect',
            component: () => import('../../sub/damaged-detect/views/DamagedDetectView.vue'),
          },
        ]
      : []),
    // B27 image toolkit pages (source: sub/levels, sub/defringe, sub/template-match).
    ...(isImageToolkitB27Enabled()
      ? [
          {
            path: '/tools/levels',
            name: 'levels',
            component: () => import('../../sub/levels/views/LevelsView.vue'),
          },
          {
            path: '/tools/defringe',
            name: 'defringe',
            component: () => import('../../sub/defringe/views/DefringeView.vue'),
          },
          {
            path: '/tools/template-match',
            name: 'template-match',
            component: () => import('../../sub/template-match/views/TemplateMatchView.vue'),
          },
        ]
      : []),
    // B28 image toolkit pages (source: sub/edge-detect, sub/alpha-shadow, sub/ssim).
    ...(isImageToolkitB28Enabled()
      ? [
          { path: '/tools/edge-detect', name: 'edge-detect', component: () => import('../../sub/edge-detect/views/EdgeDetectView.vue') },
          { path: '/tools/alpha-shadow', name: 'alpha-shadow', component: () => import('../../sub/alpha-shadow/views/AlphaShadowView.vue') },
          { path: '/tools/ssim', name: 'ssim', component: () => import('../../sub/ssim/views/SsimView.vue') },
        ]
      : []),
    // B29 image toolkit pages (source: sub/perspective-straighten, sub/mask-composite, sub/phash-group).
    ...(isImageToolkitB29Enabled()
      ? [
          { path: '/tools/perspective-straighten', name: 'perspective-straighten', component: () => import('../../sub/perspective-straighten/views/PerspectiveStraightenView.vue') },
          { path: '/tools/mask-composite', name: 'mask-composite', component: () => import('../../sub/mask-composite/views/MaskCompositeView.vue') },
          { path: '/tools/phash-group', name: 'phash-group', component: () => import('../../sub/phash-group/views/PhashGroupView.vue') },
        ]
      : []),
    // B30 image toolkit pages (source: sub/responsive-pack, sub/deskew, sub/posterize).
    ...(isImageToolkitB30Enabled()
      ? [
          { path: '/tools/responsive-pack', name: 'responsive-pack', component: () => import('../../sub/responsive-pack/views/ResponsivePackView.vue') },
          { path: '/tools/deskew', name: 'deskew', component: () => import('../../sub/deskew/views/DeskewView.vue') },
          { path: '/tools/posterize', name: 'posterize', component: () => import('../../sub/posterize/views/PosterizeView.vue') },
        ]
      : []),
    // B31 image toolkit pages (source: sub/multipage-tiff, sub/oil-paint, sub/reflection).
    ...(isImageToolkitB31Enabled()
      ? [
          { path: '/tools/multipage-tiff', name: 'multipage-tiff', component: () => import('../../sub/multipage-tiff/views/MultipageTiffView.vue') },
          { path: '/tools/oil-paint', name: 'oil-paint', component: () => import('../../sub/oil-paint/views/OilPaintView.vue') },
          { path: '/tools/reflection', name: 'reflection', component: () => import('../../sub/reflection/views/ReflectionView.vue') },
        ]
      : []),
    // B32 image toolkit pages (source: sub/images-to-pdf, sub/alpha-feather, sub/adaptive-threshold).
    ...(isImageToolkitB32Enabled()
      ? [
          { path: '/tools/images-to-pdf', name: 'images-to-pdf', component: () => import('../../sub/images-to-pdf/views/ImagesToPdfView.vue') },
          { path: '/tools/alpha-feather', name: 'alpha-feather', component: () => import('../../sub/alpha-feather/views/AlphaFeatherView.vue') },
          { path: '/tools/adaptive-threshold', name: 'adaptive-threshold', component: () => import('../../sub/adaptive-threshold/views/AdaptiveThresholdView.vue') },
        ]
      : []),
    // B33 image toolkit pages (source: sub/tiff-split, sub/motion-blur, sub/sketch).
    ...(isImageToolkitB33Enabled()
      ? [
          { path: '/tools/tiff-split', name: 'tiff-split', component: () => import('../../sub/tiff-split/views/TiffSplitView.vue') },
          { path: '/tools/motion-blur', name: 'motion-blur', component: () => import('../../sub/motion-blur/views/MotionBlurView.vue') },
          { path: '/tools/sketch', name: 'sketch', component: () => import('../../sub/sketch/views/SketchView.vue') },
        ]
      : []),
    // B34 image toolkit pages (source: sub/png-palette-quantize, sub/frames-to-gif, sub/pixel-grid).
    ...(isImageToolkitB34Enabled()
      ? [
          { path: '/tools/png-palette-quantize', name: 'png-palette-quantize', component: () => import('../../sub/png-palette-quantize/views/PngPaletteQuantizeView.vue') },
          { path: '/tools/frames-to-gif', name: 'frames-to-gif', component: () => import('../../sub/frames-to-gif/views/FramesToGifView.vue') },
          { path: '/tools/pixel-grid', name: 'pixel-grid', component: () => import('../../sub/pixel-grid/views/PixelGridView.vue') },
        ]
      : []),
    // B35 image toolkit pages (source: sub/png-lossless-optimize, sub/blur-background, sub/gaussian-blur).
    ...(isImageToolkitB35Enabled()
      ? [
          { path: '/tools/png-lossless-optimize', name: 'png-lossless-optimize', component: () => import('../../sub/png-lossless-optimize/views/PngLosslessOptimizeView.vue') },
          { path: '/tools/blur-background', name: 'blur-background', component: () => import('../../sub/blur-background/views/BlurBackgroundView.vue') },
          { path: '/tools/gaussian-blur', name: 'gaussian-blur', component: () => import('../../sub/gaussian-blur/views/GaussianBlurView.vue') },
        ]
      : []),
    // B36 image toolkit pages (source: sub/gif-edit, sub/vector-trace, sub/thumbhash).
    ...(isImageToolkitB36Enabled()
      ? [
          { path: '/tools/gif-edit', name: 'gif-edit', component: () => import('../../sub/gif-edit/views/GifEditView.vue') },
          { path: '/tools/vector-trace', name: 'vector-trace', component: () => import('../../sub/vector-trace/views/VectorTraceView.vue') },
          { path: '/tools/thumbhash', name: 'thumbhash', component: () => import('../../sub/thumbhash/views/ThumbhashView.vue') },
        ]
      : []),
    ...(isImageToolkitB37Enabled()
      ? [
          { path: '/tools/svg-rasterize', name: 'svg-rasterize', component: () => import('../../sub/svg-rasterize/views/SvgRasterizeView.vue') },
          { path: '/tools/svg-optimize', name: 'svg-optimize', component: () => import('../../sub/svg-optimize/views/SvgOptimizeView.vue') },
          { path: '/tools/date-stamp', name: 'date-stamp', component: () => import('../../sub/date-stamp/views/DateStampView.vue') },
        ]
      : []),
    {
      // Catch all route for 404 pages
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: () => import('../views/NotFound.vue'),
    },
  ],
})

export default router
