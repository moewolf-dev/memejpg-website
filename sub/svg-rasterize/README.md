# SVG to transparent PNG (`/tools/svg-rasterize`)

Rasterize a **strict static SVG subset** into a real RGBA PNG with transparent background or an explicit solid background. Catalog item **#16 SVG 转高清透明 PNG** (`svg-rasterize`). No upload, telemetry, CDN, WASM, DOM insertion, `innerHTML` or third-party runtime dependency.

## What it does

- Accepts one `.svg` (≤2 MiB text, strict XML subset). Elements allowed: `svg`, `g`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon` (plus `title`/`desc`/`metadata` which are ignored and never output). Comments and the XML declaration are ignored.
- **Rejected rather than approximated**: scripts, event attributes, `href`/`xlink`, `<use>`, `<image>`, `<foreignObject>`, CSS/`style`/`class`, gradients/filters/clips/masks, animation/SMIL, text, DTD/entities/CDATA, unknown namespaces, `transform`, rounded `rect` corners and unsupported colour syntax (`rgb()`, `url()`, `currentColor`, etc.).
- **Geometry**: fills (`nonzero` / `evenodd`, holes supported), strokes (width/caps; line joins use distance-field union with miter/bevel polygons for significant corners), fill/stroke/group opacity, viewBox mapping, circles/ellipses, polylines/polygons and full path commands `M/L/H/V/C/S/Q/T/A/Z` (absolute/relative normalized to absolute `M/L/C/Q/A/Z`).
- **Output sizing**: `width` integer 1–4096 (default 512), `scale` 0.1–8 (default 1); output width is `round(width×scale)`, height follows the `viewBox` aspect ratio (≤4096 px edge, ≤8,000,000 pixels). `background` is `transparent` (default) or `#rgb/#rrggbb`.
- **Rendering**: parsed/validated geometry is rebuilt in memory (never inserted into DOM or decoded as an image), rasterized in a Worker with 4×4 supersampling, straight-alpha source-over compositing and encoded as metadata-free RGBA PNG (`encodeRgbaPng`). Transparent pixels stay `rgba(0,0,0,0)`.
- **Limits**: input ≤2 MiB, nesting depth 16, 5000 nodes, 32 attributes/node, 100,000 path commands, 500,000 path coordinates, 100,000 polygon points, 200,000,000 sample operations, output ≤20 MiB. Restricted cancellable module Worker terminated on success/error/cancel/timeout.
- Output `<base>-raster.png`; report includes width/height/viewBox, scale, background, shape/node/path counts, transparent/partial/opaque pixels, operations, bytes and semantics.

## Errors

`SVGRASTER-1001` invalid config/argument, `SVGRASTER-1002` render/operation failure, `SVGRASTER-1003` invalid/unsupported/unsafe SVG syntax, `SVGRASTER-1004` size/depth/node/command/coordinate/pixel/operation/output limit, `SVGRASTER-1006` no file, `SVGRASTER-429` busy, `SVGRASTER-9001` cancelled/unclassified worker failure.

## Limitations

- Not a full SVG renderer: no transforms, gradients, patterns, filters, clips/masks, text/fonts, embedded images, external resources, CSS or animation.
- Stroke joins are approximated by a bounded distance field with explicit miter/bevel polygons only at significant corners; sub-pixel curves are flattened with a fixed tolerance.
- `fill` defaults to black and `stroke` to none as in SVG; most CSS colour formats are intentionally unsupported.

## Upstream reference

Catalogue pins: `yisibl/resvg-js` — `@resvg/resvg-wasm@2.6.2` **MPL-2.0**, tag `v2.6.2` / commit `9ca058462ac529120c8cc84ddcd6fef644cc5406`, entry concept `new Resvg(svgText, { fitTo: { mode: "width", value: width }, background }).render().asPng()`; bundled `linebender/resvg` **Apache-2.0**, `v0.51.0` / commit `b923c756ac3fbbbac9d456a1485bdd8158438b7f`. This tool is an independent strict-subset parser and rasterizer; it imports no resvg code and ships no WASM/dependency.

## Automation

Page API namespace: `window.memejpgSvgRasterize.v1` — see [MCP.md](./MCP.md).
