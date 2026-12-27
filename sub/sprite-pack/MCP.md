# MCP / Browser Automation API: Sprite Sheet Packer

> API version: `1.0`　Namespace: `window.memejpgSpritePack.v1`
> Page: https://memejpg.com/tools/sprite-pack

Browser automation can call the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject 1–20 rasters with `page.setInputFiles('[data-testid="pack-file-input"]', ['./a.png', './b.png'])`.
- Download uses the browser download event or the download button.
- All calls return `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throw.

## Configuration

```js
{ maxWidth: 2048, padding: 0 } // maxWidth 4..8192, padding 0..16 px
```

Out-of-range numbers are rounded/clamped with `warnings`; non-object input returns `PACK-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output limits, maxWidth/padding ranges, output pixel limit, deterministic naming, safe ZIP paths, round-trip target and selected files |
| `getConfig()` | Current configuration copy |
| `configure(partial)` | Normalize config and return `warnings`; invalid input returns `PACK-1001` |
| `listFiles()` | Authorised file summaries (no paths) |
| `process({ config? })` | Pack all selected files into one ZIP (`atlas.png` + `atlas.json`); no files returns `PACK-1006` |
| `getJob({ jobId })` | Status, progress, failures and result metadata (`frameCount`, `frames`, `sourceCount`, `padding`, `maxWidth`, atlas `width`/`height`) |
| `cancel({ jobId })` | Request cancellation at the next safe boundary |
| `getLastError()` | Most recent error code/message or `null` |
| `schema()` | Machine-readable contract |

## Packing semantics

- Frames sort by height descending, width descending, original input index.
- Each frame name is a safe ASCII stem; duplicates are resolved deterministically in input order (`a`, `a-2`, ...). Paths/separators/bad characters are replaced; reserved device names are prefixed.
- Output ZIP has exactly two root entries: `atlas.png` and `atlas.json` with schema `{"frames":[{"name","x","y","w","h"}]}` compatible with `window.memejpgSpriteSplit.v1`.
- Atlas background/padding is transparent `(0,0,0,0)`; source RGBA/alpha is copied unchanged.

## Playwright example

```js
await page.setInputFiles('[data-testid="pack-file-input"]', ['./a.png', './b.png'])
await page.evaluate(() => window.memejpgSpritePack.v1.configure({ maxWidth: 256, padding: 2 }))
const started = await page.evaluate(() => window.memejpgSpritePack.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgSpritePack.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0].frames)
await page.click('[data-testid="pack-download"]')
```

## Stable selectors

| Element | Selector |
| --- | --- |
| File input | `[data-testid="pack-file-input"]` |
| Max width / padding | `pack-max-width` / `pack-padding` |
| Process / cancel | `pack-process` / `pack-cancel` |
| Result / summary | `pack-result` / `pack-summary` |
| Download ZIP | `[data-testid="pack-download"]` |
| Error / failure list | `[data-testid="pack-error"]` / `[data-testid="pack-failures"]` |
| Automation dialog | `[data-testid="pack-automation-open"]` |

## Errors

| Code | Meaning |
| --- | --- |
| `PACK-1001` | Invalid input, count outside 1–20 or invalid pixels |
| `PACK-1002` | Browser could not decode/encode image |
| `PACK-1004` | File/edge/pixel limit or atlas exceeds 8192 px / 16,777,216 pixels |
| `PACK-1006` | No files selected |
| `PACK-429` | A job is already running |
| `PACK-9001` | Unclassified error |

## Known limitations

- No rotation, trimming, automatic transparent-border trim, nested folders or manifest beyond `atlas.json`; not a sprite splitter, nine-grid slicer or collage layout tool.
