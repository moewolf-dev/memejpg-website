import { ToolkitError, type ToolkitErrorCode } from '../core/errors'

export interface WorkerJobOptions<TRequest> {
  createWorker: () => Worker
  request: TRequest
  transfer?: Transferable[]
  isCancelled?: () => boolean
  timeoutMs?: number
  prefix: 'QUANT' | 'GIFSEQ' | 'PGRID' | 'PNGOPT' | 'BLURBG' | 'GAUSS' | 'GIFEDIT' | 'TRACE' | 'THASH' | 'SVGRASTER' | 'SVGOPT' | 'DATESTAMP'
}

/** Runs one restricted worker job; always terminates the worker on success, error, cancel or timeout. */
export function runWorkerJob<TRequest, TResult>(options: WorkerJobOptions<TRequest>): Promise<TResult> {
  const worker = options.createWorker()
  const prefix = options.prefix
  return new Promise<TResult>((resolve, reject) => {
    let settled = false
    let poll: ReturnType<typeof setInterval> | undefined
    const cleanup = () => {
      if (settled) return
      settled = true
      if (poll !== undefined) clearInterval(poll)
      clearTimeout(timer)
      worker.onmessage = null
      worker.onerror = null
      worker.onmessageerror = null
      worker.terminate()
    }
    const fail = (suffix: string, message: string) => {
      if (settled) return
      cleanup()
      reject(new ToolkitError(`${prefix}-${suffix}` as ToolkitErrorCode, message))
    }
    const succeed = (value: TResult) => {
      if (settled) return
      cleanup()
      resolve(value)
    }
    worker.onmessage = (event: MessageEvent) => {
      const payload = event.data as { ok?: boolean; value?: TResult; error?: { code?: string; message?: string } } | null
      if (payload?.ok) {
        succeed(payload.value as TResult)
        return
      }
      const code = typeof payload?.error?.code === 'string' ? payload.error.code : `${prefix}-9001`
      const suffix = code.includes('-') ? code.slice(code.indexOf('-') + 1) : '9001'
      fail(/^\d+$/.test(suffix) ? suffix : '9001', payload?.error?.message ?? 'worker job failed')
    }
    worker.onerror = (event: ErrorEvent) => fail('9001', event.message || 'worker error')
    worker.onmessageerror = () => fail('9001', 'worker message error')
    const timer = setTimeout(() => fail('9001', 'worker timeout'), options.timeoutMs ?? 120_000)
    if (options.isCancelled) {
      poll = setInterval(() => {
        if (options.isCancelled?.()) fail('9001', 'cancelled')
      }, 20)
    }
    try {
      worker.postMessage(options.request, options.transfer ?? [])
    } catch (error) {
      fail('9001', error instanceof Error ? error.message : String(error))
    }
  })
}
