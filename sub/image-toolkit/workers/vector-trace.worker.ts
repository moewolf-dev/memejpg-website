import { traceRgbaToSvg, type VectorTraceReport } from '../core/vector-trace'

interface TraceRequest { width: number; height: number; data: Uint8Array; config: unknown }
interface TraceResponse { ok: true; value: { svg: string; report: VectorTraceReport } }

interface WorkerScope {
  onmessage: ((event: MessageEvent<TraceRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = traceRgbaToSvg(event.data.data, event.data.width, event.data.height, event.data.config)
    const response: TraceResponse = { ok: true, value: { svg: result.svg, report: result.report } }
    scope.postMessage(response)
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'TRACE-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
