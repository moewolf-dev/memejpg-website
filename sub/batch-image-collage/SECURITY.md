# 安全说明（K-30）

> 范围：站内工具 `/tools/batch-image-collage` 的输入、渲染、导出、自动化接口与第三方依赖。
> 每条都指向"代码在哪、测试在哪"，而不是只给结论。

## 威胁模型

| 资产 | 威胁 | 缓解 |
| --- | --- | --- |
| 用户图片 | 被上传到服务器 | 默认零上传：全部处理在页面内，隐私用例拦截所有请求并断言不含图片内容 |
| 用户图片 | 通过 SVG 外链被外带 | SVG 白名单净化，拒绝 `script`、`foreignObject`、外链 `href`、事件属性 |
| 用户磁盘 | 覆盖/写入非预期目录 | 只能写入用户显式选择的目录句柄；文件名与目录段均做净化 |
| 生成结果 | 恶意文件名（`../`、控制字符） | `sanitiseSegment` 拒绝路径分隔符与保留名，ZIP 层二次校验 |
| 页面 API | 自动化工具越权 | 只接受浏览器已授权的 File/FileList/目录句柄；不解析任意路径；破坏性写入仍需用户手势 |
| 诊断信息 | 泄露本机路径/文件名 | 复制诊断与日志在产出前脱敏，E2E 断言不含 `/Users/` 与用户文件名 |

## 输入处理

- 格式识别按**签名**而非扩展名（`core/formats.ts`），伪扩展名不会被误判；损坏文件以稳定错误码返回。
- 解析上限先于解码生效：单文件字节、总字节、文件数、单边像素、总像素（`core/limits.ts`）——防止用畸形声明撑爆内存。
- EXIF 方向解析只读必要的 APP1 段，不做通用 TIFF 解析。

## SVG 净化

`core/svg-sanitize.ts` 采用**白名单**：

- 允许的元素：`svg/g/path/rect/circle/ellipse/polygon/polyline/line/defs/linearGradient/radialGradient/stop/clipPath`
- 允许的属性白名单，`href`/`xlink:href` 只允许 `#fragment`
- 拒绝脚本、`foreignObject`、`<use>` 外部引用、`on*` 事件属性、`javascript:` URL
- 净化失败 → 该文件按不支持处理，并给出可解释提示

测试：`core/svg-sanitize.spec.ts`（含危险样本）；E2E 格式矩阵覆盖 SVG 正常路径。

## 导出与写入

| 风险 | 处理 |
| --- | --- |
| 目录穿越 | `browser/zip.ts` 拒绝 `..`、绝对路径、空段；`browser/filename.ts` 净化每个段 |
| 覆盖既有文件 | 目录写入固定落在 `MemeJPG-Collage/YYYY-MM-DD/<job>/`，文件名带序号去重 |
| 下载名注入 | 文件名由模板生成（布局 + 尺寸 + 时间），用户输入不参与 |
| 编码格式伪装 | 编码后校验 `blob.type`，不匹配按 `COL-4003` 失败（`browser/encode.ts`） |

## 页面 API（自动化接口）

- 命名空间 `window.memejpgBatchCollage.v1`，只在当前页面有效。
- 只接受浏览器已授权的 `File`/`FileList`/`FileSystemHandle`；`generate` 前必须有素材，否则 `COL-7001`。
- 有并发保护（同一时刻只允许一个任务，`COL-7002`），并限制配置规模（`COL-7001`）。
- 不提供"读任意路径"或"写任意路径"的能力；目录写入完全依赖用户已经授予的句柄。
- 所有方法不抛异常，统一返回 `{ ok } / { ok:false, error:{ code, category, message } }`。

## 第三方与隐私

| 域名 | 用途 | 备注 |
| --- | --- | --- |
| `www.googletagmanager.com` / `www.google-analytics.com` | 页面级 PV | **不上报配置参数**：分享参数在分析脚本执行前就从地址栏移除（`index.html`） |
| `fonts.googleapis.com` / `fonts.gstatic.com` | 站点壳层字体 | 全站既有行为；自托管列为后续项（A-08） |

- 隐私红线有自动化用例：`tests/e2e/functional/privacy.spec.ts` 拦截生成全流程，断言无请求携带文件名、PNG 签名或 `data:image`；写请求只能同源或在白名单内。
- 分享链接只含白名单配置字段，不含素材信息（E2E 断言链接里没有文件名与 `data:`）。

## 依赖

| 依赖 | 用途 | 说明 |
| --- | --- | --- |
| `fflate` | ZIP 打包 | 纯 JS，无 WASM；ZIP 条目路径二次校验 |
| 其余 | Vue / Vuetify / vue-i18n 等站点既有依赖 | 未新增解析型依赖（无 SVG 解析库、无图像编解码库） |

## 已知限制

1. 无头环境无法自动验证 `showDirectoryPicker`（系统对话框），目录写入需人工确认。
2. Google Fonts 是站点壳层的既有第三方；离线时回退系统字体。
3. 不防御"用户自己选择把文件分享给第三方"这类操作——工具本身不外传。

## 复核清单（每次改动相关代码时）

```bash
npx vitest run sub/batch-image-collage/core/svg-sanitize.spec.ts \
  sub/batch-image-collage/browser/zip.spec.ts \
  sub/batch-image-collage/browser/filename.spec.ts
npx playwright test tests/e2e/functional/privacy.spec.ts --project=chromium
```
