# MCP / Browser Automation API: PNG palette quantization

> API version: `1.0` **Namespace:** `window.memejpgPngPaletteQuantize.v1` **Page:** https://memejpg.com/tools/png-palette-quantize

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.
- Output: real indexed PNG (color type 3, 8-bit) ≤64 MiB.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `colors` | integer 2–256 | `64` | Maximum palette entries (including reserved transparent entry in binary mode). |
| `transparency` | `keep` / `binary` / `flatten` | `keep` | keep=tRNS alpha; binary=alpha<128 transparent; flatten=white composite. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `QUANT-1001`.

## Semantics

- IHDR colorType=3, bitDepth=8; PLTE length 3×paletteEntries ≤ 3×colors; tRNS emitted when any entry alpha<255.
- Deterministic median-cut quantization, nearest palette mapping, no dithering; report includes `paletteEntries`, `meanAbsError`, `maxAbsError`, `hasTrns`, `transparentPixels`.
- Re-encode runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; limits 4096 px / 4,000,000 px / 64 MiB output / 128,000,000 ops.
- Output `<base>-palette.png`; `getJob` result includes `quant` report; cancellation/worker failure `QUANT-9001`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="quant-file-input"]` |
| Colors / transparency | `quant-colors` / `quant-transparency` |
| Start / cancel | `quant-process` / `quant-cancel` |
| Result / summary / lossy preview / download | `quant-result` / `quant-summary` / `quant-lossy` / `quant-download` |
| Error / automation panel | `quant-error` / `quant-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="quant-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgPngPaletteQuantize.v1.configure({ colors: 64, transparency: 'keep' }))
const started = await page.evaluate(() => window.memejpgPngPaletteQuantize.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgPngPaletteQuantize.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="quant-download"]')
```

## Errors

`QUANT-1001` invalid config/dimensions, `QUANT-1002` decode/encode failure, `QUANT-1004` limits, `QUANT-1006` no files, `QUANT-429` busy, `QUANT-9001` cancelled/unclassified/worker failure.

## Upstream reference

`photopea/UPNG.js` **MIT** commit `5e5af183a3dda1e320b90a1830b3f64bc92010d4` (`upng-js@2.1.0`): `UPNG.encode([rgba.buffer], width, height, colors, 0)` palette quantization concept only. Independent pure-TypeScript median-cut + indexed PNG writer; no UPNG/pako runtime dependency.
