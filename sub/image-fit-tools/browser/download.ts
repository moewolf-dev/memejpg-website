/** Browser download helpers for one file or an in-memory ZIP. */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Give the browser a turn to start the download before revoking the URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
