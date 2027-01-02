import { processGifEditFile } from '../browser/gif-edit-process'
import { configureSchema } from '../automation/schemas/gif-edit'
import {
  DEFAULT_GIF_EDIT_CONFIG,
  GIF_EDIT_SEMANTICS,
  MAX_GIFEDIT_EDGE,
  MAX_GIFEDIT_FRAMES,
  MAX_GIFEDIT_INPUT_BYTES,
  MAX_GIFEDIT_LOOP,
  MAX_GIFEDIT_OPERATIONS,
  MAX_GIFEDIT_OUTPUT_BYTES,
  MAX_GIFEDIT_PIXELS_PER_FRAME,
  MAX_GIFEDIT_SPEED,
  MAX_GIFEDIT_STEP,
  MAX_GIFEDIT_TOTAL_PIXELS,
  MIN_GIFEDIT_FRAMES,
  MIN_GIFEDIT_LOOP,
  MIN_GIFEDIT_SPEED,
  MIN_GIFEDIT_STEP,
  normalizeGifEditConfig,
  type GifEditConfig,
} from '../core/gif-edit'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'gif-edit',
  apiTool: 'gif-edit',
  prefix: 'gifedit',
  apiPrefix: 'GIFEDIT',
  picker: { mode: 'single', accept: 'image/gif,.gif' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_GIF_EDIT_CONFIG }),
  normalizeConfig: (input, base) => normalizeGifEditConfig(input, base as GifEditConfig),
  processFile: (entry, config, usedNames, context) =>
    processGifEditFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'gif-edit',
    input: {
      formats: ['GIF'],
      animatedOnly: true,
      minFrames: MIN_GIFEDIT_FRAMES,
      maxFrames: MAX_GIFEDIT_FRAMES,
      maxFiles: 1,
      maxFileBytes: MAX_GIFEDIT_INPUT_BYTES,
      maxEdge: MAX_GIFEDIT_EDGE,
      maxPixelsPerFrame: MAX_GIFEDIT_PIXELS_PER_FRAME,
      maxTotalPixels: MAX_GIFEDIT_TOTAL_PIXELS,
    },
    output: {
      formats: ['image/gif'],
      mime: 'image/gif',
      maxFrames: MAX_GIFEDIT_FRAMES,
      minFrames: MIN_GIFEDIT_FRAMES,
      maxOutputBytes: MAX_GIFEDIT_OUTPUT_BYTES,
      maxOperations: MAX_GIFEDIT_OPERATIONS,
    },
    defaults: { ...DEFAULT_GIF_EDIT_CONFIG },
    ranges: {
      startFrame: [1, MAX_GIFEDIT_FRAMES],
      endFrame: [0, MAX_GIFEDIT_FRAMES],
      speed: [MIN_GIFEDIT_SPEED, MAX_GIFEDIT_SPEED],
      frameStep: [MIN_GIFEDIT_STEP, MAX_GIFEDIT_STEP],
      loop: [MIN_GIFEDIT_LOOP, MAX_GIFEDIT_LOOP],
    },
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: GIF_EDIT_SEMANTICS,
    notice: 'Edits a real animated GIF timeline: trim, reverse, speed, frame decimation and loop with full composited frame output; not frame extraction/splitting and not static sequence composition.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.gifEdit
      if (!report) return `${result.width}×${result.height} px`
      return t('gifedit.summary', {
        frames: report.outputFrames,
        start: report.startFrame,
        end: report.endFrame,
        speed: report.speed,
        step: report.frameStep,
        loop: report.loop,
        width: report.width,
        height: report.height,
      })
    },
    extras: [
      {
        tag: 'p',
        testId: 'gifedit-details',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.gifEdit
          if (!report) return ''
          return t('gifedit.status', {
            source: report.sourceFrames,
            delays: report.frameDelaysMs.join(','),
            transparent: report.transparentFrames,
            bytes: report.outputBytes,
          })
        },
        visible: ({ result }) => Boolean(result.gifEdit),
      },
    ],
  },
}
