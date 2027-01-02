import { optimizeSvg, type SvgOptimizeReport } from '../core/svg-optimize'

interface OptimizeRequest {
  svg: string
  config: unknown
}

interface OptimizeResponse {
  ok: true
  value: { svg: string; report: SvgOptimizeReport }
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<OptimizeRequest>) => void) | null
  postMessage(message: unknown): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = optimizeSvg(event.data.svg, event.data.config)
    const response: OptimizeResponse = { ok: true, value: { svg: result.svg, report: result.report } }
    scope.postMessage(response)
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'SVGOPT-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
