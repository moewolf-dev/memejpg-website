# Apply Grayscale Image as Alpha Mask (`/tools/alpha-mask`)

Apply a same-size grayscale image as the transparency mask of a base image and download a real transparent PNG.

## What it does

- Choose **two** rasters in order: **base image first, grayscale mask second** (JPEG / PNG / WebP / GIF / AVIF / BMP; each ≤ 64 MB, ≤ 8192 px edge, ≤ 16,777,216 pixels; total decoded inputs ≤ 2 images / ~33.5 MP).
- Mask must match the base dimensions exactly; mismatch fails `ALPHAMASK-1005` (never silently resizes/pads/crops).
- Deterministic grayscale/alpha math:
  - mask luma `L = Math.round(0.2126*R + 0.7152*G + 0.0722*B)` (opaque grayscale R=G=B gives that exact value);
  - mask alpha `A_m`: `A_m = 0` gives effective mask `0` regardless of hidden RGB; otherwise effective mask `M = Math.round(L * A_m / 255)`;
  - output alpha `A_out = Math.round(baseAlpha * M / 255)`; source `alpha=0` is never resurrected;
  - output pixels with `A_out = 0` are cleared to transparent black `[0,0,0,0]` (hidden RGB zeroed); visible/semi-transparent output copies source RGB bytes (browser PNG premultiplication may round semi-transparent RGB; no hidden-RGB lossless claim for non-zero alpha).
- Output is metadata-stripped transparent PNG `${baseName}-alpha-mask.png`; preview and download are local.
- Errors: `ALPHAMASK-1001` invalid API config/pixels, `ALPHAMASK-1002` decode/encode, `ALPHAMASK-1004` file/edge/pixel limit, `ALPHAMASK-1005` size mismatch, `ALPHAMASK-1006` missing/wrong file count, `ALPHAMASK-429` busy, `ALPHAMASK-9001` cancelled.
- Row-yield cancellation and cleanup use the shared batch workbench; eight UI languages and versioned API `window.memejpgAlphaMask.v1`. Fully browser-local, no upload/third-party/CDN/paid service.

## Scope and limits

- This tool consumes a base image + supplied grayscale mask under this site's independent grayscale luma × mask alpha × base alpha rules. It is not `alpha-extract` (#61, which creates a grayscale mask), not `mask-coverage` (#93 statistics), not `chroma-key` (#63 color keying), and does not generate or consume a three-image background composite (#68).

## Upstream reference

Catalogue pin: `image-js/image-js` `image-js@1.7.1` (MIT; GitHub tag `v1.7.1` lightweight at commit `21d5baabc4f967f947948329a00983f16cf8a05d`; `LICENSE` MIT, no `NOTICE`). Pinned `src/operations/convertColor.ts` defines `copyAlpha(source, dest)` as a channel operation only: it copies the source alpha channel into the destination alpha channel (after size/alpha checks) and does not perform grayscale luma or alpha multiplication. It is only a channel-operation reference, not equivalent to this tool; the rounded Rec.709 mask luma × mask alpha × base alpha formula is this site's independent definition. No upstream code copied and no runtime dependency; `core/alpha-mask.ts` is an independent pure-JS implementation.

## Automation

Namespace: `window.memejpgAlphaMask.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/alpha-mask.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b19.spec.ts --project=chromium
```
