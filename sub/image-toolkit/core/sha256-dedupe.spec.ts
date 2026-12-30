import { webcrypto } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import {
  DEDUPE_CHUNK_BYTES,
  MAX_DEDUPE_FILES,
  dedupeCsv,
  sha256DedupeSources,
  type DigestEnvironment,
  type DedupeSource,
} from './sha256-dedupe'

const subtle = (globalThis.crypto?.subtle ?? webcrypto.subtle) as unknown as DigestEnvironment
const noYield = { yieldEvery: async () => undefined }

function source(id: string, name: string, bytes: Uint8Array, hooks?: { onRead?: () => void; chunk?: (offset: number, length: number) => Uint8Array }): DedupeSource {
  return {
    id,
    name,
    size: bytes.length,
    readBytes: async () => {
      hooks?.onRead?.()
      return bytes.slice()
    },
    readChunk: async (offset, length) => (hooks?.chunk ? hooks.chunk(offset, length) : bytes.slice(offset, offset + length)),
  }
}

const SHA_ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
const SHA_EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'

describe('SHA-256 exact raw-byte dedupe', () => {
  it('computes standard SHA-256 test vectors with native WebCrypto and fails explicitly without it', async () => {
    const abc = new TextEncoder().encode('abc')
    const report = await sha256DedupeSources([source('f1', 'abc.bin', abc)], { subtle, ...noYield })
    expect(report.files[0].sha256).toBe(SHA_ABC)
    const empty = await sha256DedupeSources([source('f1', 'empty.bin', new Uint8Array())], { subtle, ...noYield })
    expect(empty.files[0].sha256).toBe(SHA_EMPTY)
    await expect(sha256DedupeSources([source('f1', 'x', abc)], { subtle: {} as DigestEnvironment, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1002' })
    await expect(
      sha256DedupeSources([source('f1', 'x', abc)], {
        subtle: { digest: async () => Promise.reject(new Error('boom')) },
        ...noYield,
      }),
    ).rejects.toMatchObject({ code: 'SHA256-1002' })
  })

  it('groups only raw-byte identical files, preserves selection order/ids/duplicate names and explains savings', async () => {
    const a = new TextEncoder().encode('image-A')
    const b = new TextEncoder().encode('image-B')
    const c = new TextEncoder().encode('image-C')
    const withMeta = new TextEncoder().encode('image-A+metadata')
    const report = await sha256DedupeSources(
      [
        source('d1', 'a.png', a),
        source('d2', 'copy-a.png', a),
        source('d3', 'same.png', b),
        source('d4', 'same.png', b),
        source('d5', 'same.png', c),
        source('d6', 'a-metadata.png', withMeta),
      ],
      { subtle, ...noYield },
    )
    expect(report).toMatchObject({
      tool: 'sha256-dedupe',
      version: '1.0',
      algorithm: 'SHA-256',
      byteEquality: 'chunked-exact-bytes',
      summary: {
        totalFiles: 6,
        totalBytes: a.length * 2 + b.length * 2 + c.length + withMeta.length,
        uniqueContents: 4,
        duplicateGroups: 2,
        duplicateFiles: 2,
        savedBytes: a.length + b.length,
        savedFormula: 'sum((count-1)*bytes) over duplicateGroups',
      },
    })
    expect(report.files.map((file) => [file.id, file.index, file.name, file.bytes, file.role, file.groupId, file.memberIndex])).toEqual([
      ['d1', 1, 'a.png', a.length, 'original', 'g1', 1],
      ['d2', 2, 'copy-a.png', a.length, 'duplicate', 'g1', 2],
      ['d3', 3, 'same.png', b.length, 'original', 'g2', 1],
      ['d4', 4, 'same.png', b.length, 'duplicate', 'g2', 2],
      ['d5', 5, 'same.png', c.length, 'unique', null, null],
      ['d6', 6, 'a-metadata.png', withMeta.length, 'unique', null, null],
    ])
    expect(report.duplicateGroups).toMatchObject([
      { groupId: 'g1', bytes: a.length, count: 2, savedBytes: a.length, members: [{ id: 'd1', index: 1, name: 'a.png' }, { id: 'd2', index: 2, name: 'copy-a.png' }] },
      { groupId: 'g2', bytes: b.length, count: 2, savedBytes: b.length, members: [{ id: 'd3', index: 3, name: 'same.png' }, { id: 'd4', index: 4, name: 'same.png' }] },
    ])
    expect(report.duplicateGroups[0].sha256).toBe(report.files[0].sha256)
    expect(report.duplicateGroups[1].sha256).toBe(report.files[2].sha256)
    expect(report.files[0].sha256).not.toBe(report.files[2].sha256)
    expect(report.files[2].sha256).not.toBe(report.files[4].sha256)
    expect(report.files[0].sha256).not.toBe(report.files[5].sha256)
  })

  it('confirms same hash/size candidates with chunked raw-byte comparison and yields/cancels between chunks', async () => {
    const constantDigest: DigestEnvironment = { digest: async () => new Uint8Array(32).buffer }
    const equalA = new Uint8Array(70_000).fill(7)
    const equalB = equalA.slice()
    const differsAtEnd = equalA.slice()
    differsAtEnd[differsAtEnd.length - 1] = 8
    let yields = 0
    let chunks = 0
    const result = await sha256DedupeSources(
      [
        source('x1', 'first.bin', equalA, { chunk: (offset, length) => { chunks += 1; return equalA.slice(offset, offset + length) } }),
        source('x2', 'second.bin', equalB),
        source('x3', 'collision.bin', differsAtEnd),
      ],
      { subtle: constantDigest, yieldEvery: async () => { yields += 1 } },
    )
    expect(result.duplicateGroups).toHaveLength(1)
    expect(result.duplicateGroups[0].members.map((member) => member.id)).toEqual(['x1', 'x2'])
    expect(result.files[2].role).toBe('unique')
    expect(chunks).toBe(2 * Math.ceil(equalA.length / DEDUPE_CHUNK_BYTES))
    expect(yields).toBeGreaterThan(0)

    chunks = 0
    let cancelAfterChunk = false
    await expect(
      sha256DedupeSources(
        [source('y1', 'one.bin', equalA, { chunk: (offset, length) => { chunks += 1; return equalA.slice(offset, offset + length) } }), source('y2', 'two.bin', equalB)],
        {
          subtle: constantDigest,
          shouldCancel: () => cancelAfterChunk,
          yieldEvery: async () => {
            if (chunks >= 1) cancelAfterChunk = true
          },
        },
      ),
    ).rejects.toMatchObject({ code: 'SHA256-9001' })

    const inFlight: number[] = []
    let active = 0
    let maxActive = 0
    const sequential = [source('s1', 's1', new Uint8Array([1, 2])), source('s2', 's2', new Uint8Array([3, 4]))].map((item) => ({
      ...item,
      readBytes: async () => {
        active += 1
        maxActive = Math.max(maxActive, active)
        inFlight.push(active)
        await Promise.resolve()
        active -= 1
        return new Uint8Array(item.size).fill(1)
      },
    }))
    await sha256DedupeSources(sequential, { subtle: constantDigest, ...noYield })
    expect(maxActive).toBe(1)
    expect(inFlight).toEqual([1, 1])
  })

  it('enforces file count, per-file, total byte budgets and invalid source input', async () => {
    const one = source('f', 'f', new Uint8Array([1]))
    await expect(sha256DedupeSources([], { subtle, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1006' })
    await expect(sha256DedupeSources(null as unknown as DedupeSource[], { subtle, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1001' })
    const tooMany = Array.from({ length: MAX_DEDUPE_FILES + 1 }, (_, i) => source(`f${i}`, `f${i}`, new Uint8Array([i])))
    await expect(sha256DedupeSources(tooMany, { subtle, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1004' })
    const huge = { ...one, size: 64 * 1024 * 1024 + 1 }
    await expect(sha256DedupeSources([huge], { subtle, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1004' })
    const total = Array.from({ length: 5 }, (_, i) => ({ ...source(`t${i}`, `t${i}`, new Uint8Array()), size: 64 * 1024 * 1024 }))
    await expect(sha256DedupeSources(total, { subtle, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1004' })
    await expect(sha256DedupeSources([{ ...one, id: '' }], { subtle, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1001' })
    await expect(sha256DedupeSources([one, { ...one }], { subtle, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1001' })
    await expect(sha256DedupeSources([{ ...one, size: -1 }], { subtle, ...noYield })).rejects.toMatchObject({ code: 'SHA256-1001' })
  })

  it('emits deterministic CSV with strict formula-injection protection, preserves original JSON names and leaves source bytes untouched', async () => {
    const bytes = new TextEncoder().encode('same')
    const names = [
      '=1+1.png',
      ' +plus.png',
      '\n=line.png',
      '\r@cr.png',
      '\t-minus.png',
      '＝wide-eq.png',
      '＋wide-plus.png',
      '－wide-minus.png',
      '＠wide-at.png',
      '　＝wide-space.png',
      'a,b.png',
      '"quoted".png',
      ' plain.png',
    ]
    const original = bytes.slice()
    const sources = names.map((name, i) => source(`d${i + 1}`, name, bytes))
    const report = await sha256DedupeSources(sources, { subtle, ...noYield })
    expect(Array.from(bytes)).toEqual(Array.from(original))
    expect(report.files.map((file) => file.name)).toEqual(names)
    expect(report.duplicateGroups).toHaveLength(1)
    expect(report.duplicateGroups[0].count).toBe(names.length)
    expect(report.duplicateGroups[0].members.map((member) => member.name)).toEqual(names)
    expect(report.summary.savedBytes).toBe((names.length - 1) * bytes.length)
    const csv = dedupeCsv(report)
    expect(csv).toBe(dedupeCsv(report))
    expect(csv.split('\n')[0]).toBe('role,group_id,member_index,selection_index,file_id,name,bytes,sha256,group_count,group_saved_bytes')
    expect(csv).toContain("original,g1,1,1,d1,'=1+1.png,")
    expect(csv).toContain("g1,2,2,d2,' +plus.png,")
    expect(csv).toContain('g1,3,3,d3,"\'\n=line.png",')
    expect(csv).toContain('g1,4,4,d4,"\'\r@cr.png",')
    expect(csv).toContain("g1,5,5,d5,'\t-minus.png,")
    expect(csv).toContain("g1,6,6,d6,'＝wide-eq.png,")
    expect(csv).toContain("g1,7,7,d7,'＋wide-plus.png,")
    expect(csv).toContain("g1,8,8,d8,'－wide-minus.png,")
    expect(csv).toContain("g1,9,9,d9,'＠wide-at.png,")
    expect(csv).toContain("g1,10,10,d10,'　＝wide-space.png,")
    expect(csv).toContain('g1,11,11,d11,"a,b.png",')
    expect(csv).toContain('g1,12,12,d12,"""quoted"".png",')
    expect(csv).toContain('g1,13,13,d13, plain.png,')
    expect(csv).not.toMatch(/(^|,)=1\+1\.png,/)
    expect(csv).toContain(`,${names.length},${(names.length - 1) * bytes.length}\n`)
    expect(csv.endsWith('\n')).toBe(true)
    // JSON keeps original names verbatim (no CSV apostrophe / quoting mutation).
    expect(JSON.stringify(report)).not.toContain('exportedAt')
    expect(JSON.parse(JSON.stringify(report)).files[2].name).toBe('\n=line.png')
    expect(JSON.parse(JSON.stringify(report)).files[5].name).toBe('＝wide-eq.png')
  })
})
