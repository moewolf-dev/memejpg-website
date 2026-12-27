# Over/Under Exposure Detector (`/tools/exposure-detect`)

Mark over-exposed highlight regions and under-exposed shadow regions with explainable Rec.709 luminance thresholds, then export a marked PNG and a JSON statistics report.

## What it does

- One raster (JPEG / PNG / WebP / GIF / AVIF / BMP; ≤ 64 MB, edge ≤ 8192 px, ≤ 16,777,216 pixels).
- Config `low` / `high` thresholds 0–255 (defaults 5 / 250; `low < high` required). Pixel luma uses `round(0.2126R + 0.7152G + 0.0722B)`.
- **Alpha semantics:** `alpha = 0` pixels are ignored (not evaluated for luma; counted as `transparentPixels`); `alpha > 0` pixels are visible (partial alpha included; partial/opaque counts reported). Transparent pixels are copied transparent to the marker PNG.
- Visible pixels with `luma >= high` are marked opaque red `#ff0000`; `luma <= low` are marked opaque blue `#0000ff`; normal visible pixels are copied unchanged (RGBA), so the output is a color-coded marker image, not a black/white threshold.
- Marked PNG `${base}-exposure.png` is metadata-stripped; JSON report includes thresholds, luma/alpha semantics, marker colors, evaluated/transparent/partial/highlight/shadow/normal counts and highlight/shadow ratios (relative to evaluated visible pixels, rounded to 4 decimals).
- Errors: `EXPOSE-1002` decode/encode, `EXPOSE-1004` file/edge/pixel limit, `EXPOSE-1006` no files, `EXPOSE-429` busy, `EXPOSE-9001` unexpected. Eight UI languages, versioned page API / MCP; fully local.

## Scope and limits

- Not a histogram viewer, not binary threshold, not AI aesthetics; thresholds are global luma thresholds and do not correct exposure or recover highlights/shadows.
- No upload/login/third-party requests.

## Upstream reference

Catalogue pin: `image-js/image-js` `image-js@1.7.1` (MIT; GitHub tag `v1.7.1` lightweight tag directly at commit `21d5baabc4f967f947948329a00983f16cf8a05d`; `LICENSE` MIT, no `NOTICE`; re-checked 2026-12-27). No upstream code copied and no runtime dependency; `core/exposure-detect.ts` is an independent luma-threshold implementation.

## Automation

Namespace: `window.memejpgExposureDetect.v1` — see [MCP.md](./MCP.md).

## Development

Shared workbench/decoder/i18n live in [`../image-toolkit/`](../image-toolkit/README.md).

```bash
npx vitest run sub/image-toolkit sub/exposure-detect
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b14.spec.ts --project=chromium
```
