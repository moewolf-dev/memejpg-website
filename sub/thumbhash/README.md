# ThumbHash placeholder generator (`/tools/thumbhash`)

Generate an **official-compatible ThumbHash** (with alpha support) from a local image, decode it to a placeholder preview and download Base64, JSON and preview PNG outputs. Catalog item **#81 生成 ThumbHash 占位符** (`thumbhash`). Not BlurHash under another name.

## What it does

- Accepts one raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; ≤4096 px edge; ≤4,000,000 px). Straight-alpha RGBA is area-averaged with premultiplied-alpha weights down to **≤100 px on the longest edge** (never upscaled); hidden RGB at alpha=0 is ignored.
- **Encodes** the official ThumbHash algorithm math independently in pure TypeScript: alpha-weighted average colour, alpha flag when average alpha <1, LPQA conversion composited over the average, limited luma grid (7 non-alpha / 5 alpha, minimum 3), 3×3 triangular P/Q, 5×5 triangular A only with alpha, DCT coefficients into the 5/6-byte header plus 4-bit packed AC nibbles (5–35 bytes, typically ≤25).
- **Decodes** the generated hash to the official 32px-long-edge placeholder RGBA preview with P/Q saturation boost, and reports average RGBA and approximate aspect ratio.
- **Downloads**: preview PNG (`<base>-thumbhash.png`, sanitized/self-encoded RGBA PNG), Base64 text (`<base>-thumbhash.txt`), JSON report (`<base>-thumbhash.json`). No upload, telemetry, CDN, WASM or runtime dependency.
- **Verification**: unit tests compare exact bytes/Base64/preview averages and pixels against official `evanw/thumbhash@0.1.1` vectors for opaque, gradient, alpha, landscape and portrait inputs.
- **Limits & worker**: input 64 MiB / 4096 px edge / 4,000,000 px / 128,000,000 operations. Decode runs on the main thread via the shared image decoder; resize, encode, decode-preview and PNG encoding run in a restricted cancellable module Worker terminated on success/error/cancel/timeout; cancellation `THASH-9001`.

## Errors

`THASH-1001` invalid argument/type, `THASH-1002` invalid image/Base64/ThumbHash bytes/length, `THASH-1004` file/size/pixel/operation limit, `THASH-1006` no file, `THASH-429` busy, `THASH-9001` cancelled/unclassified worker failure.

## Upstream reference

Catalogue pin: `evanw/thumbhash` — `thumbhash@0.1.1` **MIT**, commit `d2e50a74ac26d1e2539c8b6160ea8828b5307de3`; entry concept `rgbaToThumbHash(w, h, rgba) + thumbHashToDataURL(hash)`. This is an independent pure-TypeScript implementation of the documented binary format and DCT math, with additional strict Base64/length validation and alpha-aware area downsampling; it imports no thumbhash package code and ships no dependency.

## Automation

Page API namespace: `window.memejpgThumbhash.v1` — see [MCP.md](./MCP.md).
