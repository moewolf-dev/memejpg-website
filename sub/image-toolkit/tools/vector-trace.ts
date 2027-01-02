import { processVectorTraceFile } from '../browser/vector-trace-process'
import { configureSchema } from '../automation/schemas/vector-trace'
import {
  DEFAULT_VECTOR_TRACE_CONFIG,
  MAX_TRACE_COLORS,
  MAX_TRACE_EDGE,
  MAX_TRACE_EDGES,
  MAX_TRACE_LOOPS,
  MAX_TRACE_MIN_AREA,
  MAX_TRACE_NODES,
  MAX_TRACE_OPERATIONS,
  MAX_TRACE_OUTPUT_BYTES,
  MAX_TRACE_PIXELS,
  MAX_TRACE_SIMPLIFY,
  MIN_TRACE_COLORS,
  MIN_TRACE_MIN_AREA,
  MIN_TRACE_SIMPLIFY,
  normalizeVectorTraceConfig,
  VECTOR_TRACE_SEMANTICS,
  type VectorTraceConfig,
} from '../core/vector-trace'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'vector-trace',
  apiTool: 'vector-trace',
  prefix: 'vtrace',
  apiPrefix: 'TRACE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_VECTOR_TRACE_CONFIG }),
  normalizeConfig: (input, base) => normalizeVectorTraceConfig(input, base as VectorTraceConfig),
  processFile: (entry, config, usedNames, context) =>
    processVectorTraceFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'vector-trace',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: 64 * 1024 * 1024,
      maxEdge: MAX_TRACE_EDGE,
      maxPixels: MAX_TRACE_PIXELS,
      alphaThreshold: 128,
    },
    output: {
      formats: ['image/svg+xml'],
      mime: 'image/svg+xml',
      maxLoops: MAX_TRACE_LOOPS,
      maxEdges: MAX_TRACE_EDGES,
      maxNodes: MAX_TRACE_NODES,
      maxOperations: MAX_TRACE_OPERATIONS,
      maxOutputBytes: MAX_TRACE_OUTPUT_BYTES,
    },
    defaults: { ...DEFAULT_VECTOR_TRACE_CONFIG },
    ranges: {
      colors: [MIN_TRACE_COLORS, MAX_TRACE_COLORS],
      simplify: [MIN_TRACE_SIMPLIFY, MAX_TRACE_SIMPLIFY],
      minArea: [MIN_TRACE_MIN_AREA, MAX_TRACE_MIN_AREA],
    },
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: VECTOR_TRACE_SEMANTICS,
    notice: 'Traces connected opaque color contours and holes into integer-coordinate SVG paths with simplification and complexity limits; self-generated SVG only, no scripts/links/images/per-pixel rects.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.trace
      if (!report) return `${result.width}×${result.height} px`
      return t('vtrace.summary', {
        paths: report.paths,
        loops: report.loops,
        nodes: report.nodes,
        colors: report.paletteEntries,
        width: report.width,
        height: report.height,
      })
    },
    extras: [
      {
        tag: 'p',
        testId: 'vtrace-details',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.trace
          if (!report) return ''
          return t('vtrace.status', {
            palette: report.paletteEntries,
            raw: report.rawNodes,
            nodes: report.nodes,
            bytes: report.svgBytes,
          })
        },
        visible: ({ result }) => Boolean(result.trace),
      },
    ],
  },
}
