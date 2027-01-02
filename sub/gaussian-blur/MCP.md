# MCP / Browser Automation API: Gaussian blur

> API version: `1.0` **Namespace:** `window.memejpgGaussianBlur.v1` **Page:** https://memejpg.com/tools/gaussian-blur

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.
- Output: RGBA PNG (same dimensions) with sanitized alpha.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `sigma` | number 0.1–16 | `2` | Gaussian standard deviation; kernel weights `exp(-k²/(2σ²))` normalized. |
| `radius` | integer 1–32 | `6` | Kernel offsets `-radius..radius` (length `2×radius+1`). |
| `boundary` | `clamp` / `reflect` / `wrap` | `clamp` | clamp=replicate edge; reflect=reflect-101 mirror; wrap=periodic. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `GAUSS-1001`.

## Semantics

- Full-canvas separable Gaussian blur: horizontal then vertical pass with normalized symmetric kernel; not directional motion blur, sharpening or median denoise.
- Premultiplied RGBA convolution; `alpha=0` hidden RGB never read; output un-premultiplied and rounded; output alpha 0 clears RGB to zero.
- Re-encode runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; 4096 px / 4,000,000 px / 128,000,000 ops; cancellation `GAUSS-9001`.
- Output `<base>-gaussian-blur.png`; `getJob` result includes `gaussian` report (`width`, `height`, `sigma`, `radius`, `boundary`, `kernelLength`, `totalPixels`, `operations`, `premultipliedAlpha`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="gauss-file-input"]` |
| Sigma / radius / boundary | `gauss-sigma` / `gauss-radius` / `gauss-boundary` |
| Start / cancel | `gauss-process` / `gauss-cancel` |
| Result / summary / preview / download | `gauss-result` / `gauss-summary` / `gauss-preview` / `gauss-download` |
| Error / automation panel | `gauss-error` / `gauss-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="gauss-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgGaussianBlur.v1.configure({ sigma: 2, radius: 6, boundary: 'clamp' }))
const started = await page.evaluate(() => window.memejpgGaussianBlur.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgGaussianBlur.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="gauss-download"]')
```

## Errors

`GAUSS-1001` invalid config/dimensions, `GAUSS-1002` decode/encode failure, `GAUSS-1004` limits, `GAUSS-1006` no files, `GAUSS-429` busy, `GAUSS-9001` cancelled/unclassified/worker failure.

## Upstream reference

`image-js/image-js` `v1.7.1` **MIT**, commit `21d5baabc4f967f947948329a00983f16cf8a05d` (`image-js@1.7.1`): `gaussianBlur(image, { sigma, size })` concept only. Independent pure-TypeScript implementation; no image-js runtime dependency.
