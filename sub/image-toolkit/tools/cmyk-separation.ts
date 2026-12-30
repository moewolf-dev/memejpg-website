import { processCmykSeparationFile } from '../browser/cmyk-separation-process'
import { downloadBlob, formatBytes, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/cmyk-separation'
import {
  CMYK_CHANNEL_KEYS,
  CMYK_INK_SCALE,
  CMYK_PNG_SCALE,
  CMYK_SEMANTICS,
  MAX_CMYK_EDGE,
  MAX_CMYK_OPERATIONS,
  MAX_CMYK_PIXELS,
  normalizeCmykConfig,
} from '../core/cmyk-separation'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

const CHANNEL_KEYS: Record<string, string> = { c: 'cmyk.c', m: 'cmyk.m', y: 'cmyk.y', k: 'cmyk.k' }

export const spec: B14ToolSpec = {
  tool: 'cmyk-separation',
  apiTool: 'cmyk-separation',
  prefix: 'cmyk',
  apiPrefix: 'CMYK',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeCmykConfig(input),
  processFile: (entry, config, usedNames, context) =>
    processCmykSeparationFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'cmyk-separation',
    input: { formats: TOOLKIT_FORMATS, maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
    output: { formats: ['image/png', 'application/zip'], maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
    channels: ['c', 'm', 'y', 'k'],
    alpha: 'preserved; alpha=0 clears RGB; partial alpha unchanged',
    inkScale: CMYK_INK_SCALE,
    pngScale: CMYK_PNG_SCALE,
    colorModel: 'simple sRGB math, no ICC/GCR',
    limits: { maxPixels: MAX_CMYK_PIXELS, maxEdge: MAX_CMYK_EDGE, maxOperations: MAX_CMYK_OPERATIONS },
    semantics: CMYK_SEMANTICS,
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) =>
      result.cmyk
        ? t('cmyk.summary', {
            width: result.cmyk.width,
            height: result.cmyk.height,
            transparent: result.cmyk.transparentPixels,
            partial: result.cmyk.partialAlphaPixels,
          })
        : `${result.width}×${result.height} px`,
    extras: [
      {
        tag: 'pre',
        testId: 'cmyk-channels',
        className: 'tk-mono tk-i43',
        text: ({ result, t }) =>
          (result.cmyk?.channels ?? [])
            .map((channel) => `${t(CHANNEL_KEYS[channel.key])} · ${channel.name} · ${channel.width}×${channel.height} · ${formatBytes(channel.bytes)}`)
            .join('\n'),
        visible: ({ result }) => (result.cmyk?.channels ?? []).length > 0,
      },
    ],
  },
  actions: (ctx) => [
    ...CMYK_CHANNEL_KEYS.map((key) => ({
      testId: `cmyk-download-${key}`,
      label: ctx.t(CHANNEL_KEYS[key]),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const file = ctx.selectedResult?.cmykFiles?.find((channel) => channel.key === key)
        if (file) downloadBlob(file.blob, file.name)
      },
    })),
    {
      testId: 'cmyk-download-zip',
      label: ctx.t('imageToolkit.downloadZip'),
      visible: Boolean(ctx.selectedResult?.cmykZip),
      onClick: () => {
        const result = ctx.selectedResult
        if (result?.cmykZip) downloadBlob(result.cmykZip, result.name)
      },
    },
  ],
}
