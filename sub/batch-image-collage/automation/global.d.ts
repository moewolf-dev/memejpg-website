/**
 * Global typings for the page API so tests and the app itself can call
 * `window.memejpgBatchCollage.v1` without casts.
 */

import type { BatchCollageApi } from './window-api'

declare global {
  interface Window {
    memejpgBatchCollage?: {
      apiVersion: string
      v1: BatchCollageApi
    }
  }
}

export {}
