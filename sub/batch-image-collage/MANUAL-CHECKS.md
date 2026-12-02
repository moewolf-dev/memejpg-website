# 人工核对表（剩余项）

> 结论先说：**P0 里能在本地自动完成的部分已经全部完成**（789 单测、四 project E2E、141 张视觉基线、四类门禁）。
> 下面剩下的只有两类，性质不同：
>
> - **A 类：需要登录 Cloudflare 账号**（我没有凭据，无法代替你操作）；
> - **B 类：需要在浏览器里点一次系统对话框**（`showDirectoryPicker`，Playwright 无法点击系统 UI）。
>
> 其余原清单项已经落地为自动化或文档，不再需要人工：构建变量清单、构建耗时基线、工具页/Worker/sitemap/canonical 的线上核对，都已有脚本或数据。

## A 类：需要 Cloudflare 控制台（7 项）

### A1. 部署后核对线上（对应 O-10）——一条命令，不再是人工逐项看

```bash
npm run check:live -- https://<预览或生产域名> --require-tool          # 静态检查
npm run check:live -- https://<预览或生产域名> --require-tool --rendered # 另加浏览器检查
```

- **静态检查**（直接读 HTTP）：sitemap 是否含工具条目、`/sw.js` 是否为 JS 且 `no-store`、SPA 回退是否仍返回应用外壳；
- **`--rendered`**：用 Chromium 打开工具页，核对 `canonical` 指向生产域名、结构化数据是 `SoftwareApplication`、标题正确。**这两项是 JS 运行时写入的，只抓 HTML 会误报**，所以单独开关。

退出码 1 即不合格，并逐条打印期望与实际。

**已在本机验证过两种状态**：

- 对本地构建产物（`vite preview`）跑 `--require-tool --rendered` → 通过，title 与 canonical 均正确；
- 对当前生产（尚未部署）跑 `--require-tool` → 失败并明确提示"工具不在此次部署中"；不带该参数则只提示、退出码 0。

**当前生产状态**：工具尚未部署（详见 `DEPLOY-STATE.md`）。

### A2. 双项目构建（O-03）

**本地侧已等价验证**：`npm run build`（含 `build:blog` + 类型检查 + `build-only`）在 13.4 秒内通过，产物通过 `verify-dist`（179 文件 / 最大 1.28 MB / 9 条 header / 10 条 redirect）。

**仍需控制台确认**：同一次推送是否同时触发官网（输出 `dist`）与博客（输出 `public`）两个项目，以及构建日志里的 Node 版本。

### A3. Node 版本（O-04）

期望 24（`package.json` 的 `engines` 为 `>=22 <25`）。控制台逐项核对两个项目的 `NODE_VERSION`。

### A4. 构建变量名（O-05）

代码用到的名称已盘点完毕，见 `DELIVERY.md` 的"环境变量"一节：`NODE_VERSION`、`VITE_COLLAGE_ENABLED`、`BLOG_SKIP_INSTALL`、`BLOG_INSTALL`。控制台只需核对**名称**是否存在、拼写是否一致（值保持加密）。

### A5. 构建缓存（O-06）

本地基线：`build-only` 2.4s、`build:blog` 1.4s、完整 `build` 13.4s（含依赖检查）。控制台开关后对比一次即可。

### A6. 监视路径（O-07，可选）

收窄到 `src/*`、`sub/*`、`public/*`、`functions/*`、`blog/*`、`index.html`、`vite.config.ts`、`package.json`、`package-lock.json`。
**必须保留 `blog/` 与 `functions/`**，否则会出现"改了代码没部署"的静默故障。

### A7. 回滚演练（O-09）

发布 → 故意改坏 → 控制台一键回滚 → 重跑 A1 命令应仍通过。记录 deployment id 与耗时。
注意：回滚后首次访问可能仍显示旧资源，那是 Service Worker 旧缓存，属预期行为。

## B 类：需要点一次系统对话框（1 项）

### B1. 目录写入的对话框本身

写入链路（权限、`MemeJPG-Collage/YYYY-MM-DD/<job>/` 命名、文件去重）已由 `tests/e2e/functional/directory-write.spec.ts` 用假句柄自动化；只有系统对话框无法脚本化。

**步骤**：Chrome/Edge 打开工具 → 上传 3 张 → 点"选择输出目录"→ 选空文件夹并授权 → 生成 → 打开该文件夹确认结构。
详见的判定标准见下节表格。

## 如何判定"这是缺陷"而不是"我看错了"

| 项 | 判为缺陷的条件 | 需要附上的证据 |
| --- | --- | --- |
| O-03 | 同一次推送只有一侧构建；或产物缺 `index.html`/`sw.js`/`_headers`/`_redirects` | 两个 deployment id + 缺失文件名 |
| O-04 | 两侧 Node 主版本不同且都没写进 `RELEASE.md` | 两侧版本号 |
| O-05 | 代码里引用的变量名在控制台不存在（构建时值为 undefined） | 变量名 + 引用位置 |
| O-06 | 开启缓存后依赖未更新（构建产物用了旧版本） | 两次构建日志中的依赖版本行 |
| O-07 | 改 `src/` 或 `sub/` 未触发构建；或改 `blog/` 未触发博客构建 | 变更文件路径 + 是否触发 |
| O-09 | 回滚后生产站仍是新版本（等 5 分钟再确认，排除缓存） | deployment id + 回滚耗时 + 实际版本 |
| O-10 | 预览域名的 canonical 指向预览域名；或 `/sw.js` 可被缓存 | `curl -I` 输出 + canonical 的 href |
| B1 目录写入 | 文件落在所选目录之外；或同名文件被覆盖；或日期不是本地时区 | 目录树截图 + 文件名 |

> K-13 的取消行为、目录写入链路已自动化，不再出现在此表。
> A-18a 已按用户决定关闭（D-32）：博客保持现状，本工具不改动它。

> 判定为缺陷时**不要**改文档迁就现状：把证据发回来，按真实问题修复。

全部完成后，把结果同步到 `P0-STATUS.md` 的对应行，并把计划里 O 阶段与 K-13 的复选框勾掉。
