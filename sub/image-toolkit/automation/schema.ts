export * from './schema-core'
import { toolkitMethods as buildMethods, type ToolkitApiTool, type ToolkitMethodDescriptor } from './schema-core'
import { configureSchema as schema0 } from './schemas/exif-cleaner'
import { configureSchema as schema1 } from './schemas/trim-image-borders'
import { configureSchema as schema2 } from './schemas/image-diff'
import { configureSchema as schema3 } from './schemas/image-size-report'
import { configureSchema as schema4 } from './schemas/nine-grid-slice'
import { configureSchema as schema5 } from './schemas/colorblind-sim'
import { configureSchema as schema6 } from './schemas/region-mosaic'
import { configureSchema as schema7 } from './schemas/palette-css'
import { configureSchema as schema8 } from './schemas/blurhash'
import { configureSchema as schema9 } from './schemas/icc-viewer'
import { configureSchema as schema10 } from './schemas/color-replace'
import { configureSchema as schema11 } from './schemas/animation-frames'
import { configureSchema as schema12 } from './schemas/extract-thumbnail'
import { configureSchema as schema13 } from './schemas/histogram-view'
import { configureSchema as schema14 } from './schemas/watermark'
import { configureSchema as schema15 } from './schemas/metadata-compare'
import { configureSchema as schema16 } from './schemas/unsharp-mask'
import { configureSchema as schema17 } from './schemas/chroma-key'
import { configureSchema as schema18 } from './schemas/exif-rename'
import { configureSchema as schema19 } from './schemas/long-image-slice'
import { configureSchema as schema20 } from './schemas/rgb-split'
import { configureSchema as schema21 } from './schemas/magic-format-detect'
import { configureSchema as schema22 } from './schemas/flatten-background'
import { configureSchema as schema23 } from './schemas/pixel-nearest'
import { configureSchema as schema24 } from './schemas/circle-crop'
import { configureSchema as schema25 } from './schemas/threshold'
import { configureSchema as schema26 } from './schemas/color-picker-contrast'
import { configureSchema as schema27 } from './schemas/exif-copyright'
import { configureSchema as schema28 } from './schemas/batch-flip'
import { configureSchema as schema29 } from './schemas/normal-map'
import { configureSchema as schema30 } from './schemas/add-border'
import { configureSchema as schema31 } from './schemas/duotone'
import { configureSchema as schema32 } from './schemas/alpha-extract'
import { configureSchema as schema33 } from './schemas/color-correct'
import { configureSchema as schema34 } from './schemas/pwa-icons'
import { configureSchema as schema35 } from './schemas/blank-detect'
import { configureSchema as schema36 } from './schemas/blend-modes'
import { configureSchema as schema37 } from './schemas/sprite-split'
import { configureSchema as schema38 } from './schemas/blur-detect'
import { configureSchema as schema39 } from './schemas/sprite-pack'
import { configureSchema as schema40 } from './schemas/exposure-detect'
import { configureSchema as schema41 } from './schemas/scale-measure'
import { configureSchema as schema42 } from './schemas/percent-crop'
import { configureSchema as schema43 } from './schemas/channel-merge'
import { configureSchema as schema44 } from './schemas/rotate-expand'
import { configureSchema as schema45 } from './schemas/mask-coverage'
import { configureSchema as schema46 } from './schemas/median-denoise'
import { configureSchema as schema47 } from './schemas/alpha-mask'
import { configureSchema as schema48 } from './schemas/histogram-equalize'
import { configureSchema as schema49 } from './schemas/emboss'
import { configureSchema as schema50 } from './schemas/connected-components'
import { configureSchema as schema51 } from './schemas/dither'
import { configureSchema as schema52 } from './schemas/clahe'
import { configureSchema as schema53 } from './schemas/sha256-dedupe'
import { configureSchema as schema54 } from './schemas/warp-polar'
import { configureSchema as schema55 } from './schemas/cmyk-separation'
import { configureSchema as schema56 } from './schemas/damaged-detect'
import { configureSchema as schema57 } from './schemas/levels'
import { configureSchema as schema58 } from './schemas/defringe'
import { configureSchema as schema59 } from './schemas/template-match'
import { configureSchema as schema60 } from './schemas/edge-detect'
import { configureSchema as schema61 } from './schemas/alpha-shadow'
import { configureSchema as schema62 } from './schemas/ssim'
import { configureSchema as schema63 } from './schemas/perspective-straighten'
import { configureSchema as schema64 } from './schemas/mask-composite'
import { configureSchema as schema65 } from './schemas/phash-group'
import { configureSchema as schema66 } from './schemas/responsive-pack'
import { configureSchema as schema67 } from './schemas/deskew'
import { configureSchema as schema68 } from './schemas/posterize'
import { configureSchema as schema69 } from './schemas/multipage-tiff'
import { configureSchema as schema70 } from './schemas/oil-paint'
import { configureSchema as schema71 } from './schemas/reflection'
import { configureSchema as schema72 } from './schemas/images-to-pdf'
import { configureSchema as schema73 } from './schemas/alpha-feather'
import { configureSchema as schema74 } from './schemas/adaptive-threshold'
import { configureSchema as schema75 } from './schemas/tiff-split'
import { configureSchema as schema76 } from './schemas/motion-blur'
import { configureSchema as schema77 } from './schemas/sketch'
import { configureSchema as schema78 } from './schemas/png-palette-quantize'
import { configureSchema as schema79 } from './schemas/frames-to-gif'
import { configureSchema as schema80 } from './schemas/pixel-grid'
import { configureSchema as schema81 } from './schemas/png-lossless-optimize'
import { configureSchema as schema82 } from './schemas/blur-background'
import { configureSchema as schema83 } from './schemas/gaussian-blur'
import { configureSchema as schema84 } from './schemas/gif-edit'
import { configureSchema as schema85 } from './schemas/vector-trace'
import { configureSchema as schema86 } from './schemas/thumbhash'
import { configureSchema as schema87 } from './schemas/svg-rasterize'
import { configureSchema as schema88 } from './schemas/svg-optimize'
import { configureSchema as schema89 } from './schemas/date-stamp'

export const configureSchema: Record<ToolkitApiTool, Record<string, unknown>> = {
  'exif-cleaner': schema0,
  'trim-image-borders': schema1,
  'image-diff': schema2,
  'image-size-report': schema3,
  'nine-grid-slice': schema4,
  'colorblind-sim': schema5,
  'region-mosaic': schema6,
  'palette-css': schema7,
  'blurhash': schema8,
  'icc-viewer': schema9,
  'color-replace': schema10,
  'animation-frames': schema11,
  'extract-thumbnail': schema12,
  'histogram-view': schema13,
  'watermark': schema14,
  'metadata-compare': schema15,
  'unsharp-mask': schema16,
  'chroma-key': schema17,
  'exif-rename': schema18,
  'long-image-slice': schema19,
  'rgb-split': schema20,
  'magic-format-detect': schema21,
  'flatten-background': schema22,
  'pixel-nearest': schema23,
  'circle-crop': schema24,
  'threshold': schema25,
  'color-picker-contrast': schema26,
  'exif-copyright': schema27,
  'batch-flip': schema28,
  'normal-map': schema29,
  'add-border': schema30,
  'duotone': schema31,
  'alpha-extract': schema32,
  'color-correct': schema33,
  'pwa-icons': schema34,
  'blank-detect': schema35,
  'blend-modes': schema36,
  'sprite-split': schema37,
  'blur-detect': schema38,
  'sprite-pack': schema39,
  'exposure-detect': schema40,
  'scale-measure': schema41,
  'percent-crop': schema42,
  'channel-merge': schema43,
  'rotate-expand': schema44,
  'mask-coverage': schema45,
  'median-denoise': schema46,
  'alpha-mask': schema47,
  'histogram-equalize': schema48,
  'emboss': schema49,
  'connected-components': schema50,
  'dither': schema51,
  'clahe': schema52,
  'sha256-dedupe': schema53,
  'warp-polar': schema54,
  'cmyk-separation': schema55,
  'damaged-detect': schema56,
  levels: schema57,
  defringe: schema58,
  'template-match': schema59,
  'edge-detect': schema60,
  'alpha-shadow': schema61,
  ssim: schema62,
  'perspective-straighten': schema63,
  'mask-composite': schema64,
  'phash-group': schema65,
  'responsive-pack': schema66,
  deskew: schema67,
  posterize: schema68,
  'multipage-tiff': schema69,
  'oil-paint': schema70,
  reflection: schema71,
  'images-to-pdf': schema72,
  'alpha-feather': schema73,
  'adaptive-threshold': schema74,
  'tiff-split': schema75,
  'motion-blur': schema76,
  sketch: schema77,
  'png-palette-quantize': schema78,
  'frames-to-gif': schema79,
  'pixel-grid': schema80,
  'png-lossless-optimize': schema81,
  'blur-background': schema82,
  'gaussian-blur': schema83,
  'gif-edit': schema84,
  'vector-trace': schema85,
  thumbhash: schema86,
  'svg-rasterize': schema87,
  'svg-optimize': schema88,
  'date-stamp': schema89,
}

export function toolkitMethods(tool: ToolkitApiTool): ToolkitMethodDescriptor[] {
  return buildMethods(tool, configureSchema[tool])
}
