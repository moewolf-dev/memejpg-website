<template>
  <div
    v-if="modelValue"
    class="tk-modal-backdrop"
    role="presentation"
    @click.self="emit('update:modelValue', false)"
  >
    <div class="tk-modal" role="dialog" aria-modal="true" :aria-label="$t('imageToolkit.automationOpen')" :data-testid="`${testIdPrefix}-api-dialog`">
      <div class="tk-modal-head">
        <h2>{{ $t('imageToolkit.automationOpen') }}</h2>
        <button type="button" class="tk-btn tk-btn-sm" :aria-label="$t('imageToolkit.cancel')" @click="emit('update:modelValue', false)">
          ×
        </button>
      </div>
      <div class="tk-row tk-i30" >
        <code class="tk-mono" :data-testid="`${testIdPrefix}-api-namespace`">{{ namespace }}</code>
      </div>
      <pre :data-testid="`${testIdPrefix}-api-example`"><code>{{ example }}</code></pre>
      <p class="tk-muted">capabilities · getConfig · configure · listFiles · process · getJob · cancel · getLastError · schema</p>
      <a class="tk-mono" :href="`/docs#${slug}`" target="_blank" rel="noopener">{{ `/docs#${slug}` }}</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ToolkitApiTool } from '../automation/schema-core'

const props = defineProps<{
  modelValue: boolean
  namespace: string
  slug: string
  tool: ToolkitApiTool
  testIdPrefix: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

// Per-tool input test-id:file pairs and download button test ids; unlisted tools use the shared defaults.
const INPUTS: Partial<Record<ToolkitApiTool, string>> = {
  'image-diff': 'diff-file-a:before.png|diff-file-b:after.png',
  'metadata-compare': 'meta-file-a:before.jpg|meta-file-b:after.jpg',
  'exif-rename': 'rename-file-input:a.jpg|rename-file-input:b.jpg',
  'magic-format-detect': 'magic-file-input:mystery.bin',
  'batch-flip': 'flip-file-input:a.png|flip-file-input:b.png',
  'blank-detect': 'blank-file-input:a.png|blank-file-input:b.png',
  'blend-modes': 'blend-file-input:base.png,top.png',
  'sprite-split': 'sprite-file-input:sheet.png',
  'blur-detect': 'blur-file-input:sharp.png,soft.png',
  'sprite-pack': 'pack-file-input:a.png,b.png',
  'channel-merge': 'merge-file-input:r.png,g.png,b.png',
  'template-match': 'match-file-input:image.png,template.png',
  ssim: 'ssim-file-input:image-a.png,image-b.png',
  'mask-composite': 'maskcomp-file-input:foreground.png,background.png,mask.png',
  'phash-group': 'phash-file-input:a.png,b.png',
  'responsive-pack': 'resp-file-input:photo.png',
  deskew: 'deskew-file-input:scan.png',
  posterize: 'posterize-file-input:photo.png',
  'multipage-tiff': 'tiff-file-input:page1.png,page2.png',
  'oil-paint': 'oil-file-input:photo.png',
  reflection: 'reflect-file-input:photo.png',
  'images-to-pdf': 'pdf-file-input:page1.png,page2.png',
  'alpha-feather': 'feather-file-input:photo.png',
  'adaptive-threshold': 'adaptive-file-input:scan.png',
  'tiff-split': 'tiffsplit-file-input:multi-page.tiff',
  'motion-blur': 'motion-file-input:photo.png',
  sketch: 'sketch-file-input:photo.png',
  'png-palette-quantize': 'quant-file-input:photo.png',
  'frames-to-gif': 'gifseq-file-input:a.png,b.png',
  'pixel-grid': 'pgrid-file-input:photo.png',
  'png-lossless-optimize': 'pngopt-file-input:photo.png',
  'blur-background': 'blurbg-file-input:photo.png',
  'gaussian-blur': 'gauss-file-input:photo.png',
  'gif-edit': 'gifedit-file-input:animation.gif',
  'vector-trace': 'vtrace-file-input:photo.png',
  thumbhash: 'thumbhash-file-input:photo.png',
  'svg-rasterize': 'svgraster-file-input:diagram.svg',
  'svg-optimize': 'svgopt-file-input:diagram.svg',
  'date-stamp': 'datestamp-file-input:photo.jpg',
}
const CLICKS: Partial<Record<ToolkitApiTool, string>> = {
  'image-size-report': 'size-export-json',
  'nine-grid-slice': 'slice-download-zip',
  'colorblind-sim': 'color-download-0',
  'palette-css': 'palette-download-css',
  blurhash: 'blurhash-download-txt',
  'animation-frames': 'frames-download-zip',
  watermark: 'watermark-download-0',
  'long-image-slice': 'longslice-download-zip',
  'rgb-split': 'split-download-zip',
  'batch-flip': 'flip-download-zip',
  'blank-detect': 'blank-download-report',
  'blur-detect': 'blur-download-report',
  'exif-cleaner': 'exif-download-zip',
  'trim-image-borders': 'trim-download-zip',
  'phash-group': 'phash-download-json',
  'responsive-pack': 'resp-download-zip',
  'multipage-tiff': 'tiff-download',
  'images-to-pdf': 'pdf-download',
  'tiff-split': 'tiffsplit-download',
  'date-stamp': 'datestamp-download',
}

const example = computed(() => {
  const ns = `window.${props.namespace}.v1`
  const input = INPUTS[props.tool] ?? `${props.tool === 'exif-cleaner' ? 'exif' : props.testIdPrefix}-file-input:photo.png`
  const steps = input.split('|').map((pair) => {
    const [id, file = 'photo.png'] = pair.split(':')
    const files = file.split(',')
    return `await page.setInputFiles('[data-testid="${id}"]', ${files.length > 1 ? `[${files.map((name) => `'./${name}'`).join(', ')}]` : `'./${file}'`})`
  })
  const click = CLICKS[props.tool] ?? `${props.testIdPrefix}-download`
  if (props.tool === 'color-picker-contrast') {
    return [
      ...steps,
      `await page.getByTestId('contrast-image').click()`,
      `const report = await page.evaluate(() => ${ns}.inspect())`,
      `await page.click('[data-testid="contrast-copy-ratio"]')`,
    ].join('\n')
  }
  return [
    ...steps,
    `await page.evaluate(() => ${ns}.configure({}))`,
    `const started = await page.evaluate(() => ${ns}.process())`,
    `let job; do { await page.waitForTimeout(100)`,
    `  job = await page.evaluate(({ jobId }) => ${ns}.getJob({ jobId }), { jobId: started.value.jobId })`,
    `} while (job.value.status === 'running')`,
    `await page.click('[data-testid="${click}"]')`,
  ].join('\n')
})
</script>
