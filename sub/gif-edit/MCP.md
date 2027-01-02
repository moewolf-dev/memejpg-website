# MCP / Browser Automation API: GIF animation editor

> API version: `1.0` **Namespace:** `window.memejpgGifEdit.v1` **Page:** https://memejpg.com/tools/gif-edit

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one animated GIF authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input: GIF87a/GIF89a animation, ≤32 MiB, 2–100 frames, ≤2048 px edge, ≤1,000,000 px per frame, ≤8,000,000 total frame pixels.
- Output: animated GIF89a ≤64 MiB with the same logical screen dimensions; at least 2 frames required.

## Configuration

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `startFrame` | integer 1–100 | `1` | First frame of the 1-based inclusive range |
| `endFrame` | integer 0–100 | `0` | Last frame; `0` means the last input frame |
| `reverse` | boolean | `false` | Reverse the trimmed frame order before decimation |
| `speed` | number 0.25–4 | `1` | Playback speed multiplier applied to delays |
| `frameStep` | integer 1–10 | `1` | Keep indices `0, step, 2*step, …` after slicing/reverse |
| `loop` | integer 0–65535 | `0` | NETSCAPE2.0 loop count (0 = infinite) |

Invalid `configure` values return warnings (`expected-integer-1-100`, `expected-integer-0-100`, `expected-boolean`, `expected-number-0.25-4`, `expected-integer-1-10`, `expected-integer-0-65535`). Invalid process config returns `GIFEDIT-1001`.

## Semantics

- Input is a real animated GIF with 2–100 frames; global/local palettes, partial frame rectangles, transparency, interlace and disposal 0–3 are composited into full canvas frames.
- Edit order: `startFrame..endFrame` inclusive → optional reverse → `frameStep` decimation. At least 2 frames must remain.
- Delays: `delayCs = clamp(round(originalDelayMs / speed / 10), 1, 65535)`, reported as `frameDelaysMs = delayCs * 10`.
- Output GIF89a: local palettes per full-canvas frame, disposal 2, transparent index 0 when any composited pixel has alpha <128, deterministic median-cut quantization ≤256 entries, NETSCAPE2.0 loop extension.
- Re-encode runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; limits 32 MiB input / 64 MiB output / 100 frames / 2048 px / 1,000,000 px per frame / 8,000,000 total px / 128,000,000 ops; cancellation `GIFEDIT-9001`.
- Output `<base>-edited.gif`; `getJob` result includes `gifEdit` report (`sourceFrames`, `outputFrames`, `frameDelaysMs`, `transparentFrames`, `operations`, `semantics`, …).
- Not frame extraction/splitting and not static sequence composition; re-encoding is lossy through palette quantization.

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="gifedit-file-input"]` |
| Start / end / speed / step / loop | `gifedit-start` / `gifedit-end` / `gifedit-speed` / `gifedit-step` / `gifedit-loop` |
| Reverse checkbox | `gifedit-reverse` |
| Start / cancel | `gifedit-process` / `gifedit-cancel` |
| Result / summary / details / download | `gifedit-result` / `gifedit-summary` / `gifedit-details` / `gifedit-download` |
| Error / automation panel | `gifedit-error` / `gifedit-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="gifedit-file-input"]', './animation.gif')
await page.evaluate(() => window.memejpgGifEdit.v1.configure({ reverse: true, speed: 2, loop: 3 }))
const started = await page.evaluate(() => window.memejpgGifEdit.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgGifEdit.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="gifedit-download"]')
```

## Errors

`GIFEDIT-1001` invalid input/config/range, `GIFEDIT-1002` not GIF/corrupt/single-frame, `GIFEDIT-1004` limits, `GIFEDIT-1006` no files, `GIFEDIT-429` busy, `GIFEDIT-9001` cancelled/unclassified/worker failure.

## Upstream reference

`matt-way/gifuct-js` — `gifuct-js@2.1.2` **MIT**, commit `c497192922d79acc537ec9f4796dfa2d89aaa13a`: `parseGIF + decompressFrames` concept only. `mattdesl/gifenc` — `gifenc@1.0.3` **MIT**, commit `15e2c3e65ed03c977b42fec48de59b05ee9b9f54`: `GIFEncoder + writeFrame + finish` concept only. Independent pure-TypeScript implementation with repo-local parser/quantizer/LZW encoder; no gifuct-js/gifenc runtime dependency.
