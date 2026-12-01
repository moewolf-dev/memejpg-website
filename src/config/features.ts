/**
 * Build-time feature flags (B-16).
 *
 * A Cloudflare Pages build with `VITE_COLLAGE_ENABLED=false` produces a site with
 * the tool route unregistered, which is a rollback path that does not require
 * reverting a commit.
 */

export interface FeatureEnvironment {
  VITE_COLLAGE_ENABLED?: string
}

/** Enabled unless explicitly disabled; an unknown value keeps the default. */
export function isCollageEnabled(env: FeatureEnvironment = import.meta.env as FeatureEnvironment): boolean {
  const value = env.VITE_COLLAGE_ENABLED
  if (value === undefined || value === '') return true
  const normalized = String(value).trim().toLowerCase()
  if (normalized === 'false' || normalized === '0' || normalized === 'off') return false
  return true
}
