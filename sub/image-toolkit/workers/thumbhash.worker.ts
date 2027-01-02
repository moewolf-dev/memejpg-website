import { processThumbHashRgba, type ThumbHashReport } from '../core/thumbhash'
import { encodeRgbaPng } from '../core/png-encode'

interface ThumbHashRequest { width: number; height: number; data: Uint8Array }
interface ThumbHashResponse { ok: true; value: { previewPng: Uint8Array; report: ThumbHashReport } }

interface WorkerScope {
  onmessage: ((event: MessageEvent<ThumbHashRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = processThumbHashRgba(event.data.data, event.data.width, event.data.height)
    const previewPng = encodeRgbaPng(result.preview.w, result.preview.h, result.preview.rgba)
    const response: ThumbHashResponse = { ok: true, value: { previewPng, report: result.report } }
    scope.postMessage(response, [previewPng.buffer])
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'THASH-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
