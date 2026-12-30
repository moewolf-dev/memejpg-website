# Template match (`/tools/template-match`)

Find the best same-scale normalized cross-correlation location of a smaller template inside one larger local image. Download a marked PNG plus a deterministic JSON report. This is a local numeric correlation aid, not AI object recognition.

## What it does

- Catalog item **#91 图片模板匹配** (`template-match`); distinct from `image-diff`, `blurhash`, `image-size-report` and any AI/object detector. It does not claim to recognize objects, scale, rotate or tolerate perspective.
- Accepts exactly two rasters in order: **search image first, template second** (both JPEG/PNG/GIF/WebP/AVIF/BMP; ≤64 MiB each). Limits: image ≤4096 px edge / ≤4,000,000 px, template ≤4096 px edge / ≤1,000,000 px, template width/height ≤ image width/height, ≤1,000,000 windows, worst-case `imagePixels + templatePixels + windows × templatePixels ≤ 100,000,000` operations. Exceeding limits fails early (`MATCH-1004`; template larger than image is `MATCH-1009`) before scanning.
- **Same-scale grayscale normalized cross-correlation (NCC)**:
  - Luma for each pixel is `round(0.2126R + 0.7152G + 0.0722B)` (rounded Rec.709).
  - **Alpha rule**: template pixels with `alpha = 0` do not participate; for each window, an image pixel whose `alpha = 0` is omitted from the valid-pair set. All remaining pairs (`template alpha > 0` and `image alpha > 0`) have equal weight; unassociated RGB is used; the source alpha value itself does not weight the score. Output `alpha = 0` pixels clear hidden RGB.
  - For window top-left `(x, y)`, the valid pairs `P` are the active template pixels whose placed image pixel has `alpha > 0`. With `n = |P|`, `score = cov(T,I) / sqrt(var(T) × var(I))` where `cov = Σ(T−meanT)(I−meanI)` and `var` are the corresponding sums over `P`; the score is clamped to `[-1, 1]` and is a full-precision number.
  - **Constant/zero-variance and empty boundaries**: a template with fewer than 2 active (`alpha > 0`) pixels returns `reason: "empty-template"`; a template whose active lumas are all equal returns `reason: "constant-template"` (no windows evaluated). A window with `n < 2` or zero luma variance in template or image is degenerate, is not rankable and is not selected. If every evaluated window is degenerate, result is `matched: false`, `reason: "no-valid-window"`, `best: null`, `box: null`. Constant images never divide by zero.
  - **Coordinates / box**: `(x, y)` is the integer top-left of the template window in the search image (origin top-left, x right, y down); `box` is `{x, y, width: templateWidth, height: templateHeight}`. `best` always reports the highest valid window (even when below threshold) with `score` and `validPairs`.
  - **Tie handling**: windows are scanned top-to-bottom then left-to-right; only a strictly greater score replaces the best, so exact score ties keep the earliest window (`y` smallest, then `x` smallest).
  - `threshold` is a finite 0–1 number (default `0.8`). `matched` is true only when the best score is ≥ threshold; below threshold reports `reason: "below-threshold"` and `box: null` while keeping `best` in JSON. If `matched`, the marked PNG draws an opaque `#ff0000` red border **inside** the box, thickness 2 px (box edges inward; inner pixels untouched); non-border pixels preserve visible input pixels and clear hidden transparent RGB. If not matched, the marked PNG still carries the sanitized image with no box.
- **Processing**: iteration-counted chunks yield to the event loop (`yieldEvery` every 65,536 attempted template pixels during preprocessing and every 1,000,000 attempted pairs during NCC scanning, including transparent skips; single-window and degenerate-window scans still yield; cancellation is checked before and after every yield with `MATCH-9001`), avoiding long blocking tasks and leaving source files untouched. Exports `<imageBase>-template-match.png` (marked) and `<imageBase>-template-match.json` (stable structured report with image/template names and dimensions, method, luma/alpha/zero-variance/tie rules, limits, counts, `matched`, `reason`, `best`, `box`, marker and notice). No upload/telemetry/CDN/script execution.

## Report JSON fields

`tool`, `version`, `method`, `image {name,width,height}`, `template {name,width,height}`, `config {threshold}`, `luma`, `alphaRule`, `zeroVarianceRule`, `tieBreakRule`, `limits {maxEdge,maxImagePixels,maxTemplatePixels,maxWindows,maxOperations}`, `windowsTotal`, `evaluatedWindows`, `validWindows`, `degenerateWindows`, `matched`, `reason`, `best {x,y,width,height,score,validPairs} | null`, `box {x,y,width,height} | null`, `marker {color,thickness}`, `notice`.

## Errors

`MATCH-1001` invalid config/dimensions/pixels, `MATCH-1002` decode/PNG encode failure, `MATCH-1004` file/dimension/pixel/window/operation limit, `MATCH-1006` need exactly image then template, `MATCH-1009` template does not fit inside image, `MATCH-429` busy, `MATCH-9001` cancelled/unclassified.

## Upstream reference

Catalogue pin: `TechStark/opencv-js` **Apache-2.0** `v5.0.0-release.1` / commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`, package `@techstark/opencv-js@5.0.0-release.1`; catalogue entry `cv.matchTemplate(..., TM_CCOEFF_NORMED) + cv.minMaxLoc` used only as algorithm-semantics reference. This tool is an independent pure-TypeScript same-scale grayscale NCC implementation in `core/template-match.ts` with its own explicit transparency, threshold, zero-variance, tie-break and operation limits; no OpenCV code, opencv-js, WASM, CDN or runtime dependency is imported.

## Automation

Page API namespace: `window.memejpgTemplateMatch.v1` — see [MCP.md](./MCP.md).
