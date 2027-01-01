import { renderPixelGrid, type PixelGridReport } from '../core/pixel-grid'

interface GridRequest { width: number; height: number; data: Uint8Array; config: unknown }
interface GridResponse { ok: true; value: { bytes: Uint8Array; report: PixelGridReport } }

interface WorkerScope {
  onmessage: ((event: MessageEvent<GridRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = renderPixelGrid(event.data.data, event.data.width, event.data.height, event.data.config)
    const { bytes, ...report } = result
    const response: GridResponse = { ok: true, value: { bytes, report } }
    scope.postMessage(response, [bytes.buffer])
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'PGRID-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
