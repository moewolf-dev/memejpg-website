/**
 * Local error capture and a redacted diagnostics report.
 *
 * There is no telemetry: nothing leaves the browser, and the report is only produced
 * when the user explicitly copies or downloads it. That constraint drives the design —
 * the value has to come from what we can record locally.
 *
 * Redaction matters because the most useful error text often contains a file path or a
 * file name. Both are removed before an error is stored, so a report the user shares in
 * a bug tracker cannot leak where their photos live.
 */

export interface CapturedError {
  at: number
  kind: 'error' | 'unhandledrejection'
  /** Redacted message, safe to store and share. */
  message: string
  /** Where it came from, with the origin only (never a full URL with a query). */
  source?: string
  stack?: string
}

export interface ErrorSinkOptions {
  /** Ring buffer size. */
  max?: number
  now?: () => number
}

/** Removes absolute paths, home directories and file names with an image extension. */
export function redactText(input: string): string {
  let text = input
  // Absolute POSIX and Windows paths, including the file name.
  text = text.replace(/(?:\/Users|\/home|\/Volumes|\/private|[A-Za-z]:\\)[^\s"')]*/g, '<path>')
  // Bare file names that would reveal what the user was working on.
  text = text.replace(/\b[\w .-]+\.(?:png|jpe?g|webp|gif|apng|svg|avif|bmp|heic|tiff?)\b/gi, '<file>')
  // blob: URLs contain an opaque id; keep the scheme, drop the rest.
  text = text.replace(/blob:[^\s"')]+/g, 'blob:<id>')
  return text
}

/** Keeps only the origin of a URL, never the path or query. */
export function redactSource(source: string | undefined): string | undefined {
  if (!source) return undefined
  try {
    const url = new URL(source)
    return url.origin
  } catch {
    return redactText(source)
  }
}

export class ErrorCollector {
  private readonly max: number
  private readonly now: () => number
  private readonly items: CapturedError[] = []

  constructor(options: ErrorSinkOptions = {}) {
    this.max = options.max ?? 20
    this.now = options.now ?? (() => Date.now())
  }

  record(kind: CapturedError['kind'], message: unknown, source?: string, stack?: string): CapturedError {
    const entry: CapturedError = {
      at: this.now(),
      kind,
      message: redactText(message instanceof Error ? message.message : String(message)).slice(0, 500),
      ...(source ? { source: redactSource(source) } : {}),
      ...(stack ? { stack: redactText(stack).slice(0, 1200) } : {}),
    }
    this.items.push(entry)
    if (this.items.length > this.max) this.items.splice(0, this.items.length - this.max)
    return entry
  }

  list(): CapturedError[] {
    return this.items.map((item) => ({ ...item }))
  }

  size(): number {
    return this.items.length
  }

  clear(): void {
    this.items.length = 0
  }
}

export interface ReportContext {
  build?: string
  device?: { tier: string; deviceMemory?: number; hardwareConcurrency?: number }
  userAgent?: string
  task?: { jobId?: string; status?: string; stage?: string; code?: string }
  logs?: Array<{ at: number; level: string; stage: string; message: string }>
  errors?: CapturedError[]
}

/**
 * Builds the JSON the diagnostics panel offers for download. Everything in it is
 * something a maintainer needs to reproduce a bug, and nothing is user content.
 */
export function buildObservabilityReport(context: ReportContext): Record<string, unknown> {
  return {
    schema: 1,
    generatedAt: new Date().toISOString(),
    build: context.build ?? 'dev',
    device: context.device ?? null,
    userAgent: context.userAgent ?? null,
    task: context.task ?? null,
    errors: (context.errors ?? []).map((error) => ({
      at: new Date(error.at).toISOString(),
      kind: error.kind,
      message: error.message,
      ...(error.source ? { source: error.source } : {}),
    })),
    logs: (context.logs ?? []).slice(-50).map((log) => ({
      at: new Date(log.at).toISOString(),
      level: log.level,
      stage: log.stage,
      message: redactText(log.message),
    })),
  }
}
