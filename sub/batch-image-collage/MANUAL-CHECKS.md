# 人工核对表

> 这些项目**无法在本地自动化**：要么需要在 Cloudflare 控制台操作，要么需要点击系统文件对话框，
> 要么需要真实的部署历史。每条都写成"前置条件 → 步骤 → 期望结果 → 要记录什么"，
> 执行时把结果填进最后的表格即可。
>
> 预计总耗时：约 40 分钟（不含等待构建的时间）。

## 1. O-03 双项目构建验证

**前置**：有权限在 Cloudflare Pages 查看两个项目（官网 `memejpg-website`、博客 `memejpg`）。

**步骤**

1. 在仓库里改一处无害内容（例如更新 `RELEASE.md` 里的一句话），提交并推送。
2. 打开 Cloudflare Pages → 官网项目 → Deployments，等构建完成。
3. 打开博客项目 → Deployments，确认同一次推送触发了构建。

**期望**：两个项目都成功；官网产物包含 `index.html`、`sw.js`、`_headers`、`_redirects`；博客产物根目录是博客页面。

**记录**：两个 deployment 的 id、构建耗时、Node 版本（构建日志开头会打印）。

**失败时**：先在构建日志里找第一条 error；若是依赖问题，对比两侧 `package.json` 的版本。

## 2. O-04 博客项目 Node 版本核对

**步骤**：Cloudflare Pages → 博客项目 → Settings → Environment variables → 记录 `NODE_VERSION`（或构建日志里 `vX.Y.Z`）。对官网项目做同样操作。

**期望**：两侧一致，且与 `package.json` 的 `engines`、`RELEASE.md` 的记录一致（当前期望 24）。

**记录**：官网 Node 版本、博客 Node 版本、是否一致。

## 3. O-05 构建变量名称清单

**步骤**：两个项目的 Settings → Environment variables，逐条记录**名称**（值保持加密，不要复制值）。

**期望**：官网至少包含 `NODE_VERSION`；若启用了博客跳过安装，应能看到对应变量名。名称与实际使用处的引用一致。

**记录**：变量名清单（两侧），以及任何"名字拼错但值看起来对"的疑点。

## 4. O-06 构建缓存评估

**步骤**

1. 记下当前"构建缓存"开关状态。
2. 在缓存关闭状态下完成一次构建，记录耗时。
3. 打开缓存，再推一次同样的改动，记录耗时。

**期望**：开启缓存后耗时下降；若没有下降或出现"依赖未更新"的怪问题，保持关闭。

**记录**：两次耗时、缓存开关状态、最终决策与理由。

## 5. O-07 监视路径收窄（可选）

**步骤**：Settings → Build → Watch paths，从 `*` 改为：

```
src/*
sub/*
public/*
functions/*
blog/*
index.html
vite.config.ts
package.json
package-lock.json
public/_redirects
public/_headers
```

**期望**：改动 `src/` 或 `sub/` 会触发构建；只改 `docs/` 不触发。

**陷阱**：漏掉 `blog/` 或 `functions/` 会导致"改了代码没部署"的静默故障。改完之后必须各推一次验证。

## 6. O-09 回滚演练

**前置**：有部署历史权限，且接受一次短暂的生产异常（建议在低峰期）。

**步骤**

1. 记录当前生产 deployment id（记作 A）。
2. 发布一个明显可见、但无害的改动（例如页脚文案加一个标记），确认上线，记作 deployment B。
3. Pages → Deployments → B 的上一版（A）→ Rollback。
4. 等约 1 分钟，刷新生产站确认回到旧版本。

**期望**：回滚后生产站显示旧文案；`/sw.js` 的 `VERSION` 回到旧值；离线仍可用。

**记录**：A/B 的 deployment id、回滚耗时、回滚后是否需要用"强制刷新"清缓存。

**注意**：Service Worker 的旧缓存会在下次访问时清理，因此回滚后首次访问可能仍显示旧资源——这是预期行为，不是回滚失败。

## 7. O-10 预览部署验证

**步骤**

1. 开一个 PR（哪怕是文档改动）。
2. 等 Pages 生成预览域名。
3. 在预览域名上依次检查：
   - `/tools/batch-image-collage` 能打开，标题正确；
   - `functions/` 提供的接口（若有）返回与生产一致的状态码；
   - `_headers` 生效：响应头里 `sw.js` 是 `no-store`；
   - `/tools/batch-image-collage` 的 `link[rel=canonical]` 指向 `https://memejpg.com/...`（不是预览域名）。

**期望**：四项全部符合。

**用脚本代替手工逐项检查**：

```bash
npm run check:live -- https://<preview>.pages.dev --require-tool
```

它会验证：工具页可访问且 canonical 指向生产域名、含 `SoftwareApplication` 结构化数据、`/sw.js` 是 JavaScript 且 `no-store`、`sitemap.xml` 含工具条目、SPA 回退未被破坏。退出码 1 即不合格，并逐条打印期望与实际。

**记录**：预览 URL、四项检查结果、与生产的差异（尤其 SW 行为）。

## 8. A-14 托管层上限数值

**步骤**：查阅 Cloudflare Pages 官方文档的 Files / 单文件大小上限，记录数值与文档链接。

**期望**：当前产物（约 263 kB gzip JS + 少量图片）远低于任何上限；把"当前产物大小 vs 上限"的比值写进 `AUDIT.md`。

## 9. K-13 目录写入（系统对话框，需人工抽查）

写入链路（权限、目录命名、文件去重）已由 `tests/e2e/functional/directory-write.spec.ts` 自动化；**剩下只有系统对话框本身**需要人工确认一次。

**前置**：Chrome/Edge（支持 `showDirectoryPicker`）。

**步骤**

1. 打开 `/tools/batch-image-collage`，上传 3 张图片。
2. 点"选择输出目录"，选一个空文件夹，授权读写。
3. 点"生成"，等待完成。
4. 打开该文件夹。

**期望**：出现 `MemeJPG-Collage/YYYY-MM-DD/<job-id>/` 目录，里面是生成的文件；同名文件不会互相覆盖。

**记录**：目录结构截图、文件名格式、日期是否为本地时区。

## 10. K-13 取消后保留已有产物 ✅ 已自动化

已由 `tests/e2e/functional/cancel.spec.ts` 覆盖：设置 3 张 4096px 输出，在第一张完成、第二张进行中时点击取消，断言阶段变为"已取消"、已完成产物仍可下载、界面不再声称"完成"。

仍建议人工抽查一次，因为自动化只覆盖 Chromium 的一条路径：

1. 上传 6 张图片，数量设为 3，生成一次。
2. 再点一次生成，在第二张进行时点"取消"。
3. 观察：结果是否保留、状态是否为"已取消"、诊断面板是否记录取消原因。

## 11. A-18a 既有 SEO 债（记录，暂不修）

**现象**：`blog.memejpg.com` 的 canonical 指向 `memejpg.pages.dev`，同一份博客内容存在两个域名。

**现状（已取证 2026-12-02，见 `DEPLOY-STATE.md`）**：

- `blog.memejpg.com` 的 canonical 指向 `https://memejpg.pages.dev/`（官网首页，不是博客）；
- `memejpg.com/blog` 的 canonical 正确；
- 同一份内容因此存在两个公开地址，且子域名那份把权重指向了第三个 origin。

**步骤**

1. 打开 `https://blog.memejpg.com` 与 `https://memejpg.com/blog`，确认 `<link rel="canonical">`；
2. 决定主域后执行 301（方案 A）或改该项目的 `url`（方案 B）；
3. 重跑 `npm run check-live -- https://memejpg.com --blog <最终地址>`，两条 A-18a 提示应消失。

**注意**：`blog.memejpg.com` 很可能由独立仓库构建（本仓库 `blog/_config.yml` 的 `url` 已正确），所以这项可能需要跨仓库操作。

---

## 执行结果记录

| 项 | 执行人 | 日期 | 结果 | 备注 |
| --- | --- | --- | --- | --- |
| O-03 双项目构建 | | | | |
| O-04 Node 版本 | | | | |
| O-05 变量名称 | | | | |
| O-06 构建缓存 | | | | |
| O-07 监视路径 | | | | |
| O-09 回滚演练 | | | | |
| O-10 预览部署 | | | | |
| A-14 Pages 上限 | | | | |
| K-13 目录写入 | | | | |
| K-13 取消保留 | | | | |
| A-18a 博客 SEO | | | | |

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
| K-13 目录写入 | 文件落在所选目录之外；或同名文件被覆盖；或日期不是本地时区 | 目录树截图 + 文件名 |
| K-13 取消 | 已生成的结果消失；或状态显示"完成"；或没有取消原因 | 取消时阶段 + 剩余结果数 |
| A-18a | canonical 指向的域名与站点公开域名不一致 | 文章 URL + canonical |

> 判定为缺陷时**不要**改文档迁就现状：把证据发回来，按真实问题修复。

全部完成后，把结果同步到 `P0-STATUS.md` 的对应行，并把计划里 O 阶段与 K-13 的复选框勾掉。
