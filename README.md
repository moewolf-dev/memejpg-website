# MemeJPG Website

**Handle all your image editing needs**

A modern, responsive website built with Vue 3, TypeScript, and Vuetify that serves as the hub for all MemeJPG image editing tools.

## 🚀 Features

- **Modern Tech Stack**: Vue 3, TypeScript, Vite, Vuetify, Tailwind CSS
- **Responsive Design**: Optimized for all devices and screen sizes
- **Material Design**: Beautiful UI components with Vuetify
- **Fast Performance**: Optimized with Vite for lightning-fast development and builds
- **SEO Friendly**: Proper meta tags and structure for search engines

## 🛠️ Tools Showcase

The website showcases our powerful image editing tools:

- **[Background Remover](https://removebg.memejpg.com/)** - Remove backgrounds from images in batches automatically
- **[Font Compressor](https://fontcompressor.memejpg.com/)** - Compress font package sizes for better web performance
- **[Image Renamer](https://rename.memejpg.com/)** - Rename multiple images in batches efficiently
- **[Image Resizer & Cropper](https://resize.memejpg.com/)** - Resize and crop images in batches to specific dimensions
- **[Image Compressor](https://compress.memejpg.com/)** - Compress image file sizes in batches without losing quality
- **[ICO Converter](https://ico.memejpg.com/)** - Convert images to ICO format for favicon creation
- **[Image Beautifier](https://beauty.memejpg.com/)** - Enhance and beautify multiple images with AI filters

## 🚢 Build & Deploy

Deployment runs through the **Cloudflare Pages Git integration** (push to `main`
→ Pages builds and publishes). There is no GitHub Actions deploy workflow.

```bash
npm run build        # build:blog → type-check → vite build
npm run verify:dist  # asserts _headers, _redirects, sw.js and the minimal SW precache manifest
```

- Full release/rollback procedure: [RELEASE.md](./RELEASE.md)
- CI (`.github/workflows/ci.yml`) only runs checks — it never deploys.
- Files that must reach the browser live in `public/` (`_headers`, `_redirects`,
  `sw.js`); the repository root is not published.

### In-site tools

Tools served from this site (rather than a subdomain) live under `sub/` and are
routed at `/tools/<slug>`:

- `/tools/batch-image-collage` → `sub/batch-image-collage`
- `/tools/document-photo-resizer` → `sub/document-photo-resizer`
- `/tools/social-avatar-maker` → `sub/social-avatar-maker`
- `/tools/exif-cleaner` → `sub/exif-cleaner` (JPEG EXIF/GPS privacy cleaner)
- `/tools/trim-image-borders` → `sub/trim-image-borders` (transparent/uniform border trimmer)
- `/tools/image-diff` → `sub/image-diff` (pixel diff heatmap)
- `/tools/extract-thumbnail` → `sub/extract-thumbnail` (original EXIF IFD1 thumbnail extractor)
- `/tools/histogram-view` → `sub/histogram-view` (RGB/luminance histogram and exposure check)
- `/tools/watermark` → `sub/watermark` (batch text/image watermark)
- `/tools/metadata-compare` → `sub/metadata-compare` (two-image metadata diff with hidden sensitive fields)
- `/tools/unsharp-mask` → `sub/unsharp-mask` (explainable USM sharpen)
- `/tools/chroma-key` → `sub/chroma-key` (manual chroma key with real alpha)
- `/tools/exif-rename` → `sub/exif-rename` (EXIF-date batch rename into a ZIP copy)
- `/tools/long-image-slice` → `sub/long-image-slice` (full-width long screenshot slicer)
- `/tools/rgb-split` → `sub/rgb-split` (three grayscale RGB channels with alpha kept)
- `/tools/magic-format-detect` → `sub/magic-format-detect` (short-header signature detector)
- `/tools/flatten-background` → `sub/flatten-background` (transparent image on solid colour)
- `/tools/pixel-nearest` → `sub/pixel-nearest` (integer nearest-neighbor pixel-art upscale)
- `/tools/circle-crop` → `sub/circle-crop` (transparent circle/rounded square crop)
- `/tools/threshold` → `sub/threshold` (true binary black/white threshold)
- `/tools/color-picker-contrast` → `sub/color-picker-contrast` (two-colour WCAG contrast checker)
- `/tools/exif-copyright` → `sub/exif-copyright` (write Artist/Copyright EXIF, keep GPS/other metadata, no re-encode)
- `/tools/batch-flip` → `sub/batch-flip` (batch horizontal/vertical/both flip with alpha, PNG/ZIP)
- `/tools/normal-map` → `sub/normal-map` (height map to tangent-space normal map)
- `/tools/add-border` → `sub/add-border` (custom opaque/transparent padding without rescaling)
- `/tools/duotone` → `sub/duotone` (Rec.709 luma through an Oklab shadow→highlight gradient map)
- `/tools/alpha-extract` → `sub/alpha-extract` (alpha channel as opaque grayscale mask PNG)
- `/tools/color-correct` → `sub/color-correct` (reference neutral color correction with alpha preserved)
- `/tools/pwa-icons` → `sub/pwa-icons` (PWA PNG icon sizes, maskable safe zone and manifest ZIP)
- `/tools/blank-detect` → `sub/blank-detect` (batch solid/near-blank detector with JSON report)
- `/tools/blend-modes` → `sub/blend-modes` (two-image multiply/screen/overlay blend with base-coordinate alignment and premultiplied alpha)
- `/tools/sprite-split` → `sub/sprite-split` (strict JSON frame-table sprite sheet splitter to PNG ZIP)
- `/tools/blur-detect` → `sub/blur-detect` (batch Laplacian-variance relative blur screening report)
- `/tools/sprite-pack` → `sub/sprite-pack` (deterministic sprite sheet packer with B13-compatible JSON atlas ZIP)
- `/tools/exposure-detect` → `sub/exposure-detect` (explainable Rec.709 luma exposure markers and JSON stats)
- `/tools/scale-measure` → `sub/scale-measure` (reference-line calibrated planar distance measurement JSON)
- `/tools/percent-crop` → `sub/percent-crop` (explicit percentage rectangle crop with defined rounding/bounds)
- `/tools/channel-merge` → `sub/channel-merge` (same-size R/G/B grayscale channel merge with optional alpha)
- `/tools/rotate-expand` → `sub/rotate-expand` (arbitrary finite-angle rotation with transparent expanded canvas)
- `/tools/mask-coverage` → `sub/mask-coverage` (read-only alpha coverage statistics with nonzero-alpha bounding box)
- `/tools/median-denoise` → `sub/median-denoise` (fixed 3×3 median denoise with edge and alpha semantics)
- `/tools/alpha-mask` → `sub/alpha-mask` (apply same-size grayscale mask to base alpha, transparent PNG)
- `/tools/histogram-equalize` → `sub/histogram-equalize` (global grayscale histogram/CDF equalization with preserved alpha)
- `/tools/emboss` → `sub/emboss` (fixed 3×3 grayscale emboss with neutral gray offset and preserved alpha)
- `/tools/connected-components` → `sub/connected-components` (4-connected foreground labeling with pseudo-color PNG labels and JSON stats)
- `/tools/dither` → `sub/dither` (Bayer ordered and Floyd–Steinberg error-diffusion dithering with 2/4/8 gray levels)
- `/tools/clahe` → `sub/clahe` (CLAHE tiled local contrast enhancement with clipped histograms and bilinear tile blending)
- `/tools/sha256-dedupe` → `sub/sha256-dedupe` (exact raw-byte image deduplication with SHA-256 and local JSON/CSV manifests)
- `/tools/color-tone` → prebuilt `public/tools/color-tone/` bundle (source in
  `../memejpg-sub-project/color-tone-website`; hash-routed static app)
- `/docs` → user-facing help hub for the in-browser tools

The B1–B25 toolkit tools share `sub/image-toolkit/` and can be rolled back without
a code change with `VITE_IMAGE_TOOLKIT_ENABLED=false` (B1) or the matching
`VITE_IMAGE_TOOLKIT_B2_ENABLED` … `VITE_IMAGE_TOOLKIT_B25_ENABLED` flag (same
semantics as the collage flag). The open-source candidate catalogue and verification evidence live in
[`docs/OPEN-SOURCE-IMAGE-TOOLS-CATALOG.md`](./docs/OPEN-SOURCE-IMAGE-TOOLS-CATALOG.md)
and [`docs/open-source-image-tools-catalog.json`](./docs/open-source-image-tools-catalog.json);
batch progress is tracked in
[`docs/OPEN-SOURCE-IMAGE-TOOLS-PROGRESS.md`](./docs/OPEN-SOURCE-IMAGE-TOOLS-PROGRESS.md).
The per-route JS capacity architecture, frozen 100-tool total budget and baseline
measurements are documented in
[`docs/BUNDLE-CAPACITY-100.md`](./docs/BUNDLE-CAPACITY-100.md) and enforced by
`npm run check:bundle` plus the cold-cache route-bundle E2E.

The two image-fit tools share the renderer and automation helpers in
`sub/image-fit-tools/`. Their per-tool README/MCP files document the public page
API (`window.memejpgDocumentPhoto.v1` and `window.memejpgSocialAvatar.v1`).

Each tool owns its registry, tests and documentation; see
[sub/batch-image-collage/MCP.md](./sub/batch-image-collage/MCP.md) for the
automation contract.

The Color Tone Editor is built with its own Vite config, base
`/tools/color-tone/`, then copied to `public/tools/color-tone/`. It registers a
worker scoped only to `/tools/color-tone/` and has its own API
(`window.memejpgColorTone.v1`). Rebuild it before refreshing that static copy:

```bash
cd ../memejpg-sub-project/color-tone-website && npm run build
rm -rf ../../memejpg-website/public/tools/color-tone
cp -R dist ../../memejpg-website/public/tools/color-tone
```

## 🏗️ Development Setup

### Prerequisites

- Node.js **24** (pinned: `package.json` `engines` + `.nvmrc`; the Pages project
  sets `NODE_VERSION=24`)
- npm

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd memejpg-website

# Install dependencies
npm install
```

### Development

```bash
# Start development server
npm run dev

# The site will be available at http://localhost:5174
```

### Building for Production

```bash
# Type-check, compile and minify for production
npm run build

# Preview the production build
npm run preview
```

### Code Quality

```bash
# Lint with ESLint
npm run lint

# Format code with Prettier
npm run format

# Type check
npm run type-check
```

## 📁 Project Structure

```
src/
├── components/     # Reusable Vue components
├── views/         # Page components (Home, About)
├── router/        # Vue Router configuration
├── stores/        # Pinia state management
├── assets/        # Static assets (CSS, images)
├── plugins/       # Plugin configurations (Vuetify)
└── main.ts        # Application entry point
```

## 🎨 Design System

- **Primary Color**: Material Blue (#1976D2)
- **Typography**: Roboto font family
- **Components**: Vuetify Material Design components
- **Responsive**: Mobile-first responsive design
- **Icons**: Material Design Icons

## 🚀 Deployment

### Cloudflare Pages

1. Connect your GitHub repository to Cloudflare Pages
2. Set build command: `npm run build`
3. Set build output directory: `dist`
4. Deploy automatically on push to main branch

### GitHub Pages

```bash
# Build the project
npm run build

# Deploy to GitHub Pages (if configured)
npm run deploy
```

## 📄 License

This project is licensed under the MIT License.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📞 Contact

- Website: [MemeJPG](https://memejpg.com)
- Email: <contact@memejpg.com>
- GitHub: [Your GitHub](https://github.com)

---

Built with ❤️ using Vue 3 and TypeScript

————————————————————————————————————————————
2025-7-15更新
————————————————————————————————————————————

## 完整工具站信息

ico生成工具
<https://ico.memejpg.com>

美颜工具站
<https://beauty.memejpg.com>

背景移除工具站
<https://removebg.memejpg.com>

二维码生成网站
<https://qr.memejpg.com>

字体压缩包工具
<https://fontcompressor.memejpg.com>

重命名工具
<https://rename.memejpg.com>

图片压缩工具
<https://compress.memejpg.com>

图片修改尺寸工具
<https://resize.memejpg.com>

memejpg博客
<https://blog.memejpg.com>

私域转化工具
<https://siyu.memejpg.com>

名片生成网站
<https://card.memejpg.com>

道歉卡生成
<https://sorry.memejpg.com>

祝福卡片生成
<https://greeting.memejpg.com>

生日卡片生成
<https://birthday.memejpg.com>

书签生成网站
<https://bookmark.memejpg.com>

邀请函生成
<https://invitation.memejpg.com>

礼品卡生成
<https://gift.memejpg.com>

售后服务卡生成
<https://sales.memejpg.com>

会员卡生成
<https://membership.memejpg.com>

## 所有新工具和博客链接添加了完整的多语言支持，包括

• 英文 (en)
• 中文 (zh)
• 日文 (ja)
• 西班牙文 (es)
• 荷兰文 (nl)
• 韩文 (ko)
• 法文 (fr)
• 德文 (de)
