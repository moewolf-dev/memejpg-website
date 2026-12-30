import { ref } from 'vue'
import { describe, expect, it } from 'vitest'

import { useBatchWorkbench } from './useBatchWorkbench'

function setup(picker?: Parameters<typeof useBatchWorkbench>[0] extends { picker?: infer P } ? P : never) {
  const config = ref<Record<string, never>>({})
  return useBatchWorkbench({
    tool: 'exif-cleaner',
    prefix: 'EXIF',
    jobPrefix: 'exif',
    zipPrefix: 'memejpg-exif',
    picker,
    config,
    normalizeConfig: (_input, base) => ({ config: base, warnings: [] }),
    processFile: async () => {
      throw new Error('unused')
    },
    resultMeta: () => ({}),
    capabilities: () => ({}),
  })
}

function file(name: string, type = 'image/png'): File {
  return new File([new Uint8Array([1, 2, 3])], name, { type })
}

describe('useBatchWorkbench', () => {
  it('startJob rejects an empty selection with the legacy code and message', async () => {
    const workbench = setup()
    await expect(workbench.startJob()).rejects.toMatchObject({ code: 'EXIF-1006', message: 'no files selected' })
  })

  it('preserves single-entry ids, clear/add/reject state and remove semantics', () => {
    const workbench = setup({ idPrefix: 'usm' })
    const first = file('first.png')
    const second = file('second.png')
    const third = file('third.png')
    workbench.onPick([first, second])
    expect(workbench.entries.value.map((entry) => [entry.id, entry.file.name])).toEqual([['usm-1', 'first.png']])
    expect(workbench.lastAdd.value).toEqual({ rejected: 1 })
    workbench.onPick([second])
    expect(workbench.entries.value.map((entry) => entry.id)).toEqual(['usm-2'])
    expect(workbench.lastAdd.value).toEqual({ rejected: 0 })
    workbench.onPick([file('bad.txt', 'text/plain')])
    expect(workbench.entries.value).toEqual([])
    expect(workbench.lastAdd.value).toEqual({ rejected: 1 })
    workbench.clearFiles()
    expect(workbench.entries.value).toEqual([])
    expect(workbench.lastAdd.value).toBeNull()
    workbench.onPick([third])
    expect(workbench.entries.value.map((entry) => [entry.id, entry.file.name])).toEqual([['usm-3', 'third.png']])
    workbench.removeFile('usm-3')
    expect(workbench.entries.value).toEqual([])
  })

  it('preserves multi-entry append, cap/rejected count, ids, remove and clear semantics', () => {
    const workbench = setup({ idPrefix: 'flip', multiple: true, maxFiles: 2 })
    workbench.onPick([file('a.png'), file('b.png'), file('c.png')])
    expect(workbench.entries.value.map((entry) => entry.id)).toEqual(['flip-1', 'flip-2'])
    expect(workbench.lastAdd.value).toEqual({ rejected: 1 })
    workbench.removeFile('flip-1')
    expect(workbench.entries.value.map((entry) => entry.id)).toEqual(['flip-2'])
    workbench.onPick([file('c.png')])
    expect(workbench.entries.value.map((entry) => entry.file.name)).toEqual(['b.png', 'c.png'])
    expect(workbench.entries.value.map((entry) => entry.id)).toEqual(['flip-2', 'flip-3'])
    expect(workbench.lastAdd.value).toEqual({ rejected: 0 })
    workbench.clearFiles()
    expect(workbench.entries.value).toEqual([])
    expect(workbench.lastAdd.value).toBeNull()
    workbench.onPick([file('d.png')])
    expect(workbench.entries.value.map((entry) => entry.id)).toEqual(['flip-4'])
  })


  it('supports preview clear/accept callbacks with legacy single-picker replacement and rejection semantics', () => {
    const events: string[] = []
    const workbench = setup({
      idPrefix: 'palette',
      onClear: () => events.push('clear'),
      onAccept: (entry) => events.push(`accept:${entry.id}:${entry.file.name}`),
    })
    workbench.onPick([file('first.png')])
    expect(events).toEqual(['clear', 'accept:palette-1:first.png'])
    expect(workbench.lastAdd.value).toEqual({ rejected: 0 })
    expect(workbench.entries.value.map((entry) => entry.file.name)).toEqual(['first.png'])

    events.length = 0
    workbench.onPick([file('invalid.txt', 'text/plain')])
    expect(events).toEqual(['clear'])
    expect(workbench.entries.value).toEqual([])
    expect(workbench.lastAdd.value).toEqual({ rejected: 1 })

    events.length = 0
    workbench.onPick([file('second.png'), file('extra.png')])
    expect(events).toEqual(['clear', 'accept:palette-2:second.png'])
    expect(workbench.entries.value.map((entry) => entry.id)).toEqual(['palette-2'])
    expect(workbench.lastAdd.value).toEqual({ rejected: 1 })

    events.length = 0
    workbench.clearFiles()
    expect(events).toEqual(['clear'])
    expect(workbench.entries.value).toEqual([])
    expect(workbench.lastAdd.value).toBeNull()
  })

  it('supports legacy no-reject-tracking single pickers without inventing a notice', () => {
    const workbench = setup({ idPrefix: 'threshold', validate: () => true, trackReject: false })
    workbench.onPick([file('any.txt', 'text/plain'), file('extra.png')])
    expect(workbench.entries.value.map((entry) => [entry.id, entry.file.name])).toEqual([['threshold-1', 'any.txt']])
    expect(workbench.lastAdd.value).toBeNull()
    workbench.clearFiles()
    expect(workbench.lastAdd.value).toBeNull()
  })
})
