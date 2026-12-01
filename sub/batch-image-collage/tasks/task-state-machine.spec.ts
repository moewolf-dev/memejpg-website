import { describe, expect, it } from 'vitest'

import {
  IllegalTransitionError,
  TASK_STATES,
  TaskStateMachine,
  canTransition,
  isTerminal,
  type TaskState,
} from './task-state-machine'

describe('transition table', () => {
  it('allows the happy path end to end', () => {
    const legal: TaskState[] = [
      'draft',
      'queued',
      'validating',
      'preparing',
      'rendering',
      'encoding',
      'writing',
      'succeeded',
    ]
    for (let index = 1; index < legal.length; index += 1) {
      expect(canTransition(legal[index - 1], legal[index]), `${legal[index - 1]} -> ${legal[index]}`).toBe(true)
    }
  })

  it('allows pause and resume only from rendering', () => {
    expect(canTransition('rendering', 'paused')).toBe(true)
    expect(canTransition('paused', 'rendering')).toBe(true)
    expect(canTransition('encoding', 'paused')).toBe(false)
    expect(canTransition('queued', 'paused')).toBe(false)
  })

  it('never leaves a terminal state', () => {
    for (const terminal of ['succeeded', 'failed', 'cancelled'] as TaskState[]) {
      for (const target of TASK_STATES) {
        expect(canTransition(terminal, target), `${terminal} -> ${target}`).toBe(false)
      }
    }
  })

  it('lets most working states fail', () => {
    for (const state of ['validating', 'preparing', 'rendering', 'encoding', 'writing', 'paused'] as TaskState[]) {
      expect(canTransition(state, 'failed'), state).toBe(true)
    }
  })

  it('does not allow skipping validation', () => {
    expect(canTransition('queued', 'rendering')).toBe(false)
    expect(canTransition('draft', 'rendering')).toBe(false)
  })
})

describe('TaskStateMachine', () => {
  it('starts in draft and records every transition', () => {
    const machine = new TaskStateMachine({ now: () => 1000 })
    expect(machine.state).toBe('draft')
    machine.transition('queued')
    machine.transition('validating', 'files checked')
    expect(machine.history).toEqual([
      { from: 'draft', to: 'queued', at: 1000, reason: undefined },
      { from: 'queued', to: 'validating', at: 1000, reason: 'files checked' },
    ])
    expect(machine.state).toBe('validating')
  })

  it('throws on an illegal transition', () => {
    const machine = new TaskStateMachine()
    expect(() => machine.transition('encoding')).toThrow(IllegalTransitionError)
    try {
      machine.transition('encoding')
    } catch (error) {
      const illegal = error as IllegalTransitionError
      expect(illegal.from).toBe('draft')
      expect(illegal.to).toBe('encoding')
    }
    // The failed attempt must not corrupt state.
    expect(machine.state).toBe('draft')
    expect(machine.history).toHaveLength(0)
  })

  it('tryTransition returns false instead of throwing', () => {
    const machine = new TaskStateMachine()
    expect(machine.tryTransition('writing')).toBe(false)
    expect(machine.state).toBe('draft')
    expect(machine.tryTransition('queued')).toBe(true)
    expect(machine.state).toBe('queued')
  })

  it('cancels from cancellable states and refuses once finished', () => {
    const queued = new TaskStateMachine()
    queued.transition('queued')
    expect(queued.isCancellable).toBe(true)
    expect(queued.cancel()).toBe(true)
    expect(queued.state).toBe('cancelled')

    const done = new TaskStateMachine()
    for (const state of ['queued', 'validating', 'preparing', 'rendering', 'encoding', 'writing', 'succeeded'] as TaskState[]) {
      done.transition(state)
    }
    expect(done.isTerminal).toBe(true)
    expect(done.cancel()).toBe(false)
    expect(done.state).toBe('succeeded')
  })

  it('fails from a working state and reports terminal', () => {
    const machine = new TaskStateMachine()
    for (const state of ['queued', 'validating', 'preparing', 'rendering'] as TaskState[]) machine.transition(state)
    expect(machine.fail('worker crashed')).toBe(true)
    expect(machine.state).toBe('failed')
    expect(machine.isTerminal).toBe(true)
    expect(machine.history.at(-1)?.reason).toBe('worker crashed')
  })

  it('cannot fail from draft', () => {
    const machine = new TaskStateMachine()
    expect(machine.fail('nope')).toBe(false)
    expect(machine.state).toBe('draft')
  })

  it('supports pause and resume without losing history', () => {
    const machine = new TaskStateMachine({ now: () => 5 })
    for (const state of ['queued', 'validating', 'preparing', 'rendering'] as TaskState[]) machine.transition(state)
    machine.transition('paused')
    machine.transition('rendering')
    expect(machine.state).toBe('rendering')
    expect(machine.history.map((record) => record.to)).toEqual([
      'queued',
      'validating',
      'preparing',
      'rendering',
      'paused',
      'rendering',
    ])
  })

  it('marks only the three terminal states as terminal', () => {
    for (const state of TASK_STATES) {
      expect(isTerminal(state), state).toBe(['succeeded', 'failed', 'cancelled'].includes(state))
    }
  })
})
