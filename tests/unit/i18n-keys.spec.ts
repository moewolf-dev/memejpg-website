import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { messages } from '../../src/plugins/i18n'
import { collageMessages } from '../../sub/batch-image-collage/i18n'
import { imageFitMessages } from '../../sub/image-fit-tools/i18n'
import { documentPhotoMessages } from '../../sub/document-photo-resizer/i18n/messages'
import { socialAvatarMessages } from '../../sub/social-avatar-maker/i18n/messages'
import { imageToolkitMessages } from '../../sub/image-toolkit/i18n/messages'
import { docsMessages } from '../../src/docs/messages'
import { expandFitCatalog } from '../../sub/image-fit-tools/i18n/base'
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

/**
 * Every `$t('...')` / `t('...')` key must exist.
 *
 * The i18n parity tests compare dictionaries with each other; they cannot see a typo
 * in the template. `$t('ui.onlineTools')` shipped once and rendered the raw key in the
 * footer, which no test caught.
 */

const ROOTS = ['src', 'sub']

function walk(directory: string, out: string[] = []): string[] {
  for (const entry of readdirSync(directory)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue
    const full = path.join(directory, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (/\.(vue|ts)$/.test(entry) && !entry.endsWith('.spec.ts')) out.push(full)
  }
  return out
}

function keyExists(tree: Record<string, unknown>, key: string): boolean {
  return key.split('.').reduce<unknown>((node, segment) => {
    if (typeof node !== 'object' || node === null) return undefined
    return (node as Record<string, unknown>)[segment]
  }, tree) !== undefined
}

const files = ROOTS.flatMap((root) => walk(path.join(process.cwd(), root)))
const site = messages.en as unknown as Record<string, unknown>
const tool = collageMessages.en as Record<string, unknown>
const dictionaries = [
  site,
  tool,
  imageFitMessages.en as Record<string, unknown>,
  documentPhotoMessages.en as Record<string, unknown>,
  socialAvatarMessages.en as Record<string, unknown>,
  imageToolkitMessages.en as Record<string, unknown>,
  expandFitCatalog(edgeB28Catalog, 'en'),
  expandFitCatalog(shadowB28Catalog, 'en'),
  expandFitCatalog(ssimB28Catalog, 'en'),
  expandFitCatalog(straightenB29Catalog, 'en'),
  expandFitCatalog(maskCompositeB29Catalog, 'en'),
  expandFitCatalog(phashB29Catalog, 'en'),
  expandFitCatalog(responsiveB30Catalog, 'en'),
  expandFitCatalog(deskewB30Catalog, 'en'),
  expandFitCatalog(posterizeB30Catalog, 'en'),
  expandFitCatalog(multipageTiffB31Catalog, 'en'),
  expandFitCatalog(oilPaintB31Catalog, 'en'),
  expandFitCatalog(reflectionB31Catalog, 'en'),
  expandFitCatalog(imagesToPdfB32Catalog, 'en'),
  expandFitCatalog(alphaFeatherB32Catalog, 'en'),
  expandFitCatalog(adaptiveThresholdB32Catalog, 'en'),
  expandFitCatalog(tiffSplitB33Catalog, 'en'),
  expandFitCatalog(motionBlurB33Catalog, 'en'),
  expandFitCatalog(sketchB33Catalog, 'en'),
  expandFitCatalog(pngPaletteQuantizeB34Catalog, 'en'),
  expandFitCatalog(framesToGifB34Catalog, 'en'),
  expandFitCatalog(pixelGridB34Catalog, 'en'),
  expandFitCatalog(pngLosslessOptimizeB35Catalog, 'en'),
  expandFitCatalog(blurBackgroundB35Catalog, 'en'),
  expandFitCatalog(gaussianBlurB35Catalog, 'en'),
  expandFitCatalog(gifEditB36Catalog, 'en'),
  expandFitCatalog(vectorTraceB36Catalog, 'en'),
  expandFitCatalog(thumbhashB36Catalog, 'en'),
  expandFitCatalog(svgRasterizeB37Catalog, 'en'),
  expandFitCatalog(svgOptimizeB37Catalog, 'en'),
  expandFitCatalog(dateStampB37Catalog, 'en'),
  docsMessages.en as Record<string, unknown>,
]

describe('i18n key usage', () => {
  it('resolves every static key used in a template or script', () => {
    const missing: string[] = []
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      // `(?<![\w$])t(` excludes createElement('script'), meta('link'), etc.
      for (const match of source.matchAll(/(?<![\w$])\$?t\(\s*'([a-zA-Z][\w.]*)'/g)) {
        const key = match[1]
        if (!dictionaries.some((dictionary) => keyExists(dictionary, key))) {
          missing.push(`${path.relative(process.cwd(), file)}: ${key}`)
        }
      }
    }
    expect(missing).toEqual([])
  })
})
