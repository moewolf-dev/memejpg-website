import { processMaskCompositeFiles } from '../browser/mask-composite-process'
import { configureSchema } from '../automation/schemas/mask-composite'
import {
  MAX_MASK_COMPOSITE_EDGE,
  MAX_MASK_COMPOSITE_OPERATIONS,
  MAX_MASK_COMPOSITE_PIXELS,
  MASK_COMPOSITE_SEMANTICS,
} from '../core/mask-composite'
import { normalizeEmptyConfig, toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'mask-composite',
  apiTool: 'mask-composite',
  prefix: 'maskcomp',
  apiPrefix: 'MASKCOMP',
  picker: { mode: 'append', maxFiles: 3 },
  exactFiles: 3,
  minFiles: 3,
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) =>
    processMaskCompositeFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) =>
    processMaskCompositeFiles(entries.map((entry) => entry.file), config, {
      id: entries[0]?.id ?? 'mask-composite',
      usedNames,
      isCancelled: context.isCancelled,
    }).then((result) => [result]),
  capabilities: () =>
    toolkitApi('mask-composite', 3, ['image/png'], {
      order: ['foreground', 'background', 'mask'],
      exactFiles: 3,
      rejectsSizeMismatch: true,
      alpha: 'straight-alpha-source-over on background, mask scales foreground alpha only',
      alphaSemantics: MASK_COMPOSITE_SEMANTICS,
      hiddenRgb: 'alpha=0 never reads hidden RGB; transparent output is cleared to (0,0,0,0)',
      distinction: 'three equal-size inputs; not the single-image alpha-mask tool',
    }, {
      maxPixels: MAX_MASK_COMPOSITE_PIXELS,
      maxEdge: MAX_MASK_COMPOSITE_EDGE,
      maxOperations: MAX_MASK_COMPOSITE_OPERATIONS,
    }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.maskComposite
      if (!report) return `${result.width}×${result.height} px`
      return t('maskComposite.summary', {
        width: report.width,
        height: report.height,
        visible: report.visibleMaskPixels,
        transparent: report.transparentOutputPixels,
      })
    },
  },
}
