# MCP / Browser Automation API: SVG to transparent PNG

> API version: `1.0` **Namespace:** `window.memejpgSvgRasterize.v1` **Page:** https://memejpg.com/tools/svg-rasterize

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one SVG authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input: strict static SVG subset ≤2 MiB; output: metadata-free RGBA PNG ≤20 MiB, ≤4096 px edge, ≤8,000,000 pixels.

## Configuration

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `width` | integer 1–4096 | `512` | Base raster width in px before scale |
| `scale` | number 0.1–8 | `1` | Multiplier; output width = `round(width×scale)` |
| `background` | `transparent` or `#rgb`/`#rrggbb` | `transparent` | Transparent canvas or opaque solid background |

Invalid `configure` values return warnings (`expected-integer-1-4096`, `expected-number-0.1-8`, `expected-transparent-or-hex`). Invalid process config returns `SVGRASTER-1001`.

## Semantics

- Accepted elements: `svg/g/path/rect/circle/ellipse/line/polyline/polygon`; `title`/`desc`/`metadata` and comments are ignored. Scripts, event handlers, links, CSS, images, animation, DTD/entities, unknown namespaces, `transform` and unsupported attributes are rejected (`SVGRASTER-1003`).
- viewBox aspect ratio is preserved; fills support `nonzero`/`evenodd` holes; strokes, fill/stroke/group opacity and `#rgb/#rrggbb`/basic colours are supported.
- Parsed geometry is never inserted into the DOM; 4×4 supersampled coverage is composited straight-alpha source-over and encoded as real RGBA PNG with no metadata (`encodeRgbaPng`). Transparent pixels are `rgba(0,0,0,0)`.
- Limits: 2 MiB input / 4096 px edge / 8,000,000 output pixels / 200,000,000 sample operations / 5000 nodes / 100,000 path commands / 500,000 coordinates (`SVGRASTER-1004`).
- Runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; cancellation `SVGRASTER-9001`.
- Output `<base>-raster.png`; `getJob` result includes `svgRaster` report (`width`, `height`, `viewBoxWidth`, `viewBoxHeight`, `scale`, `background`, `shapes`, `nodes`, `paths`, `transparentPixels`, `partialPixels`, `opaquePixels`, `operations`, `outputBytes`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="svgraster-file-input"]` |
| Width / scale / background | `svgraster-width` / `svgraster-scale` / `svgraster-background` |
| Start / cancel | `svgraster-process` / `svgraster-cancel` |
| Result / summary / details / download | `svgraster-result` / `svgraster-summary` / `svgraster-details` / `svgraster-download` |
| Error / automation panel | `svgraster-error` / `svgraster-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="svgraster-file-input"]', './diagram.svg')
await page.evaluate(() => window.memejpgSvgRasterize.v1.configure({ width: 512, scale: 2, background: 'transparent' }))
const started = await page.evaluate(() => window.memejpgSvgRasterize.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgSvgRasterize.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="svgraster-download"]')
```

## Errors

`SVGRASTER-1001` config, `SVGRASTER-1002` render failure, `SVGRASTER-1003` invalid/unsupported SVG, `SVGRASTER-1004` limits, `SVGRASTER-1006` no file, `SVGRASTER-429` busy, `SVGRASTER-9001` cancelled/worker failure.

## Upstream reference

`yisibl/resvg-js` — `@resvg/resvg-wasm@2.6.2` **MPL-2.0**, tag `v2.6.2` / commit `9ca058462ac529120c8cc84ddcd6fef644cc5406` (`new Resvg(svgText, { fitTo: { mode: "width", value: width }, background }).render().asPng()` concept); embedded `linebender/resvg` **Apache-2.0** `v0.51.0` / commit `b923c756ac3fbbbac9d456a1485bdd8158438b7f`. Independent strict-subset parser/rasterizer; no resvg runtime dependency or WASM.
