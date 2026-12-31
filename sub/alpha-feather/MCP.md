# MCP / Browser Automation API: Alpha edge feather

> API version: `1.0` **Namespace:** `window.memejpgAlphaFeather.v1` **Page:** https://memejpg.com/tools/alpha-feather

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `radius` | integer 1–16 | `4` | Gaussian radius; kernel `2r+1`, `sigma = r/2`, replicate border. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `FEATHER-1001`.

## Semantics

- Only alpha is smoothed: separable normalized Gaussian, horizontal then vertical, replicate-border clamping, output alpha rounded/clamped 0..255.
- Original `alpha>0` pixels keep RGB unchanged; newly visible `alpha=0→positive` pixels take nearest original visible RGB via deterministic Chebyshev 8-neighbor BFS; hidden RGB never read; output `alpha=0` clears RGB.
- Not an ordinary RGB blur. Complexity `width×height×(2(2r+1)+4) ≤128,000,000`; yields and cancellation `FEATHER-9001`.
- Output sanitized PNG `<base>-feathered.png`; `getJob` result includes `feather` report (`width`, `height`, `radius`, `sigma`, `sourceVisiblePixels`, `newlyVisiblePixels`, `clearedTransparentPixels`, `alphaChangedPixels`, `operations`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="feather-file-input"]` |
| Radius | `feather-radius` |
| Start / cancel | `feather-process` / `feather-cancel` |
| Result / summary / preview / download | `feather-result` / `feather-summary` / `feather-preview` / `feather-download` |
| Error / automation panel | `feather-error` / `feather-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="feather-file-input"]', './transparent.png')
await page.evaluate(() => window.memejpgAlphaFeather.v1.configure({ radius: 4 }))
const started = await page.evaluate(() => window.memejpgAlphaFeather.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgAlphaFeather.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="feather-download"]')
```

## Errors

`FEATHER-1001` invalid config/dimensions, `FEATHER-1002` decode/encode failure, `FEATHER-1004` limits, `FEATHER-1006` no files, `FEATHER-429` busy, `FEATHER-9001` cancelled/unclassified.

## Upstream reference

`TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / `d6c1aa6ee58eba06a43514abe440aa3e736434ab` (`@techstark/opencv-js@5.0.0-release.1`; OpenCV `5.1.0` / `e4f78fbcf1a773fbed69e14500e8b734963eb585`): `cv.GaussianBlur(alpha, alpha, { sigmaX: radius, sigmaY: radius })` concept only. Independent pure-TypeScript implementation with explicit color propagation and no OpenCV/WASM dependency.
