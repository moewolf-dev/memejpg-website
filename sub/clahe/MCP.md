# MCP / Browser Automation API: CLAHE Local Contrast

> API version: `1.0` **Namespace:** `window.memejpgClahe.v1` **Page:** https://memejpg.com/tools/clahe

Browser automation calls the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other tabs or unauthorised files; source files are never modified.
- Inject one raster with `page.setInputFiles('[data-testid="clahe-file-input"]', ['./photo.png'])`.
- Downloads use the browser download event or `[data-testid="clahe-download"]`.
- Every call returns `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throws.

## Configuration

```js
{
  clipLimit: 2, // finite number in [1, 10], default 2
  tiles: 8,     // integer in [2, 16], default 8 (square tile grid)
}
```

Non-object input returns `CLAHE-1001`; invalid values return warnings (`expected-1-10`, `expected-integer-2-16`) and keep the previous/default value.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input/output formats, limits, `clip:[1,10]`, `tiles:[2,16]`, `defaults`, alpha/semantics, `maxOperations`, selected files |
| `getConfig()` / `configure(partial)` | Read/update clipLimit and tiles; returns normalized config and warnings |
| `listFiles()` | Authorized file summaries (no paths) |
| `process({ config? })` | Apply tiled CLAHE to the selected raster and export grayscale PNG; no files returns `CLAHE-1006` |
| `getJob({ jobId })` | Status, failures and result metadata (`width`, `height`, `bytes`, `clipLimit`, `tiles`, `tileWidth`, `tileHeight`, `operations`) |
| `cancel({ jobId })` | Cancel at the next tile/row-yield boundary |
| `getLastError()` / `schema()` | Last stable error or machine-readable contract |

## Semantics

- One raster (JPEG/PNG/WebP/GIF/AVIF/BMP; ≤64 MB, ≤8192 px edge, ≤4,000,000 pixels, ≤32,000,000 operations); larger fails `CLAHE-1004`.
- Luma rounded Rec.709: `round(0.2126R + 0.7152G + 0.0722B)`; output RGB `[v,v,v]`; alpha preserved for visible pixels; `alpha=0` outputs `[0,0,0,0]`, hidden RGB never read and excluded from statistics.
- `tileW=ceil(W/tiles)`, `tileH=ceil(H/tiles)`, row-major tiles; out-of-image tile positions use reflect-101 `p=2(n-1)`, `m=g mod p`, `m<n?m:p-m` (`n=1` -> 0).
- Per-tile 256-bin histogram over visible samples (`N`); empty (`N=0`) or single-luma tile -> identity LUT; otherwise `cap=max(1,floor(clipLimit*N/256))`, clip each bin to `cap`, `batch=floor(excess/256)`, `residual=excess-256*batch`, add `batch` to all bins, then `step=max(floor(256/residual),1)` add `1` at bins `0, step, 2*step, ...` exactly `residual` times.
- CDF `LUT[i]=round(sum(hist[0..i])*255/N)`. Bilinear tile-center sampling: `fx=(x+0.5)/tileW-0.5`, `gx=floor(fx)`, `wx=fx-gx`, `x0=clamp(gx,0,tiles-1)`, `x1=clamp(gx+1,0,tiles-1)`; same for y; `round((t0(1-wx)+t1*wx)(1-wy)+(b0(1-wx)+b1*wx)wy)`.
- Row/tile yields and `CLAHE-9001` cancellation; metadata-stripped transparent grayscale PNG `${baseName}-clahe.png`. Distinct from #42 global equalization, display histogram and color-tone sliders.

## Playwright example

```js
await page.setInputFiles('[data-testid="clahe-file-input"]', ['./photo.png'])
await page.evaluate(() => window.memejpgClahe.v1.configure({ clipLimit: 2, tiles: 4 }))
const started = await page.evaluate(() => window.memejpgClahe.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgClahe.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
console.log(job.value.results[0].clipLimit, job.value.results[0].tiles)
await page.click('[data-testid="clahe-download"]')
```

## Stable selectors

`clahe-file-input`, `clahe-clip-limit`, `clahe-tiles`, `clahe-process`, `clahe-cancel`, `clahe-preview`, `clahe-result`, `clahe-summary`, `clahe-download`, `clahe-error`, `clahe-failures`, `clahe-automation-open`.

## Errors

| Code | Meaning |
| --- | --- |
| `CLAHE-1001` | Invalid API input/config or pixel buffer |
| `CLAHE-1002` | Browser could not decode/encode PNG |
| `CLAHE-1004` | File exceeds 64 MB or input exceeds 8192 px edge / 4,000,000 pixels / 32,000,000 operations |
| `CLAHE-1006` | Missing files / wrong file count |
| `CLAHE-429` | A job is already running |
| `CLAHE-9001` | Cancelled/unclassified |

## Known limitations

- Single local-contrast algorithm only (no tile interpolation alternatives, global mode, color-channel CLAHE or adjustable padding); clipLimit 1–10, square tile grid 2–16, one input raster only. Semi-transparent pixels use unweighted RGB luma and keep their original alpha.
