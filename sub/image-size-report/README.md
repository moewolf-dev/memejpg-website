# 图片尺寸清单（`/tools/image-size-report`）

批量读取图片头部尺寸与字节数，本地导出 CSV 或 JSON 清单。直接挂在官网内，不新增二级域名或部署项目。

## 用户能做什么

- 批量添加最多 100 张栅格图片（JPEG、PNG、GIF、WebP、BMP；拒绝 SVG）；单张 ≤ 64 MB
- 只读取文件头部（前 1 MB）解析宽高，不把图片上传到任何服务器
- 逐项显示文件名、格式、宽高与字节数；损坏或不支持的头部逐项记录错误码，不中断批次
- 下载 CSV 或 JSON 清单（包含成功项与失败项）
- 全部 8 种界面语言、版本化页面 API / MCP 接口

## 重要限制

- 支持 JPEG、PNG、GIF、WebP、BMP 头部；其他格式或损坏文件返回 `SIZE-1003`。
- 只报告头部存储的宽高，不按 EXIF 方向旋转（方向纠正见 B1 的 `/tools/exif-cleaner`）。
- 全部在本地浏览器处理，不上传照片，不需要登录，也不请求第三方接口。

## 使用步骤

1. 添加一张或多张图片。
2. 点击“开始处理”，查看尺寸、格式与字节数清单。
3. 下载 CSV 或 JSON 报告。

## 上游参考

清单固定版本：`nodeca/probe-image-size` tag `7.5.0`，commit `55ab15a2ae532c21dbb4569344279faf3c2f4436`，MIT。本工具为控制冻结包体使用紧凑的本地头部解析器（与上游格式解析思路一致），不引入运行时依赖。

## 自动化

页面 API 命名空间：`window.memejpgImageSizeReport.v1`，详见 [MCP.md](./MCP.md)。

## 开发

共享队列、i18n 与下载工具位于 [`../image-toolkit/`](../image-toolkit/README.md)。

```bash
npx vitest run sub/image-toolkit sub/image-size-report
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright test tests/e2e/functional/image-toolkit-b2.spec.ts --project=chromium
```
