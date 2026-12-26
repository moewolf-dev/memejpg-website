# 按 EXIF 拍摄时间批量重命名（`/tools/exif-rename`）

在本地读取 JPEG 的 EXIF 拍摄时间，为副本生成确定性新文件名并打包 ZIP；原文件永远不改。缺失 EXIF 或无时区时如实标注，不冒充拍摄时间。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 一次添加最多 50 张 JPEG（每张 ≤ 32 MB，总计 ≤ 200 MB），为每张生成 ZIP 内副本
- 按以下顺序解析拍摄时间（不虚构时区）：
  1. `DateTimeOriginal` + `OffsetTimeOriginal`
  2. `DateTimeDigitized` + `OffsetTimeDigitized`
  3. `DateTime`（IFD0）+ `OffsetTime`
  4. 都没有或日期非法 → 回退文件修改时间（浏览器本地时间），文件名以 `mtime-` 开头
- 文件名规则：
  - EXIF 拍摄时间且带时区偏移：`20261226-101500+0800-<原名>.jpg`
  - EXIF 拍摄时间但无时区：`20261226-101500-local-<原名>.jpg`（明确标注 local，不声称 UTC/绝对拍摄时刻）
  - 数字化/修改时间：`...-digitized+0800`/`...-digitized-local`/`...-modified-local`
  - 回退文件时间：`mtime-20261226-101500-<原名>.jpg`
- 可选文件名前缀（≤ 32 字符，非法字符替换为 `_`）；可关闭“保留原名”
- 碰撞确定性处理：先按解析时间、来源优先级、原文件名与输入顺序排序；同名冲突依次追加 `-2`、`-3` 后缀；ZIP 内名称大小写不敏感去重；扩展名保留（非法扩展名回退 `.jpg`）
- 页面显示原文件名 → 新文件名映射与文件时间回退统计；文件名本身带 `mtime-`/`-local`/时区偏移等来源标记，API 结果元数据另含 `source`/`timeZone`/`timeZoneKnown`；下载 ZIP 副本；全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- **仅 JPEG**（EXIF 解析只读取文件前 1 MB 预览；若 EXIF 位于 1 MB 之后会回退到文件修改时间并明确标记）。非 JPEG 返回 `RENAME-1003`。
- **只重命名 ZIP 内副本**：ZIP 内文件保留原始字节，不重编码、不修改源文件。
- 时区语义：EXIF 日期时间标签本身不带时区；没有对应 `OffsetTime*` 时不把它伪称为绝对拍摄时间，文件名带 `-local`（API 中 `timeZoneKnown: false`）。
- 限额：最多 50 张、每张 32 MB、总计 200 MB、ZIP ≤ 300 MB；超出返回 `RENAME-1004`。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张或多张 JPEG 文件。
2. 按需设置文件名前缀、是否保留原名。
3. 点击“开始处理”，检查映射表并下载 `renamed-photos-YYYYMMDD.zip`。

## 上游参考

清单固定版本：`MikeKovarik/exifr` `exifr@7.1.3`（MIT；npm `gitHead` `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`；GitHub tag `v7.1.3` annotated tag 对象 `facd9b7d100c2a0a0da8f3889fcbbf91987c8cd6`，peeled commit `6cbf6e921688faf7723e1f2e0b9e672d1f0aa21c`，2026-12-26 复核；固定 revision `LICENSE` 为 MIT，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；复用 `sub/image-toolkit/core/exif.ts` 本地 TIFF/IFD 解析器。

## 自动化

页面 API 命名空间：`window.memejpgExifRename.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享 EXIF 解析、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/exif-rename
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b7.spec.ts --project=chromium
```
