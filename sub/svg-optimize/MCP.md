# MCP / Browser Automation API: SVG optimizer and cleaner

> API version: `1.0` **Namespace:** `window.memejpgSvgOptimize.v1` **Page:** https://memejpg.com/tools/svg-optimize

Browser automation calls the page API; it shares state and the real local pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- Processes only the one SVG authorised by the page picker; no paths, uploads, telemetry or source modification.
- Input: strict static SVG subset ≤2 MiB; output: safe canonical SVG ≤4 MiB.

## Configuration

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `precision` | integer 0–4 | `3` | Decimal places used when rounding coordinates and numbers |

Invalid `configure` values return warnings (`expected-integer-0-4`). Invalid process config returns `SVGOPT-1001`.

## Semantics

- Accepted elements: `svg/g/path/rect/circle/ellipse/line/polyline/polygon`; `title`/`desc`/`metadata` and comments are removed. Scripts, events, links/href, CSS/images/animation, DTD/entities, unknown namespaces, `transform` and unsupported elements/attributes are rejected (`SVGOPT-1003`).
- Removes metadata/comments/default attributes/empty groups/no-op shapes, flattens opacity-1 groups (keeps opacity groups), canonicalizes path commands to absolute `M/L/C/Q/A/Z`, rounds numbers, and emits compact whitelist XML.
- Verifies byte-identical idempotence by re-parsing/re-optimizing its own output and render equivalence by rasterizing original and optimized SVG through the shared strict rasterizer with bounded channel tolerance; failure throws `SVGOPT-1002`.
- Limits: 2 MiB input / 4 MiB output / 5000 nodes / 100,000 path commands / 500,000 coordinates (`SVGOPT-1004`).
- Runs in a restricted cancellable module Worker terminated on success/error/cancel/timeout; cancellation `SVGOPT-9001`.
- Output `<base>-optimized.svg`; `getJob` result includes `svgOptimize` report (`inputBytes`, `outputBytes`, `savedBytes`, `reductionPercent`, `precision`, `nodesBefore`, `nodesAfter`, `shapes`, `groupsRemoved`, `attributesRemoved`, `commentsRemoved`, `metadataRemoved`, `pathCommands`, `idempotent`, `renderEquivalent`, `maxChannelDiff`, `width`, `height`, `semantics`).

## Methods and stable selectors

Methods: `capabilities`, `getConfig`, `configure`, `listFiles`, `process`, `getJob`, `cancel`, `getLastError`, `schema`.

| Element | Selector |
| --- | --- |
| File input | `[data-testid="svgopt-file-input"]` |
| Precision | `svgopt-precision` |
| Start / cancel | `svgopt-process` / `svgopt-cancel` |
| Result / summary / details / download | `svgopt-result` / `svgopt-summary` / `svgopt-details` / `svgopt-download` |
| Error / automation panel | `svgopt-error` / `svgopt-automation-open` |

## Playwright example

```js
await page.setInputFiles('[data-testid="svgopt-file-input"]', './diagram.svg')
await page.evaluate(() => window.memejpgSvgOptimize.v1.configure({ precision: 3 }))
const started = await page.evaluate(() => window.memejpgSvgOptimize.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgSvgOptimize.v1.getJob({ jobId }), { jobId: started.value.jobId })
} while (job.value.status === 'running')
await page.click('[data-testid="svgopt-download"]')
```

## Errors

`SVGOPT-1001` config, `SVGOPT-1002` verification failure, `SVGOPT-1003` invalid/unsupported SVG, `SVGOPT-1004` limits, `SVGOPT-1006` no file, `SVGOPT-429` busy, `SVGOPT-9001` cancelled/worker failure.

## Upstream reference

`svg/svgo` — `svgo@4.1.0` **MIT**, tag `v4.1.0` / commit `5765cbe4e0a930dca648c6b81d335b1522cd7375` (`svgo/browser optimize(svg, { multipass: true, plugins: [...] })` concept). Independent strict-subset parser/optimizer/serializer/verifier; no svgo runtime dependency.
