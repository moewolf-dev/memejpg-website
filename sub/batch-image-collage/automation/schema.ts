/**
 * Machine-readable description of the page API (J-01 / J-12 / J-16).
 *
 * The panel renders this, `MCP.md` documents it, and the E2E test asserts against
 * it. One source, so the three cannot drift.
 */

export const API_VERSION = '1'
export const API_NAMESPACE = 'memejpgBatchCollage'

export interface MethodSchema {
  name: string
  summary: string
  kind: 'read' | 'write'
  /** Whether a failure can be retried with the same arguments. */
  retryable: boolean
  input: Record<string, unknown>
  output: Record<string, unknown>
  notes?: string
}

const emptyArray = { type: 'array', items: {} }

export const API_METHODS: MethodSchema[] = [
  {
    name: 'capabilities',
    summary: 'Formats, layouts, presets, limits and browser capabilities.',
    kind: 'read',
    retryable: true,
    input: { type: 'object', properties: {}, additionalProperties: false },
    output: {
      type: 'object',
      properties: {
        apiVersion: { type: 'string', const: API_VERSION },
        tool: { type: 'string', const: 'batch-image-collage' },
        input: { type: 'object' },
        output: { type: 'object' },
        layouts: emptyArray,
        presets: emptyArray,
        browser: { type: 'object' },
      },
    },
  },
  {
    name: 'getConfig',
    summary: 'Read the live configuration without changing it.',
    kind: 'read',
    retryable: true,
    input: { type: 'object', properties: {}, additionalProperties: false },
    output: {
      type: 'object',
      properties: {
        version: { type: 'number' },
        layoutId: { type: 'string' },
        seed: { type: 'number' },
        count: { type: 'number' },
        animation: { type: 'object' },
      },
    },
    notes: 'Returns a copy; mutating it does not affect the page.',
  },
  {
    name: 'configure',
    summary: 'Validates and applies a partial collage configuration.',
    kind: 'write',
    retryable: true,
    input: {
      type: 'object',
      description: 'Partial CollageConfig: layoutId, output{width,height,presetId}, style{gap,padding,radius,borderWidth,borderColor,shadow}, background{kind,...}, fit, seed, count, allowDuplicate',
      additionalProperties: true,
    },
    output: {
      type: 'object',
      properties: {
        ok: { type: 'boolean' },
        config: { type: 'object' },
        warnings: emptyArray,
      },
    },
    notes: 'Invalid values are clamped and reported in warnings; unknown keys are dropped.',
  },
  {
    name: 'generate',
    summary: 'Starts a collage generation with the current configuration.',
    kind: 'write',
    retryable: false,
    input: {
      type: 'object',
      properties: {
        mime: { type: 'string', enum: ['image/png', 'image/jpeg', 'image/webp'] },
        quality: { type: 'number', minimum: 0.01, maximum: 1 },
      },
      additionalProperties: false,
    },
    output: { type: 'object', properties: { ok: { type: 'boolean' }, jobId: { type: 'string' } } },
    notes: 'Requires images to be present. Repeat calls while running return COL-7001.',
  },
  {
    name: 'getJob',
    summary: 'Current status and progress of a job.',
    kind: 'read',
    retryable: true,
    input: { type: 'object', properties: { jobId: { type: 'string' } }, required: ['jobId'] },
    output: {
      type: 'object',
      properties: {
        jobId: { type: 'string' },
        status: { type: 'string', enum: ['idle', 'running', 'succeeded', 'failed', 'cancelled'] },
        stage: { type: 'string' },
        percent: { type: ['number', 'null'] },
        error: { type: ['object', 'null'] },
        files: emptyArray,
      },
    },
  },
  {
    name: 'cancel',
    summary: 'Cancels a running job at the next atomic step.',
    kind: 'write',
    retryable: true,
    input: { type: 'object', properties: { jobId: { type: 'string' } }, required: ['jobId'] },
    output: { type: 'object', properties: { ok: { type: 'boolean' } } },
  },
  {
    name: 'getLastError',
    summary: 'Last error as a stable code plus message.',
    kind: 'read',
    retryable: true,
    input: { type: 'object', properties: {}, additionalProperties: false },
    output: { type: 'object', properties: { error: { type: ['object', 'null'] } } },
  },
  {
    name: 'schema',
    summary: 'Machine-readable descriptions of every method (this document).',
    kind: 'read',
    retryable: true,
    input: { type: 'object', properties: {}, additionalProperties: false },
    output: {
      type: 'object',
      properties: {
        version: { type: 'string', const: API_VERSION },
        methods: { type: 'array', items: { type: 'object' } },
      },
    },
    notes: 'Lets an AI tool discover the contract before calling anything.',
  },
  {
    name: 'audit',
    summary: 'Recent calls with outcome, error code and duration; never arguments.',
    kind: 'read',
    retryable: true,
    input: { type: 'object', properties: {}, additionalProperties: false },
    output: {
      type: 'object',
      properties: {
        events: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              at: { type: 'number' },
              method: { type: 'string' },
              ok: { type: 'boolean' },
              code: { type: 'string' },
              durationMs: { type: 'number' },
            },
          },
        },
      },
    },
    notes: 'Ring buffer of the last 50 calls; arguments are never recorded (J-14).',
  },
]

/** Stable codes the automation surface can return. */
export const AUTOMATION_ERRORS = {
  schemaInvalid: 'COL-7001',
  rateLimited: 'COL-7002',
  filesNotAuthorised: 'COL-7003',
  encodeUnavailable: 'COL-4003',
  unknown: 'COL-9001',
} as const

export const PLAYWRIGHT_EXAMPLE = `// Playwright: drive the tool through its page API
const page = await context.newPage()
await page.goto('https://memejpg.com/tools/batch-image-collage')

// 1. discover
const caps = await page.evaluate(() => window.memejpgBatchCollage.v1.capabilities())

// 2. configure (partial, everything else keeps its default)
await page.evaluate(() => window.memejpgBatchCollage.v1.configure({
  layoutId: 'nine-grid',
  output: { width: 1440, height: 2560 },
  seed: 0xa3f9c21b,
}))

// 3. the user must pick files through the browser; automation can inject them
await page.setInputFiles('[data-testid="collage-file-input"]', ['a.png', 'b.png', 'c.png'])

// 4. generate, then poll
const { jobId } = await page.evaluate(() => window.memejpgBatchCollage.v1.generate())
await expect.poll(
  () => page.evaluate((id) => window.memejpgBatchCollage.v1.getJob(id), jobId),
  { timeout: 60_000 },
).toMatchObject({ status: 'succeeded' })
`

/** Builds the plain-text contract shown by the page panel. */
export function buildAutomationDoc(): string {
  const lines = [
    `Page API v${API_VERSION} — window.${API_NAMESPACE}.v${API_VERSION}`,
    '',
    'Methods:',
  ]
  for (const method of API_METHODS) {
    lines.push(`- ${method.name}(${method.kind === 'read' ? '' : 'input'}) — ${method.summary}`)
    lines.push(`    side effect: ${method.kind === 'write' ? 'yes' : 'no'} · retryable: ${method.retryable ? 'yes' : 'no'}`)
    if (method.notes) lines.push(`    note: ${method.notes}`)
  }
  lines.push('', 'Errors use stable codes:', ...Object.values(AUTOMATION_ERRORS).map((code) => `- ${code}`))
  lines.push('', 'Playwright example:', PLAYWRIGHT_EXAMPLE)
  return lines.join('\n')
}
