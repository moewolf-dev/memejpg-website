# Levels and histogram (`/tools/levels`)

Apply manual 8-bit input/output levels plus gamma to RGB channels on a real input histogram and export a sanitized PNG. This is a manual levels mapping tool, not histogram display, auto-levels or histogram equalization.

## What it does

- Catalog item **#46 色阶直方图与截断** (`levels`); distinct from `histogram-view` (statistics only), `histogram-equalize` (automatic CDF remap), `threshold` and the Color Tone editor.
- Accepts one raster (JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB, ≤4096 px edge, ≤4,000,000 pixels, ≤16,000,000 channel operations) and decodes locally.
- **Real input histogram**: before processing, the decoded input is scanned in full (no sampling) over non-transparent pixels for 256-bin R, G, B and rounded Rec.709 luminance; the UI draws these four series in an SVG. The histogram is observation only and never changes the configured levels.
- **Manual configuration** (all five fields explicit):
  - `inputMin` / `inputMax`: integers 0–255 with `inputMin < inputMax` (defaults `0` / `255`).
  - `gamma`: finite number 0.1–10 (default `1`).
  - `outputMin` / `outputMax`: integers 0–255 with `outputMin ≤ outputMax` (defaults `0` / `255`; equal endpoints intentionally collapse every value to one constant).
  - Illegal ranges (`inputMin ≥ inputMax`, `outputMin > outputMax`), non-integers, out-of-range endpoints and invalid gamma are rejected during processing with `LEVELS-1001`; the page API patch normalizer keeps the previous value and returns `warnings` instead.
- **Exact mapping** for each channel value `v ∈ 0..255`:
  1. `clamped = clamp(v, inputMin, inputMax)` (values below the input black point clip to `outputMin`; values above the input white point clip to `outputMax`).
  2. `ratio = (clamped − inputMin) / (inputMax − inputMin)`.
  3. `normalized = ratio ^ (1 / gamma)`.
  4. `out = clamp(Math.round(outputMin + normalized × (outputMax − outputMin)), 0, 255)` using round-to-nearest on the non-negative result. The same 256-entry lookup table is applied independently to R, G and B.
- **Alpha / hidden RGB**: alpha is copied unchanged byte-for-byte (partial alpha preserved; RGB is unassociated and not premultiplied); fully transparent pixels (`alpha=0`) output `(0,0,0,0)`, clearing hidden RGB. Output is a sanitized PNG named `<base>-levels.png` (metadata stripped).
- Deterministic, yields every 16 rows (cancellable `LEVELS-9001`), source untouched, no upload/telemetry/CDN/script execution.

## Errors

`LEVELS-1001` invalid dimensions/config/pixels or illegal ranges/extremes, `LEVELS-1002` decode/PNG encode failure, `LEVELS-1004` file/dimension/pixel/operation limit, `LEVELS-1006` no files, `LEVELS-429` busy, `LEVELS-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `image-js/image-js` **MIT** `v1.7.1` / commit `21d5baabc4f967f947948329a00983f16cf8a05d`, package `image-js@1.7.1`; [`src/filters/level.ts`](https://github.com/image-js/image-js/blob/21d5baabc4f967f947948329a00983f16cf8a05d/src/filters/level.ts) `level(image, { inputMin, inputMax, outputMin, outputMax, gamma })` used only as formula-semantics reference (`ratio ** (1 / gamma)`). Independent explicit-8-bit implementation in `core/levels.ts`: unlike upstream defaults that derive input bounds from `image.minMax()`, this tool always uses explicit manual defaults `0..255`, never auto-levels, and documents its own `Math.round` quantization and alpha/transparent rules. No image-js code or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgLevels.v1` — see [MCP.md](./MCP.md).
