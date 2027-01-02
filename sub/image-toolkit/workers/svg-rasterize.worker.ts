import { rasterizeSvgToPng, type SvgRasterizeReport } from '../core/svg-rasterize'

interface RasterRequest {
  svg: string
  config: unknown
}

interface RasterResponse {
  ok: true
  value: { png: Uint8Array; report: SvgRasterizeReport }
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<RasterRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = rasterizeSvgToPng(event.data.svg, event.data.config)
    const response: RasterResponse = { ok: true, value: { png: result.png, report: result.report } }
    const transfer = result.png.buffer instanceof ArrayBuffer ? [result.png.buffer] : []
    scope.postMessage(response, transfer)
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'SVGRASTER-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
