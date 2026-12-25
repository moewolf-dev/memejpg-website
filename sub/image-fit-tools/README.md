# Image-fit tools (shared module)

This directory contains the reusable pieces behind two in-site tools:

- `sub/document-photo-resizer/` → `/tools/document-photo-resizer`
- `sub/social-avatar-maker/` → `/tools/social-avatar-maker`

It is a source module, not a separate application. Both tools ship in the same
Vite build and Cloudflare Pages deployment as the main website.

## Layers

| Layer | Responsibility |
| --- | --- |
| `core/` | Pure geometry, config normalisation, limits, naming, format sniffing, error codes |
| `data/` | Document/avatar presets (one runtime source of truth) |
| `browser/` | Decode → fit → encode pipeline, ZIP packaging, download |
| `automation/` | Versioned page API and schema used by MCP / browser agents |
| `composables/` | Sequential batch job state shared by both UI pages |
| `components/` | Shared workbench and automation dialog |
| `i18n/` | Shared `imageFit.*` copy in en, zh, ja, es, nl, ko, fr, de |

## Processing decisions

- Both tools are fully client-side. Photos are never uploaded.
- Typical outputs are decoded at the size needed for the target. Oversized sources
  use `planDecode` to request a crop from `createImageBitmap` before resizing.
- Outputs are capped at 4096 px per side and 16,777,216 pixels.
- Avatars are always square. The default is a centre crop (`cover`); `contain`
  shows the whole picture over the chosen background.
- Documents use millimetres × DPI to calculate pixels. Print sizes are a starting
  point — users must check their issuer's current photo requirements.
- GIF/APNG inputs use the first frame. SVG is sanitised by the browser sandbox
  through `<img>` and drawn to a bitmap; SVG is not an output format.
- Batch jobs run sequentially and can be cancelled between photos. A ZIP is only
  an export format; PNG/JPEG are the only requested image outputs.

## Tests

```bash
npx vitest run sub/image-fit-tools
npx playwright test tests/e2e/functional/image-fit-tools.spec.ts --project=chromium
```

The public automation contract is documented in each tool's `MCP.md`.
