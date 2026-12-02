# P0 完成度对账

> 目的：交付前把"已完成 / 部分完成 / 需人工"分清楚。每条都指向可执行的证据，
> 而不是一句"已实现"。最后更新：2026-12-02。

## 一句话结论

P0 里可以在本地自动化的部分**已全部完成**。剩余项只有三类：

1. 需要 Cloudflare 控制台操作的部署核对（O-03…O-10、A-14 的数值）；
2. 需要人工点击系统对话框的验证（K-13 的目录写入、取消后保留产物）；
3. 少量"更深一层"的审查（K-27 长会话内存曲线、K-28 逐色对、A-14 上限数值）。

P1（30 布局、动画、PlaywrightAdapter、分块渲染）不在本目标内。

## 数字摘要

| 指标 | 数值 |
| --- | --- |
| 提交数 | 80+ |
| 单元 / 组件测试 | 784 |
| E2E（一次完整矩阵） | chromium 100 passed / 1 skipped；preview 6 / 0；firefox 100 / 1；webkit 99 / 2（合计 305 passed / 4 skipped / 0 failed） |
| 视觉基线 | 141 张（chromium / firefox / webkit 各 47 张，按 project 隔离） |
| i18n | 8 语言 × 134 键 |
| 体积（gzip） | main 157.0 kB / collage 71.9 kB / total 263.4 kB |
| 4096² 端到端 | Chromium 464ms / Firefox 265ms / WebKit 435ms |
| 100 文件长跑 | 上传 173ms，端到端 565ms，堆 42.6MB |

跳过项均为"非参考引擎的视觉基线"（D-15 L3 禁止跨引擎比对），不是覆盖缺失。

**注意**：这些数字必须来自**互不并发的运行**。两个 Playwright 进程同时使用 `test-results/artifacts` 会互相删除 trace 文件，产生 `browserContext.close: ENOENT` 这类假失败——本轮就遇到过，单独重跑后 0 失败。

## 严格完成（有测试或脚本可复现）

| 阶段 | 内容 | 证据 |
| --- | --- | --- |
| A | 预设唯一数据源、格式 PoC、Playwright 调用、隐私/SVG/动图说明、素材清单、三端能力验证、画布上限、性能基线 | `AUDIT.md`、`tests/unit/fixtures.spec.ts`、`stress.spec.ts` |
| B | 主题/8 语言、类型模型、日志、工具链覆盖、路由级 SEO、sitemap、发布开关、Worker 消息协议、`sub/README.md` | `seo-canonical.spec.ts`、`protocol.spec.ts`、`seo.spec.ts` |
| C | 输入分类、缩略图与释放、排序、一键降级、降采样、格式矩阵、L2 格式指引 | `input-notices.spec.ts`、`order.spec.ts`、`recovery.spec.ts`、`formats.spec.ts` |
| D | 15 个 P0 布局、槽位不变量、确定性矩阵 | `layouts/*.spec.ts`、`determinism.spec.ts` |
| E | 尺寸/百分比/安全区/圆角/边框/阴影、JPEG 合成、浏览器上限表 | `spacing.spec.ts`、`encode-plan.spec.ts`、`canvas-limits.spec.ts` |
| F | 实时预览（同代码路径）、状态机、取消/暂停、心跳与卡住告警、诊断、刷新恢复、分享链接 | `preview.spec.ts`、`executor.spec.ts`、`batch-export.spec.ts` |
| G | ZIP、目录写入与回退、Web Share、离线与缓存上限、零外传 | `offline/*`、`privacy.spec.ts`、`share.spec.ts` |
| J1/J3 | `window.memejpgBatchCollage.v1`、`MCP.md`、稳定 testid | `automation/*`、`perf.spec.ts` |
| K | 764 单测、跨三端 E2E、L2 字节一致性、47 张视觉基线、i18n、体积预算、素材清单、安全审查 | `npm run check`、`determinism.spec.ts`、`test:visual`、`SECURITY.md` |

## 部分完成（明确缺口）

| 项 | 已做 | 缺什么 |
| --- | --- | --- |
| K-13 E2E 全流程 | 上传、生成、ZIP、断网、下载、重试分支 | 目录写入与"取消保留产物"需人工点击；30 布局属 P1 |
| K-27 性能预算 | 首屏 JS 与 HTML 壳预算、三档生成耗时、预览首响、100 文件长跑、内存采样 | 动画编码时长（P1）、长会话峰值内存曲线 |
| K-28 无障碍 | 键盘可操作、可访问名称、live region、`prefers-reduced-motion`、标题对比度 ≥ 4.5:1 | 逐色对（各组件 × 深浅主题）的完整审查 |
| A-14 托管上限 | `_redirects`/`_headers` 位置与 SPA 回退已验证 | Pages 单文件体积/文件数上限的具体数值 |

## 需人工或控制台（无法在本地自动化）

步骤写在 [`MANUAL-CHECKS.md`](./MANUAL-CHECKS.md)：每条含前置条件、操作步骤、期望结果与需要记录的字段，末尾有结果记录表。

| 项 | 原因 | 怎么做 |
| --- | --- | --- |
| O-03 双项目构建验证 | 需真实触发 Pages 构建 | 合并一处无害改动，确认官网与博客都成功 |
| O-04 博客 Node 版本 | 控制台设置 | 核对两侧一致 |
| O-05 变量名称清单 | 控制台加密变量 | 导出名称（值保持加密） |
| O-06 构建缓存评估 | 控制台开关 | 冷/热构建对比 |
| O-09 回滚演练 | 需要部署历史权限 | 发布→改坏→一键回滚→验证 |
| O-10 预览部署验证 | 需要 PR 预览域名 | 确认 `functions/`、`_headers`、SW 行为一致 |
| K-13 目录写入 | `showDirectoryPicker` 是系统对话框 | 手动选目录后生成，确认落在 `MemeJPG-Collage/YYYY-MM-DD/<job>/` |
| O-07 监视路径 | 建议已写入 `RELEASE.md` | 控制台收窄，注意保留 `blog/`、`functions/` |

## 不作为 P0 交付的（P1 范围）

- 11–30 号扩展布局、布局搜索/收藏
- GIF/APNG/WebP 动画输出
- `PlaywrightAdapter` TypeScript 包与浏览器 MCP 适配层
- 分块渲染（D-31 已决策：4096² 仅 464ms，分块引入接缝风险）

## 复现全部证据

```bash
npm run check                      # 类型 + lint + i18n + 单测 + 体积预算
npm run build && npm run verify:dist
npx playwright test --project=chromium
npx playwright test --project=firefox --project=webkit
npx playwright test --project=chromium-preview
npm run test:visual
```
