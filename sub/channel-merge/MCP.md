# MCP / Browser Automation API: Channel Merge

> API version: `1.0` **Namespace:** `window.memejpgChannelMerge.v1` **Page:** https://memejpg.com/tools/channel-merge

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject 3–4 rasters in R,G,B[,A] order with `page.setInputFiles('[data-testid="merge-file-input"]', ['./r.png', './g.png', './b.png'])` (add `'./a.png'` with `alpha: true`).
- Downloads use the browser download event or `[data-testid="merge-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{ alpha: false } // false: exactly 3 files (R,G,B); true: exactly 4 files (R,G,B,A)
```

Invalid boolean returns an `expected-boolean` warning; non-object input returns `MERGE-1001`.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Limits, expected file count, source order, grayscale/alpha semantics and selected files |
| `getConfig()` / `configure(partial)` | Read or normalize alpha flag; warnings are returned |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Merge and download; wrong count fails the job with `MERGE-1006`; no files returns `MERGE-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, `channels`, `hasAlpha`, `transparentPixels`, `partialAlphaPixels`, `opaquePixels`) |
| `cancel({ jobId })` | Cancel at the next safe boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- Inputs in fixed order red, green, blue[, alpha]; all supplied images must have identical width/height (`MERGE-1005` otherwise, never crop/pad).
- Each single-channel value is rounded Rec.709 luma `round(0.2126R + 0.7152G + 0.0722B)`; grayscale pixels are copied exactly. Source alpha is ignored.
- Alpha output: 255 when `alpha` is false; otherwise the luma byte of the fourth source. Alpha=0 visible pixels stay fully transparent; partial alpha is preserved. The core maintains computed R/G/B values even under alpha=0, while browser Canvas/PNG premultiplied serialization may discard hidden RGB at alpha=0 and round semi-transparent RGB; no hidden-RGB lossless claim for the encoded PNG.
- Output is sanitized PNG `${base}-merged.png`; input decoded/encoded limits are 64 MB / 8192 px / 16,777,216 px.

## Playwright example

```js
await page.setInputFiles('[data-testid="merge-file-input"]', ['./r.png', './g.png', './b.png'])
await page.evaluate(() => window.memejpgChannelMerge.v1.configure({ alpha: false }))
const started = await page.evaluate(() => window.memejpgChannelMerge.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgChannelMerge.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].channels)
await page.click('[data-testid="merge-download"]')
```

## Stable selectors

`merge-file-input`, `merge-alpha`, `merge-process`, `merge-cancel`, `merge-preview`, `merge-result`, `merge-summary`, `merge-download`, `merge-error`, `merge-failures`, `merge-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `MERGE-1001` | Invalid API input, dimensions or pixels |
| `MERGE-1002` | Browser could not decode/encode PNG |
| `MERGE-1004` | File exceeds 64 MB / 8192 px edge / 16,777,216 px |
| `MERGE-1005` | Source dimensions do not match |
| `MERGE-1006` | Wrong/empty file count for current alpha setting |
| `MERGE-429` | A job is already running |
| `MERGE-9001` | Cancelled/unclassified |

## Known limitations

- No channel splitting, swaps, curves, auto-resize/padding, or premultiplied-alpha handling. Not counted as a new split tool (#38 already owns splitting).
