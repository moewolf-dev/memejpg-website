# 文件签名格式识别（`/tools/magic-format-detect`）

仅读取文件前 4096 字节，按魔数/文件签名识别常见图片格式，并提示扩展名/MIME 与检测结果不一致；未识别时保守报告。绝不执行或预览文件。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 个任意文件（≤ 64 MB），只读取前 4096 字节头部（不整文件读入、不解码、不执行、不预览）
- 识别常见图片签名：PNG、JPEG、GIF87a/89a、WebP（RIFF/WEBP）、BMP、TIFF（II/MM）、ICO、AVIF（ftyp avif/avis）、HEIF（ftyp heic/heix/hevc/hevx/mif1/msf1）
- 对比声明扩展名与声明 MIME：不一致时标记 `extension-mismatch` / `mime-mismatch`（JPEG 接受 `image/jpg` 别名等）
- 未识别或头部过短时保守返回 `unknown-signature` / `header-too-short`，不猜测格式
- 显示检测结果、声明信息、警告与读取字节数；下载 JSON 报告 `*-signature.json`（含 `headerOnly: true`、`executed: false`、`previewed: false`、`integrityGuaranteed: false`、`securityGuaranteed: false` 与免责声明）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **仅文件头签名**：不能证明文件完整、有效或安全，也不能替代完整解码/病毒扫描；报告与界面明确声明这一点。
- 不执行、不渲染、不预览文件；不解析 EXIF/像素/内容。
- 仅识别上述二进制图片签名；SVG/文本/未知容器保守报告未识别。
- 限额：单文件 ≤ 64 MB；仅读取前 4096 字节；超出返回 `MAGIC-1004`。
- 全部在本地浏览器处理，不上传文件，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一个文件（可带任意扩展名）。
2. 点击“开始处理”，查看检测结果、声明扩展名/MIME 与不一致警告。
3. 点击“下载”导出 `*-signature.json`。

## 上游参考

清单固定版本：`sindresorhus/file-type` `file-type@22.4.0`（MIT；npm `gitHead` `5c400da13d4c03aefa9604f6fccefbd1da6dc689`；GitHub tag `v22.4.0` annotated tag 对象 `1f302e17e06927a1d8e1c052b52c285e6d08d154`，peeled commit `5c400da13d4c03aefa9604f6fccefbd1da6dc689`，2026-12-26 复核；固定 revision 根目录 `license` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/magic-detect.ts` 为独立短字节头匹配实现。

## 自动化

页面 API 命名空间：`window.memejpgMagicFormatDetect.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/magic-format-detect
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b8.spec.ts --project=chromium
```
