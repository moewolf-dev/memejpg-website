# MCP / Browser Automation API: Rotate & Expand

> API version: `1.0` **Namespace:** `window.memejpgRotateExpand.v1` **Page:** https://memejpg.com/tools/rotate-expand

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="rotate-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="rotate-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{ angle: 45 } // degrees; finite, clockwise positive, negative counterclockwise
```

Non-object input returns `ROTATE-1001`; non-finite angles return an `expected-number` warning and keep the previous angle.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Limits, transparent background, nearest-neighbor interpolation and selected files |
| `getConfig()` / `configure(partial)` | Read or normalize angle; warnings are returned |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Rotate and expand; no files returns `ROTATE-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`sourceWidth`, `sourceHeight`, `width`, `height`, `angle`, `background`, `interpolation`, `mappedPixels`, `backgroundPixels`) |
| `cancel({ jobId })` | Cancel at the next safe boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- Clockwise-positive degrees; negative counterclockwise. Output size is `ceil(abs(W*cos)+abs(H*sin))` by `ceil(abs(W*sin)+abs(H*cos))`, clamped to at least 1×1 and capped at 8192 px edge / 16,777,216 px.
- Nearest-neighbor inverse mapping from output pixel centers; 0°/90°/180°/270° use exact integer copies (alpha preserved); expanded background is transparent `[0,0,0,0]`. Output is sanitized PNG `${base}-rotated.png`.

## Playwright example

```js
await page.setInputFiles('[data-testid="rotate-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgRotateExpand.v1.configure({ angle: 45 }))
const started = await page.evaluate(() => window.memejpgRotateExpand.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgRotateExpand.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].width, job.value.results[0].height)
await page.click('[data-testid="rotate-download"]')
```

## Stable selectors

`rotate-file-input`, `rotate-angle`, `rotate-process`, `rotate-cancel`, `rotate-preview`, `rotate-result`, `rotate-summary`, `rotate-download`, `rotate-error`, `rotate-failures`, `rotate-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `ROTATE-1001` | Invalid API input, image dimensions or pixel buffer |
| `ROTATE-1002` | Browser could not decode/encode PNG |
| `ROTATE-1004` | File exceeds 64 MB / output exceeds 8192 px edge / 16,777,216 px |
| `ROTATE-1006` | No files selected |
| `ROTATE-429` | A job is already running |
| `ROTATE-9001` | Cancelled/unclassified |

## Known limitations

- Transparent expanded background only; no solid/white background option, no interpolation choice, no mirror/flip, crop, resize, deskew or perspective correction.
