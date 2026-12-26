# 法线贴图生成（`/tools/normal-map`）

在本地把高度图转换为切线空间法线贴图（PNG），明确强度、边界处理与绿通道方向；直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 添加 1 张栅格高度图（JPEG / PNG / WebP / GIF / AVIF / BMP；≤ 64 MB，单边 ≤ 8192 px，总像素 ≤ 16,777,216）
- 高度 = Rec.709 亮度 `round(0.2126 R + 0.7152 G + 0.0722 B)`；alpha 忽略
- 强度 1–20（默认 5）；边界 `Clamp`（边缘复制）或 `Wrap`（环绕）；绿通道 `OpenGL (Y up)` 或 `DirectX (Y down)`
- 中心差分计算切线空间法线：`dx=(hR-hL)*strength`、`dy=(hD-hU)*strength`；`n=normalize(-dx, green==='opengl'?dy:-dy, 1)`；输出 `R=nx*0.5+0.5`、`G=ny*0.5+0.5`、`B=nz*0.5+0.5`、`A=255`
- 平坦高度图输出 `(128,128,255)`；下载净化 PNG `*-normal.png`（剥离 EXIF/ICC/文本元数据）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 不是普通滤镜或边缘提取：输出为切线空间法线向量编码，不是灰度边缘图。
- 高度仅来自 Rec.709 亮度；alpha 忽略；输出 alpha 恒为 255。
- 限额：文件 ≤ 64 MB；单边 ≤ 8192 px；总像素 ≤ 16,777,216；超出返回 `NORMAL-1004`。
- 全部在本地浏览器处理，不上传图片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张高度图。
2. 设置强度、边界与绿通道方向。
3. 点击“开始处理”，预览并下载法线 PNG。

## 上游参考

清单固定版本：`TechStark/opencv-js` `@techstark/opencv-js@5.0.0-release.1`（Apache-2.0；npm `gitHead` `d6c1aa6ee58eba06a43514abe440aa3e736434ab`；GitHub tag `v5.0.0-release.1` 为 lightweight tag，直接指向 commit `d6c1aa6ee58eba06a43514abe440aa3e736434ab`，2026-12-26 复核；固定 revision `LICENSE` 为 Apache-2.0，无 `NOTICE` 文件）。清单额外来源 `opencv/opencv` `5.1.0`（Apache-2.0；tag `5.1.0` annotated tag 对象 `dd8d9c3833e6fbda076660cfbf2ae45611723481`，peeled commit `e4f78fbcf1a773fbed69e14500e8b734963eb585`，2026-12-26 复核；固定 revision `LICENSE` 为 Apache-2.0，无 `NOTICE` 文件）。本工具未复制上游代码、未引入运行时依赖；`core/normal-map.ts` 为独立中心差分法线实现。

## 自动化

页面 API 命名空间：`window.memejpgNormalMap.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享解码、队列与 i18n 位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/normal-map
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b10.spec.ts --project=chromium
```
