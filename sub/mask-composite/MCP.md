# MCP / Browser Automation API: Three-image Mask Composite

> API version: `1.0` **Namespace:** `window.memejpgMaskComposite.v1` **Page:** https://memejpg.com/tools/mask-composite

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Exactly three files in the picker's selection order: foreground, background, mask. No paths, uploads, telemetry or source modification.
- Input rasters: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB each, ≤4096 px edge, ≤4,000,000 pixels; equal dimensions required.

## Configuration

No options (`configure` accepts only `{}`; non-object input returns `MASKCOMP-1001`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| Three-file input | `[data-testid="maskcomp-file-input"]` |
| Order summary | `maskcomp-order` |
| Start / cancel | `maskcomp-process` / `maskcomp-cancel` |
| Result / summary / preview / download | `maskcomp-result` / `maskcomp-summary` / `maskcomp-preview` / `maskcomp-download` |
| Error / failures / automation panel | `maskcomp-error` / `maskcomp-failures` / `maskcomp-automation-open` |

## Semantics

- `maskValue = maskAlpha === 0 ? 0 : round(round(Rec.709 R,G,B) × maskAlpha / 255)`; `fs = round(foregroundAlpha × maskValue / 255)`; `ba = backgroundAlpha`; `den = fs*255 + ba*(255-fs)`.
- `den === 0` gives `(0,0,0,0)`; otherwise `outC = round((Fc*fs*255 + Bc*ba*(255-fs))/den)` and `outA = round(den/255)`.
- Mask scales foreground alpha only; straight-alpha source-over over the background; output preserves alpha; hidden RGB at alpha=0 never read.
- Result name `<foreground-base>-composite.png`; `getJob` result includes `maskComposite` report (`width`, `height`, `totalPixels`, `operations`, `visibleMaskPixels`, `maskedForegroundPixels`, `transparentOutputPixels`, `semantics`).
- Yields every 16 rows; cancellation `MASKCOMP-9001`; dimension mismatch `MASKCOMP-1005`; wrong/missing count `MASKCOMP-1006`.

## Playwright example

```js
await page.setInputFiles('[data-testid="maskcomp-file-input"]', ['./foreground.png', './background.png', './mask.png'])
const started = await page.evaluate(() => window.memejpgMaskComposite.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgMaskComposite.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="maskcomp-download"]')
```

## Errors

`MASKCOMP-1001` invalid config/dimensions, `MASKCOMP-1002` decode/encode failure, `MASKCOMP-1003` unsupported, `MASKCOMP-1004` limits, `MASKCOMP-1005` size mismatch, `MASKCOMP-1006` wrong/missing file count, `MASKCOMP-429` busy, `MASKCOMP-9001` cancelled/unclassified.

## Upstream reference

`jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc` (`jimp@2.3.0`); actual APIs `image.mask(src)` / `image.mask({ src, x?, y? })` and `image.composite(src, x?, y?, options?)` (default `SRC_OVER`). Catalogue positional `mask(maskImage, 0, 0)` is inaccurate; this tool is an independent pure-TypeScript implementation with a documented rounded Rec.709 grayscale mask rule and no Jimp runtime dependency.
