# Blurred background canvas (`/tools/blur-background`)

Compose one local raster onto a new canvas with a **sharp, complete, contain-centered foreground** over a **cover-cropped, Gaussian-blurred background** with explicit transparency/background-colour semantics. Catalog item **#35 模糊背景填充画布** (`blur-background`). Distinct from solid-colour/transparent contain padding in the image resizer and from full-canvas `gaussian-blur`.

## What it does

- Accepts one local raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB; source ≤4096 px edge / ≤4,000,000 pixels). No upload, telemetry, CDN, WASM or runtime dependency.
- Config: `width`/`height` integer 1–4096 (defaults `1080`×`1080`), `blurRadius` integer 0–64 (default `16`), `background` explicit `#rrggbb` (default `#ffffff`). Invalid values fail `BLURBG-1001` at process time; `configure` keeps prior values with `warnings`.
- **Background layer**: the source is flattened over the chosen opaque colour for the background layer (`alpha=0` uses the colour and never reads hidden RGB; partial alpha is source-over composited), scaled with `cover = max(outW/srcW, outH/srcH)`, center-cropped to the target canvas with deterministic bilinear sampling, then blurred with a separable Gaussian kernel (`sigma = max(0.5, blurRadius/2)`, radius `blurRadius`, replicate borders).
- **Foreground layer**: the complete sharp source is scaled with `contain = min(outW/srcW, outH/srcH)`, rounded to integer foreground dimensions, centered by `floor` offsets and never cropped or blurred; bilinear sampling uses premultiplied alpha so transparent pixels never bleed hidden RGB.
- **Compositing**: the sharp foreground is composited over the blurred opaque background with straight-alpha source-over; output is opaque RGBA (alpha 255) PNG. Transparency is explicit: foreground alpha reveals the blurred background, while the background layer itself is flattened over the chosen colour — not a plain solid or transparent contain pad.
- **Worker/limits**: decode/scaling/blur/composition and PNG encode run in a restricted cancellable module Worker (terminated on success/error/cancel/timeout); target ≤4096 px edge / ≤4,000,000 pixels; source ≤4096 px / ≤4,000,000 pixels; operations `targetPixels × (2 × (2×blurRadius+1) + 16) + sourcePixels × 2 ≤ 128,000,000`; cancellation `BLURBG-9001`. Output `<base>-blur-background.png`; report includes target/source dimensions, blur radius, colour, foreground rectangle, operations and semantics.

## Errors

`BLURBG-1001` invalid config/dimensions/buffer, `BLURBG-1002` decode/encode failure, `BLURBG-1004` file/source/target/operation limit, `BLURBG-1006` no file, `BLURBG-429` busy, `BLURBG-9001` cancelled/unclassified worker failure.

## Upstream reference

Catalogue pin: `jimp-dev/jimp` `v2.3.0` **MIT**, commit `d0749e04bf9b4ea2f4739105d59b4576f8e2cfbc` (package `jimp@2.3.0`) — concept `image.blur(radius) + image.contain({ w, h, background }) + composite foreground`. This tool is an independent pure-TypeScript implementation with explicit cover/contain geometry, premultiplied sampling, separable Gaussian blur and restricted Worker; no Jimp code or runtime dependency.

## Automation

Page API namespace: `window.memejpgBlurBackground.v1` — see [MCP.md](./MCP.md).
