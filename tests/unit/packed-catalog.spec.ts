import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { SITE_CATALOG } from '../../src/locales/catalog'
import { DOCS_CATALOG } from '../../src/docs/catalog'
import { CATALOG as COLLAGE_CATALOG } from '../../sub/batch-image-collage/i18n/catalog'
import { DOCUMENT_PHOTO_CATALOG } from '../../sub/document-photo-resizer/i18n/catalog'
import { IMAGE_FIT_CATALOG } from '../../sub/image-fit-tools/i18n/catalog'
import { validatePackedCatalog } from '../../sub/image-fit-tools/i18n/packed'
import { SOCIAL_AVATAR_CATALOG } from '../../sub/social-avatar-maker/i18n/catalog'
import { IMAGE_TOOLKIT_CATALOG } from '../../sub/image-toolkit/i18n/catalog'
import { edgeB28Catalog } from '../../sub/edge-detect/i18n'
import { shadowB28Catalog } from '../../sub/alpha-shadow/i18n'
import { ssimB28Catalog } from '../../sub/ssim/i18n'
import { straightenB29Catalog } from '../../sub/perspective-straighten/i18n'
import { maskCompositeB29Catalog } from '../../sub/mask-composite/i18n'
import { phashB29Catalog } from '../../sub/phash-group/i18n'
import { responsiveB30Catalog } from '../../sub/responsive-pack/i18n'
import { deskewB30Catalog } from '../../sub/deskew/i18n'
import { posterizeB30Catalog } from '../../sub/posterize/i18n'
import { multipageTiffB31Catalog } from '../../sub/multipage-tiff/i18n'
import { oilPaintB31Catalog } from '../../sub/oil-paint/i18n'
import { reflectionB31Catalog } from '../../sub/reflection/i18n'
import { imagesToPdfB32Catalog } from '../../sub/images-to-pdf/i18n'
import { alphaFeatherB32Catalog } from '../../sub/alpha-feather/i18n'
import { adaptiveThresholdB32Catalog } from '../../sub/adaptive-threshold/i18n'
import { tiffSplitB33Catalog } from '../../sub/tiff-split/i18n'
import { motionBlurB33Catalog } from '../../sub/motion-blur/i18n'
import { sketchB33Catalog } from '../../sub/sketch/i18n'
import { pngPaletteQuantizeB34Catalog } from '../../sub/png-palette-quantize/i18n'
import { framesToGifB34Catalog } from '../../sub/frames-to-gif/i18n'
import { pixelGridB34Catalog } from '../../sub/pixel-grid/i18n'
import { pngLosslessOptimizeB35Catalog } from '../../sub/png-lossless-optimize/i18n'
import { blurBackgroundB35Catalog } from '../../sub/blur-background/i18n'
import { gaussianBlurB35Catalog } from '../../sub/gaussian-blur/i18n'
import { gifEditB36Catalog } from '../../sub/gif-edit/i18n'
import { vectorTraceB36Catalog } from '../../sub/vector-trace/i18n'
import { thumbhashB36Catalog } from '../../sub/thumbhash/i18n'
import { svgRasterizeB37Catalog } from '../../sub/svg-rasterize/i18n'
import { svgOptimizeB37Catalog } from '../../sub/svg-optimize/i18n'
import { dateStampB37Catalog } from '../../sub/date-stamp/i18n'

describe('packed catalogs', () => {
  it('keeps all shipped catalogs free of delimiter conflicts and balanced across eight locales', () => {
    for (const catalog of [
      SITE_CATALOG,
      COLLAGE_CATALOG,
      IMAGE_FIT_CATALOG,
      DOCUMENT_PHOTO_CATALOG,
      SOCIAL_AVATAR_CATALOG,
      IMAGE_TOOLKIT_CATALOG,
      edgeB28Catalog,
      shadowB28Catalog,
      ssimB28Catalog,
      straightenB29Catalog,
      maskCompositeB29Catalog,
      phashB29Catalog,
      responsiveB30Catalog,
      deskewB30Catalog,
      posterizeB30Catalog,
      multipageTiffB31Catalog,
      oilPaintB31Catalog,
      reflectionB31Catalog,
      imagesToPdfB32Catalog,
      alphaFeatherB32Catalog,
      adaptiveThresholdB32Catalog,
      tiffSplitB33Catalog,
      motionBlurB33Catalog,
      sketchB33Catalog,
      pngPaletteQuantizeB34Catalog,
      framesToGifB34Catalog,
      pixelGridB34Catalog,
      pngLosslessOptimizeB35Catalog,
      blurBackgroundB35Catalog,
      gaussianBlurB35Catalog,
      gifEditB36Catalog,
      vectorTraceB36Catalog,
      thumbhashB36Catalog,
      svgRasterizeB37Catalog,
      svgOptimizeB37Catalog,
      dateStampB37Catalog,
      DOCS_CATALOG,
    ]) {
      expect(validatePackedCatalog(catalog)).toEqual([])
    }
    const lazyDocs = JSON.parse(readFileSync('public/docs-i18n.json', 'utf8'))
    expect(validatePackedCatalog(lazyDocs)).toEqual([])
  })

  it('rejects future delimiter conflicts instead of silently mis-unpacking rows', () => {
    const conflictedValue = validatePackedCatalog({
      keys: 'docs.title]docs.subtitle',
      values: Array.from({ length: 8 }, () => 'Hello[world[Title').join('|'),
    })
    expect(conflictedValue.join('\n')).toContain('row 0 has 3 values for 2 keys (delimiter conflict)')
    const conflictedDelimiter = validatePackedCatalog({ keys: 'a]b', values: Array.from({ length: 8 }, () => 'x]y[z').join('|') })
    expect(conflictedDelimiter.join('\n')).toContain('row 0 contains a reserved delimiter character')

    const conflictedKey = validatePackedCatalog({ keys: 'docs.title]bad|key', values: Array.from({ length: 8 }, () => 'a[b').join('|') })
    expect(conflictedKey.join('\n')).toContain('keys contain an empty key or reserved delimiter conflict')
    const badRows = validatePackedCatalog({ keys: 'a', values: 'x|y' })
    expect(badRows.join('\n')).toContain('catalog has 2 locale rows, expected 8')
  })
})
