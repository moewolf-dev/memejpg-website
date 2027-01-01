import { encodeAnimatedGif, type FramesToGifReport } from '../core/frames-to-gif'

interface GifRequest {
  frames: Array<{ data: Uint8Array; width: number; height: number }>
  config: unknown
}
interface GifResponse { ok: true; value: { bytes: Uint8Array; report: FramesToGifReport } }

interface WorkerScope {
  onmessage: ((event: MessageEvent<GifRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = encodeAnimatedGif(event.data.frames, event.data.config)
    const { bytes, ...report } = result
    const response: GifResponse = { ok: true, value: { bytes, report } }
    scope.postMessage(response, [bytes.buffer])
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'GIFSEQ-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
