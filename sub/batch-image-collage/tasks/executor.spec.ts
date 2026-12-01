import { describe, expect, it, vi } from 'vitest'

import { createDefaultConfig, type CollageConfig } from '../types/config'
import type { InputCandidate } from '../core/input-plan'
import {
  JobController,
  classifyError,
  executeJob,
  type DecodeRequest,
  type EncodedFile,
  type JobDependencies,
  type RenderRequest,
} from './executor'
import { validateStream, type JobMessage } from './protocol'

const IMAGE = { bitmap: { id: 'bmp' }, width: 400, height: 300 }

function candidate(id: string, overrides: Partial<InputCandidate> = {}): InputCandidate {
  return {
    id,
    name: `${id}.png`,
    size: 1000,
    format: 'png',
    level: 'L0',
    width: 1200,
    height: 900,
    ...overrides,
  }
}

function config(overrides: Partial<CollageConfig> = {}): CollageConfig {
  return createDefaultConfig({
    layoutId: 'nine-grid',
    output: { width: 1080, height: 1080 },
    count: 1,
    ...overrides,
  })
}

function deps(overrides: Partial<JobDependencies> = {}) {
  const decode = vi.fn(async (_request: DecodeRequest) => IMAGE)
  const render = vi.fn(async (_request: RenderRequest) => ({ painted: true }))
  const encode = vi.fn(
    async (_handle: unknown, request: { mime: string; width: number; height: number }): Promise<EncodedFile> => ({
      name: `collage.${request.mime.split('/')[1]}`,
      mime: request.mime,
      bytes: new Uint8Array([1, 2, 3]),
      width: request.width,
      height: request.height,
    }),
  )
  const write = vi.fn(async () => undefined)

  const dependencies: JobDependencies = {
    decode,
    render,
    encode,
    write,
    now: () => 1000,
    ...overrides,
  }
  return { dependencies, decode, render, encode, write }
}

describe('executeJob happy path', () => {
  it('walks validating → preparing → rendering → encoding → writing → succeeded', async () => {
    const { dependencies, decode, render, encode, write } = deps()
    const result = await executeJob(
      {
        jobId: 'job-1',
        config: config(),
        candidates: [candidate('a'), candidate('b'), candidate('c'), candidate('d'), candidate('e')],
        output: { mime: 'image/png' },
      },
      dependencies,
    )

    expect(result.status).toBe('succeeded')
    expect(result.files).toHaveLength(1)
    expect(result.files[0]).toMatchObject({ mime: 'image/png', width: 1080, height: 1080 })
    expect(result.history.map((record) => record.to)).toEqual([
      'queued',
      'validating',
      'preparing',
      'rendering',
      'encoding',
      'writing',
      'succeeded',
    ])
    expect(decode).toHaveBeenCalledTimes(5)
    expect(render).toHaveBeenCalledTimes(1)
    expect(encode).toHaveBeenCalledTimes(1)
    expect(write).toHaveBeenCalledTimes(1)
  })

  it('passes the plan sizes to the decoder without upscaling the source', async () => {
    const { dependencies, decode } = deps()
    await executeJob(
      {
        jobId: 'job-2',
        config: config({ output: { width: 1080, height: 1080 } }),
        candidates: [candidate('a', { width: 1200, height: 900 })],
        output: { mime: 'image/webp', quality: 0.9 },
      },
      dependencies,
    )
    const request = decode.mock.calls[0][0] as { targetWidth: number; targetHeight: number }
    // cover may decode wider than the slot, but never wider than the source.
    expect(request.targetWidth).toBeLessThanOrEqual(1200)
    expect(request.targetHeight).toBeLessThanOrEqual(900)
    expect(request.targetWidth / request.targetHeight).toBeCloseTo(1200 / 900, 2)
  })

  it('forwards the quality and mime to the encoder', async () => {
    const { dependencies, encode } = deps()
    await executeJob(
      { jobId: 'job-3', config: config(), candidates: [candidate('a')], output: { mime: 'image/jpeg', quality: 0.8 } },
      dependencies,
    )
    expect(encode.mock.calls[0][1]).toMatchObject({ mime: 'image/jpeg', quality: 0.8 })
  })

  it('reports monotonic progress ending at 100%', async () => {
    const snapshots: Array<{ stage: string; percent: number | null }> = []
    const { dependencies } = deps({ onProgress: (snapshot) => snapshots.push({ stage: snapshot.stage, percent: snapshot.percent }) })
    await executeJob(
      { jobId: 'job-4', config: config(), candidates: [candidate('a'), candidate('b')], output: { mime: 'image/png' } },
      dependencies,
    )
    expect(snapshots[0].stage).toBe('queued')
    const rendering = snapshots.filter((snapshot) => snapshot.stage === 'rendering')
    expect(rendering.length).toBeGreaterThan(0)
    expect(snapshots.at(-1)).toEqual({ stage: 'writing', percent: 100 })
  })

  it('logs the produced file without leaking paths', async () => {
    const { dependencies } = deps()
    const result = await executeJob(
      { jobId: 'job-5', config: config(), candidates: [candidate('a')], output: { mime: 'image/png' } },
      dependencies,
    )
    const messages = result.logs.map((entry) => entry.message).join('\n')
    expect(messages).toContain('produced')
    expect(messages).not.toContain('/')
  })
})

describe('executeJob validation failures', () => {
  it('clamps a hostile oversized config to the ceiling instead of rendering it', async () => {
    const { dependencies, decode } = deps()
    // A caller (automation, share link) can hand in anything; normalisation must
    // clamp before validation so the ceiling is never exceeded.
    const bad = { ...config(), output: { width: 8192, height: 8192 } }
    const result = await executeJob(
      { jobId: 'job-6', config: bad, candidates: [candidate('a')], output: { mime: 'image/png' } },
      dependencies,
    )
    expect(result.status).toBe('succeeded')
    expect(result.files[0]).toMatchObject({ width: 4096, height: 4096 })
    expect(decode).toHaveBeenCalledTimes(1)
  })

  it('rejects an unknown layout', async () => {
    const { dependencies } = deps()
    const result = await executeJob(
      {
        jobId: 'job-7',
        config: config({ layoutId: 'not-a-layout' }),
        candidates: [candidate('a')],
        output: { mime: 'image/png' },
      },
      dependencies,
    )
    expect(result.status).toBe('failed')
    expect(result.error?.code).toBe('COL-5001')
  })

  it('stops when duplicate content leaves too few unique images', async () => {
    const { dependencies, render } = deps()
    // Five files, but three are the same picture: 3 unique < 5 slots.
    const candidates = [
      candidate('a', { hash: 'h1' }),
      candidate('b', { hash: 'h2' }),
      candidate('c', { hash: 'h3' }),
      candidate('d', { hash: 'h1', name: 'copy-of-a.png' }),
      candidate('e', { hash: 'h2', name: 'copy-of-b.png' }),
    ]
    const result = await executeJob(
      {
        jobId: 'job-8',
        config: config({ layoutId: 'nine-grid' }),
        candidates,
        output: { mime: 'image/png' },
        allowDuplicate: false,
      },
      dependencies,
    )
    expect(result.status).toBe('failed')
    expect(result.error?.code).toBe('COL-5004')
    expect(result.plan?.status).toBe('insufficient')
    expect(render).not.toHaveBeenCalled()
  })
})

describe('executeJob cancellation', () => {
  it('cancels between images and does not encode or write', async () => {
    const controller = new JobController()
    const encode = vi.fn()
    const write = vi.fn()
    let decoded = 0
    const { dependencies } = deps({
      encode,
      write,
      decode: async () => {
        decoded += 1
        // Cancel while the third image is being decoded.
        if (decoded === 3) controller.cancel('user')
        return IMAGE
      },
    })

    const result = await executeJob(
      {
        jobId: 'job-9',
        config: config(),
        candidates: ['a', 'b', 'c', 'd', 'e'].map((id) => candidate(id)),
        output: { mime: 'image/png' },
      },
      dependencies,
      controller,
    )

    expect(result.status).toBe('cancelled')
    expect(result.files).toEqual([])
    expect(result.history.at(-1)?.to).toBe('cancelled')
    expect(encode).not.toHaveBeenCalled()
    expect(write).not.toHaveBeenCalled()
    expect(decoded).toBeLessThan(5)
  })

  it('cancels before the first stage finishes when already cancelled', async () => {
    const controller = new JobController()
    controller.cancel('preempted')
    const { dependencies, decode } = deps()
    const result = await executeJob(
      { jobId: 'job-10', config: config(), candidates: [candidate('a')], output: { mime: 'image/png' } },
      dependencies,
      controller,
    )
    expect(result.status).toBe('cancelled')
    expect(result.history.at(-1)?.reason).toBe('preempted')
    expect(decode).not.toHaveBeenCalled()
  })

  it('releases nothing to the writer when cancelled during encoding', async () => {
    const controller = new JobController()
    const write = vi.fn()
    const { dependencies } = deps({
      write,
      encode: async () => {
        controller.cancel('user')
        return { name: 'x.png', mime: 'image/png', bytes: new Uint8Array([1]), width: 1, height: 1 }
      },
    })
    const result = await executeJob(
      { jobId: 'job-11', config: config(), candidates: [candidate('a')], output: { mime: 'image/png' } },
      dependencies,
      controller,
    )
    expect(result.status).toBe('cancelled')
    expect(write).not.toHaveBeenCalled()
  })
})

describe('executeJob error classification', () => {
  it('maps a denied directory write to COL-3001', async () => {
    const denied = Object.assign(new Error('permission denied'), { name: 'NotAllowedError' })
    const { dependencies } = deps({ write: async () => Promise.reject(denied) })
    const result = await executeJob(
      { jobId: 'job-12', config: config(), candidates: [candidate('a')], output: { mime: 'image/png' } },
      dependencies,
    )
    expect(result.status).toBe('failed')
    expect(result.error?.code).toBe('COL-3001')
    expect(result.error?.category).toBe('permission')
  })

  it('maps a canvas allocation failure to COL-2003', async () => {
    const quota = Object.assign(new Error('canvas too large'), { name: 'QuotaExceededError' })
    const { dependencies } = deps({
      render: async () => {
        throw quota
      },
    })
    const result = await executeJob(
      { jobId: 'job-13', config: config(), candidates: [candidate('a')], output: { mime: 'image/png' } },
      dependencies,
    )
    expect(result.error?.code).toBe('COL-2003')
  })

  it('maps an encoder refusal to COL-4003', async () => {
    const encoding = Object.assign(new Error('cannot encode'), { name: 'EncodingError' })
    const { dependencies } = deps({ encode: async () => Promise.reject(encoding) })
    const result = await executeJob(
      { jobId: 'job-14', config: config(), candidates: [candidate('a')], output: { mime: 'image/avif' } },
      dependencies,
    )
    expect(result.error?.code).toBe('COL-4003')
  })

  it('falls back to COL-9001 for unknown failures', async () => {
    const { dependencies } = deps({
      decode: async () => {
        throw new Error('mystery')
      },
    })
    const result = await executeJob(
      { jobId: 'job-15', config: config(), candidates: [candidate('a')], output: { mime: 'image/png' } },
      dependencies,
    )
    expect(result.error?.code).toBe('COL-9001')
    expect(result.logs.some((entry) => entry.code === 'COL-9001')).toBe(true)
  })

  it('classifyError covers the documented error names', () => {
    expect(classifyError(Object.assign(new Error(), { name: 'SecurityError' })).code).toBe('COL-3001')
    expect(classifyError(Object.assign(new Error(), { name: 'NotFoundError' })).code).toBe('COL-3002')
    expect(classifyError(Object.assign(new Error(), { name: 'AbortError' })).code).toBe('COL-2005')
    expect(classifyError('plain string').code).toBe('COL-9001')
  })
})

describe('executeJob inputs', () => {
  it('uses the requested tier budget and downgrades oversized plans', async () => {
    const { dependencies } = deps()
    const result = await executeJob(
      {
        jobId: 'job-16',
        config: config({ layoutId: 'nine-grid' }),
        candidates: Array.from({ length: 9 }, (_, index) =>
          candidate(`c${index}`, { width: 4000, height: 4000 }),
        ),
        output: { mime: 'image/png' },
        tier: 'low',
      },
      dependencies,
    )
    expect(result.status).toBe('succeeded')
    expect(result.plan?.totalTargetPixels).toBeLessThanOrEqual(8_294_400)
  })

  it('reuses images to fill every slot when duplicates are permitted', async () => {
    const { dependencies, decode } = deps()
    const candidates = [
      candidate('a', { hash: 'h1' }),
      candidate('b', { hash: 'h2' }),
      candidate('c', { hash: 'h1', name: 'copy-of-a.png' }),
      candidate('d', { hash: 'h2', name: 'copy-of-b.png' }),
      candidate('e', { hash: 'h1', name: 'another-a.png' }),
    ]
    const result = await executeJob(
      {
        jobId: 'job-17',
        config: config({ layoutId: 'nine-grid' }),
        candidates,
        output: { mime: 'image/png' },
        allowDuplicate: true,
      },
      dependencies,
    )
    expect(result.status).toBe('succeeded')
    // Five slots, two unique images: both get reused.
    expect(decode).toHaveBeenCalledTimes(5)
  })
})

describe('protocol stream (B-07)', () => {
  it('emits submit, monotonic progress and exactly one terminal message', async () => {
    const messages: JobMessage[] = []
    const input = {
      jobId: 'job-proto',
      config: config(),
      candidates: [candidate('a'), candidate('b'), candidate('c'), candidate('d')],
      output: { mime: 'image/png' },
    }
    const result = await executeJob(input, { ...deps().dependencies, onMessage: (message) => messages.push(message) })
    expect(result.status).toBe('succeeded')

    expect(messages[0].type).toBe('submit')
    expect(validateStream(messages, 'job-proto')).toEqual([])

    const terminals = messages.filter((message) => message.type === 'done' || message.type === 'error')
    expect(terminals).toHaveLength(1)
    expect(terminals[0].type).toBe('done')

    // A heartbeat accompanies every progress message, so a stalled run is visible.
    expect(messages.some((message) => message.type === 'heartbeat')).toBe(true)
  })

  it('emits an error terminal, and never a done, when the job fails', async () => {
    const messages: JobMessage[] = []
    const input = {
      jobId: 'job-proto-fail',
      config: config(),
      candidates: [candidate('a'), candidate('b'), candidate('c'), candidate('d')],
      output: { mime: 'image/png' },
    }
    const result = await executeJob(input, {
      ...deps().dependencies,
      decode: async () => Promise.reject(new Error('boom')),
      onMessage: (message) => messages.push(message),
    })
    expect(result.status).toBe('failed')

    const terminals = messages.filter((message) => message.type === 'done' || message.type === 'error')
    expect(terminals).toHaveLength(1)
    expect(terminals[0].type).toBe('error')
    expect(validateStream(messages, 'job-proto-fail')).toEqual([])
  })
})

describe('pause semantics (F-17)', () => {
  it('holds at an image boundary and resumes where it stopped', async () => {
    const decoded: string[] = []
    const controller = new JobController()
    const { dependencies } = deps()

    const input = {
      jobId: 'job-pause',
      config: config(),
      candidates: [candidate('a'), candidate('b'), candidate('c')],
      output: { mime: 'image/png' },
    }

    const run = executeJob(
      input,
      {
        ...dependencies,
        decode: async (request) => {
          decoded.push(request.candidateId)
          // Pause as soon as the first image is done.
          if (decoded.length === 1) controller.pause()
          return { bitmap: { id: 'bitmap' }, width: 10, height: 10 }
        },
      },
      controller,
    )

    // Let the loop reach the pause point, then resume.
    await new Promise((resolve) => setTimeout(resolve, 120))
    expect(decoded.length).toBe(1)
    expect(controller.paused).toBe(true)

    controller.resume()
    const result = await run
    expect(result.status).toBe('succeeded')
    expect(decoded).toEqual(['a', 'b', 'c'])
    expect(result.logs.some((entry) => entry.message.includes('paused at an image boundary'))).toBe(true)
    expect(result.logs.some((entry) => entry.message === 'resumed')).toBe(true)
  })

  it('cancelling while paused still aborts', async () => {
    const controller = new JobController()
    const { dependencies } = deps()
    const input = {
      jobId: 'job-pause-cancel',
      config: config(),
      candidates: [candidate('a'), candidate('b')],
      output: { mime: 'image/png' },
    }

    const run = executeJob(
      input,
      {
        ...dependencies,
        decode: async () => {
          controller.pause()
          return { bitmap: { id: 'bitmap' }, width: 10, height: 10 }
        },
      },
      controller,
    )

    await new Promise((resolve) => setTimeout(resolve, 120))
    controller.cancel('user')
    const result = await run
    expect(result.status).toBe('cancelled')
  })
})

describe('main-thread yielding (F-15)', () => {
  it('decodes every image even when the loop yields repeatedly', async () => {
    const { dependencies, decode } = deps()
    const input = {
      jobId: 'job-yield',
      config: config(),
      candidates: Array.from({ length: 12 }, (_, index) => candidate(`c${index}`)),
      output: { mime: 'image/png' },
    }

    const result = await executeJob(input, dependencies)
    expect(result.status).toBe('succeeded')
    // The layout caps how many images it places, so assert against the plan.
    const planned = result.plan?.entries.length ?? 0
    expect(planned).toBeGreaterThan(0)
    expect(decode).toHaveBeenCalledTimes(planned)
    expect(result.logs.some((entry) => entry.message === `decoded ${planned} images`)).toBe(true)
  })
})
