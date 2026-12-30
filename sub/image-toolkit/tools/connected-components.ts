import { CONNECTED_COMPONENTS_SEMANTICS, DEFAULT_CONNECTED_COMPONENTS_CONFIG, MAX_CC_EDGE, MAX_CC_LABELS, MAX_CC_PIXELS, normalizeConnectedComponentsConfig, type ConnectedComponentsConfig } from '../core/connected-components'
import { processConnectedComponentsFile } from '../browser/connected-components-process'
import { downloadBlob } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/connected-components'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'connected-components',
  apiTool: 'connected-components',
  prefix: 'components',
  apiPrefix: 'CC',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_CONNECTED_COMPONENTS_CONFIG }),
  normalizeConfig: (input, base) => normalizeConnectedComponentsConfig(input, base as ConnectedComponentsConfig),
  processFile: (entry, config, usedNames, context) => processConnectedComponentsFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('connected-components', 1, ['image/png', 'application/json'], { thresholdRange: [0, 255], connectivity: 4, semantics: CONNECTED_COMPONENTS_SEMANTICS, maxLabels: MAX_CC_LABELS }, { maxPixels: MAX_CC_PIXELS, maxEdge: MAX_CC_EDGE }),
  result: {
    summary: ({ result, t }) => `${result.totalComponents} · ${result.foregroundPixels} px · ${t('threshold.value', { value: result.threshold })}`,
    extras: [
      {
        tag: 'pre',
        testId: 'components-list',
        className: 'tk-mono tk-i43',
        text: ({ result }) => (result.components ?? []).slice(0, 200).map((component) => `#${component.id} ${component.pixels} px [${component.left},${component.top} ${component.width}×${component.height}]`).join('\n'),
        visible: ({ result }) => (result.components ?? []).length > 0,
      },
      {
        tag: 'p',
        testId: 'components-more',
        className: 'tk-muted tk-i44',
        text: ({ result }) => `200 / ${result.totalComponents}`,
        visible: ({ result }) => (result.totalComponents ?? 0) > 200,
      },
    ],
  },
  actions: (ctx) => [
    {
      testId: `${ctx.prefix}-download`,
      label: ctx.t('nav.download'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        if (ctx.selectedResult) ctx.downloadResult(ctx.selectedResult)
      },
    },
    {
      testId: 'components-download-report',
      label: ctx.t('sizeReport.exportJson'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const result = ctx.selectedResult
        if (result?.reportBlob && result.reportName) downloadBlob(result.reportBlob, result.reportName)
      },
    },
  ],
}
