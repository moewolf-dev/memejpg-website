import type { ImageFitApi } from './window-api'

declare global {
  interface Window {
    memejpgDocumentPhoto?: { apiVersion: string; v1: ImageFitApi }
    memejpgSocialAvatar?: { apiVersion: string; v1: ImageFitApi }
  }
}

export {}
