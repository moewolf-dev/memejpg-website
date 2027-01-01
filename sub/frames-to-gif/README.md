# Image sequence to GIF (`/tools/frames-to-gif`)

Compose equal-size ordered local images into a real animated GIF89a with explicit frame delay, loop count, transparent frames or an explicit composite background, and per-frame local palettes. Catalog item **#73 序列图合成 GIF** (`frames-to-gif`). Distinct from animation frame extraction/splitting (`animation-frames`) and static collage.

## What it does

- Accepts 2–60 local rasters in picker selection order (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB each; equal dimensions required; ≤2048 px edge / ≤1,000,000 px per frame / ≤8,000,000 total pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `delayMs` integer 10–10000 (default `100`; GIF stores centiseconds, `delayCs=round(delayMs/10)` min 1, reported `delayMs=delayCs×10`), `loop` integer 0–65535 (default `0`, 0=forever, NETSCAPE2.0 extension), `transparent` boolean (default false), `background` `#rrggbb` (default `#ffffff`). Invalid values fail `GIFSEQ-1001`; `configure` keeps prior values with warnings.
- **Transparency/background**: `transparent=true` maps `alpha<128` to a reserved transparent index and keeps `alpha>=128` straight RGB opaque; `transparent=false` composites every frame over the explicit background color and writes opaque frames.
- **Animation/no ghosting**: full-canvas frames in order with disposal method 2 (restore to background) and per-frame local color tables (≤256 colors, independent median-cut quantization); GCE delay and NETSCAPE2.0 loop extension; passing frames over the full logical screen prevents inter-frame residue.
- **Encoder/worker/limits**: own pure-TypeScript GIF89a LZW encoder (clear/EOI, code-size growth, sub-blocks ≤255) plus independent quantizer; re-encoding runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout. Limits frames/edge/pixels/operations(128,000,000)/64 MiB output; output `<first-base>-animation.gif` (`image/gif`).

## Errors

`GIFSEQ-1001` invalid config/dimensions/buffer, `GIFSEQ-1002` decode/encode failure, `GIFSEQ-1004` file/frame/edge/pixel/operation/output limit, `GIFSEQ-1005` frame dimension mismatch, `GIFSEQ-1006` fewer than 2 frames, `GIFSEQ-429` busy, `GIFSEQ-9001` cancelled/worker failure/timeout.

## Upstream reference

Catalogue pin: `mattdesl/gifenc` **MIT** `v1.0.3` / commit `15e2c3e65ed03c977b42fec48de59b05ee9b9f54` (package `gifenc@1.0.3`). Actual concept `quantize(rgba, maxColors)` + `applyPalette(rgba, palette)` + `GIFEncoder().writeFrame({palette, delay, repeat, transparent, transparentIndex, dispose})` + `finish()`. This tool is an independent pure-TypeScript GIF89a/LZW encoder and median-cut quantizer; no gifenc runtime dependency.

## Automation

Page API namespace: `window.memejpgFramesToGif.v1` — see [MCP.md](./MCP.md).
