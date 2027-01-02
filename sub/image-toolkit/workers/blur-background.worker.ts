import { blurBackgroundPixels, type BlurBackgroundReport } from '../core/blur-background'
import { encodeRgbaPng } from '../core/png-encode'

interface BlurBgRequest { width: number; height: number; data: Uint8Array; config: unknown }
interface BlurBgResponse { ok: true; value: { bytes: Uint8Array; report: BlurBackgroundReport } }

interface WorkerScope {
  onmessage: ((event: MessageEvent<BlurBgRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = blurBackgroundPixels(event.data.data, event.data.width, event.data.height, event.data.config)
    const bytes = encodeRgbaPng(result.width, result.height, result.data)
    const { data: _data, ...report } = result
    const response: BlurBgResponse = { ok: true, value: { bytes, report } }
    scope.postMessage(response, [bytes.buffer])
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'BLURBG-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
