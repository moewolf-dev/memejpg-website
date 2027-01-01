import { processFramesToGifFiles } from '../browser/frames-to-gif-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/frames-to-gif'
import {
  DEFAULT_FRAMES_TO_GIF_CONFIG,
  FRAMES_TO_GIF_SEMANTICS,
  MAX_GIF_DELAY_MS,
  MAX_GIF_EDGE,
  MAX_GIF_FRAME_PIXELS,
  MAX_GIF_FRAMES,
  MAX_GIF_LOOP,
  MAX_GIF_OPERATIONS,
  MAX_GIF_OUTPUT_BYTES,
  MAX_GIF_TOTAL_PIXELS,
  MIN_GIF_DELAY_MS,
  MIN_GIF_FRAMES,
  MIN_GIF_LOOP,
  normalizeFramesToGifConfig,
  type FramesToGifConfig,
} from '../core/frames-to-gif'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'frames-to-gif',
  apiTool: 'frames-to-gif',
  prefix: 'gifseq',
  apiPrefix: 'GIFSEQ',
  picker: { mode: 'append', maxFiles: MAX_GIF_FRAMES },
  minFiles: MIN_GIF_FRAMES,
  exactFiles: undefined,
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_FRAMES_TO_GIF_CONFIG }),
  normalizeConfig: (input, base) => normalizeFramesToGifConfig(input, base as FramesToGifConfig),
  processFile: (entry, config, usedNames, context) =>
    processFramesToGifFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) =>
    processFramesToGifFiles(entries.map((entry) => entry.file), config, {
      id: entries[0]?.id ?? 'frames-to-gif',
      usedNames,
      isCancelled: context.isCancelled,
    }).then((result) => [result]),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'frames-to-gif',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: MAX_GIF_FRAMES,
      minFiles: MIN_GIF_FRAMES,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixelsPerFrame: MAX_GIF_FRAME_PIXELS,
      maxEdge: MAX_GIF_EDGE,
      pageOrder: 'picker selection order',
      equalDimensions: true,
    },
    output: {
      formats: ['image/gif'],
      mime: 'image/gif',
      maxFrames: MAX_GIF_FRAMES,
      maxTotalPixels: MAX_GIF_TOTAL_PIXELS,
      maxOperations: MAX_GIF_OPERATIONS,
      maxOutputBytes: MAX_GIF_OUTPUT_BYTES,
    },
    defaults: { ...DEFAULT_FRAMES_TO_GIF_CONFIG },
    delayRangeMs: [MIN_GIF_DELAY_MS, MAX_GIF_DELAY_MS],
    loopRange: [MIN_GIF_LOOP, MAX_GIF_LOOP],
    delayQuantization: 'delayCs=round(delayMs/10) minimum 1cs; actual delayMs=delayCs*10',
    transparency: 'transparent=true: alpha<128 transparent index while alpha>=128 keeps straight RGB opaque; transparent=false composites over explicit background color',
    disposal: 'disposal method 2 (restore to background) full-canvas frames, no ghosting',
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: FRAMES_TO_GIF_SEMANTICS,
    notice: 'Equal-size ordered frames compose into a real animated GIF89a with explicit delay/loop, transparency or background composite and local palettes; not frame extraction/splitting.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.gifSeq
      if (!report) return `${result.width}×${result.height} px`
      return t('gifseq.summary', {
        frames: report.frames,
        delay: report.delayMs,
        loop: report.loop,
        width: report.width,
        height: report.height,
      })
    },
  },
}
