export type ToolkitTool = 'exif' | 'trim' | 'diff'

export type ToolkitErrorCode =
  | 'EXIF-1001'
  | 'EXIF-1002'
  | 'EXIF-1003'
  | 'EXIF-1004'
  | 'EXIF-1006'
  | 'TRIM-1001'
  | 'TRIM-1002'
  | 'TRIM-1003'
  | 'TRIM-1004'
  | 'TRIM-1006'
  | 'DIFF-1001'
  | 'DIFF-1002'
  | 'DIFF-1003'
  | 'DIFF-1004'
  | 'DIFF-1005'
  | 'DIFF-1006'
  | 'EXIF-429'
  | 'TRIM-429'
  | 'DIFF-429'
  | 'EXIF-9001'
  | 'TRIM-9001'
  | 'DIFF-9001'

export class ToolkitError extends Error {
  readonly code: ToolkitErrorCode

  constructor(code: ToolkitErrorCode, message: string) {
    super(message)
    this.name = 'ToolkitError'
    this.code = code
  }
}

export function errorMessageKey(code: string): string {
  switch (code) {
    case 'EXIF-1002':
    case 'TRIM-1002':
    case 'DIFF-1002':
      return 'imageToolkit.error.noPixels'
    case 'EXIF-1003':
    case 'TRIM-1003':
    case 'DIFF-1003':
      return 'imageToolkit.error.unsupported'
    case 'EXIF-1004':
    case 'TRIM-1004':
    case 'DIFF-1004':
      return 'imageToolkit.error.tooLarge'
    case 'DIFF-1005':
      return 'imageToolkit.error.sizeMismatch'
    case 'EXIF-1006':
    case 'TRIM-1006':
    case 'DIFF-1006':
      return 'imageToolkit.error.emptyFiles'
    case 'EXIF-429':
    case 'TRIM-429':
    case 'DIFF-429':
      return 'imageToolkit.error.busy'
    default:
      return 'imageToolkit.error.generic'
  }
}

export function asToolkitError(error: unknown, tool: ToolkitTool): ToolkitError {
  const prefix = tool.toUpperCase()
  if (error instanceof ToolkitError) {
    const suffix = error.code.slice(error.code.indexOf('-') + 1)
    return new ToolkitError(`${prefix}-${suffix}` as ToolkitErrorCode, error.message)
  }
  const message = error instanceof Error ? error.message : String(error)
  return new ToolkitError(`${prefix}-9001` as ToolkitErrorCode, message)
}

export function isImageToolkitErrorCode(code: unknown): code is ToolkitErrorCode {
  return typeof code === 'string' && /^(EXIF|TRIM|DIFF)-\d+$/.test(code)
}
