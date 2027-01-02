# MCP / Browser Automation API: Raster to SVG vector trace

> API version: `1.0` **Namespace:** `window.memejpgVectorTrace.v1` **Page:** https://memejpg.com/tools/vector-trace

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one raster authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input: one raster ≤64 MiB, ≤2048 px edge, ≤1,000,000 px; output: self-generated SVG ≤4 MiB (integer coordinates only).

## Configuration

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `colors` | integer 2–32 | `8` | Maximum opaque colour layers (transparency is separate) |
| `simplify` | number 0–8 | `0.5` | Closed-loop perpendicular-distance simplification tolerance in px |
| `minArea` | integer 0–1024 | `1` | Drop loops whose absolute area is below this px² value |

Invalid `configure` values return warnings (`expected-integer-2-32`, `expected-number-0-8`, `expected-integer-0-1024`). Invalid process config returns `TRACE-1001`.

## Semantics

- Alpha <128 is transparent and hidden RGB is never read; opaque pixels quantize to ≤`colors` median-cut layers.
- Each colour layer traces the pixel-cell union along integer lattice boundaries in 4-connectivity into closed loops including outer contours and holes; collinear points are removed then loops simplify by perpendicular distance (minimum 3 points); loops below `minArea` are dropped.
- Each colour becomes one `<path fill="#rrggbb" fill-rule="evenodd" …>`; SVG contains only self-generated integer coordinates and no scripts, external links/hrefs, `<image>`, per-pixel rectangles, edge map or metadata.
- Trace runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; limits 4096 loops / 500,000 edges / 200,000 nodes / 64,000,000 ops / 4 MiB output; cancellation `TRACE-9001`.
- Output `<base>-vector.svg`; `getJob` result includes `trace` report (`colors`, `paletteEntries`, `paths`, `loops`, `rawNodes`, `nodes`, `transparentPixels`, `operations`, `svgBytes`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="vtrace-file-input"]` |
| Colors / simplify / minArea | `vtrace-colors` / `vtrace-simplify` / `vtrace-minarea` |
| Start / cancel | `vtrace-process` / `vtrace-cancel` |
| Result / summary / details / download | `vtrace-result` / `vtrace-summary` / `vtrace-details` / `vtrace-download` |
| Error / automation panel | `vtrace-error` / `vtrace-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="vtrace-file-input"]', './shapes.png')
await page.evaluate(() => window.memejpgVectorTrace.v1.configure({ colors: 4, simplify: 0.5, minArea: 1 }))
const started = await page.evaluate(() => window.memejpgVectorTrace.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgVectorTrace.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="vtrace-download"]')
```

## Errors

`TRACE-1001` invalid config/argument, `TRACE-1002` invalid input/decode/contour, `TRACE-1004` limits, `TRACE-1006` no files, `TRACE-429` busy, `TRACE-9001` cancelled/unclassified/worker failure.

## Upstream reference

`jankovicsandras/imagetracerjs` — `imagetracerjs@1.2.6` **Unlicense**, tag `1.2.6` / commit `f66099fe02592378013d434922bf9b162ed0eb75`: `imagedataToSVG(imageData, options) / imagedataToTracedata + svgstring` concept only. Independent pure-TypeScript contour tracer and safe SVG writer; no imagetracerjs runtime dependency.
