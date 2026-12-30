/**
 * One-shot recovery for stale per-route chunks after a deployment.
 *
 * The marker is written only when recovery can actually happen; callers must
 * not preventDefault()/swallow the original Vite/router error when the marker
 * already exists or storage is inaccessible.
 */
export const CHUNK_RECOVERY_KEY = 'memejpg-chunk-reload'

let recoveryInProgress = false

export function claimChunkRecovery(): boolean {
  if (recoveryInProgress) return false
  try {
    if (sessionStorage.getItem(CHUNK_RECOVERY_KEY)) return false
    sessionStorage.setItem(CHUNK_RECOVERY_KEY, '1')
  } catch {
    return false
  }
  recoveryInProgress = true
  return true
}

export function isChunkRecoveryInProgress(): boolean {
  return recoveryInProgress
}

export function navigateForChunkRecovery(targetFullPath?: string | null): void {
  if (typeof window === 'undefined') return
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
  const target = targetFullPath && targetFullPath.startsWith('/') ? targetFullPath : current
  if (target !== current) window.location.assign(target)
  else window.location.reload()
}

export function installChunkRecovery(getTargetFullPath: () => string | null): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (!claimChunkRecovery()) return
    event.preventDefault()
    navigateForChunkRecovery(getTargetFullPath())
  })
}
