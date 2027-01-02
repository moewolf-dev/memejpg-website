# GIF animation editor (`/tools/gif-edit`)

Edit a **real animated GIF** timeline locally: trim, reverse, change speed, decimate frames and set loop count, then export a new animated GIF. Catalog item **#74 GIF 动画编辑（调速/倒放/循环/截取/降帧）** (`gif-edit`). Distinct from `animation-frames` (frame extraction) and `frames-to-gif` (static image sequence composition).

## What it does

- Accepts one GIF87a/GIF89a animation (≤32 MiB; 2–100 frames; ≤2048 px edge; ≤1,000,000 px per frame; ≤8,000,000 total frame pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- **Full frame compositing**: parses global/local colour tables, partial frame rectangles, transparency, interlacing and disposal methods 0–3 into complete canvas RGBA frames before editing.
- **Deterministic edit order**: 1-based inclusive range `startFrame..endFrame` (`endFrame=0` means the last frame) → optional `reverse` → `frameStep` decimation keeping indices `0, step, 2*step, …`. At least 2 output frames are required.
- **Speed**: each frame delay becomes `delayCs = clamp(round(originalDelayMs / speed / 10), 1, 65535)` (reported delay is `delayCs * 10` ms). `speed` is 0.25–4 (default 1).
- **Loop**: `loop` 0–65535 (default 0 = infinite) written as a NETSCAPE2.0 extension.
- **Output**: new GIF89a with full-canvas frames, local palettes (≤256 entries via the deterministic independent median-cut quantizer), disposal method 2, transparent index 0 whenever any composited pixel has alpha <128 (otherwise opaque), pure-TypeScript LZW encoder with clear/EOI and sub-blocks ≤255. No metadata, scripts, links or dependencies.
- **Limits**: input 32 MiB / output 64 MiB / 100 frames / 2048 px edge / 1,000,000 px per frame / 8,000,000 total pixels / 128,000,000 operations. Parse, composite, quantize and re-encode run in a restricted cancellable module Worker terminated on success/error/cancel/timeout; cancellation `GIFEDIT-9001`.
- Output `<base>-edited.gif`; report includes source/output frame counts, range, reverse, speed, step, loop, output frame delays, transparent frame count, pixels, operations and semantics.

## Errors

`GIFEDIT-1001` invalid input/config or out-of-range frame selection, `GIFEDIT-1002` not a GIF / corrupt / single-frame input, `GIFEDIT-1004` file/frame/edge/pixel/operation/output limit, `GIFEDIT-1006` no file, `GIFEDIT-429` busy, `GIFEDIT-9001` cancelled/unclassified worker failure.

## Upstream reference

Catalogue pins: `matt-way/gifuct-js` — `gifuct-js@2.1.2` **MIT**, commit `c497192922d79acc537ec9f4796dfa2d89aaa13a` (`parseGIF + decompressFrames`); `mattdesl/gifenc` — `gifenc@1.0.3` **MIT**, tag `v1.0.3` / commit `15e2c3e65ed03c977b42fec48de59b05ee9b9f54` (`GIFEncoder + writeFrame + finish`). This tool is an independent pure-TypeScript implementation using the repo's own GIF parser, median-cut quantizer and GIF89a/LZW encoder; it imports no gifuct-js/gifenc code and ships no dependency/WASM. Re-encoding quantizes palettes per composited frame as documented.

## Automation

Page API namespace: `window.memejpgGifEdit.v1` — see [MCP.md](./MCP.md).
