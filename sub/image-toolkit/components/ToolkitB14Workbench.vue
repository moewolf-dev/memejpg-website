<template>
  <main class="toolkit-page">
    <ToolkitHeader :title-key="titleKey" :description-key="descriptionKey" :automation-test-id="`${prefix}-automation-open`" @open="showApi = true" />
    <div class="toolkit-grid tk-i1" >
      <div class="tk-col">
        <ToolkitSingleFilePicker :prefix="prefix" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp" :entries="entries" :rejected="lastAdd?.rejected" :is-running="isRunning" :multiple="tool === 'sprite-pack' || tool === 'channel-merge' || tool === 'blend-modes' || tool === 'blur-detect' || tool === 'alpha-mask'" @add="onPick" @remove="removeFile" @clear="clearFiles" />
        <section class="tk-card">
          <template v-if="tool === 'add-border'">
            <div class="tk-row tk-i31" >
              <div v-for="side in sides" :key="side" class="tk-field tk-i32" >
                <label :for="`border-${side}`">{{ $t(`border.${side}`) }}</label>
                <input :id="`border-${side}`" :value="config[side] ?? 0" class="tk-input" type="number" min="0" max="4096" step="1" :data-testid="`border-${side}`" @input="setNumber(side, $event)" />
              </div>
            </div>
            <div class="tk-row tk-i33" >
              <div class="tk-field tk-i32" >
                <label for="border-color">{{ $t('border.color') }}</label>
                <input id="border-color" :value="config.color ?? '#ffffff'" type="color" class="tk-color" :disabled="Boolean(config.transparent)" data-testid="border-color" @input="setText('color', $event)" />
              </div>
              <label class="tk-row tk-i34" >
                <input type="checkbox" :checked="Boolean(config.transparent)" data-testid="border-transparent" @change="setBool('transparent', $event)" />
                <span>{{ $t('border.transparent') }}</span>
              </label>
            </div>
          </template>
          <div v-if="tool === 'duotone'" class="tk-row">
            <div class="tk-field tk-i32" >
              <label for="duotone-shadow-input">{{ $t('duotone.shadow') }}</label>
              <input id="duotone-shadow-input" :value="config.shadow ?? '#1b1b3a'" type="color" class="tk-color" data-testid="duotone-shadow" @input="setText('shadow', $event)" />
            </div>
            <div class="tk-field tk-i32" >
              <label for="duotone-highlight-input">{{ $t('duotone.highlight') }}</label>
              <input id="duotone-highlight-input" :value="config.highlight ?? '#ffd166'" type="color" class="tk-color" data-testid="duotone-highlight" @input="setText('highlight', $event)" />
            </div>
          </div>
          <template v-if="tool === 'blend-modes'">
            <div class="tk-field">
              <label for="blend-mode">{{ $t('blend.mode') }}</label>
              <select id="blend-mode" class="tk-input" :value="config.mode" data-testid="blend-mode" @change="setSelect('mode', $event)">
                <option v-for="mode in BLEND_MODES" :key="mode" :value="mode">{{ $t(`blend.${mode}`) }}</option>
              </select>
            </div>
            <div class="tk-field">
              <label for="blend-align">{{ $t('blend.align') }}</label>
              <select id="blend-align" class="tk-input" :value="config.align" data-testid="blend-align" @change="setSelect('align', $event)">
                <option value="center">{{ $t('blend.center') }}</option>
                <option value="top-left">{{ $t('blend.topLeft') }}</option>
                <option value="bottom-right">{{ $t('blend.bottomRight') }}</option>
              </select>
            </div>
          </template>
          <div v-if="tool === 'sprite-split'" class="tk-field">
            <label for="sprite-json">{{ $t('sprite.frames') }}</label>
            <textarea id="sprite-json" class="tk-input tk-i35" rows="5" spellcheck="false"  :value="framesText" placeholder='{"frames":[{"name":"idle","x":0,"y":0,"w":16,"h":16}]}' data-testid="sprite-json" @input="onFramesInput"></textarea>
          </div>
          <div v-if="tool === 'blur-detect'" class="tk-field">
            <label for="blur-threshold">{{ $t('blur.threshold') }}</label>
            <input id="blur-threshold" class="tk-input" type="number" min="0" max="100000" step="1" :value="config.threshold" data-testid="blur-threshold" @input="setThreshold" />
          </div>
          <div v-if="tool === 'connected-components'" class="tk-field">
            <label for="components-threshold">{{ $t('threshold.value', { value: config.threshold ?? 128 }) }}</label>
            <input id="components-threshold" class="tk-input" type="number" min="0" max="255" step="1" :value="config.threshold ?? 128" data-testid="components-threshold" @input="setThreshold" />
          </div>
          <div v-if="tool === 'dither'" class="tk-row tk-i36" >
            <div class="tk-field tk-i32" >
              <label for="dither-mode">{{ $t('dither.mode') }}</label>
              <select id="dither-mode" class="tk-input" :value="config.mode" data-testid="dither-mode" @change="setSelect('mode', $event)">
                <option v-for="mode in DITHER_MODES" :key="mode" :value="mode">{{ mode === 'bayer' ? 'Bayer' : 'Floyd–Steinberg' }}</option>
              </select>
            </div>
            <div class="tk-field tk-i32" >
              <label for="dither-levels">{{ $t('dither.levels') }}</label>
              <select id="dither-levels" class="tk-input" :value="config.levels" data-testid="dither-levels" @change="setNumber('levels', $event)">
                <option v-for="level in DITHER_LEVELS" :key="level" :value="level">{{ level }}</option>
              </select>
            </div>
          </div>
          <div v-if="tool === 'clahe'" class="tk-row tk-i36" >
            <div class="tk-field tk-i32" >
              <label for="clahe-clip-limit">{{ $t('clahe.clipLimit') }}</label>
              <input id="clahe-clip-limit" class="tk-input" type="number" min="1" max="10" step="0.5" :value="config.clipLimit" data-testid="clahe-clip-limit" @input="setNumber('clipLimit', $event)" />
            </div>
            <div class="tk-field tk-i32" >
              <label for="clahe-tiles">{{ $t('clahe.tiles') }}</label>
              <input id="clahe-tiles" class="tk-input" type="number" min="2" max="16" step="1" :value="config.tiles" data-testid="clahe-tiles" @input="setNumber('tiles', $event)" />
            </div>
          </div>
          <template v-if="tool === 'sprite-pack'">
            <div class="tk-row tk-i37" >
              <div class="tk-field tk-i32" >
                <label for="pack-max-width">{{ $t('pack.maxWidth') }}</label>
                <input id="pack-max-width" class="tk-input" type="number" min="4" max="8192" step="1" :value="config.maxWidth" data-testid="pack-max-width" @input="setNumber('maxWidth', $event)" />
              </div>
              <div class="tk-field tk-i32" >
                <label for="pack-padding">{{ $t('pack.padding') }}</label>
                <input id="pack-padding" class="tk-input" type="number" min="0" max="16" step="1" :value="config.padding" data-testid="pack-padding" @input="setNumber('padding', $event)" />
              </div>
            </div>
          </template>
          <template v-if="tool === 'exposure-detect'">
            <div class="tk-row tk-i37" >
              <div class="tk-field tk-i32" >
                <label for="exposure-low">{{ $t('exposure.low') }}</label>
                <input id="exposure-low" class="tk-input" type="number" min="0" max="255" step="1" :value="config.low" data-testid="exposure-low" @input="setNumber('low', $event)" />
              </div>
              <div class="tk-field tk-i32" >
                <label for="exposure-high">{{ $t('exposure.high') }}</label>
                <input id="exposure-high" class="tk-input" type="number" min="0" max="255" step="1" :value="config.high" data-testid="exposure-high" @input="setNumber('high', $event)" />
              </div>
            </div>
          </template>
          <template v-if="tool === 'scale-measure'">
            <div class="tk-row tk-i37" >
              <div class="tk-field tk-i32" >
                <label for="scale-unit-length">{{ $t('scale.length') }}</label>
                <input id="scale-unit-length" class="tk-input" type="number" min="0" step="any" :value="config.unitLength" data-testid="scale-unit-length" @input="setNumber('unitLength', $event)" />
              </div>
              <div class="tk-field tk-i32" >
                <label for="scale-unit">{{ $t('scale.unit') }}</label>
                <input id="scale-unit" class="tk-input" type="text" maxlength="8" :value="config.unit" data-testid="scale-unit" @input="setText('unit', $event)" />
              </div>
            </div>
            <div class="tk-segment tk-i25" role="group" >
              <button type="button" class="tk-seg" :class="{ active: scaleMode === 'reference' }" :aria-pressed="scaleMode === 'reference'" data-testid="scale-pick-reference" @click="setScaleMode('reference')">{{ $t('scale.reference') }}</button>
              <button type="button" class="tk-seg" :class="{ active: scaleMode === 'measure' }" :aria-pressed="scaleMode === 'measure'" data-testid="scale-pick-measure" @click="setScaleMode('measure')">{{ $t('scale.measure') }}</button>
            </div>
          </template>
          <div v-if="b15Fields.length" :class="tool === 'percent-crop' ? 'tk-row tk-i37' : ''">
            <div v-for="field in b15Fields" :key="field" class="tk-field" :class="tool === 'percent-crop' ? 'tk-i32' : ''">
              <label :for="`b15-${field}`">{{ $t(`${tool === 'rotate-expand' ? 'rotate' : 'crop'}.${field}`) }}</label>
              <input :id="`b15-${field}`" class="tk-input" type="number" step="any" :value="config[field]" :data-testid="`${tool === 'rotate-expand' ? 'rotate' : 'crop'}-${field}`" @input="setNumber(field, $event)" />
            </div>
          </div>
          <label v-if="tool === 'channel-merge'" for="merge-alpha" class="tk-field tk-i38" >
            <input id="merge-alpha" type="checkbox" :checked="config.alpha" data-testid="merge-alpha" @change="setBool('alpha', $event)" />
            <span>{{ $t('merge.alpha') }}</span>
          </label>
          <div class="tk-row">
            <button type="button" class="tk-btn tk-btn-primary" :disabled="!entries.length || isRunning || ((tool === 'blend-modes' || tool === 'alpha-mask') && entries.length !== 2)" :data-testid="`${prefix}-process`" @click="runFromButton">{{ $t('imageToolkit.process') }}</button>
            <button v-if="isRunning" type="button" class="tk-btn tk-btn-danger" :data-testid="`${prefix}-cancel`" @click="cancelJob()">{{ $t('imageToolkit.cancel') }}</button>
          </div>
        </section>
      </div>
      <div class="tk-col">
        <section v-if="tool === 'scale-measure' && sourceUrl" class="tk-card">
          <div class="tk-preview tk-i39"  @click="onScaleClick">
            <div class="tk-i40">
              <img ref="sourceImage" :src="sourceUrl" alt="" data-testid="scale-source"  @load="onSourceLoad" class="tk-i41" />
              <svg v-if="sourceSize.width" :viewBox="`0 0 ${sourceSize.width} ${sourceSize.height}`" preserveAspectRatio="none" class="tk-i42">
                <line v-if="referenceVisible" :x1="config.reference?.x1" :y1="config.reference?.y1" :x2="config.reference?.x2" :y2="config.reference?.y2" stroke="#ff5252" stroke-width="2" />
                <line v-for="(segment, index) in config.segments" :key="index" :x1="segment.x1" :y1="segment.y1" :x2="segment.x2" :y2="segment.y2" stroke="#2196f3" stroke-width="2" />
              </svg>
            </div>
          </div>
        </section>
        <ToolkitPreviewCard v-if="tool === 'exposure-detect' || tool === 'percent-crop' || tool === 'rotate-expand' || tool === 'median-denoise' || tool === 'alpha-mask' || tool === 'histogram-equalize' || tool === 'emboss' || tool === 'connected-components' || tool === 'dither' || tool === 'clahe' || tool === 'channel-merge' || tool === 'blend-modes' || tool === 'add-border' || tool === 'duotone' || tool === 'alpha-extract'" :url="previewUrl" :test-id="tool === 'exposure-detect' ? 'exposure-preview' : `${prefix}-preview`" />
        <ToolkitStatusCard :prefix="prefix" :status="status" :percent="percent" :is-running="isRunning" :last-error="lastError" :failures="failures">
          <template #actions>
            <span class="tk-i2"></span>
            <template v-if="tool === 'exposure-detect'">
              <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="exposure-download-report" @click="downloadExposureReport">{{ $t('nav.download') }} JSON</button>
              <button v-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="exposure-download" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
            </template>
            <button v-else-if="tool === 'blur-detect' && (results.length || failures.length)" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="blur-download-report" @click="downloadReport">{{ $t('nav.download') }}</button>
            <button v-else-if="selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" :data-testid="`${prefix}-download`" @click="downloadResult(selectedResult)">{{ $t('nav.download') }}</button>
            <button v-if="tool === 'connected-components' && selectedResult" type="button" class="tk-btn tk-btn-sm tk-btn-tonal" data-testid="components-download-report" @click="downloadComponentsReport">{{ $t('sizeReport.exportJson') }}</button>
          </template>
          <template v-if="tool === 'blur-detect' && (results.length || failures.length)">
            <p  data-testid="blur-summary" class="tk-i3">{{ summaryText }}</p>
            <div v-for="(result, index) in sortedResults" :key="result.id" class="tk-result-row" :data-testid="`blur-row-${index}`">
              <span class="tk-name">{{ result.name }}</span>
              <span class="tk-muted">{{ result.width }}×{{ result.height }}</span>
              <span class="tk-chip" :class="result.kind === 'blurred' ? 'warn' : result.kind === 'sharp' ? 'ok' : ''">{{ $t(`blur.${result.kind}`) }}</span>
              <span class="tk-mono">{{ (result.score ?? 0).toFixed(2) }}</span>
            </div>
          </template>
          <template v-else-if="tool === 'sprite-pack' && selectedResult">
            <p  data-testid="pack-result" class="tk-i5">{{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  data-testid="pack-summary">{{ selectedResult.frameCount }} PNG + JSON · {{ selectedResult.width }}×{{ selectedResult.height }}</p>
          </template>
          <template v-else-if="tool === 'exposure-detect' && selectedResult">
            <p  data-testid="exposure-result" class="tk-i5">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  data-testid="exposure-summary">{{ exposureSummary }}</p>
          </template>
          <template v-else-if="tool === 'scale-measure' && selectedResult">
            <p  data-testid="scale-result" class="tk-i5">{{ selectedResult.name }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  data-testid="scale-summary">{{ scaleSummary }}</p>
          </template>
          <template v-else-if="(tool === 'blend-modes' || tool === 'sprite-split') && selectedResult">
            <p  :data-testid="`${prefix}-result`" class="tk-i5">{{ selectedResult.name }} · {{ tool === 'blend-modes' ? `${selectedResult.width} × ${selectedResult.height} · ` : '' }}{{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  :data-testid="`${prefix}-summary`">{{ tool === 'blend-modes' ? `${selectedResult.mode} · ${selectedResult.align} · (${selectedResult.offsetX},${selectedResult.offsetY})` : `${selectedResult.frameCount} PNG · ${selectedResult.width}×${selectedResult.height}` }}</p>
          </template>
          <template v-else-if="(tool === 'add-border' || tool === 'duotone' || tool === 'alpha-extract' || tool === 'mask-coverage' || tool === 'median-denoise') && selectedResult">
            <p  :data-testid="`${prefix}-result`" class="tk-i5">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  :data-testid="`${prefix}-summary`">{{ summaryText }}</p>
          </template>
          <template v-else-if="selectedResult">
            <p  :data-testid="`${prefix}-result`" class="tk-i5">{{ selectedResult.name }} · {{ selectedResult.width }} × {{ selectedResult.height }} · {{ formatBytes(selectedResult.bytes) }}</p>
            <p class="tk-muted tk-i7"  :data-testid="`${prefix}-summary`">{{ tool === 'connected-components' ? `${selectedResult.totalComponents} · ${selectedResult.foregroundPixels} px · ${$t('threshold.value', { value: selectedResult.threshold })}` : `${tool === 'rotate-expand' ? `${selectedResult.angle}° · ` : ''}${selectedResult.width}×${selectedResult.height} px` }}</p>
            <template v-if="tool === 'connected-components'">
              <pre v-if="componentList" class="tk-mono tk-i43"  data-testid="components-list">{{ componentList }}</pre>
              <p v-if="(selectedResult.totalComponents ?? 0) > 200" class="tk-muted tk-i44"  data-testid="components-more">200 / {{ selectedResult.totalComponents }}</p>
            </template>
          </template>
          <p v-else class="tk-muted tk-i7" >{{ $t('imageToolkit.inputHint') }}</p>
        </ToolkitStatusCard>
      </div>
    </div>
    <ToolkitAutomationDialog v-model="showApi" :namespace="namespace" :slug="tool" :tool="tool" :test-id-prefix="prefix" />
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

import '../toolkit.css'
import '../i18n'
import ToolkitAutomationDialog from './ToolkitAutomationDialog.vue'
import ToolkitHeader from './ToolkitHeader.vue'
import ToolkitPreviewCard from './ToolkitPreviewCard.vue'
import ToolkitSingleFilePicker from './ToolkitSingleFilePicker.vue'
import ToolkitStatusCard from './ToolkitStatusCard.vue'
import { DEFAULT_BORDER_CONFIG, MAX_BORDER_SIDE, normalizeBorderConfig, type BorderConfig } from '../core/border'
import { DEFAULT_DUOTONE_CONFIG, normalizeDuotoneConfig, type DuotoneConfig } from '../core/duotone'
import { normalizeAlphaExtractConfig } from '../core/alpha-extract'
import { DEFAULT_EXPOSURE_CONFIG, EXPOSURE_ALPHA_SEMANTICS, EXPOSURE_HIGHLIGHT_HEX, EXPOSURE_LUMA, EXPOSURE_SHADOW_HEX, MAX_EXPOSURE_THRESHOLD, normalizeExposureConfig, type ExposureConfig } from '../core/exposure-detect'
import { DEFAULT_SCALE_CONFIG, MAX_SCALE_SEGMENTS, normalizeScaleMeasureConfig, SCALE_ASSUMPTION, type ScaleLine, type ScaleMeasureConfig, type ScaleSegment } from '../core/scale-measure'
import { DEFAULT_SPRITE_PACK_CONFIG, MAX_SPRITE_PACK_FILES, MAX_SPRITE_PACK_PADDING, MAX_SPRITE_PACK_PIXELS, MAX_SPRITE_PACK_WIDTH, normalizeSpritePackConfig, type SpritePackConfig } from '../core/sprite-pack'
import { DEFAULT_PERCENT_CROP_CONFIG, normalizePercentCropConfig, type PercentCropConfig } from '../core/percent-crop'
import { DEFAULT_ROTATE_EXPAND_CONFIG, normalizeRotateExpandConfig, type RotateExpandConfig } from '../core/rotate-expand'
import { MASK_ALPHA_SEMANTICS } from '../core/mask-coverage'
import { MAX_MEDIAN_EDGE, MAX_MEDIAN_PIXELS, MEDIAN_ALPHA_SEMANTICS } from '../core/median-denoise'
import { ALPHA_MASK_SEMANTICS } from '../core/alpha-mask'
import { HISTOGRAM_EQUALIZE_SEMANTICS } from '../core/histogram-equalize'
import { EMBOSS_SEMANTICS } from '../core/emboss'
import { DEFAULT_DITHER_CONFIG, DITHER_BAYER4, DITHER_LEVELS, DITHER_MODES, DITHER_SEMANTICS, MAX_DITHER_EDGE, MAX_DITHER_PIXELS, normalizeDitherConfig, type DitherConfig, type DitherMode } from '../core/dither'
import { CLAHE_MAX_CLIP, CLAHE_MAX_TILES, CLAHE_MIN_CLIP, CLAHE_MIN_TILES, CLAHE_SEMANTICS, DEFAULT_CLAHE_CONFIG, MAX_CLAHE_EDGE, MAX_CLAHE_PIXELS, MAX_CLAHE_OPERATIONS, normalizeClaheConfig, type ClaheConfig } from '../core/clahe'
import { CONNECTED_COMPONENTS_SEMANTICS, DEFAULT_CONNECTED_COMPONENTS_CONFIG, MAX_CC_EDGE, MAX_CC_LABELS, MAX_CC_PIXELS, normalizeConnectedComponentsConfig, type ConnectedComponentsConfig } from '../core/connected-components'
import { DEFAULT_CHANNEL_MERGE_CONFIG, normalizeChannelMergeConfig, type ChannelMergeConfig } from '../core/channel-merge'
import { BLEND_MODES, DEFAULT_BLEND_CONFIG, normalizeBlendConfig, type BlendAlign, type BlendConfig, type BlendMode } from '../core/blend-modes'
import { DEFAULT_SPRITE_SPLIT_CONFIG, normalizeSpriteSplitConfig, parseSpriteConfigText, type SpriteFrame, type SpriteSplitConfig } from '../core/sprite-split'
import { BLUR_ALGORITHM, BLUR_ALPHA_SEMANTICS, BLUR_NOTICE, BLUR_SAMPLE_EDGE, DEFAULT_BLUR_DETECT_CONFIG, MAX_BLUR_THRESHOLD, normalizeBlurDetectConfig, type BlurDetectConfig } from '../core/blur-detect'
import { downloadBlob, formatBytes, isSupportedRasterFile, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_FILES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import { processAlphaMaskFiles, processChannelMergeFiles, processClaheFile, processConnectedComponentsFile, processDitherFile, processEmbossFile, processExposureFile, processHistogramEqualizeFile, processMaskCoverageFile, processMedianDenoiseFile, processPercentCropFile, processRotateExpandFile, processScaleMeasureFile, processSpritePackFiles, type B14ProcessedResult } from '../browser/b14-process'
import { processBlendFiles, processBlurDetectFile, processSpriteSplitFile } from '../browser/b13-process'
import { processB11File } from '../browser/b11-process'
import { toolkitNamespace, useBatchWorkbench } from '../composables/useBatchWorkbench'

type B14Tool = 'add-border' | 'duotone' | 'alpha-extract' | 'sprite-pack' | 'exposure-detect' | 'scale-measure' | 'percent-crop' | 'rotate-expand' | 'channel-merge' | 'mask-coverage' | 'median-denoise' | 'alpha-mask' | 'histogram-equalize' | 'emboss' | 'connected-components' | 'dither' | 'clahe' | 'blend-modes' | 'sprite-split' | 'blur-detect'
interface B14Config { clipLimit?: number; tiles?: number; top?: number; right?: number; bottom?: number; left?: number; color?: string; transparent?: boolean; shadow?: string; highlight?: string; maxWidth?: number; padding?: number; low?: number; high?: number; reference?: ScaleLine; unitLength?: number; unit?: string; segments?: ScaleSegment[]; x?: number; y?: number; width?: number; height?: number; angle?: number; alpha?: boolean; mode?: BlendMode | DitherMode; align?: BlendAlign; frames?: SpriteFrame[]; threshold?: number; levels?: number }
interface B14Entry { id: string; file: File }

const props = defineProps<{ tool: B14Tool }>()
const { t } = useI18n()
const sides = ['top', 'right', 'bottom', 'left'] as const
const TOOL_META = {
  'add-border': ['border', 'BORDER'],
  'duotone': ['duotone', 'DUOTONE'],
  'alpha-extract': ['alpha', 'ALPHA'],
  'sprite-pack': ['pack', 'PACK'],
  'exposure-detect': ['exposure', 'EXPOSE'],
  'scale-measure': ['scale', 'SCALE'],
  'percent-crop': ['crop', 'CROP'],
  'rotate-expand': ['rotate', 'ROTATE'],
  'channel-merge': ['merge', 'MERGE'],
  'mask-coverage': ['mask', 'MASK'],
  'median-denoise': ['median', 'MEDIAN'],
  'alpha-mask': ['amask', 'ALPHAMASK'],
  'histogram-equalize': ['histeq', 'HISTEQ'],
  'emboss': ['emboss', 'EMBOSS'],
  'connected-components': ['components', 'CC'],
  'dither': ['dither', 'DITHER'],
  'clahe': ['clahe', 'CLAHE'],
  'blend-modes': ['blend', 'BLEND'],
  'sprite-split': ['sprite', 'SPRITE'],
  'blur-detect': ['blur', 'FOCUS'],
} as const
const [prefix, apiPrefix] = TOOL_META[props.tool]
const toolKey = props.tool.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase())
const namespace = toolkitNamespace(props.tool)
const titleKey = `tools.${toolKey}.name`
const descriptionKey = `tools.${toolKey}.description`
const EMPTY_CONFIG_TOOLS: string[] = ['alpha-extract', 'mask-coverage', 'median-denoise', 'alpha-mask', 'histogram-equalize', 'emboss']
function initialConfig(): B14Config {
  if (props.tool === 'add-border') return { ...DEFAULT_BORDER_CONFIG }
  if (props.tool === 'duotone') return { ...DEFAULT_DUOTONE_CONFIG }
  if (EMPTY_CONFIG_TOOLS.includes(props.tool)) return {}
  if (props.tool === 'sprite-pack') return { ...DEFAULT_SPRITE_PACK_CONFIG }
  if (props.tool === 'exposure-detect') return { ...DEFAULT_EXPOSURE_CONFIG }
  if (props.tool === 'scale-measure') return { ...DEFAULT_SCALE_CONFIG, reference: { ...DEFAULT_SCALE_CONFIG.reference }, segments: [] }
  if (props.tool === 'percent-crop') return { ...DEFAULT_PERCENT_CROP_CONFIG }
  if (props.tool === 'rotate-expand') return { ...DEFAULT_ROTATE_EXPAND_CONFIG }
  if (props.tool === 'channel-merge') return { ...DEFAULT_CHANNEL_MERGE_CONFIG }
  if (props.tool === 'connected-components') return { ...DEFAULT_CONNECTED_COMPONENTS_CONFIG }
  if (props.tool === 'dither') return { ...DEFAULT_DITHER_CONFIG }
  if (props.tool === 'clahe') return { ...DEFAULT_CLAHE_CONFIG }
  if (props.tool === 'blend-modes') return { ...DEFAULT_BLEND_CONFIG }
  if (props.tool === 'sprite-split') return { ...DEFAULT_SPRITE_SPLIT_CONFIG, frames: [] }
  return { ...DEFAULT_BLUR_DETECT_CONFIG }
}

const config = ref<B14Config>(initialConfig())
const entries = shallowRef<B14Entry[]>([])
const showApi = ref(false)
const lastAdd = ref<{ rejected: number } | null>(null)
const sourceUrl = ref<string | null>(null)
const sourceImage = ref<HTMLImageElement | null>(null)
const sourceSize = ref({ width: 0, height: 0 })
const scaleMode = ref<'reference' | 'measure'>('reference')
const scalePending = ref<{ x: number; y: number } | null>(null)
const framesText = ref('')
let idSequence = 0
let pickToken = 0

function listFiles(): Array<Record<string, unknown>> {
  return entries.value.map((entry) => ({ id: entry.id, name: entry.file.name, size: entry.file.size, type: entry.file.type }))
}
function normalize(input: unknown, base: B14Config): { config: B14Config; warnings: Array<{ field: string; reason: string }> } {
  if (props.tool === 'add-border') return normalizeBorderConfig(input, base as BorderConfig)
  if (props.tool === 'duotone') return normalizeDuotoneConfig(input, base as DuotoneConfig)
  if (EMPTY_CONFIG_TOOLS.includes(props.tool)) return normalizeAlphaExtractConfig(input, {})
  if (props.tool === 'sprite-pack') return normalizeSpritePackConfig(input, base as SpritePackConfig)
  if (props.tool === 'exposure-detect') return normalizeExposureConfig(input, base as ExposureConfig)
  if (props.tool === 'scale-measure') return normalizeScaleMeasureConfig(input, base as ScaleMeasureConfig)
  if (props.tool === 'percent-crop') return normalizePercentCropConfig(input, base as PercentCropConfig)
  if (props.tool === 'rotate-expand') return normalizeRotateExpandConfig(input, base as RotateExpandConfig)
  if (props.tool === 'channel-merge') return normalizeChannelMergeConfig(input, base as ChannelMergeConfig)
  if (props.tool === 'connected-components') return normalizeConnectedComponentsConfig(input, base as ConnectedComponentsConfig)
  if (props.tool === 'dither') return normalizeDitherConfig(input, base as DitherConfig)
  if (props.tool === 'clahe') return normalizeClaheConfig(input, base as ClaheConfig)
  if (props.tool === 'blend-modes') return normalizeBlendConfig(input, base as BlendConfig)
  if (props.tool === 'sprite-split') return normalizeSpriteSplitConfig(input, base as SpriteSplitConfig)
  return normalizeBlurDetectConfig(input, base as BlurDetectConfig)
}
function processFile(entry: B14Entry, jobConfig: B14Config, usedNames: Set<string>, context?: { isCancelled: () => boolean }): Promise<B14ProcessedResult> {
  if (props.tool === 'add-border' || props.tool === 'duotone' || props.tool === 'alpha-extract') return processB11File(props.tool, entry.file, jobConfig, { id: entry.id, usedNames })
  if (props.tool === 'percent-crop') return processPercentCropFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'rotate-expand') return processRotateExpandFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'mask-coverage') return processMaskCoverageFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'median-denoise') return processMedianDenoiseFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'histogram-equalize') return processHistogramEqualizeFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'emboss') return processEmbossFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'connected-components') return processConnectedComponentsFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'dither') return processDitherFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'clahe') return processClaheFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'sprite-split') return processSpriteSplitFile(entry.file, jobConfig, { id: entry.id, usedNames, isCancelled: context?.isCancelled })
  if (props.tool === 'blur-detect') return processBlurDetectFile(entry.file, jobConfig, { id: entry.id })
  return props.tool === 'exposure-detect'
    ? processExposureFile(entry.file, jobConfig, { id: entry.id, usedNames })
    : processScaleMeasureFile(entry.file, jobConfig, { id: entry.id, usedNames })
}
async function processEntries(batchEntries: B14Entry[], jobConfig: B14Config, usedNames: Set<string>, context: { isCancelled: () => boolean }): Promise<B14ProcessedResult[]> {
  const files = batchEntries.map((entry) => entry.file)
  if (props.tool === 'alpha-mask') {
    return [await processAlphaMaskFiles(files, jobConfig, { id: batchEntries[0]?.id ?? 'alpha-mask', usedNames, isCancelled: context.isCancelled })]
  }
  if (props.tool === 'blend-modes') {
    return [await processBlendFiles(files, jobConfig, { id: batchEntries[0]?.id ?? 'blend', usedNames, isCancelled: context.isCancelled })]
  }
  const result = props.tool === 'channel-merge'
    ? await processChannelMergeFiles(files, jobConfig, { id: batchEntries[0]?.id ?? 'merge', usedNames, isCancelled: context.isCancelled })
    : await processSpritePackFiles(files, jobConfig, { id: batchEntries[0]?.id ?? 'pack', usedNames, isCancelled: context.isCancelled })
  return [result]
}
function resultMeta(result: B14ProcessedResult): Record<string, unknown> {
  const { blob: _blob, reportBlob: _reportBlob, components: _components, ...rest } = result
  void _blob
  void _reportBlob
  void _components
  return rest
}
function capabilities(): Record<string, unknown> {
  const formats = ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP']
  const api = (maxFiles = 1, outputFormats = ['image/png'], extra: Record<string, unknown> = {}, out: Record<string, unknown> = {}) => ({
    apiVersion: '1.0',
    tool: props.tool,
    input: { formats, maxFiles, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
    output: { formats: outputFormats, maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE, ...out },
    ...extra,
  })
  if (props.tool === 'add-border') return api(1, ['image/png'], { sideRange: [0, MAX_BORDER_SIDE], borderColors: ['hex', 'transparent'], preservesSourcePixels: true })
  if (props.tool === 'duotone') return api(1, ['image/png'], { luminance: 'rec709', interpolation: 'oklab', alphaPreserved: true })
  if (props.tool === 'alpha-extract') return api(1, ['image/png'], { grayscale: true, outputAlpha: 'opaque', sourceWithoutAlpha: 'white' })
  if (props.tool === 'blend-modes') return api(2, ['image/png'], { modes: [...BLEND_MODES], aligns: ['center', 'top-left', 'bottom-right'], compositing: 'source-over blend modes on base coordinates; premultiplied alpha' })
  if (props.tool === 'sprite-split') return api(1, ['application/zip', 'image/png'], { schema: '{"frames":[{"name":"safe-basename","x":0,"y":0,"w":16,"h":16}]}', maxFrames: 128, validatesBoundsDuplicatesAndNames: true, externalUrls: false })
  if (props.tool === 'blur-detect') return api(MAX_TOOLKIT_FILES, ['application/json'], { thresholdRange: [0, MAX_BLUR_THRESHOLD], sampleEdge: BLUR_SAMPLE_EDGE, algorithm: BLUR_ALGORITHM, alphaSemantics: BLUR_ALPHA_SEMANTICS, notice: BLUR_NOTICE, exportsReport: 'blur-report.json' })
  if (props.tool === 'sprite-pack') return api(MAX_TOOLKIT_FILES, ['application/zip', 'image/png', 'application/json'], { maxWidthRange: [4, MAX_SPRITE_PACK_WIDTH], paddingRange: [0, MAX_SPRITE_PACK_PADDING], maxOutputPixels: MAX_SPRITE_PACK_PIXELS, deterministicDuplicateNames: true, safeOutputPaths: ['atlas.png', 'atlas.json'], roundTripWith: 'sprite-split' })
  if (props.tool === 'exposure-detect') return api(1, ['image/png', 'application/json'], { thresholdRange: [0, MAX_EXPOSURE_THRESHOLD], luma: EXPOSURE_LUMA, alphaSemantics: EXPOSURE_ALPHA_SEMANTICS, markers: { highlight: EXPOSURE_HIGHLIGHT_HEX, shadow: EXPOSURE_SHADOW_HEX }, exportsReport: 'exposure-report.json' })
  if (props.tool === 'percent-crop') return api(1, ['image/png'], { percentRange: [0, 100], rounding: 'round+clamp', minSize: [1, 1] })
  if (props.tool === 'rotate-expand') return api(1, ['image/png'], { background: 'transparent', interpolation: 'nearest-neighbor', clockwisePositive: true })
  if (props.tool === 'channel-merge') return api(4, ['image/png'], { expectedFiles: config.value.alpha ? 4 : 3, optionalAlpha: true, sourceOrder: ['red', 'green', 'blue', 'alpha'], grayscale: 'Rec.709 luma; source alpha ignored', sizeMustMatch: true })
  if (props.tool === 'mask-coverage') return api(1, ['application/json'], { alphaSemantics: MASK_ALPHA_SEMANTICS, exportsReport: 'mask-coverage.json' })
  if (props.tool === 'median-denoise') return api(1, ['image/png'], { mode: '3x3', radius: 1, edge: 'clamp-replicate', alphaSemantics: MEDIAN_ALPHA_SEMANTICS, maxOperations: 18_000_000 }, { maxPixels: MAX_MEDIAN_PIXELS, maxEdge: MAX_MEDIAN_EDGE })
  if (props.tool === 'alpha-mask') return api(2, ['image/png'], { order: ['base', 'mask'], mask: 'rounded-rec709-luma', alpha: 'round(baseAlpha*maskValue/255)', alphaSemantics: ALPHA_MASK_SEMANTICS, rejectsSizeMismatch: true })
  if (props.tool === 'histogram-equalize') return api(1, ['image/png'], { grayscale: 'rounded-rec709-luma', semantics: HISTOGRAM_EQUALIZE_SEMANTICS, maxOperations: 33_554_432 })
  if (props.tool === 'emboss') return api(1, ['image/png'], { grayscale: 'rounded-rec709-luma', kernel: [-2, -1, 0, -1, 0, 1, 0, 1, 2], offset: 128, edge: 'clamp+transparent-center-luma', semantics: EMBOSS_SEMANTICS, maxOperations: 36_000_000 }, { maxPixels: 4_000_000, maxEdge: 8192 })
  if (props.tool === 'connected-components') return api(1, ['image/png', 'application/json'], { thresholdRange: [0, 255], connectivity: 4, semantics: CONNECTED_COMPONENTS_SEMANTICS, maxLabels: MAX_CC_LABELS }, { maxPixels: MAX_CC_PIXELS, maxEdge: MAX_CC_EDGE })
  if (props.tool === 'dither') return api(1, ['image/png'], { modes: [...DITHER_MODES], levels: [...DITHER_LEVELS], palette: '2/4/8 grayscale', bayerMatrix: [...DITHER_BAYER4], bayerOrigin: 'top-left', bayerOffset: '(M+.5)/16-.5', bayerSpread: '255/(levels-1)', floydWeights: [7, 3, 5, 1], floydDivisor: 16, floydScan: 'L->R top->bottom', floydBuffer: 'two rows', alpha: 'kept; zero=RGB0/no-propagation', semantics: DITHER_SEMANTICS }, { maxPixels: MAX_DITHER_PIXELS, maxEdge: MAX_DITHER_EDGE })
  if (props.tool === 'clahe') return api(1, ['image/png'], { clip: [CLAHE_MIN_CLIP, CLAHE_MAX_CLIP], tiles: [CLAHE_MIN_TILES, CLAHE_MAX_TILES], defaults: DEFAULT_CLAHE_CONFIG, alpha: 'kept; zero=excluded/RGB0', semantics: CLAHE_SEMANTICS, maxOperations: MAX_CLAHE_OPERATIONS }, { maxPixels: MAX_CLAHE_PIXELS, maxEdge: MAX_CLAHE_EDGE })
  return api(1, ['application/json'], { maxSegments: MAX_SCALE_SEGMENTS, unitPattern: '^[A-Za-z]{1,8}$', rejectsZeroLength: true, deviceIndependent: true, assumption: SCALE_ASSUMPTION, exportsReport: 'scale-report.json' })
}

const { results, failures, selectedResult, status, percent, isRunning, lastError, previewUrl, clearResults, cancelJob, runFromButton, applyConfig, downloadResult } =
  useBatchWorkbench<B14Entry, B14ProcessedResult, B14Config>({
    tool: props.tool,
    prefix: apiPrefix,
    jobPrefix: prefix,
    zipPrefix: `memejpg-${props.tool}`,
    entries,
    config,
    normalizeConfig: normalize,
    processFile,
    ...(props.tool === 'sprite-pack' || props.tool === 'channel-merge' || props.tool === 'blend-modes' || props.tool === 'alpha-mask' ? { processEntries, minFiles: props.tool === 'blend-modes' || props.tool === 'alpha-mask' ? 2 : 1 } : {}),
    resultMeta,
    listFiles,
    capabilities,
  })

const referenceVisible = computed(() => {
  const line = config.value.reference
  return Boolean(line && (line.x1 !== line.x2 || line.y1 !== line.y2))
})
const exposureSummary = computed(() => {
  const result = selectedResult.value
  return result ? `${result.highlightPixels} H · ${result.shadowPixels} S · ${result.normalPixels} N · ${result.transparentPixels} T` : ''
})
const scaleSummary = computed(() => {
  const result = selectedResult.value
  return result?.measurements ? result.measurements.map((item) => `${item.name}: ${item.length} ${result.unit}`).join(' · ') : ''
})
const b15Fields = computed<Array<'angle' | 'x' | 'y' | 'width' | 'height'>>(() => (props.tool === 'rotate-expand' ? ['angle'] : props.tool === 'percent-crop' ? ['x', 'y', 'width', 'height'] : []))
const sortedResults = computed(() => [...results.value].sort((a, b) => (a.score ?? 0) - (b.score ?? 0)))
const componentList = computed(() => (selectedResult.value?.components ?? []).slice(0, 200).map((c) => `#${c.id} ${c.pixels} px [${c.left},${c.top} ${c.width}×${c.height}]`).join('\n'))
const countKind = (kind: string): number => results.value.filter((result) => result.kind === kind).length
const summaryText = computed(() => {
  const result = selectedResult.value
  if (props.tool === 'add-border') return `${result?.top}/${result?.right}/${result?.bottom}/${result?.left} · ${result?.transparent ? 'alpha=0' : result?.color}`
  if (props.tool === 'duotone') return `${result?.shadow} → ${result?.highlight}`
  if (props.tool === 'alpha-extract') return t('alpha.summary', { transparent: result?.transparentPixels, partial: result?.partialPixels, opaque: result?.opaquePixels, width: result?.width, height: result?.height })
  if (props.tool === 'mask-coverage') {
    const box = result?.boundingBox
    return `${result?.transparentPixels}T · ${result?.semiTransparentPixels}S · ${result?.opaquePixels}O · ${box ? `${box.x},${box.y} ${box.width}×${box.height}` : '∅'}`
  }
  if (props.tool === 'median-denoise') return `3×3 · ${result?.modifiedPixels} px`
  return t('blur.summary', { blurred: countKind('blurred'), sharp: countKind('sharp'), transparent: countKind('transparent'), failed: failures.value.length })
})

function setNumber(field: 'top' | 'right' | 'bottom' | 'left' | 'maxWidth' | 'padding' | 'low' | 'high' | 'unitLength' | 'x' | 'y' | 'width' | 'height' | 'angle' | 'levels' | 'clipLimit' | 'tiles', event: Event): void {
  config.value = { ...config.value, [field]: Number((event.target as HTMLInputElement).value) }
}
function setBool(field: 'alpha' | 'transparent', event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLInputElement).checked }
}
function setSelect(field: 'mode' | 'align', event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLSelectElement).value }
}
function setThreshold(event: Event): void {
  config.value = { ...config.value, threshold: Number((event.target as HTMLInputElement).value) }
}
function downloadComponentsReport(): void {
  const result = selectedResult.value
  if (result?.reportBlob && result.reportName) downloadBlob(result.reportBlob, result.reportName)
}
function onFramesInput(event: Event): void {
  framesText.value = (event.target as HTMLTextAreaElement).value
  try {
    applyConfig(parseSpriteConfigText(framesText.value))
  } catch {
    applyConfig({ frames: [] })
  }
}
function setText(field: 'unit' | 'color' | 'shadow' | 'highlight', event: Event): void {
  config.value = { ...config.value, [field]: (event.target as HTMLInputElement).value }
}
function setScaleMode(mode: 'reference' | 'measure'): void {
  scaleMode.value = mode
  scalePending.value = null
}
function revokeSource(): void {
  if (sourceUrl.value) URL.revokeObjectURL(sourceUrl.value)
  sourceUrl.value = null
  sourceSize.value = { width: 0, height: 0 }
}
function clearFiles(): void {
  if (isRunning.value) return
  pickToken += 1
  entries.value = []
  lastAdd.value = null
  revokeSource()
  scalePending.value = null
  if (props.tool === 'scale-measure') {
    config.value = { ...config.value, reference: { x1: 0, y1: 0, x2: 0, y2: 0 }, segments: [] }
    scaleMode.value = 'reference'
  }
  clearResults()
}
function onPick(files: File[]): void {
  if (isRunning.value || files.length === 0) return
  if (props.tool === 'blur-detect') {
    const limit = Math.max(0, MAX_TOOLKIT_FILES - entries.value.length)
    const accepted = files.filter(isSupportedRasterFile).slice(0, limit)
    lastAdd.value = { rejected: files.length - accepted.length }
    if (accepted.length === 0) return
    clearResults()
    entries.value = [...entries.value, ...accepted.map((file) => ({ id: `${prefix}-${++idSequence}`, file }))]
    return
  }
  if (props.tool === 'sprite-pack' || props.tool === 'channel-merge' || props.tool === 'blend-modes' || props.tool === 'sprite-split' || props.tool === 'alpha-mask') {
    if (props.tool === 'blend-modes' || props.tool === 'sprite-split') clearFiles()
    const max = props.tool === 'channel-merge' ? 4 : props.tool === 'blend-modes' || props.tool === 'alpha-mask' ? 2 : props.tool === 'sprite-split' ? 1 : MAX_SPRITE_PACK_FILES
    const limit = Math.max(0, max - entries.value.length)
    const accepted = files.filter(isSupportedRasterFile).slice(0, limit)
    lastAdd.value = { rejected: files.length - accepted.length }
    if (accepted.length === 0) return
    if (props.tool === 'sprite-pack' || props.tool === 'channel-merge' || props.tool === 'alpha-mask') clearResults()
    entries.value = [
      ...entries.value,
      ...accepted.map((file) => {
        idSequence += 1
        return { id: `${prefix}-${idSequence}`, file }
      }),
    ]
    return
  }
  clearFiles()
  if (!isSupportedRasterFile(files[0])) {
    lastAdd.value = { rejected: 1 }
    return
  }
  const token = ++pickToken
  idSequence += 1
  entries.value = [{ id: `${prefix}-${idSequence}`, file: files[0] }]
  lastAdd.value = { rejected: Math.max(0, files.length - 1) }
  if (props.tool === 'scale-measure') {
    sourceUrl.value = URL.createObjectURL(files[0])
    void token
  }
}
function removeFile(id: string): void {
  if (isRunning.value) return
  entries.value = entries.value.filter((entry) => entry.id !== id)
  clearResults()
}
function onSourceLoad(event: Event): void {
  const image = event.target as HTMLImageElement
  sourceSize.value = { width: image.naturalWidth, height: image.naturalHeight }
}
function onScaleClick(event: MouseEvent): void {
  const image = sourceImage.value
  if (!image || image.naturalWidth < 1 || image.naturalHeight < 1) return
  const rect = image.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const x = Math.min(image.naturalWidth - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * image.naturalWidth)))
  const y = Math.min(image.naturalHeight - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * image.naturalHeight)))
  const pending = scalePending.value
  if (!pending) {
    scalePending.value = { x, y }
    return
  }
  scalePending.value = null
  if (scaleMode.value === 'reference') {
    config.value = { ...config.value, reference: { x1: pending.x, y1: pending.y, x2: x, y2: y } }
    scaleMode.value = 'measure'
  } else {
    const segments = config.value.segments ?? []
    config.value = { ...config.value, segments: [...segments, { name: `line-${segments.length + 1}`, x1: pending.x, y1: pending.y, x2: x, y2: y }] }
  }
}
function downloadExposureReport(): void {
  const result = selectedResult.value
  if (!result) return
  const payload = {
    tool: 'exposure-detect',
    version: '1.0',
    file: result.name,
    low: result.low,
    high: result.high,
    luma: result.luma,
    alphaSemantics: result.alphaSemantics,
    markers: { highlight: result.highlightMarker, shadow: result.shadowMarker },
    summary: {
      width: result.width,
      height: result.height,
      totalPixels: result.totalPixels,
      evaluatedPixels: result.evaluatedPixels,
      transparentPixels: result.transparentPixels,
      partialPixels: result.partialPixels,
      highlightPixels: result.highlightPixels,
      shadowPixels: result.shadowPixels,
      normalPixels: result.normalPixels,
      highlightRatio: result.highlightRatio,
      shadowRatio: result.shadowRatio,
    },
  }
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'exposure-report.json')
}
function downloadReport(): void {
  const payload = {
    tool: 'blur-detect',
    version: '1.0',
    threshold: config.value.threshold ?? DEFAULT_BLUR_DETECT_CONFIG.threshold,
    sampleEdge: BLUR_SAMPLE_EDGE,
    algorithm: BLUR_ALGORITHM,
    alphaSemantics: BLUR_ALPHA_SEMANTICS,
    notice: BLUR_NOTICE,
    summary: { processed: results.value.length, blurred: countKind('blurred'), sharp: countKind('sharp'), transparent: countKind('transparent'), failed: failures.value.length },
    files: sortedResults.value.map((result, index) => ({
      rank: index + 1,
      file: result.name,
      score: result.score,
      threshold: result.threshold,
      blurred: result.blurred,
      kind: result.kind,
      validNeighborhoods: result.validNeighborhoods,
      sampleWidth: result.sampleWidth,
      sampleHeight: result.sampleHeight,
      transparentPixels: result.transparentPixels,
      visiblePixels: result.visiblePixels,
      partialPixels: result.partialPixels,
      width: result.width,
      height: result.height,
    })),
    failures: failures.value.map((failure) => ({ file: failure.name, code: failure.code, message: failure.message })),
  }
  downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'blur-report.json')
}
onBeforeUnmount(() => {
  pickToken += 1
  revokeSource()
})
</script>
