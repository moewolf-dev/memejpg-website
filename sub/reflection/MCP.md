# MCP / Browser Automation API: Image reflection effect

> API version: `1.0` **Namespace:** `window.memejpgReflection.v1` **Page:** https://memejpg.com/tools/reflection

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one file authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input raster: JPEG/PNG/GIF/WebP/AVIF/BMP, ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels.
- Output: sanitized PNG, ≤4096 px edge, ≤4,000,000 pixels.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `gap` | integer 0–1024 | `16` | Transparent gap below the original, in px. |
| `heightPercent` | integer 1–100 | `50` | Reflection height as a percentage of source height. |
| `opacity` | integer 0–100 | `50` | Reflection start opacity percentage; fades linearly to 0. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `REFLECT-1001`.

## Semantics

- `reflectionHeight = max(1, round(sourceHeight × heightPercent / 100))`; output height = `sourceHeight + gap + reflectionHeight`; width unchanged.
- Original rows `[0, sourceHeight)` are copied byte-for-byte; gap rows are transparent `(0,0,0,0)`.
- Reflection row `k` maps source row `sourceHeight−1−k`; `fade=(reflectionHeight−1−k)/(reflectionHeight−1)` (or 1 for one row); `alpha=round(sourceAlpha×opacity/100×fade)`; bottom row alpha 0; hidden RGB at alpha=0 never read.
- Result name `<base>-reflection.png`; `getJob` result includes `reflection` report (`sourceWidth`, `sourceHeight`, `width`, `height`, `gap`, `reflectionHeight`, `opacity`, `totalPixels`, `operations`, `semantics`).
- Yields every 32 rows; cancellation `REFLECT-9001`; output/source limits `REFLECT-1004`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="reflect-file-input"]` |
| Gap / height / opacity | `reflect-gap` / `reflect-height` / `reflect-opacity` |
| Start / cancel | `reflect-process` / `reflect-cancel` |
| Result / summary / preview / download | `reflect-result` / `reflect-summary` / `reflect-preview` / `reflect-download` |
| Error / automation panel | `reflect-error` / `reflect-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="reflect-file-input"]', './photo.png')
await page.evaluate(() => window.memejpgReflection.v1.configure({ gap: 16, heightPercent: 50, opacity: 50 }))
const started = await page.evaluate(() => window.memejpgReflection.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgReflection.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="reflect-download"]')
```

## Errors

`REFLECT-1001` invalid config/dimensions, `REFLECT-1002` decode/encode failure, `REFLECT-1004` limits, `REFLECT-1006` no files, `REFLECT-429` busy, `REFLECT-9001` cancelled/unclassified.

## Upstream reference

`jimp-dev/jimp` **MIT** `v2.3.0` / `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc` (`jimp@2.3.0`): actual `image.flip({ vertical: true })`, `image.fade(f)` / `image.opacity(1−f)` and `image.composite(src, x?, y?, options?)`. This tool is an independent pure-TypeScript reflected-canvas implementation with per-row fade and no Jimp runtime dependency.
