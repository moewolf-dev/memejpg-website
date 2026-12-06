/**
 * Serialisable project configuration.
 *
 * Rules (see plan §B-05/B-06 and D-30):
 * - the config must round-trip through JSON *and* through a share URL;
 * - every field is optional in input, normalised on read, so an older or
 *   hand-edited link can never crash the page;
 * - `version` is part of the payload and migrations are explicit;
 * - nothing here may reference local file names, paths or binary data.
 */

/** Bumped in v2: spacing units + safe area (E-01). */
export const CONFIG_SCHEMA_VERSION = 2

export type LayoutId = string

export type FitMode = 'contain' | 'cover'

export type BackgroundKind =
  | 'solid'
  | 'linear-gradient'
  | 'radial-gradient'
  | 'transparent'
  | 'blur-sample'
  | 'image'

export interface SolidBackground {
  kind: 'solid'
  color: string
}

export interface LinearGradientBackground {
  kind: 'linear-gradient'
  from: string
  to: string
  /** Degrees, 0 = to top, clockwise. */
  angle: number
}

export interface RadialGradientBackground {
  kind: 'radial-gradient'
  inner: string
  outer: string
}

export interface TransparentBackground {
  kind: 'transparent'
}

export interface BlurSampleBackground {
  kind: 'blur-sample'
  /** 0..100, mapped to blur radius at render time. */
  amount: number
}

/**
 * `assetId` is a session-local handle for a user-picked background image.
 * It is deliberately NOT serialisable: share links must never carry user
 * content, so an `image` background degrades to `solid` when restored.
 */
export interface ImageBackground {
  kind: 'image'
  assetId: string
  opacity: number
}

export type BackgroundSpec =
  | SolidBackground
  | LinearGradientBackground
  | RadialGradientBackground
  | TransparentBackground
  | BlurSampleBackground
  | ImageBackground

export interface OutputSpec {
  width: number
  height: number
  /** Platform preset id when the size came from a preset (`ig-story`, ...). */
  presetId?: string
}

export type SpacingUnit = 'px' | '%'

export interface StyleSpec {
  /** Gap between slots; interpreted according to `gapUnit`. */
  gap: number
  gapUnit: SpacingUnit
  /** Outer margin of the collage; interpreted according to `paddingUnit`. */
  padding: number
  paddingUnit: SpacingUnit
  /** Slot corner radius, always in output pixels. */
  radius: number
  borderWidth: number
  borderColor: string
  shadow: boolean
}

/** Extra per-side inset on top of `padding`, always in output pixels. */
export interface SafeArea {
  top: number
  right: number
  bottom: number
  left: number
}

export type LayoutParamValue = number | boolean | string

export interface CollageConfig {
  version: number
  layoutId: LayoutId
  layoutParams: Record<string, LayoutParamValue>
  output: OutputSpec
  background: BackgroundSpec
  style: StyleSpec
  safeArea: SafeArea
  fit: FitMode
  /** uint32; see core/random.ts for the determinism promises. */
  seed: number
  /** Number of images to generate in this batch (1..MAX_BATCH_COUNT). */
  count: number
  allowDuplicate: boolean
  /** Animated GIF export (H-02/H-03); off by default. */
  animation: AnimationSpec
  /** Output filename template, e.g. `{date}-{index}-{width}x{height}`. */
  naming: NamingSpec
}

export interface NamingSpec {
  pattern: string
}

export type MotionMode = 'slide' | 'reshuffle'

export type AnimationFormat = 'gif' | 'apng'

export interface AnimationSpec {
  enabled: boolean
  /** Container to write: GIF for compatibility, APNG for colour and real alpha. */
  format: AnimationFormat
  /** Frames per second, 1..30. */
  fps: number
  /** Total duration in milliseconds, 100..10000. */
  durationMs: number
  /** NETSCAPE loop count: 0 loops forever, 1..10 repeats. */
  loop: number
  motion: MotionMode
}

export const DEFAULT_NAMING: NamingSpec = {
  // Same shape as the pre-template naming: `ig-feed-free-grid-001-1080x1080.png`,
  // or `free-grid-001-1080x1080.png` when no preset is selected.
  pattern: '{preset}-{layout}-{index}-{width}x{height}',
}

export const DEFAULT_ANIMATION: AnimationSpec = {
  enabled: false,
  format: 'gif',
  fps: 10,
  durationMs: 3000,
  loop: 0,
  motion: 'slide',
}

export const DEFAULT_STYLE: StyleSpec = {
  gap: 8,
  gapUnit: 'px',
  padding: 24,
  paddingUnit: 'px',
  radius: 12,
  borderWidth: 0,
  borderColor: '#000000',
  shadow: false,
}

export const DEFAULT_SAFE_AREA: SafeArea = { top: 0, right: 0, bottom: 0, left: 0 }

export const DEFAULT_BACKGROUND: BackgroundSpec = {
  kind: 'solid',
  color: '#ffffff',
}

export const DEFAULT_OUTPUT: OutputSpec = { width: 1080, height: 1080 }

export function createDefaultConfig(overrides: Partial<CollageConfig> = {}): CollageConfig {
  return {
    version: CONFIG_SCHEMA_VERSION,
    layoutId: 'free-grid',
    layoutParams: {},
    output: { ...DEFAULT_OUTPUT },
    background: { ...DEFAULT_BACKGROUND },
    style: { ...DEFAULT_STYLE },
    safeArea: { ...DEFAULT_SAFE_AREA },
    fit: 'cover',
    seed: 1,
    count: 1,
    allowDuplicate: false,
    animation: { ...DEFAULT_ANIMATION },
    naming: { ...DEFAULT_NAMING },
    ...overrides,
  }
}
