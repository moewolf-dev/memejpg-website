# MCP / Browser Automation API: Image sequence to GIF

> API version: `1.0` **Namespace:** `window.memejpgFramesToGif.v1` **Page:** https://memejpg.com/tools/frames-to-gif

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only files authorised by the page picker in selection order; no paths, uploads, telemetry or source modification.
- Input rasters: JPEG/PNG/GIF/WebP/AVIF/BMP, 2–60 frames, ≤64 MiB each, equal dimensions, ≤2048 px edge, ≤1,000,000 px/frame, ≤8,000,000 total pixels.
- Output: animated GIF89a ≤64 MiB.

## Configuration

| Field | Range | Default | Notes |
| --- | --- | --- | --- |
| `delayMs` | integer 10–10000 | `100` | Rounded to nearest 10 ms by GIF centiseconds (minimum 10 ms). |
| `loop` | integer 0–65535 | `0` | 0 = forever; NETSCAPE2.0 loop count. |
| `transparent` | boolean | `false` | true: alpha<128 transparent; false: composite over background. |
| `background` | `#rrggbb` | `#ffffff` | Explicit background used when transparent=false. |

`configure` keeps prior values and returns `warnings`; invalid `process` config fails `GIFSEQ-1001`.

## Semantics

- GIF89a with local color table per frame, full-canvas frames in picker order, disposal=2, GCE delay centiseconds, NETSCAPE2.0 loop extension.
- `transparent=true`: reserved transparent index 0, alpha<128 transparent, alpha>=128 straight RGB opaque; `transparent=false`: straight RGBA composited over `background` opaque.
- Per-frame deterministic median-cut palette ≤256; no inter-frame ghosting; not GIF frame extraction/splitting.
- Re-encode runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; limits 60 frames / edge 2048 / pixels 8,000,000 total / ops 128,000,000 / 64 MiB output.
- Result `<first-base>-animation.gif`; `getJob` result includes `gifSeq` report (`width`, `height`, `frames`, `delayMs`, `requestedDelayMs`, `loop`, `transparent`, `background`, `framePaletteEntries`, `totalPixels`, `outputBytes`, `operations`, `semantics`); cancellation/worker failure `GIFSEQ-9001`.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| Multi-file input | `[data-testid="gifseq-file-input"]` |
| Frame order | `gifseq-order` |
| Delay / loop / transparency / background | `gifseq-delay` / `gifseq-loop` / `gifseq-transparent` / `gifseq-background` |
| Start / cancel | `gifseq-process` / `gifseq-cancel` |
| Result / summary / preview / download | `gifseq-result` / `gifseq-summary` / `gifseq-preview` / `gifseq-download` |
| Error / failures / automation panel | `gifseq-error` / `gifseq-failures` / `gifseq-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="gifseq-file-input"]', ['./frame1.png', './frame2.png'])
await page.evaluate(() => window.memejpgFramesToGif.v1.configure({ delayMs: 100, loop: 0, transparent: false, background: '#ffffff' }))
const started = await page.evaluate(() => window.memejpgFramesToGif.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgFramesToGif.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="gifseq-download"]')
```

## Errors

`GIFSEQ-1001` invalid config/dimensions, `GIFSEQ-1002` decode/encode failure, `GIFSEQ-1004` limits, `GIFSEQ-1005` unequal frame dimensions, `GIFSEQ-1006` fewer than 2 frames, `GIFSEQ-429` busy, `GIFSEQ-9001` cancelled/unclassified/worker failure.

## Upstream reference

`mattdesl/gifenc` **MIT** `v1.0.3` / `15e2c3e65ed03c977b42fec48de59b05ee9b9f54` (`gifenc@1.0.3`): `quantize`/`applyPalette`/`GIFEncoder.writeFrame`/`finish` concept only. Independent pure-TypeScript GIF89a/LZW encoder; no gifenc runtime dependency.
