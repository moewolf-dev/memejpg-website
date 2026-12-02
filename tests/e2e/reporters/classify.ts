/**
 * Failure classification (K-22) and evidence layout (K-20).
 *
 * The goal is that a failing run answers "whose bug is this?" without a human
 * reading the trace: a Playwright timeout is infrastructure or compatibility, a
 * `COL-40xx` is a format problem, a `COL-30xx` is a permission problem, an
 * assertion on a test id is a UI problem.
 *
 * Rules are ordered: the first match wins, so the most specific pattern must come
 * first. Anything unmatched is treated as `functional`, which is the class that
 * deserves a product fix.
 */

export type ProblemClass =
  | 'infrastructure'
  | 'browser-compatibility'
  | 'permission'
  | 'format'
  | 'resource'
  | 'automation'
  | 'ui'
  | 'functional'

export interface ClassificationInput {
  /** Playwright error message, if the test failed. */
  message?: string
  /** Test title, used for a few explicit hints. */
  title: string
  /** Annotations declared by the test (severity, scope, layout, preset). */
  annotations: Array<{ type: string; description?: string }>
}

export interface Classification {
  problemClass: ProblemClass
  /** Why this class was chosen, kept short for the summary. */
  reason: string
  /** Whether an infra class should be excluded from regression statistics. */
  countsAsProductRegression: boolean
}

const RULES: Array<{ pattern: RegExp; problemClass: ProblemClass; reason: string }> = [
  // Artifact plumbing broke, not the product.
  { pattern: /\bENOENT\b|test-results\/artifacts|trace\.zip|browserContext\.close/i, problemClass: 'infrastructure', reason: 'artifact/plumbing failure' },
  // Engine crashed or could not be driven.
  { pattern: /Target crashed|Browser closed|browser has been closed|Protocol error|Executable doesn't exist/i, problemClass: 'browser-compatibility', reason: 'engine crashed or unavailable' },
  // Permission / directory handle codes.
  { pattern: /COL-30\d\d|NotAllowedError|SecurityError|showDirectoryPicker|permission/i, problemClass: 'permission', reason: 'permission or directory handle' },
  // Encoding / decoding format codes.
  { pattern: /COL-40\d\d|COL-10\d\d|unsupported mime|toBlob|convertToBlob|webp/i, problemClass: 'format', reason: 'encode/decode format' },
  // Screenshot diffs mention "pixels" and "ratio"; class them as UI, not resource.
  { pattern: /toHaveScreenshot|screenshot.*differ|pixels.*(?:ratio|are different)|are different/i, problemClass: 'ui', reason: 'visual diff' },
  // Memory / allocation / size limits.
  { pattern: /COL-20\d\d|memory|allocation|pixels|quota/i, problemClass: 'resource', reason: 'resource limit' },
  // Automation surface.
  { pattern: /COL-70\d\d|memejpgBatchCollage|automation/i, problemClass: 'automation', reason: 'page API contract' },
  // Element / visibility assertions against our own ids.
  { pattern: /getByTestId|getByRole|toBeVisible|toContainText|locator/i, problemClass: 'ui', reason: 'UI element assertion' },
  // Navigation timeouts that survived the retry budget.
  { pattern: /page\.goto|Navigation timeout|waitUntil/i, problemClass: 'browser-compatibility', reason: 'navigation timeout' },
]

export function classifyFailure(input: ClassificationInput): Classification {
  const message = input.message ?? ''
  const annotated = input.annotations.find((entry) => entry.type === 'problem-class')?.description

  if (annotated) {
    const problemClass = annotated as ProblemClass
    return { problemClass, reason: 'declared by test annotation', countsAsProductRegression: isProductClass(problemClass) }
  }

  for (const rule of RULES) {
    if (rule.pattern.test(message)) {
      return {
        problemClass: rule.problemClass,
        reason: rule.reason,
        countsAsProductRegression: isProductClass(rule.problemClass),
      }
    }
  }

  return { problemClass: 'functional', reason: 'unmatched failure', countsAsProductRegression: true }
}

/** Infrastructure failures are not regressions; everything else is. */
export function isProductClass(problemClass: ProblemClass): boolean {
  return problemClass !== 'infrastructure'
}

/**
 * K-20: evidence directory layout.
 * `<project>/<problem-class>/<test-id>/<run-id>/`
 */
export function evidenceDir(project: string, problemClass: ProblemClass, testId: string, runId: string): string {
  return pathJoin('test-results', sanitise(project), problemClass, sanitise(testId), sanitise(runId))
}

/** Keeps a single path segment: no separators, no `..`, no leading/trailing dots. */
function sanitise(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/\.{2,}/g, '.')
      .replace(/-+/g, '-')
      .replace(/^[.-]+|[.-]+$/g, '')
      .slice(0, 80) || 'unnamed'
  )
}

/** Minimal POSIX join; the reporter only ever writes inside test-results. */
function pathJoin(...parts: string[]): string {
  return parts.filter((part) => part !== '').join('/')
}

/**
 * K-21: strip what must never enter a report.
 *
 * Absolute paths leak the machine layout and, on a shared runner, the user name.
 * ANSI escapes make a JSON report unreadable. Both are removed here rather than in
 * every call site.
 */
export function redact(text: string): string {
  return (
    text
      .replace(/\u001b\[[0-9;]*m/g, '')
      .replace(/\bfile:\/\/[^\s"']+/g, '<file-url>')
      .replace(/\/(?:Users|Volumes|home|private|var|tmp)\/[^\s"')]+/g, '<path>')
      .replace(/[A-Za-z]:\\[^\s"')]+/g, '<path>')
      .replace(/blob:[^\s"')]+/g, '<blob>')
  )
}

/** Turns a Playwright title path into something readable in a report. */
export function cleanTitle(path: string[]): string {
  const parts = path.filter((part) => part.trim() !== '')
  return parts.join(' > ')
}

/**
 * Which pipeline stage a stable error code belongs to (K-24).
 *
 * The page's stage cell is the source of truth while a job runs, but by the time a
 * failed test is torn down the UI may already be back to idle. Mapping the code is
 * deterministic and needs no page access.
 */
export function stageForErrorCode(code: string): string | undefined {
  const match = /COL-(\d)\d{3}/.exec(code)
  if (!match) return undefined

  switch (match[1]) {
    case '1':
      return 'preparing'
    case '2':
    case '5':
      return 'rendering'
    case '3':
      return 'writing'
    case '4':
      return 'encoding'
    case '7':
      return 'validating'
    default:
      return undefined
  }
}

/** First `COL-xxxx` code mentioned in a message, if any. */
export function errorCodeIn(message: string | undefined): string | undefined {
  return /COL-\d{4}/.exec(message ?? '')?.[0]
}
