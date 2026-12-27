# MCP / Browser Automation API: Sprite Sheet Frame Splitter

> API version: `1.0`　Namespace: `window.memejpgSpriteSplit.v1`
> Page: https://memejpg.com/tools/sprite-split

Browser automation can call the page API; it shares state and the real processing pipeline with the UI. No standalone MCP server is provided.

## Permission boundary

- No local paths, other exclusions or unauthorised files; source files are not modified.
- Inject one raster with `page.setInputFiles('[data-testid="sprite-file-input"]', ['./sheet.png'])`; enter the frame table in `sprite-json` or call `configure({ frames: [...] })`.
- Download uses the browser download event or the download button.
- All calls return `{ ok: true, value }` or `{ ok: false, error: { code, category, message } }` and never throw.

## Frame table schema

Strict JSON root with exactly one key `frames`; each frame has exactly `name`, `x`, `y`, `w`, `h`:

```js
{
  frames: [
    { name: 'idle', x: 0, y: 0, w: 16, h: 16 },
    { name: 'gem.png', x: 32, y: 0, w: 16, h: 16 },
  ],
}
```

- 1–128 frames; integer `x,y >= 0`, `w,h >= 1`; `x+w <= sheetWidth` and `y+h <= sheetHeight` at processing time.
- Safe name pattern `^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$`, no `..`, no trailing dot, no reserved Windows device names; duplicate output names are rejected case-insensitively. `.png` is appended if missing (or `.PNG` normalized to `.png`).
- No external URL/URL fields or extra keys are accepted.

## Methods

| Method | Purpose |
| --- | --- |
| `capabilities()` | Input limits, output ZIP/PNG limits, schema, `maxFrames: 128`, `validatesBoundsDuplicatesAndNames: true`, `externalUrls: false` |
| `getConfig()` | Current configuration copy |
| `configure(partial)` | Validates/normalises `frames` and returns `warnings`; invalid frame table falls back to empty frames with a warning |
| `listFiles()` | Authorised file summaries (no paths) |
| `process({ config? })` | Splits the sheet into PNG entries and builds a ZIP; missing/invalid frames `SPRITE-1010` |
| `getJob({ jobId })` | Status, progress, failures and result metadata (`frameCount`, `frames: [{name,x,y,w,h,output}]`, `width`, `height`, `bytes`) |
| `cancel({ jobId })` | Request cancellation between frames |
| `getLastError()` | Most recent error code/message or `null` |
| `schema()` | Machine-readable contract |

## Processing semantics

- Sheet decode uses the shared raster limits (64 MB, 8192 px edge, 16.7 MP).
- Each frame is cropped at exact `x,y,w,h` with source RGBA/alpha copied (no resampling), encoded as metadata-stripped PNG, and stored at the ZIP root under `<name>.png`; no folders, manifests or `.ico` files are produced.
- Total cropped pixels across frames must be ≤ 64,000,000 (`SPRITE-1004`).
- Out-of-bounds frames fail with `SPRITE-1009`.

## Playwright example

```js
await page.setInputFiles('[data-testid="sprite-file-input"]', ['./sheet.png'])
await page.getByTestId('sprite-json').fill(JSON.stringify({ frames: [{ name: 'hero', x: 1, y: 1, w: 2, h: 2 }] }))
const started = await page.evaluate(() => window.memejpgSpriteSplit.v1.process())
let job
do {
  await page.waitForTimeout(100)
  job = await page.evaluate(({ jobId }) => window.memejpgSpriteSplit.v1.getJob({ jobId }), {
    jobId: started.value.jobId,
  })
} while (job.value.status === 'running')
console.log(job.value.results[0].frameCount)
await page.click('[data-testid="sprite-download"]')
```

## Stable selectors

| Element | Selector |
| --- | --- |
| Sprite sheet input | `[data-testid="sprite-file-input"]` |
| Frame table JSON textarea | `[data-testid="sprite-json"]` |
| Process / cancel | `sprite-process` / `sprite-cancel` |
| Result / summary | `sprite-result` / `sprite-summary` |
| Download ZIP | `[data-testid="sprite-download"]` |
| Error / failure list | `[data-testid="sprite-error"]` / `[data-testid="sprite-failures"]` |
| Automation dialog | `[data-testid="sprite-automation-open"]` |

## Errors

| Code | Meaning |
| --- | --- |
| `SPRITE-1001` | Invalid API input / unknown jobId |
| `SPRITE-1002` | Browser could not decode/encode image |
| `SPRITE-1004` | File/edge/pixel limit or total cropped pixel limit exceeded |
| `SPRITE-1009` | Frame outside sprite-sheet bounds |
| `SPRITE-1010` | Invalid JSON/schema/name/frame count/duplicate frame output |
| `SPRITE-1006` | No files selected |
| `SPRITE-429` | A job is already running |
| `SPRITE-9001` | Unclassified error |

## Known limitations

- No automatic frame detection, uniform grid slicing, external URLs, nested output folders or manifest files.
- Not a replacement for nine-grid slicing, long-image slicing or generic crop tools.
