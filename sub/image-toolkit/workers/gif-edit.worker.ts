import { editGif, type GifEditReport } from '../core/gif-edit'

interface GifEditRequest { data: Uint8Array; config: unknown }
interface GifEditResponse { ok: true; value: { bytes: Uint8Array; report: GifEditReport } }

interface WorkerScope {
  onmessage: ((event: MessageEvent<GifEditRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = editGif(event.data.data, event.data.config)
    const { bytes, ...report } = result
    const payload = bytes.buffer === event.data.data.buffer ? new Uint8Array(bytes) : bytes
    const response: GifEditResponse = { ok: true, value: { bytes: payload, report } }
    scope.postMessage(response, [payload.buffer])
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'GIFEDIT-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
