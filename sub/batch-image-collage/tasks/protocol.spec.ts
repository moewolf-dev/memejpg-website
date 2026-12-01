import { describe, expect, it } from 'vitest'

import type { EncodedFile } from './executor'
import type { JobStage } from './protocol'
import {
  HEARTBEAT_INTERVAL_MS,
  PROTOCOL_VERSION,
  STALL_THRESHOLD_MS,
  doneMessage,
  isTerminal,
  validateStream,
  type JobMessage,
} from './protocol'

const JOB = 'job-1'

function progress(stage: JobStage, current: number, total = 10): JobMessage {
  return { type: 'progress', version: PROTOCOL_VERSION, jobId: JOB, at: 1, stage, current, total }
}

const submit: JobMessage = {
  type: 'submit',
  version: PROTOCOL_VERSION,
  jobId: JOB,
  at: 0,
  residentPixelBudget: 16_777_216,
  count: 1,
}

const file: EncodedFile = { name: 'a.png', mime: 'image/png', bytes: new Uint8Array(5), width: 10, height: 10 }

describe('validateStream', () => {
  it('accepts a well-formed job', () => {
    const stream: JobMessage[] = [
      submit,
      progress('validating', 1, 1),
      progress('preparing', 1, 2),
      progress('preparing', 2, 2),
      progress('rendering', 1, 3),
      { type: 'heartbeat', version: PROTOCOL_VERSION, jobId: JOB, at: 5 },
      progress('encoding', 1, 1),
      progress('writing', 1, 1),
      doneMessage(JOB, [file], 9),
    ]
    expect(validateStream(stream, JOB)).toEqual([])
  })

  it('reports progress that goes backwards inside a stage', () => {
    const stream: JobMessage[] = [submit, progress('rendering', 5), progress('rendering', 3)]
    expect(validateStream(stream, JOB).map((v) => v.reason)).toEqual(['progress-backwards'])
  })

  it('allows the counter to restart when the stage changes', () => {
    const stream: JobMessage[] = [submit, progress('rendering', 9, 9), progress('encoding', 0, 1)]
    expect(validateStream(stream, JOB)).toEqual([])
  })

  it('flags anything after a terminal message', () => {
    const stream: JobMessage[] = [submit, doneMessage(JOB, [file]), progress('writing', 1)]
    expect(validateStream(stream, JOB).map((v) => v.reason)).toEqual(['after-terminal'])
  })

  it('flags a foreign job id and a wrong protocol version', () => {
    const foreign: JobMessage = { ...progress('rendering', 1), jobId: 'other' }
    const oldVersion: JobMessage = { ...progress('rendering', 2), version: PROTOCOL_VERSION + 1 }
    expect(validateStream([submit, foreign, oldVersion], JOB).map((v) => v.reason)).toEqual([
      'job-id-mismatch',
      'wrong-version',
    ])
  })

  it('accepts an empty stream', () => {
    expect(validateStream([])).toEqual([])
  })
})

describe('terminal states', () => {
  it('treats done and error as terminal', () => {
    expect(isTerminal(doneMessage(JOB, [file]))).toBe(true)
    expect(
      isTerminal({ type: 'error', version: PROTOCOL_VERSION, jobId: JOB, at: 1, code: 'COL-2002', message: 'x' }),
    ).toBe(true)
    expect(isTerminal(progress('rendering', 1))).toBe(false)
    expect(isTerminal(submit)).toBe(false)
  })
})

describe('doneMessage', () => {
  it('describes files without shipping their bytes', () => {
    const message = doneMessage(JOB, [file], 123)
    expect(message.at).toBe(123)
    expect(message.files[0]).toEqual({
      name: 'a.png',
      mime: 'image/png',
      width: 10,
      height: 10,
      bytes: 5,
    })
    expect('data' in message.files[0]).toBe(false)
  })
})

describe('timing constants', () => {
  it('promises a heartbeat well inside the stall threshold', () => {
    expect(STALL_THRESHOLD_MS).toBeGreaterThan(HEARTBEAT_INTERVAL_MS)
    expect(STALL_THRESHOLD_MS).toBeLessThanOrEqual(10_000)
  })
})
