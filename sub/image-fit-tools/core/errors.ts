export type FitErrorCode =
  | 'FIT-1001'
  | 'FIT-1002'
  | 'FIT-1003'
  | 'FIT-1004'
  | 'FIT-1005'
  | 'FIT-1006'
  | 'FIT-429'
  | 'FIT-9001'

export class FitError extends Error {
  readonly code: FitErrorCode

  constructor(code: FitErrorCode, message: string) {
    super(message)
    this.name = 'FitError'
    this.code = code
  }
}

export function errorMessageKey(code: string): string {
  switch (code) {
    case 'FIT-1003':
      return 'imageFit.error.unsupported'
    case 'FIT-1002':
      return 'imageFit.error.decode'
    case 'FIT-1004':
      return 'imageFit.error.size'
    case 'FIT-1006':
      return 'imageFit.error.emptyFiles'
    default:
      return 'imageFit.error.unknown'
  }
}

export function asFitError(error: unknown): FitError {
  if (error instanceof FitError) return error
  const message = error instanceof Error ? error.message : String(error)
  return new FitError('FIT-9001', message)
}
