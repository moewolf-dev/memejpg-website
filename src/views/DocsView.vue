<template>
  <v-container class="py-10 docs-page" data-testid="docs-page">
    <header class="mb-8">
      <v-chip color="primary" variant="tonal" size="small" class="mb-3">{{ $t('docs.updated') }}</v-chip>
      <h1 class="text-h3 font-weight-bold text-high-emphasis font-modern mb-3">{{ $t('docs.title') }}</h1>
      <p class="text-body-1 text-medium-emphasis mb-5" style="max-width: 760px">{{ $t('docs.subtitle') }}</p>
      <v-text-field
        v-model="query"
        :label="$t('docs.search')"
        prepend-inner-icon="mdi-magnify"
        clearable
        variant="outlined"
        density="comfortable"
        hide-details
        style="max-width: 520px"
        data-testid="docs-search"
      />
    </header>

    <section class="mb-10" aria-labelledby="docs-in-site-title">
      <h2 id="docs-in-site-title" class="text-h5 font-weight-bold mb-4">{{ $t('docs.inSiteTitle') }}</h2>
      <v-row>
        <v-col
          v-for="guide in visibleGuides"
          :id="guide.slug"
          :key="guide.slug"
          cols="12"
          lg="4"
          md="6"
        >
          <v-card
            variant="flat"
            class="glass-card pa-5 h-100 d-flex flex-column docs-guide"
            :data-testid="`docs-guide-${guide.slug}`"
          >
            <h3 class="text-h6 font-weight-bold text-high-emphasis mb-2">{{ $t(guide.titleKey ?? `${guide.key}.title`) }}</h3>
            <p class="text-body-2 text-medium-emphasis mb-4">{{ $t(guide.summaryKey ?? `${guide.key}.summary`) }}</p>

            <template v-if="stepsFor(guide.key).length">
              <h4 class="text-subtitle-2 font-weight-bold mb-2">{{ $t('docs.steps') }}</h4>
              <ol class="docs-list text-body-2 mb-4">
                <li v-for="stepKey in stepsFor(guide.key)" :key="stepKey">{{ $t(stepKey) }}</li>
              </ol>
            </template>

            <template v-if="tipsFor(guide.key).length">
              <h4 class="text-subtitle-2 font-weight-bold mb-2">{{ $t('docs.tips') }}</h4>
              <ul class="docs-list text-body-2 mb-5">
                <li v-for="tipKey in tipsFor(guide.key)" :key="tipKey">{{ $t(tipKey) }}</li>
              </ul>
            </template>

            <v-spacer />
            <v-btn
              color="primary"
              variant="tonal"
              :to="guide.route"
              :data-testid="`docs-open-${guide.slug}`"
            >
              {{ $t('docs.openTool') }}
              <v-icon end icon="mdi-arrow-right" />
            </v-btn>
          </v-card>
        </v-col>
      </v-row>
    </section>

    <section aria-labelledby="docs-more-title">
      <h2 id="docs-more-title" class="text-h5 font-weight-bold mb-2">{{ $t('docs.moreTitle') }}</h2>
      <p class="text-body-2 text-medium-emphasis mb-4">{{ $t('docs.moreSubtitle') }}</p>
      <v-row>
        <v-col v-for="tool in visibleMoreTools" :key="tool.id" cols="12" sm="6" md="4" lg="3">
          <a :href="tool.url" target="_blank" rel="noopener noreferrer" class="text-decoration-none d-block h-100">
            <v-card variant="flat" class="glass-card pa-4 h-100 docs-tool-card">
              <div class="d-flex align-center ga-3 mb-2">
                <div class="rounded-lg pa-2 bg-surface-variant text-primary">
                  <v-icon size="22">{{ tool.icon }}</v-icon>
                </div>
                <h3 class="text-subtitle-1 font-weight-bold text-high-emphasis">{{ $t(tool.nameKey) }}</h3>
              </div>
              <p class="text-body-2 text-medium-emphasis mb-3">{{ $t(tool.descriptionKey) }}</p>
              <span class="text-caption text-primary font-weight-bold">
                {{ $t('docs.openTool') }}
                <v-icon size="14" icon="mdi-open-in-new" />
              </span>
            </v-card>
          </a>
        </v-col>
      </v-row>
    </section>

    <p v-if="noResults" class="text-body-2 text-medium-emphasis mt-6" data-testid="docs-no-results">
      {{ $t('docs.noResults') }}
    </p>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import '../docs/i18n'
import { tools } from '../data/tools'

interface GuideDefinition {
  slug: string
  route: string
  key: string
  titleKey?: string
  summaryKey?: string
}

const guides: GuideDefinition[] = [
  { slug: 'batch-image-collage', route: '/tools/batch-image-collage', key: 'docs.collage' },
  { slug: 'document-photo-resizer', route: '/tools/document-photo-resizer', key: 'docs.document' },
  { slug: 'social-avatar-maker', route: '/tools/social-avatar-maker', key: 'docs.avatar' },
  { slug: 'exif-cleaner', route: '/tools/exif-cleaner', key: 'exif-cleaner', titleKey: 'tools.exifCleaner.name', summaryKey: 'tools.exifCleaner.description' },
  { slug: 'trim-image-borders', route: '/tools/trim-image-borders', key: 'trim-image-borders', titleKey: 'tools.trimBorders.name', summaryKey: 'tools.trimBorders.description' },
  { slug: 'image-diff', route: '/tools/image-diff', key: 'image-diff', titleKey: 'tools.imageDiff.name', summaryKey: 'tools.imageDiff.description' },
  { slug: 'image-size-report', route: '/tools/image-size-report', key: 'image-size-report', titleKey: 'tools.imageSizeReport.name', summaryKey: 'tools.imageSizeReport.description' },
  { slug: 'nine-grid-slice', route: '/tools/nine-grid-slice', key: 'nine-grid-slice', titleKey: 'tools.nineGridSlice.name', summaryKey: 'tools.nineGridSlice.description' },
  { slug: 'colorblind-sim', route: '/tools/colorblind-sim', key: 'colorblind-sim', titleKey: 'tools.colorblindSim.name', summaryKey: 'tools.colorblindSim.description' },
  { slug: 'region-mosaic', route: '/tools/region-mosaic', key: 'region-mosaic', titleKey: 'tools.regionMosaic.name', summaryKey: 'tools.regionMosaic.description' },
  { slug: 'palette-css', route: '/tools/palette-css', key: 'palette-css', titleKey: 'tools.paletteCss.name', summaryKey: 'tools.paletteCss.description' },
  { slug: 'blurhash', route: '/tools/blurhash', key: 'blurhash', titleKey: 'tools.blurhash.name', summaryKey: 'tools.blurhash.description' },
  { slug: 'icc-viewer', route: '/tools/icc-viewer', key: 'icc-viewer', titleKey: 'tools.iccViewer.name', summaryKey: 'tools.iccViewer.description' },
  { slug: 'color-replace', route: '/tools/color-replace', key: 'color-replace', titleKey: 'tools.colorReplace.name', summaryKey: 'tools.colorReplace.description' },
  { slug: 'animation-frames', route: '/tools/animation-frames', key: 'animation-frames', titleKey: 'tools.animationFrames.name', summaryKey: 'tools.animationFrames.description' },
  { slug: 'extract-thumbnail', route: '/tools/extract-thumbnail', key: 'extract-thumbnail', titleKey: 'tools.extractThumbnail.name', summaryKey: 'tools.extractThumbnail.description' },
  { slug: 'histogram-view', route: '/tools/histogram-view', key: 'histogram-view', titleKey: 'tools.histogramView.name', summaryKey: 'tools.histogramView.description' },
  { slug: 'watermark', route: '/tools/watermark', key: 'watermark', titleKey: 'tools.watermark.name', summaryKey: 'tools.watermark.description' },
  { slug: 'metadata-compare', route: '/tools/metadata-compare', key: 'metadata-compare', titleKey: 'tools.metadataCompare.name', summaryKey: 'tools.metadataCompare.description' },
  { slug: 'unsharp-mask', route: '/tools/unsharp-mask', key: 'unsharp-mask', titleKey: 'tools.unsharpMask.name', summaryKey: 'tools.unsharpMask.description' },
  { slug: 'chroma-key', route: '/tools/chroma-key', key: 'chroma-key', titleKey: 'tools.chromaKey.name', summaryKey: 'tools.chromaKey.description' },
  { slug: 'exif-rename', route: '/tools/exif-rename', key: 'exif-rename', titleKey: 'tools.exifRename.name', summaryKey: 'tools.exifRename.description' },
  { slug: 'long-image-slice', route: '/tools/long-image-slice', key: 'long-image-slice', titleKey: 'tools.longImageSlice.name', summaryKey: 'tools.longImageSlice.description' },
  { slug: 'rgb-split', route: '/tools/rgb-split', key: 'rgb-split', titleKey: 'tools.rgbSplit.name', summaryKey: 'tools.rgbSplit.description' },
  { slug: 'magic-format-detect', route: '/tools/magic-format-detect', key: 'magic-format-detect', titleKey: 'tools.magicFormatDetect.name', summaryKey: 'tools.magicFormatDetect.description' },
  { slug: 'flatten-background', route: '/tools/flatten-background', key: 'flatten-background', titleKey: 'tools.flattenBackground.name', summaryKey: 'tools.flattenBackground.description' },
  { slug: 'pixel-nearest', route: '/tools/pixel-nearest', key: 'pixel-nearest', titleKey: 'tools.pixelNearest.name', summaryKey: 'tools.pixelNearest.description' },
  { slug: 'circle-crop', route: '/tools/circle-crop', key: 'circle-crop', titleKey: 'tools.circleCrop.name', summaryKey: 'tools.circleCrop.description' },
  { slug: 'threshold', route: '/tools/threshold', key: 'threshold', titleKey: 'tools.threshold.name', summaryKey: 'tools.threshold.description' },
  { slug: 'color-picker-contrast', route: '/tools/color-picker-contrast', key: 'color-picker-contrast', titleKey: 'tools.colorPickerContrast.name', summaryKey: 'tools.colorPickerContrast.description' },
  { slug: 'exif-copyright', route: '/tools/exif-copyright', key: 'exif-copyright', titleKey: 'tools.exifCopyright.name', summaryKey: 'tools.exifCopyright.description' },
  { slug: 'batch-flip', route: '/tools/batch-flip', key: 'batch-flip', titleKey: 'tools.batchFlip.name', summaryKey: 'tools.batchFlip.description' },
  { slug: 'normal-map', route: '/tools/normal-map', key: 'normal-map', titleKey: 'tools.normalMap.name', summaryKey: 'tools.normalMap.description' },
  { slug: 'add-border', route: '/tools/add-border', key: 'add-border', titleKey: 'tools.addBorder.name', summaryKey: 'tools.addBorder.description' },
  { slug: 'duotone', route: '/tools/duotone', key: 'duotone', titleKey: 'tools.duotone.name', summaryKey: 'tools.duotone.description' },
  { slug: 'alpha-extract', route: '/tools/alpha-extract', key: 'alpha-extract', titleKey: 'tools.alphaExtract.name', summaryKey: 'tools.alphaExtract.description' },
  { slug: 'color-correct', route: '/tools/color-correct', key: 'color-correct', titleKey: 'tools.colorCorrect.name', summaryKey: 'tools.colorCorrect.description' },
  { slug: 'pwa-icons', route: '/tools/pwa-icons', key: 'pwa-icons', titleKey: 'tools.pwaIcons.name', summaryKey: 'tools.pwaIcons.description' },
  { slug: 'blank-detect', route: '/tools/blank-detect', key: 'blank-detect', titleKey: 'tools.blankDetect.name', summaryKey: 'tools.blankDetect.description' },
  { slug: 'blend-modes', route: '/tools/blend-modes', key: 'blend-modes', titleKey: 'tools.blendModes.name', summaryKey: 'tools.blendModes.description' },
  { slug: 'sprite-split', route: '/tools/sprite-split', key: 'sprite-split', titleKey: 'tools.spriteSplit.name', summaryKey: 'tools.spriteSplit.description' },
  { slug: 'blur-detect', route: '/tools/blur-detect', key: 'blur-detect', titleKey: 'tools.blurDetect.name', summaryKey: 'tools.blurDetect.description' },
]

const { t, te } = useI18n()
const query = ref('')

function stepsFor(key: string): string[] {
  return [1, 2, 3, 4].map((index) => `${key}.step${index}`).filter((stepKey) => te(stepKey))
}

function tipsFor(key: string): string[] {
  return [1, 2].map((index) => `${key}.tip${index}`).filter((tipKey) => te(tipKey))
}

function matches(parts: string[]): boolean {
  const needle = query.value.trim().toLowerCase()
  if (needle === '') return true
  return parts.some((part) => part.toLowerCase().includes(needle))
}

const visibleGuides = computed(() =>
  guides.filter((guide) =>
    matches([
      t(guide.titleKey ?? `${guide.key}.title`),
      t(guide.summaryKey ?? `${guide.key}.summary`),
      ...stepsFor(guide.key).map((key) => t(key)),
      ...tipsFor(guide.key).map((key) => t(key)),
    ]),
  ),
)

const moreTools = tools.filter((tool) => tool.available && !tool.route && tool.url)
const visibleMoreTools = computed(() =>
  moreTools.filter((tool) => matches([t(tool.nameKey), t(tool.descriptionKey)])),
)
const noResults = computed(() => visibleGuides.value.length === 0 && visibleMoreTools.value.length === 0)

onMounted(() => {
  const id = window.location.hash.replace(/^#/, '')
  if (!id) return
  window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
})
</script>

<style scoped>
.docs-page {
  max-width: 1320px;
  scroll-margin-top: 90px;
}

.glass-card {
  background: rgba(255, 255, 255, 0.76);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.5);
}

.docs-guide {
  scroll-margin-top: 92px;
}

.docs-list {
  display: grid;
  gap: 7px;
  padding-left: 20px;
}

.docs-tool-card {
  transition: box-shadow 0.15s ease, border-color 0.15s ease;
}

.docs-tool-card:hover {
  box-shadow: 0 10px 30px -10px rgba(0, 0, 0, 0.14);
  border-color: rgba(0, 0, 0, 0.16);
}
</style>
