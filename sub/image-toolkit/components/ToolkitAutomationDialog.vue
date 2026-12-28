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
      <div class="tk-row" style="margin: 10px 0">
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
import type { ToolkitApiTool } from '../automation/schema'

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
  'color-picker-contrast': 'contrast-file-input:photo.png',
  'magic-format-detect': 'magic-file-input:mystery.bin',
  'batch-flip': 'flip-file-input:a.png|flip-file-input:b.png',
  'blank-detect': 'blank-file-input:a.png|blank-file-input:b.png',
  'blend-modes': 'blend-file-input:base.png,top.png',
  'sprite-split': 'sprite-file-input:sheet.png',
  'blur-detect': 'blur-file-input:sharp.png,soft.png',
  'sprite-pack': 'pack-file-input:a.png,b.png',
  'exposure-detect': 'exposure-file-input:photo.png',
  'scale-measure': 'scale-file-input:photo.png',
  'percent-crop': 'crop-file-input:photo.png',
  'channel-merge': 'merge-file-input:r.png,g.png,b.png',
}
const CLICKS: Partial<Record<ToolkitApiTool, string>> = {
  'image-diff': 'diff-download',
  'image-size-report': 'size-export-json',
  'nine-grid-slice': 'slice-download-zip',
  'colorblind-sim': 'color-download-0',
  'region-mosaic': 'mosaic-download',
  'palette-css': 'palette-download-css',
  blurhash: 'blurhash-download-txt',
  'icc-viewer': 'icc-download',
  'color-replace': 'replace-download',
  'animation-frames': 'frames-download-zip',
  'extract-thumbnail': 'thumb-download',
  'histogram-view': 'hist-download',
  watermark: 'watermark-download-0',
  'metadata-compare': 'meta-download',
  'unsharp-mask': 'usm-download',
  'chroma-key': 'chroma-download',
  'exif-rename': 'rename-download',
  'long-image-slice': 'longslice-download-zip',
  'rgb-split': 'split-download-zip',
  'magic-format-detect': 'magic-download',
  'flatten-background': 'flatten-download',
  'pixel-nearest': 'pixel-download',
  'circle-crop': 'crop-download',
  threshold: 'threshold-download',
  'color-picker-contrast': 'contrast-copy-ratio',
  'exif-copyright': 'copyright-download',
  'batch-flip': 'flip-download-zip',
  'normal-map': 'normal-download',
  'add-border': 'border-download',
  duotone: 'duotone-download',
  'alpha-extract': 'alpha-download',
  'color-correct': 'correct-download',
  'pwa-icons': 'pwa-download',
  'blank-detect': 'blank-download-report',
  'blend-modes': 'blend-download',
  'sprite-split': 'sprite-download',
  'blur-detect': 'blur-download-report',
  'sprite-pack': 'pack-download',
  'exposure-detect': 'exposure-download',
  'scale-measure': 'scale-download',
  'percent-crop': 'crop-download',
  'channel-merge': 'merge-download',
  'exif-cleaner': 'exif-download-zip',
  'trim-image-borders': 'trim-download-zip',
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
