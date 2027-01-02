# SVG optimizer and cleaner (`/tools/svg-optimize`)

Structurally optimize and clean a **strict static SVG subset**: remove metadata/comments/redundant attributes, flatten groups and no-op shapes, canonicalize paths/numbers and emit compact safe SVG. Catalog item **#17 SVG 压缩与安全清理** (`svg-optimize`). No upload, telemetry, CDN, WASM, DOM insertion, `innerHTML` or third-party runtime dependency.

## What it does

- Accepts one `.svg` (≤2 MiB) restricted to the same strict static subset as `svg-rasterize`: `svg/g/path/rect/circle/ellipse/line/polyline/polygon`; `title`/`desc`/`metadata` and comments are removed. Scripts, event handlers, links/href, CSS/`style`/`class`, embedded images, animation, DTD/entities, unknown namespaces, `transform` and unsupported elements/attributes are rejected (`SVGOPT-1003`).
- **Structural cleanup** (not just reformatting): drops metadata/title/desc/comments, removes default paint attributes (`fill` black, `fill-rule` nonzero, `fill-opacity` 1, `stroke` none, `stroke-width` 1, `stroke-opacity` 1, linecap butt, linejoin miter, opacity 1), removes empty groups and no-op shapes (zero-size/zero-opacity/no-paint), flattens opacity-1 groups (keeping groups with opacity < 1 to preserve compositing semantics), normalizes path commands to absolute `M/L/C/Q/A/Z`, and rounds numbers with configurable `precision` integer 0–4 (default 3).
- **Output**: compact ASCII-only whitelist XML (`<base>-optimized.svg`) with stable attribute order and no whitespace between tags.
- **Idempotence**: the output is re-parsed and optimized a second time; byte-identical output is required or `SVGOPT-1002` is thrown.
- **Render equivalence**: original and optimized SVGs are rasterized through the shared strict rasterizer at a verification size chosen for the configured precision; if the bounded channel difference exceeds tolerance, optimization fails with `SVGOPT-1002` instead of emitting a changed image.
- **Limits**: input ≤2 MiB, output ≤4 MiB, 5000 nodes, 100,000 path commands, 500,000 path coordinates, depth 16, 32 attributes/node. Runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout.
- Report includes input/output/saved bytes, reduction percent, precision, nodes before/after, shapes, groups/attributes/comments/metadata removed, path commands, idempotent/renderEquivalent flags, max channel diff, dimensions and semantics.

## Errors

`SVGOPT-1001` invalid config/argument, `SVGOPT-1002` verification failure/non-idempotent/render divergence, `SVGOPT-1003` invalid/unsupported/unsafe SVG, `SVGOPT-1004` size/node/command/coordinate/output limit, `SVGOPT-1006` no file, `SVGOPT-429` busy, `SVGOPT-9001` cancelled/unclassified worker failure.

## Limitations

- Only the documented static geometry subset is accepted; transforms, gradients, CSS, text, filters, masks and external references are rejected rather than preserved/approximated.
- Numeric rounding can change rendering slightly at very low precision; the render-equivalence check fails closed when the change exceeds the tolerance.

## Upstream reference

Catalogue pin: `svg/svgo` — `svgo@4.1.0` **MIT**, tag `v4.1.0` / commit `5765cbe4e0a930dca648c6b81d335b1522cd7375`, entry concept `svgo/browser optimize(svg, { multipass: true, plugins: [...] })`. This tool is an independent strict-subset parser, optimizer, canonical serializer and equivalence verifier; it imports no svgo code and ships no runtime dependency.

## Automation

Page API namespace: `window.memejpgSvgOptimize.v1` — see [MCP.md](./MCP.md).
