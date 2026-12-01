/**
 * Web Share for a finished file (G-11 / G-15).
 *
 * The entry point is only offered when `canShare({ files })` is true *and* the
 * call happens inside a user gesture. A button that exists but fails when clicked
 * is worse than no button, so this module answers "is it usable right now?"
 * instead of letting the UI guess.
 */

import type { EncodedFile } from '../tasks/executor'

export interface ShareEnvironment {
  canShare?: (data: { files?: File[] }) => boolean
  share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>
}

export type ShareOutcome = 'shared' | 'unsupported' | 'cancelled' | 'failed'

export function shareEnvironment(): ShareEnvironment {
  const scope = globalThis as unknown as {
    navigator?: { canShare?: ShareEnvironment['canShare']; share?: ShareEnvironment['share'] }
  }
  return {
    canShare: scope.navigator?.canShare?.bind(scope.navigator),
    share: scope.navigator?.share?.bind(scope.navigator),
  }
}

/** Converts the encoded file into a `File` usable by the share sheet. */
export function toShareFile(file: EncodedFile): File {
  return new File([file.bytes as unknown as BlobPart], file.name, { type: file.mime })
}

/** True only when the platform can share files at all. */
export function canShareThisFile(file: EncodedFile, env: ShareEnvironment = shareEnvironment()): boolean {
  if (typeof env.canShare !== 'function' || typeof env.share !== 'function') return false
  try {
    return env.canShare({ files: [toShareFile(file)] })
  } catch {
    return false
  }
}

/**
 * Shares the file. An `AbortError` means the user dismissed the sheet, which is
 * not a failure and must not show an error.
 */
export async function shareFile(file: EncodedFile, env: ShareEnvironment = shareEnvironment()): Promise<ShareOutcome> {
  if (!canShareThisFile(file, env)) return 'unsupported'

  try {
    await env.share!({ files: [toShareFile(file)], title: file.name })
    return 'shared'
  } catch (error) {
    const name = typeof error === 'object' && error && 'name' in error ? String((error as { name: unknown }).name) : ''
    if (name === 'AbortError') return 'cancelled'
    return 'failed'
  }
}
