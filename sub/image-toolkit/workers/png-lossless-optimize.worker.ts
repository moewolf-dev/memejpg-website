import { optimizePngLossless, type PngLosslessOptimizeReport } from '../core/png-lossless-optimize'

interface PngOptRequest { data: Uint8Array }
interface PngOptResponse { ok: true; value: { bytes: Uint8Array; report: PngLosslessOptimizeReport } }

interface WorkerScope {
  onmessage: ((event: MessageEvent<PngOptRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = optimizePngLossless(event.data.data)
    const { bytes, ...report } = result
    const payload = bytes.buffer === event.data.data.buffer ? new Uint8Array(bytes) : bytes
    const response: PngOptResponse = { ok: true, value: { bytes: payload, report } }
    scope.postMessage(response, [payload.buffer])
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'PNGOPT-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
