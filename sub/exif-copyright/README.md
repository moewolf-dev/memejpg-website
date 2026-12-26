# 写入作者与版权 EXIF（`/tools/exif-copyright`）

在本地把用户填写的 Artist / Copyright 写入 JPEG EXIF，只修改明确填写的标签；保留 GPS、相机 EXIF、XMP、ICC、注释、缩略图与压缩像素数据，不重编码；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 个 JPEG（≤ 64 MB；仅 JPEG，PNG/WebP 等明确拒绝）
- 填写 Artist 和/或 Copyright（各 ≤ 256 字符，支持 UTF-8 字节）；只写入非空字段，未填写字段保持原值
- 保留其他全部元数据（包括 GPS、Make/Model、Orientation、XMP、ICC、注释、IFD1 缩略图）与原始 JPEG 扫描数据；不重编码
- 输出本地副本 `*-copyright.jpg`；下载前用实际输出字节回读验证 Artist/Copyright、GPS、其他标签与非 EXIF 字节未变
- 页面显示写入的标签、GPS preserved、no re-encode、verified；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 不是隐私清理或仅显示工具：不会删除 GPS/EXIF，也不做元数据查看；只写 Artist/Copyright。
- 仅支持 JPEG；PNG/WebP 等无法在不重编码的前提下安全写入 EXIF，明确返回 `COPYRIGHT-1003`。
- 损坏/无法解析的 EXIF 或无法安全保留元数据时拒绝（`COPYRIGHT-1002`），不输出可能损坏的文件。
- 新 EXIF APP1 超过 JPEG 段上限（65533 字节）时拒绝（`COPYRIGHT-1004`）。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一个 JPEG。
2. 填写 Artist 和/或 Copyright。
3. 点击“开始处理”，查看验证摘要并下载副本。

## 上游参考

清单固定版本：`hMatoba/piexifjs` `piexifjs@1.0.6`（MIT；npm `gitHead` `2180d60b8cdf638e236e0a6703b7c378bb4f5785`；GitHub tag `1.0.6` 为 lightweight tag，直接指向 commit `2180d60b8cdf638e236e0a6703b7c378bb4f5785`，2026-12-26 复核；固定 revision `LICENSE.txt` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/exif.ts` 为独立 TIFF/JPEG 字节级写入与回读验证实现。

## 自动化

页面 API 命名空间：`window.memejpgExifCopyright.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享 EXIF 解析、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/exif-copyright
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b10.spec.ts --project=chromium
```
