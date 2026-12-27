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

const example = computed(() => {
  const ns = `window.${props.namespace}.v1`
  const run = (setup: string, click: string) =>
    `${setup}\nconst started = await page.evaluate(() => ${ns}.process())\n` +
    `const job = await page.evaluate((id) => ${ns}.getJob({ jobId: id }), started.value.jobId)\n` +
    `await page.click('[data-testid="${click}"]')`
  if (props.tool === 'image-diff') {
    return run(
      `await page.setInputFiles('[data-testid="diff-file-a"]', ['./before.png'])\n` +
        `await page.setInputFiles('[data-testid="diff-file-b"]', ['./after.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ threshold: 0.1 }))`,
      'diff-download',
    )
  }
  if (props.tool === 'image-size-report') {
    return run(`await page.setInputFiles('[data-testid="size-file-input"]', ['./photo.png'])`, 'size-export-json')
  }
  if (props.tool === 'nine-grid-slice') {
    return run(
      `await page.setInputFiles('[data-testid="slice-file-input"]', ['./square.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ fit: 'cover', format: 'png' }))`,
      'slice-download-zip',
    )
  }
  if (props.tool === 'colorblind-sim') {
    return run(
      `await page.setInputFiles('[data-testid="color-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ type: 'deuteranopia' }))`,
      'color-download-0',
    )
  }
  if (props.tool === 'region-mosaic') {
    return run(
      `await page.setInputFiles('[data-testid="mosaic-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ mode: 'solid', regions: [{ x: 10, y: 10, width: 60, height: 40 }] }))`,
      'mosaic-download',
    )
  }
  if (props.tool === 'palette-css') {
    return run(
      `await page.setInputFiles('[data-testid="palette-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ count: 5 }))`,
      'palette-download-css',
    )
  }
  if (props.tool === 'blurhash') {
    return run(
      `await page.setInputFiles('[data-testid="blurhash-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ componentX: 4, componentY: 3 }))`,
      'blurhash-download-txt',
    )
  }
  if (props.tool === 'icc-viewer') {
    return run(
      `await page.setInputFiles('[data-testid="icc-file-input"]', ['./photo.jpg'])`,
      'icc-download',
    )
  }
  if (props.tool === 'color-replace') {
    return run(
      `await page.setInputFiles('[data-testid="replace-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ target: '#ff0000', replacement: '#00ff00', tolerance: 10 }))`,
      'replace-download',
    )
  }
  if (props.tool === 'animation-frames') {
    return run(
      `await page.setInputFiles('[data-testid="frames-file-input"]', ['./anim.gif'])`,
      'frames-download-zip',
    )
  }
  if (props.tool === 'extract-thumbnail') {
    return run(
      `await page.setInputFiles('[data-testid="thumb-file-input"]', ['./photo.jpg'])`,
      'thumb-download',
    )
  }
  if (props.tool === 'histogram-view') {
    return run(
      `await page.setInputFiles('[data-testid="hist-file-input"]', ['./photo.png'])`,
      'hist-download',
    )
  }
  if (props.tool === 'watermark') {
    return run(
      `await page.setInputFiles('[data-testid="watermark-file-input"]', ['./photo.png'])`,
      'watermark-download-0',
    )
  }
  if (props.tool === 'metadata-compare') {
    return run(
      `await page.setInputFiles('[data-testid="meta-file-a"]', ['./before.jpg'])\n` +
        `await page.setInputFiles('[data-testid="meta-file-b"]', ['./after.jpg'])`,
      'meta-download',
    )
  }
  if (props.tool === 'unsharp-mask') {
    return run(
      `await page.setInputFiles('[data-testid="usm-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ radius: 2, amount: 120, threshold: 4 }))`,
      'usm-download',
    )
  }
  if (props.tool === 'chroma-key') {
    return run(
      `await page.setInputFiles('[data-testid="chroma-file-input"]', ['./green-screen.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ keyColor: '#00ff00', tolerance: 20, edgeMode: 'soft', softness: 25 }))`,
      'chroma-download',
    )
  }
  if (props.tool === 'exif-rename') {
    return run(
      `await page.setInputFiles('[data-testid="rename-file-input"]', ['./a.jpg', './b.jpg'])\n` +
        `await page.evaluate(() => ${ns}.configure({ prefix: 'trip', includeOriginalName: true }))`,
      'rename-download',
    )
  }
  if (props.tool === 'long-image-slice') {
    return run(
      `await page.setInputFiles('[data-testid="longslice-file-input"]', ['./long.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ height: 1000, format: 'png' }))`,
      'longslice-download-zip',
    )
  }
  if (props.tool === 'rgb-split') {
    return run(`await page.setInputFiles('[data-testid="split-file-input"]', ['./photo.png'])`, 'split-download-zip')
  }
  if (props.tool === 'magic-format-detect') {
    return run(`await page.setInputFiles('[data-testid="magic-file-input"]', ['./mystery.bin'])`, 'magic-download')
  }
  if (props.tool === 'flatten-background') {
    return run(
      `await page.setInputFiles('[data-testid="flatten-file-input"]', ['./transparent.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ background: '#ffffff', format: 'png' }))`,
      'flatten-download',
    )
  }
  if (props.tool === 'pixel-nearest') {
    return run(
      `await page.setInputFiles('[data-testid="pixel-file-input"]', ['./sprite.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ factor: 4 }))`,
      'pixel-download',
    )
  }
  if (props.tool === 'circle-crop') {
    return run(
      `await page.setInputFiles('[data-testid="crop-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ shape: 'rounded', radius: 20 }))`,
      'crop-download',
    )
  }
  if (props.tool === 'threshold') {
    return run(
      `await page.setInputFiles('[data-testid="threshold-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ mode: 'otsu' }))`,
      'threshold-download',
    )
  }
  if (props.tool === 'color-picker-contrast') {
    return `await page.setInputFiles('[data-testid="contrast-file-input"]', ['./photo.png'])\n` +
      `await page.click('[data-testid="contrast-image"]')\n` +
      `const report = await page.evaluate(() => ${ns}.inspect())\n` +
      `await page.click('[data-testid="contrast-copy-ratio"]')`
  }
  if (props.tool === 'exif-copyright') {
    return run(
      `await page.setInputFiles('[data-testid="copyright-file-input"]', ['./photo.jpg'])\n` +
        `await page.evaluate(() => ${ns}.configure({ artist: 'Jane Doe', copyright: '© 2026 Jane Doe' }))`,
      'copyright-download',
    )
  }
  if (props.tool === 'batch-flip') {
    return run(
      `await page.setInputFiles('[data-testid="flip-file-input"]', ['./a.png', './b.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ horizontal: true, vertical: false }))`,
      'flip-download-zip',
    )
  }
  if (props.tool === 'normal-map') {
    return run(
      `await page.setInputFiles('[data-testid="normal-file-input"]', ['./height.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ strength: 5, boundary: 'clamp', green: 'opengl' }))`,
      'normal-download',
    )
  }
  if (props.tool === 'add-border') {
    return run(
      `await page.setInputFiles('[data-testid="border-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ top: 16, right: 16, bottom: 16, left: 16, color: '#ffffff' }))`,
      'border-download',
    )
  }
  if (props.tool === 'duotone') {
    return run(
      `await page.setInputFiles('[data-testid="duotone-file-input"]', ['./photo.png'])\n` +
        `await page.evaluate(() => ${ns}.configure({ shadow: '#1b1b3a', highlight: '#ffd166' }))`,
      'duotone-download',
    )
  }
  if (props.tool === 'alpha-extract') {
    return run(`await page.setInputFiles('[data-testid="alpha-file-input"]', ['./transparent.png'])`, 'alpha-download')
  }
  const prefix = props.tool === 'exif-cleaner' ? 'exif' : 'trim'
  const config = props.tool === 'exif-cleaner' ? `{ mode: 'gps' }` : `{ mode: 'transparent', tolerance: 16 }`
  return run(
    `await page.setInputFiles('[data-testid="${prefix}-file-input"]', ['./photo.png'])\n` +
      `await page.evaluate(() => ${ns}.configure(${config}))`,
    `${prefix}-download-zip`,
  )
})

</script>
