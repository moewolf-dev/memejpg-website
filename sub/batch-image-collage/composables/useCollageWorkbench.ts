/**
 * Collage workbench state (F-01 / F-03 / F-13).
 *
 * Ties the pure core together for the page: file intake, configuration, a
 * cancellable generation run, progress and result preview. No layout maths or
 * drawing lives here — the composable only orchestrates.
 */

import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'

import {
  MAX_BATCH_COUNT,
  MAX_EDGE,
  MAX_PIXELS,
  detectDeviceTier,
  tierProfile,
  type DeviceProbe,
  type DeviceTier,
} from '../core/limits'
import { listLayouts } from '../core/layouts'
import { captureFrames } from '../browser/canvas-frames'
import { paintCollage, type CollageContext, type RenderImage } from '../core/render/collage'
import { readJpegOrientation } from '../core/exif'
import { listPresets, presetSize } from '../data/platform-presets'
import { normalizeConfig, type ConfigWarning } from '../core/config-schema'
import { RandomSource, nextSeed } from '../core/random'
import { DEFAULT_PREVIEW_EDGE, previewConfig } from '../core/preview'
import { planInputs } from '../core/input-plan'
import { classifyMeasurement, fromRejected, type InputNotice } from '../core/input-notices'
import { orderFiles, type SortMode } from '../core/order'
import { resolveSpacing } from '../core/spacing'
import { canRetry, suggestDowngrade, type Downgrade } from '../core/recovery'
import { planAnimation } from '../core/animation/plan'
import { computeProgress } from '../tasks/progress'
import { frameSeed, resolveMotion, slideCandidates } from '../core/animation/frames'
import { applySlotOverrides } from '../core/slot-overrides'
import { formatFileName } from '../core/naming'
import { getLayout } from '../core/layouts'
import type { CollageConfig } from '../types/config'
import {
  browserStorage,
  resolveInitialConfig,
  saveRecent,
  type ConfigSource,
} from '../core/recent-config'
import type { LogEntry } from '../tasks/diagnostics'
import type { EncodedFile, JobController } from '../tasks/executor'
import { HEARTBEAT_STALL_MS, type ProgressSnapshot } from '../tasks/progress'
import { buildSources, inspectFiles, type RejectedFile } from '../browser/inspect'
import { encodeConfig } from '../core/url-config'
import { createDecoder } from '../browser/decode'
import { createEncoder } from '../browser/encode'
import {
  createCanvasEnvironment,
  createDownloadAdapter,
  createRealDecodeAdapters,
  createRealEncodeAdapters,
  probeCapabilities,
} from '../browser/real'
import { contentHash } from '../browser/hash'
import { createZip, zipFileName } from '../browser/zip'
import { batchDirectorySegments } from '../browser/filename'
import { canShareThisFile, shareFile, type ShareOutcome } from '../browser/share'
import { ensureWritePermission, writeFileToDirectory, type DirectoryHandleLike } from '../browser/write'
import type { InputCandidate } from '../core/input-plan'

export type OutputMime = 'image/png' | 'image/jpeg' | 'image/webp'
export type RunStatus = 'idle' | 'running' | 'succeeded' | 'failed' | 'cancelled'

let executorModulePromise: Promise<typeof import('../tasks/executor')> | undefined

/** The worker/executor implementation is only needed once a task is actually run. */
function loadExecutorModule(): Promise<typeof import('../tasks/executor')> {
  executorModulePromise ??= import('../tasks/executor').catch((error) => {
    // Allow a later retry after a transient stale-chunk / offline failure.
    executorModulePromise = undefined
    throw error
  })
  return executorModulePromise
}

export function useCollageWorkbench() {
  const capabilities = probeCapabilities()

  /**
   * Device tier (§11.4). `detectDeviceTier` existed with unit tests but was never
   * called from the app, so a 2 GB phone was treated exactly like a workstation.
   * Unknown platforms (Safari, Firefox) start at `low` on purpose.
   */
  const deviceProbe: DeviceProbe = {
    deviceMemory: typeof navigator !== 'undefined' ? (navigator as unknown as { deviceMemory?: number }).deviceMemory : undefined,
    hardwareConcurrency: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined,
  }
  const deviceTier: DeviceTier = detectDeviceTier(deviceProbe)
  const deviceProfile = tierProfile(deviceTier)
  const canvasEnvironment = createCanvasEnvironment()
  const download = createDownloadAdapter()

  const storage = browserStorage()
  // The address bar may have been cleaned before analytics ran (B-15); the
  // original share query is stashed in sessionStorage.
  const stashedQuery = (() => {
    try {
      return typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem('collage.share.query')
    } catch {
      return null
    }
  })()
  const initial = resolveInitialConfig({
    search: stashedQuery ?? (typeof window === 'undefined' ? '' : window.location.search),
    storage,
  })
  if (stashedQuery) {
    try {
      sessionStorage.removeItem('collage.share.query')
    } catch {
      /* ignore */
    }
  }
  const config = reactive<CollageConfig>(initial.config)
  const configSource = ref<ConfigSource>(initial.source)
  const shareLink = ref('')
  const shareCopied = ref(false)
  const sortMode = ref<SortMode>('manual')
  const shareState = ref<'idle' | ShareOutcome>('idle')
  /** I-04: pinning the seed stops "shuffle" from changing a result the user likes. */
  const seedLocked = ref(false)
  /** Product: pin a slot to a specific candidate. Session-only, not in share links. */
  const slotOverrides = ref<Record<number, string>>({})
  const attempts = ref(0)
  const paused = ref(false)
  const retryWaitMs = ref(0)
  const notices = ref<InputNotice[]>([])
  const thumbnails = ref(new Map<string, string>())
  const thumbs = new Map<string, string>()
  const stalled = ref(false)
  let stallTimer: ReturnType<typeof setInterval> | undefined
  let lastProgressAt = 0
  let persistTimer: ReturnType<typeof setTimeout> | undefined
  const files = ref<File[]>([])
  const candidates = ref<InputCandidate[]>([])
  const rejected = ref<RejectedFile[]>([])
  const headers = ref(new Map<string, Uint8Array>())
  const inspecting = ref(false)

  const status = ref<RunStatus>('idle')
  const progress = ref<ProgressSnapshot | null>(null)
  const error = ref<{ code: string; message: string } | null>(null)
  const results = ref<EncodedFile[]>([])
  const previewUrl = ref<string>('')
  /** Slot rectangles of the current preview, in preview pixels (for the overlay). */
  const previewSlots = ref<Array<{ x: number; y: number; width: number; height: number; rotation: number }>>([])
  const previewSize = ref({ width: 0, height: 0 })
  /** Which candidate currently fills each slot (before overrides are applied). */
  const previewAssignments = ref<Record<number, string>>({})
  const measured = ref(new Map<string, { width: number; height: number }>())
  const previewing = ref(false)
  const decodedPreview = new Map<string, RenderImage>()
  let previewTimer: ReturnType<typeof setTimeout> | undefined
  let previewToken = 0
  const logs = ref<LogEntry[]>([])
  const outputMime = ref<OutputMime>('image/png')
  const jobId = ref<string | null>(null)
  const outputDirectory = shallowRef<DirectoryHandleLike | null>(null)
  const supportsDirectory = typeof (globalThis as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  const quality = ref(0.92)

  let controller: JobController | null = null
  let cancelRequestedWhileLoading = false

  // Persist the last used configuration (E-08). Debounced so dragging a slider
  // does not write to localStorage on every frame.
  if (storage) {
    watch(
      config,
      () => {
        if (persistTimer) clearTimeout(persistTimer)
        persistTimer = setTimeout(() => saveRecent(storage, config), 500)
      },
      { deep: true },
    )
  }

  const layouts = computed(() =>
    listLayouts().map((layout) => ({
      value: layout.id,
      titleKey: layout.nameKey,
      recommendedCount: layout.recommendedCount,
      category: layout.category,
    })),
  )
  const presets = computed(() => listPresets({ p0Only: true }))
  const limits = {
    maxEdge: MAX_EDGE,
    maxPixels: MAX_PIXELS,
    // Low-end devices queue fewer outputs; the output ceiling itself is unchanged.
    batchMax: Math.max(1, Math.min(MAX_BATCH_COUNT, deviceProfile.batchCount)),
    tier: deviceTier,
  }
  const canGenerate = computed(
    () => candidates.value.length > 0 && status.value !== 'running' && !inspecting.value,
  )
  const canDownload = computed(() => results.value.length > 0)

  function disposePreviewBitmaps(): void {
    for (const image of decodedPreview.values()) {
      const bitmap = image.bitmap as { close?: () => void }
      bitmap.close?.()
    }
    decodedPreview.clear()
  }

  function releaseThumbnails(): void {
    for (const url of thumbs.values()) URL.revokeObjectURL(url)
    thumbs.clear()
    thumbnails.value = new Map()
  }

  /**
   * Small previews for the candidate list (C-04). Kept at 96px so a long folder
   * does not cost full decodes, and every object URL is revoked on refresh.
   */
  async function refreshThumbnails(
    sources: Map<string, { id: string; blob: Blob; bytes?: Uint8Array; format: import('../core/formats').InputFormat; name: string }>,
  ): Promise<void> {
    releaseThumbnails()
    const decode = createDecoder(sources, {
      ...createRealDecodeAdapters(canvasEnvironment),
      orientation: (bytes) => (bytes ? readJpegOrientation(bytes) : null),
    })

    const entries = [...sources.values()].slice(0, 60)
    await Promise.all(
      entries.map(async (source) => {
        try {
          const measuredSize = measured.value.get(source.id)
          const target = measuredSize
            ? fitWithinForThumb(measuredSize)
            : { width: 96, height: 96 }
          const decoded = await decode({
            candidateId: source.id,
            targetWidth: target.width,
            targetHeight: target.height,
          })
          const canvas = canvasEnvironment.createCanvas(decoded.width, decoded.height)
          const context = canvas.getContext('2d') as CollageContext | null
          if (!context) return
          context.drawImage(decoded.bitmap as never, 0, 0, decoded.width, decoded.height)
          const blob = await encodeCanvas(canvas, 'image/png')
          thumbs.set(source.id, URL.createObjectURL(blob))
        } catch {
          // A missing thumbnail is cosmetic; the decode error surfaces on generate.
        }
      }),
    )
    thumbnails.value = new Map(thumbs)
  }

  function fitWithinForThumb(size: { width: number; height: number }): { width: number; height: number } {
    const scale = 96 / Math.max(1, Math.max(size.width, size.height))
    return {
      width: Math.max(1, Math.round(size.width * Math.min(1, scale))),
      height: Math.max(1, Math.round(size.height * Math.min(1, scale))),
    }
  }

  /** Re-inspects the current file list: ids are index-based, so they must be rebuilt. */
  async function reinspect(): Promise<void> {
    inspecting.value = true
    error.value = null
    try {
      const inspected = await inspectFiles(files.value)
      candidates.value = inspected.candidates
      rejected.value = inspected.rejected
      headers.value = inspected.headers

      // Natural sizes let the preview pick a non-distorting decode size.
      const sources = buildSources(files.value, candidates.value, headers.value)
      const adapters = createRealDecodeAdapters(canvasEnvironment)
      const sizes = new Map<string, { width: number; height: number }>()
      await Promise.all(
        [...sources.values()].map(async (source) => {
          if (!adapters.measure) return
          try {
            sizes.set(source.id, await adapters.measure(source))
          } catch {
            // Unmeasurable files surface later as decode errors.
          }
        }),
      )
      measured.value = sizes

      // C-03: one unified notice list (rejected files + oversized images).
      const list: InputNotice[] = inspected.rejected.map(fromRejected)
      for (const [id, size] of sizes) {
        const candidate = inspected.candidates.find((entry) => entry.id === id)
        const oversize = classifyMeasurement(candidate?.name ?? id, size)
        if (oversize) list.push(oversize)
      }
      notices.value = list

      disposePreviewBitmaps()
      void refreshThumbnails(sources)
      schedulePreview()
    } finally {
      inspecting.value = false
    }
  }

  async function addFiles(list: File[] | FileList): Promise<void> {
    const incoming = Array.from(list)
    if (incoming.length === 0) return
    files.value = [...files.value, ...incoming]
    await reinspect()
  }

  function setSortMode(mode: SortMode): void {
    sortMode.value = mode
    files.value = orderFiles(
      files.value.map((file) => ({
        name: file.name,
        lastModified: file.lastModified,
        file,
      })),
      mode,
      config.seed,
    ).map((entry) => entry.file)
    void reinspect()
  }

  /** Removes one image; returns false when the id is not part of the selection. */
  function removeCandidate(id: string): boolean {
    const index = Number(/^f(\d+)$/.exec(id)?.[1] ?? Number.NaN)
    if (!Number.isFinite(index) || index < 0 || index >= files.value.length) return false
    files.value = files.value.filter((_, position) => position !== index)
    void reinspect()
    return true
  }

  function reset(): void {
    cancelPreview()
    if (stallTimer) clearInterval(stallTimer)
    stalled.value = false
    decodedPreview.clear()
    files.value = []
    candidates.value = []
    slotOverrides.value = {}
    rejected.value = []
    headers.value = new Map()
    measured.value = new Map()
    releaseThumbnails()
    notices.value = []
    disposePreviewBitmaps()
    results.value = []
    logs.value = []
    error.value = null
    status.value = 'idle'
    progress.value = null
  }

  /**
   * Applies a size from any source — platform preset or a user-saved one.
   *
   * The earlier version resolved ids against `PLATFORM_PRESETS` only, so picking a
   * custom size changed the dropdown but not the output. The size now comes from the
   * caller and is clamped like any other output.
   */
  function applySize(id: string | undefined, width: number, height: number): void {
    const w = Math.max(1, Math.min(MAX_EDGE, Math.round(width)))
    const h = Math.max(1, Math.min(MAX_EDGE, Math.round(height)))
    config.output = { ...(id ? { presetId: id } : {}), width: w, height: h }
  }

  function applyPreset(id: string): void {
    const size = presetSize(id)
    if (!size) return
    config.output = { ...size, presetId: id }
  }

  /** Manual width/height edits drop the preset: the size no longer matches it. */
  function setCustomSize(width: number, height: number): void {
    applySize(undefined, width, height)
  }

  async function generate(overrides: { mime?: string; quality?: number } = {}): Promise<void> {
    if (!canGenerate.value) return

    cancelPreview()
    results.value = []
    logs.value = []
    error.value = null
    status.value = 'running'
    stalled.value = false
    lastProgressAt = Date.now()
    stallTimer = setInterval(() => {
      // F-12: a silent worker must surface as a warning, not an endless spinner.
      stalled.value = status.value === 'running' && Date.now() - lastProgressAt > HEARTBEAT_STALL_MS
    }, 1000)
    const id = `job-${Date.now().toString(36)}`
    jobId.value = id
    cancelRequestedWhileLoading = false

    let executor: typeof import('../tasks/executor')
    try {
      executor = await loadExecutorModule()
    } catch (caught) {
      status.value = 'failed'
      error.value = { code: 'COL-5001', message: caught instanceof Error ? caught.message : String(caught) }
      if (stallTimer) clearInterval(stallTimer)
      stallTimer = undefined
      return
    }
    if (cancelRequestedWhileLoading || jobId.value !== id) {
      status.value = 'cancelled'
      if (stallTimer) clearInterval(stallTimer)
      stallTimer = undefined
      return
    }
    const { JobController: Controller, executeJob } = executor
    controller = new Controller()

    const sources = buildSources(files.value, candidates.value, headers.value)
    const decodeAdapter = createDecoder(sources, {
      ...createRealDecodeAdapters(canvasEnvironment),
      orientation: (bytes) => (bytes ? readJpegOrientation(bytes) : null),
    })
    const encode = createEncoder(createRealEncodeAdapters(capabilities), {
      layoutId: config.layoutId,
      presetId: config.output.presetId,
      pattern: config.naming.pattern,
      jobId: id,
      total: Math.max(1, Math.min(config.count, limits.batchMax)),
    })

    const total = Math.max(1, Math.min(config.count, 30))
    const collected: EncodedFile[] = []

    try {
      for (let index = 0; index < total; index += 1) {
        if (controller.cancelled) break

        // Each output gets its own deterministic seed so a batch looks varied but
        // stays reproducible from the base seed (D-15).
        const seed = (config.seed + index * 0x9e3779b1) >>> 0

        const result = await executeJob(
        {
          jobId: `${id}-${index + 1}`,
          config: { ...config, count: 1, seed },
          // Shuffle the pool per output: without this, deterministic layouts
          // (grids) would produce byte-identical files in a batch.
          candidates: new RandomSource(seed).shuffle(candidates.value),
          output: {
            mime: (overrides.mime ?? outputMime.value) as OutputMime,
            quality: overrides.quality ?? quality.value,
          },
          allowDuplicate: config.allowDuplicate,
          slotOverrides: slotOverrides.value,
          tier: deviceTier,
        },
        {
          decode: decodeAdapter,
          render: async (request) => {
            const canvas = canvasEnvironment.createCanvas(request.width, request.height)
            const context = canvas.getContext('2d') as CollageContext | null
            if (!context) throw new Error('2d context unavailable')
            paintCollage(context, {
              width: request.width,
              height: request.height,
              slots: request.slots,
              images: request.images,
              config: request.config,
              backgroundSample: request.images[0]
                ? {
                    image: request.images[0].bitmap,
                    width: request.images[0].width,
                    height: request.images[0].height,
                  }
                : undefined,
            })
            return canvas
          },
          encode,
          // Delivery is explicit: the result is previewed and downloaded by the
          // user, so the "writing" stage only stages the file.
          write: async () => undefined,
          onProgress: (snapshot) => {
            lastProgressAt = Date.now()
            stalled.value = false
            // Aggregate: completed outputs plus the current job's share.
            const share = snapshot.percent === null ? 0 : snapshot.percent / 100
            progress.value = {
              ...snapshot,
              percent: Math.round(((index + share) / total) * 100),
            }
          },
          onLog: (entry) => {
            logs.value.push(entry)
          },
        },
        controller,
      )

        if (result.status !== 'succeeded') {
          status.value = result.status
          if (result.error) error.value = { code: result.error.code, message: result.error.message }
          break
        }
        collected.push(...result.files)
        results.value = [...collected]
        if (!previewUrl.value && collected[0]) previewUrl.value = createBlobUrl(collected[0])
        // Stay 'running' while the batch continues: flipping to 'succeeded' here
        // hid the cancel button between outputs and told the user they were done
        // while two more outputs were still coming.
      }

      // The batch itself is what finishes, not each output. A failed output already
      // set its own status above, and must not be overwritten with success.
      if (status.value === 'running') {
        status.value = controller.cancelled ? 'cancelled' : 'succeeded'
      }

      progress.value = {
        ...(progress.value ?? {
          stage: 'writing',
          current: total,
          total,
          percent: 100,
          elapsedMs: 0,
          eta: { kind: 'unknown' as const },
          queuePosition: 0,
          summary: '',
        }),
        ...(status.value === 'succeeded' ? { percent: 100 } : {}),
      }
    } finally {
      controller = null
      paused.value = false
      if (stallTimer) clearInterval(stallTimer)
      stallTimer = undefined
      stalled.value = false
    }
  }

  /**
   * Animated GIF export (H-02/H-03).
   *
   * Separate from `generate()` on purpose: the executor turns one canvas into one
   * file, while animation turns many frames into one file. It reuses the same
   * controller, status and progress refs so cancel and the diagnostics panel behave
   * identically.
   */
  const animationPlan = computed(() =>
    planAnimation({
      fps: config.animation.fps,
      durationMs: config.animation.durationMs,
      loop: config.animation.loop,
      width: config.output.width,
      height: config.output.height,
    }),
  )

  const animationMotion = computed(() => {
    const layout = getLayout(config.layoutId)
    return resolveMotion(config.animation.motion, layout?.seedSensitive === true)
  })

  /** Read-only mirror of the degraded flag, for the child component's v-model. */
  const animationMotionDegraded = computed(() => animationMotion.value.degraded)

  async function generateAnimation(): Promise<void> {
    if (status.value === 'running' || !canGenerate.value) return

    cancelPreview()
    results.value = []
    logs.value = []
    error.value = null
    status.value = 'running'
    const id = `job-${Date.now().toString(36)}`
    jobId.value = id
    cancelRequestedWhileLoading = false
    let executor: typeof import('../tasks/executor')
    try {
      executor = await loadExecutorModule()
    } catch (caught) {
      status.value = 'failed'
      error.value = { code: 'COL-5001', message: caught instanceof Error ? caught.message : String(caught) }
      return
    }
    if (cancelRequestedWhileLoading || jobId.value !== id) {
      status.value = 'cancelled'
      return
    }
    controller = new executor.JobController()

    const layout = getLayout(config.layoutId)
    const plan = animationPlan.value
    const motion = animationMotion.value
    const startedAt = Date.now()

    try {
      if (!layout) throw new Error('unknown layout')
      const spacing = resolveSpacing(config.style, config.output, config.safeArea)
      const count = Math.max(1, Math.min(candidates.value.length, layout.maxCount))

      const measuredCandidates = candidates.value.map((candidate) => {
        const size = measured.value.get(candidate.id)
        return size ? { ...candidate, width: size.width, height: size.height } : candidate
      })
      const baseSlots = layout.compute({
        width: config.output.width,
        height: config.output.height,
        count,
        params: config.layoutParams,
        random: new RandomSource(config.seed),
        gap: spacing.gap,
        padding: spacing.padding,
        safeArea: spacing.safeArea,
      })
      const plan0 = planInputs(measuredCandidates, baseSlots, { allowDuplicate: true })
      if (plan0.entries.length === 0) throw new Error('no images to place')

      // The animated export must honour the same slot pins as the still export,
      // otherwise the preview and the GIF/APNG disagree.
      const animatedEntries = applySlotOverrides(
        plan0.entries,
        slotOverrides.value,
        new Set(measuredCandidates.map((candidate) => candidate.id)),
      )

      const sources = buildSources(files.value, candidates.value, headers.value)
      const decodeAdapter = createDecoder(sources, {
        ...createRealDecodeAdapters(canvasEnvironment),
        orientation: (bytes) => (bytes ? readJpegOrientation(bytes) : null),
      })

      // Decode once: every frame reuses the same bitmaps, which is also what keeps
      // peak memory at "one frame + decoded images" instead of one set per frame.
      const images: RenderImage[] = []
      for (const entry of animatedEntries) {
        const decoded = await decodeAdapter({
          candidateId: entry.candidateId,
          targetWidth: entry.targetWidth,
          targetHeight: entry.targetHeight,
        })
        images.push({ bitmap: decoded.bitmap, width: decoded.width, height: decoded.height })
      }

      const canvas = canvasEnvironment.createCanvas(config.output.width, config.output.height)
      const context = canvas.getContext('2d') as CollageContext | null
      if (!context) throw new Error('2d context unavailable')

      const frames = captureFrames(
        context as unknown as CanvasRenderingContext2D,
        { width: config.output.width, height: config.output.height },
        plan.frames,
        plan.frameDelayMs,
        (frameIndex) => {
          if (controller?.cancelled) return
          const seed = motion.mode === 'reshuffle' ? frameSeed(config.seed, frameIndex) : config.seed
          const ordered = slideCandidates(images, frameIndex)
          const slots = layout.compute({
            width: config.output.width,
            height: config.output.height,
            count: ordered.length,
            params: config.layoutParams,
            random: new RandomSource(seed),
            gap: spacing.gap,
            padding: spacing.padding,
            safeArea: spacing.safeArea,
          })
          paintCollage(context, {
            width: config.output.width,
            height: config.output.height,
            slots,
            images: ordered,
            config,
            backgroundSample: ordered[0]
              ? { image: ordered[0].bitmap, width: ordered[0].width, height: ordered[0].height }
              : undefined,
          })
          progress.value = computeProgress({
            stage: 'rendering',
            current: frameIndex + 1,
            total: plan.frames,
            startedAt,
            now: Date.now(),
          })
        },
      )

      if (controller.cancelled) {
        status.value = 'cancelled'
        return
      }

      progress.value = computeProgress({
        stage: 'encoding',
        current: plan.frames,
        total: plan.frames,
        startedAt,
        now: Date.now(),
      })

      let bytes: Uint8Array
      if (config.animation.format === 'apng') {
        // APNG reuses the browser's PNG encoder: draw each captured frame back onto
        // the canvas and keep the bytes. Full colour and real alpha, unlike GIF.
        const { assembleApng } = await import('../browser/apng')
        const pngs: Uint8Array[] = []
        for (const frame of frames) {
          if (controller.cancelled) break
          // `putImageData` rejects plain objects: the frame must be a real ImageData.
          const painter = context as unknown as {
            putImageData?: (image: ImageData, x: number, y: number) => void
          }
          painter.putImageData?.(
            new ImageData(new Uint8ClampedArray(frame.data), config.output.width, config.output.height),
            0,
            0,
          )
          const blob = await encodeCanvas(canvas, 'image/png')
          pngs.push(new Uint8Array(await blob.arrayBuffer()))
        }
        if (controller?.cancelled) {
          status.value = 'cancelled'
          return
        }
        bytes = assembleApng(pngs, {
          width: config.output.width,
          height: config.output.height,
          loop: plan.loop,
          delayMs: plan.frameDelayMs,
        })
      } else {
        // Lazy import: the GIF encoder only ships when animation is actually used.
        const { encodeGif } = await import('../browser/gif')
        bytes = encodeGif(frames, config.output.width, config.output.height, plan.loop, {
          // A transparent collage background must stay transparent in the GIF, not
          // turn black (H-05).
          transparent: config.background.kind === 'transparent',
        })
      }

      const animated = config.animation.format === 'apng'
      results.value = [
        {
          // APNG is served as `image/png`: that is what every decoder expects, and
          // browsers otherwise disagree about the download extension (Firefox derives
          // `.apng` from the MIME type while Chromium keeps `.png`).
          name: formatFileName(config.naming.pattern, {
            job: id,
            index: 1,
            total: 1,
            width: config.output.width,
            height: config.output.height,
            preset: config.output.presetId,
            layout: config.layoutId,
            date: new Date(),
            extension: animated ? 'png' : 'gif',
          }),
          mime: animated ? 'image/png' : 'image/gif',
          bytes,
          width: config.output.width,
          height: config.output.height,
        },
      ]
      status.value = 'succeeded'
      progress.value = computeProgress({
        stage: 'writing',
        current: plan.frames,
        total: plan.frames,
        startedAt,
        now: Date.now(),
      })
      logs.value.push({
        at: Date.now(),
        level: 'info',
        stage: 'writing',
        message: `animated gif: ${frames.length} frames in ${Date.now() - startedAt}ms`,
      })
      const result = results.value[0]
      if (result) {
        await renderPreview()
        releasePreview()
        previewUrl.value = createBlobUrl(result)
      }
    } catch (caught) {
      status.value = 'failed'
      const message = caught instanceof Error ? caught.message : String(caught)
      error.value = { code: 'COL-5001', message }
      logs.value.push({ at: Date.now(), level: 'error', stage: 'encoding', message })
    } finally {
      controller = null
    }
  }

  /** Opens the browser directory picker (requires a user gesture). */
  async function pickDirectory(): Promise<boolean> {
    const picker = (
      globalThis as unknown as {
        showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<DirectoryHandleLike>
      }
    ).showDirectoryPicker
    if (!picker) return false

    try {
      const handle = await picker({ mode: 'readwrite' })
      await ensureWritePermission(handle)
      outputDirectory.value = handle
      return true
    } catch {
      // User cancelled or denied; keep the previous choice.
      return false
    }
  }

  function clearDirectory(): void {
    outputDirectory.value = null
  }

  /**
   * Delivery: write into the chosen folder when the browser allows it, else
   * download (single file) or download a ZIP for a batch.
   */
  async function downloadAll(): Promise<void> {
    if (results.value.length === 0) return

    const directory = outputDirectory.value
    if (directory) {
      const segments = batchDirectorySegments(jobId.value ?? 'job', new Date())
      for (const file of results.value) {
        await writeFileToDirectory(directory, segments, file)
      }
      return
    }

    if (results.value.length === 1) {
      await download(results.value[0])
      return
    }
    const bytes = await createZip(results.value)
    await download({
      name: zipFileName('memejpg-collage', new Date()),
      mime: 'application/zip',
      bytes,
      width: 0,
      height: 0,
    })
  }

  /** C-15: a concrete smaller size the user can apply with one click. */
  const downgrade = computed<Downgrade | null>(() => {
    if (!error.value) return null
    return suggestDowngrade(config, error.value.code)
  })

  function applyDowngrade(): void {
    const suggestion = downgrade.value
    if (!suggestion) return
    config.output = { ...suggestion.patch.output }
    schedulePreview()
  }

  /** K-25: retry decision for the current failure. */
  const retryDecision = computed(() =>
    error.value
      ? canRetry(error.value.code, attempts.value + 1)
      : { allowed: false, reason: 'not-retryable' as const, delayMs: 0 },
  )

  /** Retries with the policy's backoff, if the policy allows another attempt. */
  async function retry(): Promise<void> {
    const decision = retryDecision.value
    if (!decision.allowed) return
    attempts.value += 1
    retryWaitMs.value = decision.delayMs
    await new Promise((resolve) => setTimeout(resolve, decision.delayMs))
    retryWaitMs.value = 0
    await generate()
  }

  /** I-04: rolls a new seed unless the result is locked. Returns the applied seed. */
  function shuffleSeed(entropy = Date.now()): number | null {
    if (seedLocked.value) return null
    config.seed = nextSeed(config.seed, entropy)
    schedulePreview()
    return config.seed
  }

  function setSeedLocked(locked: boolean): void {
    seedLocked.value = locked
  }

  function setSlotOverride(slotIndex: number, candidateId: string | null): void {
    const available = new Set(candidates.value.map((candidate) => candidate.id))
    const next = { ...slotOverrides.value }
    if (candidateId === null || !available.has(candidateId)) delete next[slotIndex]
    else next[slotIndex] = candidateId
    slotOverrides.value = next
    schedulePreview()
  }

  function clearSlotOverrides(): void {
    slotOverrides.value = {}
    schedulePreview()
  }

  /** True only for layouts whose placement actually depends on the seed. */
  const seedAffectsLayout = computed(() => {
    const layout = getLayout(config.layoutId)
    return layout?.seedSensitive === true
  })

  /** F-17: pauses at the next image boundary; never mid-decode. */
  function pause(): void {
    if (status.value !== 'running' || !controller) return
    controller.pause()
    paused.value = true
  }

  function resume(): void {
    if (!controller) return
    controller.resume()
    paused.value = false
  }

  function cancel(): void {
    if (!controller && status.value === 'running') cancelRequestedWhileLoading = true
    controller?.cancel('user')
  }

  /** G-15: offered only when the platform can share this exact file. */
  const canShareResult = computed(() => results.value.length > 0 && canShareThisFile(results.value[0]))

  async function shareResult(file: EncodedFile = results.value[0]): Promise<ShareOutcome> {
    if (!file) return 'unsupported'
    const outcome = await shareFile(file)
    // A dismissed sheet is normal; only real failures deserve UI attention.
    shareState.value = outcome === 'cancelled' ? 'idle' : outcome
    return outcome
  }

  async function downloadResult(file: EncodedFile = results.value[0]): Promise<void> {
    if (!file) return
    await download(file)
  }


  /**
   * Live preview (F-01): the same layout + compositor at a fraction of the pixel
   * cost, debounced so dragging a slider does not queue work per frame.
   */
  function schedulePreview(): void {
    if (previewTimer) clearTimeout(previewTimer)
    if (status.value === 'running' || candidates.value.length === 0) return
    previewTimer = setTimeout(() => {
      void renderPreview()
    }, 300)
  }

  async function renderPreview(): Promise<void> {
    if (candidates.value.length === 0 || status.value === 'running') return

    const token = ++previewToken
    previewing.value = true
    try {
      const scaled = previewConfig(config, DEFAULT_PREVIEW_EDGE)
      const layout = getLayout(scaled.layoutId)
      if (!layout) return

      const spacing = resolveSpacing(scaled.style, scaled.output, scaled.safeArea)
      const slots = layout.compute({
        width: scaled.output.width,
        height: scaled.output.height,
        count: Math.max(1, Math.min(candidates.value.length, layout.maxCount)),
        params: scaled.layoutParams,
        random: new RandomSource(scaled.seed),
        gap: spacing.gap,
        padding: spacing.padding,
        safeArea: spacing.safeArea,
      })
      if (slots.length === 0) return

      const measuredCandidates = candidates.value.map((candidate) => {
        const size = measured.value.get(candidate.id)
        return size ? { ...candidate, width: size.width, height: size.height } : candidate
      })

      const previewPlan = planInputs(measuredCandidates, slots, {
        // The preview always fills every slot; whether the batch allows reuse is
        // an export-time rule, not a preview rule.
        allowDuplicate: true,
        residentPixelBudget: MAX_PIXELS,
        fit: scaled.fit,
      })

      const availableIds = new Set(measuredCandidates.map((candidate) => candidate.id))
      const plan = {
        ...previewPlan,
        entries: applySlotOverrides(previewPlan.entries, slotOverrides.value, availableIds),
      }

      const sources = buildSources(files.value, candidates.value, headers.value)
      const decode = createDecoder(sources, {
        ...createRealDecodeAdapters(canvasEnvironment),
        orientation: (bytes) => (bytes ? readJpegOrientation(bytes) : null),
      })

      const images: RenderImage[] = []
      for (const entry of plan.entries) {
        const key = `${entry.candidateId}:${entry.targetWidth}x${entry.targetHeight}`
        const cached = decodedPreview.get(key)
        if (cached) {
          images.push(cached)
          continue
        }
        const decoded = await decode({
          candidateId: entry.candidateId,
          targetWidth: entry.targetWidth,
          targetHeight: entry.targetHeight,
        })
        const image = { bitmap: decoded.bitmap, width: decoded.width, height: decoded.height }
        decodedPreview.set(key, image)
        images.push(image)
      }

      if (token !== previewToken) return

      const canvas = canvasEnvironment.createCanvas(scaled.output.width, scaled.output.height)
      const context = canvas.getContext('2d') as CollageContext | null
      if (!context) return
      paintCollage(context, {
        width: scaled.output.width,
        height: scaled.output.height,
        slots,
        images,
        config: scaled,
        backgroundSample: images[0]
          ? { image: images[0].bitmap, width: images[0].width, height: images[0].height }
          : undefined,
      })

      previewAssignments.value = Object.fromEntries(plan.entries.map((entry) => [entry.slotIndex, entry.candidateId]))
      previewSlots.value = plan.entries.map((entry) => {
        const slot = slots[entry.slotIndex] ?? slots[0]
        return { x: slot.x, y: slot.y, width: slot.width, height: slot.height, rotation: slot.rotation }
      })
      previewSize.value = { width: scaled.output.width, height: scaled.output.height }

      const encoded = await encodeCanvas(canvas, 'image/png')
      if (token !== previewToken) return

      releasePreview()
      previewUrl.value = URL.createObjectURL(encoded)
    } catch {
      // A failed preview must never block the page; the export path reports errors.
    } finally {
      if (token === previewToken) previewing.value = false
    }
  }

  async function encodeCanvas(canvas: unknown, mime: string): Promise<Blob> {
    const target = canvas as {
      convertToBlob?: (options: { type: string }) => Promise<Blob>
      toBlob?: (callback: (blob: Blob | null) => void, type: string) => void
    }
    if (target.convertToBlob) return target.convertToBlob({ type: mime })
    const toBlob = target.toBlob?.bind(target)
    if (!toBlob) throw new Error('canvas cannot encode')
    return await new Promise<Blob>((resolve, reject) => {
      toBlob((blob) => (blob ? resolve(blob) : reject(new Error('empty preview'))), mime)
    })
  }

  /** Absolute share link for the current configuration (D-30). */
  function buildShareLink(): string {
    const query = encodeConfig(config)
    const base = typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}`
    return query === '' ? base : `${base}?${query}`
  }

  async function copyShareLink(): Promise<boolean> {
    try {
      const link = buildShareLink()
      shareLink.value = link
      await navigator.clipboard.writeText(link)
      shareCopied.value = true
      setTimeout(() => (shareCopied.value = false), 1500)
      // A manual edit means the page is no longer "from a link".
      if (configSource.value === 'url') configSource.value = 'recent'
      return true
    } catch {
      shareCopied.value = false
      return false
    }
  }

  /** Applies a partial, untrusted config (automation / share link). */
  /** Read-only copy of the live config, for the automation surface (J-01). */
  function getConfig(): CollageConfig {
    return JSON.parse(JSON.stringify(config)) as CollageConfig
  }

  function applyConfig(input: unknown): { config: CollageConfig; warnings: ConfigWarning[] } {
    const normalized = normalizeConfig(input)
    const warnings = [...normalized.warnings]

    // The batch cap is device-dependent (tier profile), so it is enforced here rather
    // than in the generic schema: a share link built on a workstation may ask for more
    // outputs than a 2 GB phone should queue.
    const count = Math.max(1, Math.min(normalized.config.count, limits.batchMax))
    if (count !== normalized.config.count) {
      normalized.config = { ...normalized.config, count }
      warnings.push({ field: 'count', reason: 'tier-batch-cap' })
    }

    Object.assign(config, normalized.config)
    return { config: normalized.config, warnings }
  }

  /** Snapshot for the automation API; undefined when the id does not match. */
  function snapshot(id?: string) {
    if (id !== undefined && id !== jobId.value) return undefined
    return {
      jobId: jobId.value ?? '',
      status: status.value,
      stage: progress.value?.stage ?? status.value,
      percent: progress.value?.percent ?? null,
      error: error.value,
      files: results.value.map((file) => ({
        name: file.name,
        mime: file.mime,
        width: file.width,
        height: file.height,
        bytes: file.bytes.byteLength,
      })),
    }
  }

  /** Content hash for a single file, exposed for the automation API later. */
  async function hashFile(file: File): Promise<string> {
    return `${file.size}:${await contentHash(new Uint8Array(await file.arrayBuffer()))}`
  }

  function releasePreview(): void {
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  }

  function cancelPreview(): void {
    if (previewTimer) clearTimeout(previewTimer)
    previewToken += 1
    previewing.value = false
    releasePreview()
  }

  onScopeDispose(() => {
    if (stallTimer) clearInterval(stallTimer)
    if (previewTimer) clearTimeout(previewTimer)
  })

  return {
    capabilities,
    config,
    files,
    candidates,
    rejected,
    inspecting,
    status,
    progress,
    error,
    results,
    previewUrl,
    previewSlots,
    previewSize,
    previewAssignments,
    previewing,
    schedulePreview,
    logs,
    outputMime,
    quality,
    jobId,
    layouts,
    presets,
    limits,
    device: { tier: deviceTier, profile: deviceProfile, probe: deviceProbe },
    canGenerate,
    canDownload,
    paused,
    pause,
    resume,
    addFiles,
    reset,
    applyPreset,
    applySize,
    setCustomSize,
    generate,
    cancel,
    downloadResult,
    canShareResult,
    shareResult,
    shareState,
    downloadAll,
    pickDirectory,
    clearDirectory,
    outputDirectory,
    supportsDirectory,
    hashFile,
    applyConfig,
    getConfig,
    animationPlan,
    animationMotion,
    animationMotionDegraded,
    generateAnimation,
    snapshot,
    seedLocked,
    seedAffectsLayout,
    slotOverrides,
    setSlotOverride,
    clearSlotOverrides,
    shuffleSeed,
    setSeedLocked,
    removeCandidate,
    attempts,
    retryWaitMs,
    retryDecision,
    retry,
    downgrade,
    applyDowngrade,
    configSource,
    stalled,
    sortMode,
    notices,
    thumbnails,
    setSortMode,
    shareLink,
    shareCopied,
    copyShareLink,
    buildShareLink,
  }
}

function createBlobUrl(file: EncodedFile): string {
  const blob = new Blob([file.bytes as unknown as BlobPart], { type: file.mime })
  return URL.createObjectURL(blob)
}
