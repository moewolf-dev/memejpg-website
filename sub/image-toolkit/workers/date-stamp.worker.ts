import { stampDateOnRgba, type DateStampRasterReport } from '../core/date-stamp'

interface DateStampRequest {
  width: number
  height: number
  data: Uint8Array
  text: string
  config: unknown
}

interface DateStampResponse {
  ok: true
  value: { data: Uint8Array; report: DateStampRasterReport }
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<DateStampRequest>) => void) | null
  postMessage(message: unknown, transfer?: Transferable[]): void
}

const scope = self as unknown as WorkerScope
scope.onmessage = (event) => {
  try {
    const result = stampDateOnRgba(event.data.data, event.data.width, event.data.height, event.data.text, event.data.config)
    const response: DateStampResponse = { ok: true, value: { data: result.data, report: result.report } }
    const transfer = result.data.buffer instanceof ArrayBuffer ? [result.data.buffer] : []
    scope.postMessage(response, transfer)
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : 'DATESTAMP-9001'
    scope.postMessage({ ok: false, error: { code, message: error instanceof Error ? error.message : String(error) } })
  }
}
