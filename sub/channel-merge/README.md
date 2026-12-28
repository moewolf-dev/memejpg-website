# Channel Merge (`/tools/channel-merge`)

Recombine same-size red, green and blue grayscale source images into one color RGBA PNG, with an optional fourth alpha source.

## What it does

- Accepts exactly 3 files in order **red, green, blue** with the optional alpha checkbox off, or exactly 4 files **red, green, blue, alpha** with the checkbox on (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤ 64 MB / 8192 px / 16,777,216 px each).
- **Grayscale semantics:** each source pixel is converted to a single value using rounded Rec.709 luma `round(0.2126R + 0.7152G + 0.0722B)`; for grayscale inputs R=G=B so the value is copied exactly. Source alpha is ignored for color extraction.
- **Alpha semantics:** without a fourth file output alpha is always 255 (opaque). With a fourth source, its luma byte becomes output alpha; alpha=0/partial/opaque pixels are counted and source alpha of RGB inputs is ignored. The pure core computes all RGB channels even when output alpha is 0; browser Canvas/PNG premultiplied encoding may discard hidden RGB at `alpha=0` and round semi-transparent RGB (visible color/alpha semantics are preserved; no hidden-RGB lossless claim in PNG).
- **Dimensions must match exactly** across all supplied sources; mismatch is rejected with `MERGE-1005` (no crop, pad or resize). Wrong file count for current alpha setting fails `MERGE-1006`. Files >64 MB fail `MERGE-1004`; decode/encode failures `MERGE-1002`; no files `MERGE-1006`.
- Output is a metadata-stripped PNG `${base(first)}-merged.png`; result metadata includes width/height, `channels` (3 or 4), `hasAlpha`, transparent/partial/opaque counts.
- UI shows file order via the description and an `merge-alpha` checkbox; eight languages, versioned API `window.memejpgChannelMerge.v1`; fully local, no upload/login/third-party requests.

## Scope and limits

- This is the reverse direction of B4 `rgb-split` (not counted as a new split tool): it merges sources into one color image and does not split, swap, amplify or extract channels individually. No per-channel input curves, no size auto-resizing and no alpha premultiplication.

## Upstream reference

Catalogue pin: `image-js/image-js` `image-js@1.7.1` (MIT; GitHub tag `v1.7.1` lightweight at commit `21d5baabc4f967f947948329a00983f16cf8a05d`; `LICENSE` MIT, no `NOTICE`; re-checked 2026-12-27). No upstream code copied and no runtime dependency; `core/channel-merge.ts` is an independent implementation.

## Automation

Namespace: `window.memejpgChannelMerge.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit/core/channel-merge.spec.ts
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b15.spec.ts --project=chromium
```
