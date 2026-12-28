# Median Denoise (`/tools/median-denoise`)

Fixed 3×3 (radius 1) median filter to remove salt-and-pepper isolated bright/dark pixels while keeping edges.

## What it does

- One raster (JPEG / PNG / WebP / GIF / AVIF / BMP; file ≤ 64 MB, image edge ≤ 4096 px, pixels ≤ 2,000,000, processing cost `width × height × 9` ≤ 18,000,000 operations; larger inputs fail `MEDIAN-1004`).
- Fixed radius 1 (3×3 mode); no radius selector. Configuration is `{}` read-only.
- **Edge handling:** replicated/clamped borders — out-of-bounds neighbor coordinates reuse the nearest edge pixel, so every pixel gets 9 samples and output dimensions stay unchanged.
- **Median semantics:** alpha output is the median of all 9 clamped alpha samples. RGB outputs are per-channel medians over neighbors with `alpha > 0` only; `alpha = 0` pixels never contribute hidden RGB. If the output alpha is 0, output RGB is cleared to `[0,0,0]`. For an even number of visible RGB samples, the middle two sorted values are averaged and rounded; odd sample counts use the middle value.
- **Alpha behavior:** fully transparent and semi-transparent pixels are handled explicitly; semi-transparent pixels with `alpha > 0` participate visually, while hidden colors under `alpha = 0` never leak. Output is a metadata-stripped transparent PNG `${base}-denoised.png`.
- Processing is asynchronous at row boundaries and cancellable (`MEDIAN-9001`); corrupt inputs fail `MEDIAN-1002`; missing files `MEDIAN-1006`; busy `MEDIAN-429`.
- Eight UI languages, versioned API `window.memejpgMedianDenoise.v1`; fully browser-local, no upload/login/third-party requests.

## Scope and limits

- This is a median filter, not Gaussian/linear blur, unsharp masking, AI beauty smoothing, quality/blur diagnosis, resize or alpha extraction. It removes isolated impulse noise but can smooth fine texture inside a 3×3 neighborhood.

## Upstream reference

Catalogue pin: `image-js/image-js` `image-js@1.7.1` (MIT; GitHub tag `v1.7.1` lightweight at commit `21d5baabc4f967f947948329a00983f16cf8a05d`; `LICENSE` MIT, no `NOTICE`). Used only as semantic reference for `medianFilter(image, { radius })`; no upstream code copied and no runtime dependency; `core/median-denoise.ts` is an independent pure-JS implementation.

## Automation

Namespace: `window.memejpgMedianDenoise.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/median-denoise.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b18.spec.ts --project=chromium
```
