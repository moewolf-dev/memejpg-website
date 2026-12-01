/**
 * Stable error codes (§12).
 *
 * One registry for UI, tests, the automation schema and the docs. Codes are part
 * of the public contract: never renumber an existing code, add a new one and
 * mark the old record `retired`.
 *
 * Numbering: COL-<category digit><three digits>.
 * 1 format · 2 resource · 3 permission · 4 browser-compatibility
 * 5 functional · 6 ui · 7 automation · 8 test-infrastructure · 9 runtime
 */

export type ErrorCategory =
  | 'format'
  | 'resource'
  | 'permission'
  | 'browser-compatibility'
  | 'functional'
  | 'ui'
  | 'automation'
  | 'test-infrastructure'
  | 'runtime'

export type ErrorCode =
  | 'COL-1001'
  | 'COL-1002'
  | 'COL-1003'
  | 'COL-1004'
  | 'COL-2001'
  | 'COL-2002'
  | 'COL-2003'
  | 'COL-2004'
  | 'COL-2005'
  | 'COL-2006'
  | 'COL-3001'
  | 'COL-3002'
  | 'COL-3003'
  | 'COL-4001'
  | 'COL-4002'
  | 'COL-4003'
  | 'COL-4004'
  | 'COL-5001'
  | 'COL-5002'
  | 'COL-5003'
  | 'COL-5004'
  | 'COL-6001'
  | 'COL-7001'
  | 'COL-7002'
  | 'COL-7003'
  | 'COL-8001'
  | 'COL-8002'
  | 'COL-9001'

export interface ErrorDefinition {
  code: ErrorCode
  category: ErrorCategory
  /** i18n key under `collage.errors.<code>`, present in all 8 locales. */
  messageKey: string
  /** i18n key for the suggested user action. */
  actionKey: string
  /** Whether retrying the same operation can succeed without changes. */
  retryable: boolean
  /** Short English description for logs and the automation schema. */
  description: string
}

const definitions: ErrorDefinition[] = [
  // ------------------------------------------------------------- format
  {
    code: 'COL-1001',
    category: 'format',
    messageKey: 'collage.errors.unsupportedFormat',
    actionKey: 'collage.actions.pickSupportedFormat',
    retryable: false,
    description: 'Input format is not supported',
  },
  {
    code: 'COL-1002',
    category: 'format',
    messageKey: 'collage.errors.corruptImage',
    actionKey: 'collage.actions.reexportImage',
    retryable: false,
    description: 'File header or decode failed (corrupt or renamed file)',
  },
  {
    code: 'COL-1003',
    category: 'format',
    messageKey: 'collage.errors.svgBlocked',
    actionKey: 'collage.actions.exportSvgAsPng',
    retryable: false,
    description: 'SVG contained scripts, events or external references',
  },
  {
    code: 'COL-1004',
    category: 'format',
    messageKey: 'collage.errors.firstFrameOnly',
    actionKey: 'collage.actions.dismiss',
    retryable: false,
    description: 'Animated input used its first frame (P0 behaviour)',
  },

  // ----------------------------------------------------------- resource
  {
    code: 'COL-2001',
    category: 'resource',
    messageKey: 'collage.errors.decodeBudgetExceeded',
    actionKey: 'collage.actions.downsampleOrReduce',
    retryable: true,
    description: 'Input decode pixels exceed the resident budget',
  },
  {
    code: 'COL-2002',
    category: 'resource',
    messageKey: 'collage.errors.outputPixelsExceeded',
    actionKey: 'collage.actions.reduceOutputSize',
    retryable: true,
    description: 'Output exceeds 4096px / 16,777,216 pixels',
  },
  {
    code: 'COL-2003',
    category: 'resource',
    messageKey: 'collage.errors.canvasAllocationFailed',
    actionKey: 'collage.actions.reduceOutputSize',
    retryable: true,
    description: 'Canvas allocation failed',
  },
  {
    code: 'COL-2004',
    category: 'resource',
    messageKey: 'collage.errors.encodeTimeout',
    actionKey: 'collage.actions.reduceQualityOrSize',
    retryable: true,
    description: 'Encoding a single image timed out',
  },
  {
    code: 'COL-2005',
    category: 'resource',
    messageKey: 'collage.errors.heartbeatStalled',
    actionKey: 'collage.actions.cancelAndDiagnose',
    retryable: false,
    description: 'No heartbeat for more than 10 seconds',
  },
  {
    code: 'COL-2006',
    category: 'resource',
    messageKey: 'collage.errors.workerCrashed',
    actionKey: 'collage.actions.restartWorker',
    retryable: true,
    description: 'Worker terminated unexpectedly',
  },

  // --------------------------------------------------------- permission
  {
    code: 'COL-3001',
    category: 'permission',
    messageKey: 'collage.errors.directoryDenied',
    actionKey: 'collage.actions.pickDirectoryAgain',
    retryable: true,
    description: 'User denied directory access',
  },
  {
    code: 'COL-3002',
    category: 'permission',
    messageKey: 'collage.errors.directoryRevoked',
    actionKey: 'collage.actions.reauthoriseDirectory',
    retryable: true,
    description: 'Directory permission expired or was revoked',
  },
  {
    code: 'COL-3003',
    category: 'permission',
    messageKey: 'collage.errors.userGestureRequired',
    actionKey: 'collage.actions.clickToContinue',
    retryable: true,
    description: 'Operation requires a user gesture',
  },

  // --------------------------------------------- browser-compatibility
  {
    code: 'COL-4001',
    category: 'browser-compatibility',
    messageKey: 'collage.errors.noFileSystemAccess',
    actionKey: 'collage.actions.useZipDownload',
    retryable: false,
    description: 'File System Access API unavailable',
  },
  {
    code: 'COL-4002',
    category: 'browser-compatibility',
    messageKey: 'collage.errors.noOffscreenCanvas',
    actionKey: 'collage.actions.useFallbackBrowser',
    retryable: false,
    description: 'OffscreenCanvas unavailable and fallback disabled',
  },
  {
    code: 'COL-4003',
    category: 'browser-compatibility',
    messageKey: 'collage.errors.encoderUnavailable',
    actionKey: 'collage.actions.chooseAnotherFormat',
    retryable: false,
    description: 'Requested output MIME cannot be encoded',
  },
  {
    code: 'COL-4004',
    category: 'browser-compatibility',
    messageKey: 'collage.errors.shareUnsupported',
    actionKey: 'collage.actions.downloadInstead',
    retryable: false,
    description: 'Web Share cannot share files',
  },

  // --------------------------------------------------------- functional
  {
    code: 'COL-5001',
    category: 'functional',
    messageKey: 'collage.errors.layoutOutOfBounds',
    actionKey: 'collage.actions.reportLayout',
    retryable: false,
    description: 'Layout produced out-of-bounds or overlapping slots',
  },
  {
    code: 'COL-5002',
    category: 'functional',
    messageKey: 'collage.errors.seedMismatch',
    actionKey: 'collage.actions.reportSeed',
    retryable: false,
    description: 'Same seed produced a different result',
  },
  {
    code: 'COL-5003',
    category: 'functional',
    messageKey: 'collage.errors.outputSizeMismatch',
    actionKey: 'collage.actions.reportPreset',
    retryable: false,
    description: 'Output size differs from the selected preset',
  },
  {
    code: 'COL-5004',
    category: 'functional',
    messageKey: 'collage.errors.insufficientAssets',
    actionKey: 'collage.actions.addMoreImages',
    retryable: true,
    description: 'Not enough unique images for the requested layout',
  },

  // ----------------------------------------------------------------- ui
  {
    code: 'COL-6001',
    category: 'ui',
    messageKey: 'collage.errors.stateConflict',
    actionKey: 'collage.actions.retry',
    retryable: true,
    description: 'UI control state conflict',
  },

  // --------------------------------------------------------- automation
  {
    code: 'COL-7001',
    category: 'automation',
    messageKey: 'collage.errors.schemaInvalid',
    actionKey: 'collage.actions.fixPayload',
    retryable: false,
    description: 'Automation payload failed schema validation',
  },
  {
    code: 'COL-7002',
    category: 'automation',
    messageKey: 'collage.errors.rateLimited',
    actionKey: 'collage.actions.waitAndRetry',
    retryable: true,
    description: 'Automation call was throttled',
  },
  {
    code: 'COL-7003',
    category: 'automation',
    messageKey: 'collage.errors.filesNotAuthorised',
    actionKey: 'collage.actions.userMustAuthorise',
    retryable: false,
    description: 'Automation tried to use files without user authorisation',
  },

  // ------------------------------------------------ test-infrastructure
  {
    code: 'COL-8001',
    category: 'test-infrastructure',
    messageKey: 'collage.errors.fixturesMissing',
    actionKey: 'collage.actions.fetchFixtures',
    retryable: true,
    description: 'Test fixtures are missing',
  },
  {
    code: 'COL-8002',
    category: 'test-infrastructure',
    messageKey: 'collage.errors.baselineMissing',
    actionKey: 'collage.actions.updateBaselines',
    retryable: true,
    description: 'Visual baseline is missing',
  },

  // ------------------------------------------------------------ runtime
  {
    code: 'COL-9001',
    category: 'runtime',
    messageKey: 'collage.errors.unknown',
    actionKey: 'collage.actions.exportDiagnostics',
    retryable: true,
    description: 'Unclassified runtime error',
  },
]

const BY_CODE = new Map<string, ErrorDefinition>(definitions.map((entry) => [entry.code, entry]))

export const ERROR_DEFINITIONS: readonly ErrorDefinition[] = definitions

export function getError(code: ErrorCode): ErrorDefinition {
  const found = BY_CODE.get(code)
  if (!found) throw new Error(`unknown error code: ${code}`)
  return found
}

export function isErrorCode(value: string): value is ErrorCode {
  return BY_CODE.has(value)
}

export function errorsByCategory(category: ErrorCategory): ErrorDefinition[] {
  return definitions.filter((entry) => entry.category === category)
}

export function categoryOf(code: ErrorCode): ErrorCategory {
  return getError(code).category
}
