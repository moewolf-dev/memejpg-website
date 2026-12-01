import { describe, expect, it, vi } from 'vitest'

import type { EncodedFile } from '../tasks/executor'
import {
  WriteError,
  createWriter,
  ensureDirectoryPath,
  ensureWritePermission,
  writeFileToDirectory,
  type DirectoryHandleLike,
  type FileHandleLike,
  type WritableLike,
} from './write'

function file(name = 'a.png'): EncodedFile {
  return { name, mime: 'image/png', bytes: new Uint8Array([1, 2, 3]), width: 10, height: 10 }
}

interface FakeOptions {
  permission?: 'granted' | 'denied' | 'prompt'
  requestResult?: 'granted' | 'denied'
  writeError?: { name: string; message: string }
  closeError?: { name: string; message: string }
}

function fakeDirectory(options: FakeOptions = {}) {
  const writes: Uint8Array[] = []
  const created: string[] = []
  const writable: WritableLike = {
    write: async (data) => {
      if (options.writeError) throw Object.assign(new Error(options.writeError.message), options.writeError)
      writes.push(data as Uint8Array)
    },
    close: async () => {
      if (options.closeError) throw Object.assign(new Error(options.closeError.message), options.closeError)
    },
    abort: vi.fn(async () => undefined),
  }

  const fileHandle: FileHandleLike = { name: 'a.png', createWritable: async () => writable }

  const directory: DirectoryHandleLike = {
    name: 'root',
    queryPermission: async () => options.permission ?? 'granted',
    requestPermission: async () => options.requestResult ?? 'granted',
    getDirectoryHandle: async (name) => {
      created.push(name)
      return directory
    },
    getFileHandle: async (name) => {
      created.push(name)
      return fileHandle
    },
  }

  return { directory, writes, created, writable }
}

describe('ensureWritePermission', () => {
  it('passes when the directory is already granted', async () => {
    await expect(ensureWritePermission(fakeDirectory({ permission: 'granted' }).directory)).resolves.toBeUndefined()
  })

  it('requests permission when the state is prompt', async () => {
    const { directory } = fakeDirectory({ permission: 'prompt', requestResult: 'granted' })
    await expect(ensureWritePermission(directory)).resolves.toBeUndefined()
  })

  it('fails with COL-3001 when denied', async () => {
    await expect(ensureWritePermission(fakeDirectory({ permission: 'denied' }).directory)).rejects.toMatchObject({
      code: 'COL-3001',
    })
    await expect(
      ensureWritePermission(fakeDirectory({ permission: 'prompt', requestResult: 'denied' }).directory),
    ).rejects.toMatchObject({ code: 'COL-3001' })
  })

  it('skips the check when the handle cannot report permissions', async () => {
    const bare: DirectoryHandleLike = {
      getDirectoryHandle: async () => bare,
      getFileHandle: async () => ({
        createWritable: async () => ({ write: async () => undefined, close: async () => undefined }),
      }),
    }
    await expect(ensureWritePermission(bare)).resolves.toBeUndefined()
  })
})

describe('ensureDirectoryPath', () => {
  it('creates each segment in order', async () => {
    const { directory, created } = fakeDirectory()
    await ensureDirectoryPath(directory, ['MemeJPG-Collage', '2026-12-01', 'job-1'])
    expect(created).toEqual(['MemeJPG-Collage', '2026-12-01', 'job-1'])
  })

  it('rejects traversal segments', async () => {
    const { directory } = fakeDirectory()
    await expect(ensureDirectoryPath(directory, ['..'])).rejects.toMatchObject({ code: 'COL-3002' })
    await expect(ensureDirectoryPath(directory, ['ok', '..'])).rejects.toMatchObject({ code: 'COL-3002' })
  })
})

describe('writeFileToDirectory', () => {
  it('writes the bytes and returns the path', async () => {
    const { directory, writes } = fakeDirectory()
    const path = await writeFileToDirectory(directory, ['MemeJPG-Collage', '2026-12-01', 'job-1'], file())
    expect(writes[0]).toEqual(new Uint8Array([1, 2, 3]))
    expect(path).toEqual(['MemeJPG-Collage', '2026-12-01', 'job-1', 'a.png'])
  })

  it('sanitises the file name', async () => {
    const { directory, created } = fakeDirectory()
    await writeFileToDirectory(directory, ['x'], file('a/b.png'))
    expect(created).toContain('a-b.png')
  })

  it('aborts the writable when writing fails', async () => {
    const { directory, writable } = fakeDirectory({ writeError: { name: 'QuotaExceededError', message: 'full' } })
    await expect(writeFileToDirectory(directory, ['x'], file())).rejects.toBeInstanceOf(WriteError)
    expect(writable.abort).toHaveBeenCalled()
  })

  it('maps permission and missing-directory failures', async () => {
    const denied = fakeDirectory({ closeError: { name: 'NotAllowedError', message: 'denied' } })
    await expect(writeFileToDirectory(denied.directory, ['x'], file())).rejects.toMatchObject({ code: 'COL-3001' })

    const missing = fakeDirectory({ closeError: { name: 'NotFoundError', message: 'gone' } })
    await expect(writeFileToDirectory(missing.directory, ['x'], file())).rejects.toMatchObject({ code: 'COL-3002' })
  })
})

describe('createWriter', () => {
  it('downloads when no directory is available', async () => {
    const download = vi.fn(async () => undefined)
    const write = createWriter({ download })
    const result = await write(file())
    expect(download).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ name: 'a.png', location: ['download'] })
  })

  it('writes into the dated batch directory when one is selected', async () => {
    const download = vi.fn(async () => undefined)
    const { directory, created } = fakeDirectory()
    const write = createWriter({ download, directory, jobId: 'job-9', now: () => new Date(2026, 11, 1) })

    const result = await write(file())
    expect(download).not.toHaveBeenCalled()
    expect(created).toEqual(['MemeJPG-Collage', '2026-12-01', 'job-9', 'a.png'])
    expect(result.location).toEqual(['MemeJPG-Collage', '2026-12-01', 'job-9', 'a.png'])
  })

  it('propagates permission errors instead of silently downloading', async () => {
    const download = vi.fn(async () => undefined)
    const { directory } = fakeDirectory({ permission: 'denied' })
    const write = createWriter({ download, directory, jobId: 'job-9' })
    await expect(write(file())).rejects.toMatchObject({ code: 'COL-3001' })
    expect(download).not.toHaveBeenCalled()
  })
})
