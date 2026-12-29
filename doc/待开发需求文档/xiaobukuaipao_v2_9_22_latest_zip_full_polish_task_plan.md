# 小步成长乐园（xiaobukuaipao）V2.9.22 深度打磨与回归修复任务清单

> **文档说明**：本清单基于最新上传的 `src.zip`（较 `9bf8097f` 基线变更 157 个文件、新增/管理端 21 个文件，全库 JS/MJS 静态语法检查 0 报错）的 3 路并行审计结果汇总生成，共 **24 项已验证问题**，拆解为 **18 个可独立执行的顺序小任务（T01–T18）**。
>
> 执行者看不到此前的对话记录，因此本文档包含**全部必要的设计基线、真实仓库路径、问题行号、根因说明、具体改动要求、验收标准与验证命令**。请严格按 T01 → T18 顺序逐项执行，每完成一项运行对应验证命令后再进入下一项。

---

## 一、项目与设计基线（执行前必读）

- **技术栈**：Vue 3.5.47 + Tailwind CSS v4.3.5 + Vite 8（学生端 `frontend/`、管理端 `frontend/admin/`）+ Node.js ESM 后端（`backend/server/`）+ PocketBase 云端同步 + 共享模块（`shared/`）。
- **压缩包路径提示**：本次上传包在 Windows PowerShell 打包时将 `frontend/src` 与 `frontend/admin/src` 压平到了同一目录；本清单中所有路径均已还原为**真实仓库路径**（管理端文件统一标注为 `frontend/admin/src/...`，学生端为 `frontend/src/...`）。
- **色彩与学科语义基线**：
  - 数学模块：主色 `sky-*`（禁止混用英语 `indigo-*`）
  - 英语模块：主色 `indigo-*`（禁止误用 `violet-*` 作为英语打卡气泡主色）
  - 语文模块：主色 `amber-*` / `emerald-*`（遵循组件既有语文语义）
  - 深色模式机制：学生端组件内无 `dark:` 前缀，**100% 依赖 `frontend/src/style.css` 中 `html[data-theme='dark']` 选择器白名单**映射。
- **边框、圆角与字号基线**：
  - 顶层容器 / 弹窗：`border-2 rounded-3xl`
  - 子卡片 / 答题区：`border-2 rounded-2xl`
  - 徽章 / 标签：`border rounded-full` 或 `border rounded-xl`
  - 最小字号：辅助标注不低于 `text-[11px]`，按钮与正文不低于 `text-xs`（12px），避免 `text-[10px]`。
  - 触控热区：移动端可点击按钮/图标热区目标 `>= 40px × 40px`（优先 `44px × 44px`）。
- **对比度基线（WCAG AA）**：
  - 白底可读辅助文字使用 `text-stone-500`（对比度 4.83:1）或 `text-stone-600`，避免用 `text-stone-400` 承担可读正文。
  - `bg-amber-50` 激活态文字使用 `text-amber-700`（对比度 4.86:1），替代 `text-amber-600`（3.06:1）。
- **统一命名与文案基线**：
  - 三科模拟卷统一称呼为 **「模拟卷」**（不在同一产品内混用「互动卷」「自定义数学互动卷」「真题精选库」）。
  - 管理端发布时效统一文案：**「已保存并发布，学生端刷新后生效」**。
  - 面向家长/管理员的界面禁止暴露 `PocketBase`、`Dry Run`、`Schema Prompt`、`merge`/`skip`、原始题型英文枚举（`quiz`/`order`/`judge`/`match`/`offlineTask`）、本地命令 `npm run server`、服务路径 `backend/data/curriculum.json` 及明文默认密码 `admin123`。

---

## 二、总览表（24 项发现 → 18 个任务）

| 阶段 | 任务 | 优先级 | 覆盖问题 | 核心文件 | 状态 | Commit | 验证结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Phase A：P0 阻断与核心回归 | T01 | P0 | 管理端探索模块双重 `JSON.stringify` | `ExplorePanel.vue`, `ExploreImportModal.vue` | 已完成 | `aaf4517` | `frontend/admin/src/` 全目录 `body:\s*JSON\.stringify` 仅剩 `LoginView.vue:93`（原生 `fetch`，非 `api()`）；`build:admin` 过（4 个写操作实网联调见未验证项） |
| Phase A：P0 阻断与核心回归 | T02 | P0 | `/manage-api/sync/manifest` ETag 遗漏 `rolloutPercent` | `curriculum-routes.mjs` | 已完成 | `aaf4517` | `etag` 与 `jsonBufferCache` key 已追加 `-g${rolloutPercent}`；`node --check` 与 `test_backend.mjs` 过（线上动态改灰度实抓 `curl` 见未验证项） |
| Phase A：P0 阻断与核心回归 | T03 | P0 核查 | 管理端 `api.js` 相对路径导入核查 | `frontend/admin/src/api.js` | 已完成 | —（只读核查） | `frontend/admin/src/api.js:2` `../../../shared/date-rng.mjs` 正确，`frontend/src/api.js` 不存在；双端构建解析通过 |
| Phase A：P0 阻断与核心回归 | T04 | P0 | 深色模式 `html[data-theme='dark']` 白名单缺口 | `frontend/src/style.css` | 已完成 | `aaf4517` | Playwright 实测 `emerald700`=`#6ee7b7`、`sky700`=`#7dd3fc`、`amberBorder`=`#44403c`、`emeraldBg30`=`#322d2b`、`fromWhiteBg`=`#322d2b`/`none`、`slate800`=`#e7dfd5`（6 核心页面深色人工目检见未验证项） |
| Phase A：P0 阻断与核心回归 | T05 | P0 | `AppHeader.vue` 图标与头像按钮 `<44px` 热区 | `AppHeader.vue`, `frontend/src/style.css` | 已完成 | `aaf4517` | 已增 `.touch-hit-expand-xy`、头像升至 `40×40`、图标按钮 `w-9 h-9 md:w-[44px] md:h-[44px]`；`build` 与 `qa-check-all` 过（登录态 360px 实机测量 `::after` 见未验证项） |
| Phase B：后端 API 与同步一致性 | T06 | P1 | 5 个后端路由丢弃 async `sendJson` Promise | `*-routes.mjs`（5 个文件） | 已完成 | `aaf4517` | `backend/server/routes/*.mjs` 零 `sendJson(...), true` 与零未 `await` 调用；全量 `.mjs` `node --check` 与 19 项后端 API 单测过 |
| Phase B：后端 API 与同步一致性 | T07 | P1 | `pipeline.run()` 过早快照 `state` 回滚并发操作 | `backend/server/lib/pipeline/index.mjs` | 已完成 | `aaf4517` | 代码核对确认 `snapshot = structuredClone(state)`（L155）位于 `await fetchFeedTheme(...)`（L153）之后且 `if (snapshot !== null)` 才回滚（公网延迟源并发故障注入见未验证项） |
| Phase B：后端 API 与同步一致性 | T08 | P1 | `audit.mjs` 首次 `append()` 内存缓存重复 | `backend/server/services/audit.mjs` | 已完成 | `aaf4517` | `smoke_v2922_backend.mjs` 冷启动首次 `append()` 实测 `cacheLen=1 fileLines=1` |
| Phase B：后端 API 与同步一致性 | T09 | P1 | `contentSync.js` 增量同步不删除已移除词条 | `frontend/src/api/contentSync.js` | 已完成 | `aaf4517` | 完整 manifest 对账分支（`!usedFullCurriculum && hasManifestTerms && manifestTermIds.length > 0`）清理已删键并递增 `changedCount`；子代理单测过 |
| Phase B：后端 API 与同步一致性 | T10 | P2 | `papers-store.mjs` 未使用 `fileCache.read()` 与 `runtime.js` 空单元崩溃 | `papers-store.mjs`, `runtime.js` | 已完成 | `aaf4517` | `smoke_v2922_backend.mjs` 实测外部改写 `papers.json` 后 `before=1 -> after=2`；`generateEnginePaper({ units: [] }, 'm_empty')` 安全返 `{ modeId, title, questions: [] }`；`test_math_engine.mjs` 8/8 过 |
| Phase C：学生端视觉、动画与小屏 | T11 | P1 | 跨学科配色泄漏（数学用 `indigo-*`、英语用 `violet-*`） | `MathPaperHall.vue`, `AppHeader.vue` | 已完成 | `aaf4517` | `MathPaperHall.vue` 全改为 `sky-*`/`blue-50`，`AppHeader.vue` 英语气泡改 `indigo-500`；`build` 过 |
| Phase C：学生端视觉、动画与小屏 | T12 | P1 | 顶层 Tab/学科切换与进度条缺失过渡动画 | `App.vue`, `StudyHub.vue`, `MathModule.vue`, `DailyHub.vue` | 已完成 | `aaf4517` | Playwright 实测切换底部导航 `0` 条 Vue `<Transition>` 警告、`0` 报错；`DailyHub` 进度条已加 `transition-[width] duration-300 ease-out` |
| Phase C：学生端视觉、动画与小屏 | T13 | P1 | 低对比度 `text-stone-400`/`text-amber-600` 与 57 处 `text-[10px]` | `AppNav.vue`, `DailyHub.vue`, `ChallengeMapView.vue` 等 | 已完成 | `aaf4517` | `frontend/src/` 全目录 `text-[10px]` 扫描 **`0` 处**；`AppNav` 激活态改 `text-amber-700`；`text-stone-400` 仅留 38 处禁用/装饰/打印编号 |
| Phase C：学生端视觉、动画与小屏 | T14 | P2 | 90 处 `border-3/4` 混用与圆角层级收敛 | `PaperQuestionCard.vue`, `MathPaperHall.vue`, `FocusModule.vue` 等 | 已完成 | `aaf4517` | `frontend/src/` 全目录 `\bborder-[34]\b` 扫描 **`0` 处**（统一收敛为 `border-2` / `border`） |
| Phase C：学生端视觉、动画与小屏 | T15 | P2 | 360px 窄屏拥挤与绝对定位按钮重叠 | `DecimalShiftLab.vue`, `ChallengeMapView.vue`, `PinyinLab.vue`, `ChineseDictation.vue` | 已完成 | `aaf4517` | Playwright `360×800` 首屏与导航切换均 `scrollW=360, innerW=360`（无横向滚动）；`DecimalShiftLab`/`ChallengeMapView`/`PinyinLab`/`ChineseDictation` 真机子页目检见未验证项 |
| Phase D：管理端交互、命名与脱敏 | T16 | P1 | `PapersPanel` 与 `ExplorePanel` 删除无确认且无防连击 | `PapersPanel.vue`, `ExplorePanel.vue` | 已完成 | `aaf4517` | Playwright 实测 `ExplorePanel` 点删除弹出 `ConfirmDialog`、`取消` 后 `DELETE` 调用数 `0`；`busyId` 防连点已绑定（双面板实网 `DELETE` 见未验证项） |
| Phase D：管理端交互、命名与脱敏 | T17 | P1/P2 | 管理端缺失 `--breakpoint-xs`、九宫格孤儿卡与弹窗/抽屉细节 | `frontend/admin/src/style.css`, `OverviewPanel.vue`, `ConfirmDialog.vue` 等 | 已完成 | `aaf4517` | `frontend/admin-dist/*.css` 含 `420px` 媒体查询；Playwright 实测桌面 `OverviewPanel` 为 `3` 列（3×3）、`360px` 抽屉 `<aside>` 为 `role="dialog" aria-modal="true"` |
| Phase D：管理端交互、命名与脱敏 | T18 | P1/P2 | 命名与发布时效统一、去开发术语、密码脱敏及废弃 SW 提示 | `AuthView.vue`, `sync.js`, `LoginView.vue`, `AudioPanel.vue` 等 | 已完成 | `aaf4517` | 主代理构建扫描抓出并修复 `LoginView.vue` `admin123`（Vue 模板静态提升未擦除）与 `DataPanel.vue` `backend/data/curriculum.json`；重打 `admin-dist` 后双端产物 **6 类敏感词 `0` 命中**；`AudioPanel` 筛选计数已修复（实点复选框联动见未验证项） |

---

## 三、Phase A：P0 阻断性 Bug 与核心回归

### T01：修复管理端探索模块双重 `JSON.stringify` 导致新建/编辑/切换/导入全部 HTTP 400

- **要改哪些文件**：
  - `frontend/admin/src/components/ExplorePanel.vue`（约 L406、L409、L424）
  - `frontend/admin/src/components/ExploreImportModal.vue`（约 L154）
  - 参考只读：`frontend/admin/src/api.js`（约 L46）
- **具体做什么**：
  - **根因**：`frontend/admin/src/api.js:L46` 内部已对传入的 `body` 调用一次 `JSON.stringify(body)`；但 `ExplorePanel.vue` 与 `ExploreImportModal.vue` 在调用 `api(...)` 前又手动做了一次 `JSON.stringify(payload)`，导致后端 `readJsonBody` 解析一次后得到的是字符串而非对象/数组，稳定返回 HTTP 400 `请求体需为数组或包含 items 数组`。
  - **改动**：移除 `ExplorePanel.vue:L406, L409, L424` 与 `ExploreImportModal.vue:L154` 外层的 `JSON.stringify(...)`，直接传递原始 JS 对象/数组：
    ```js
    // 修复前：body: JSON.stringify(payload)
    // 修复后：body: payload
    ```
  - 顺手全局搜索 `frontend/admin/src/` 下所有 `JSON.stringify(` 调用点，确认没有其他 `api(..., { body: JSON.stringify(...) })` 的重复序列化。
- **验收标准**：
  - 管理端「探索」模块新建、编辑、启用/禁用切换、批量导入 4 个写操作均发送标准 JSON 对象/数组请求体，不再出现双重引号转义（`"\"{...}\""`）。
  - 全部 4 个操作在后端联调下不再返回 HTTP 400 `请求体需为数组或包含 items 数组`。
- **如何验证**：
  - 执行：`rg -n "body:\s*JSON\.stringify" frontend/admin/src/`（预期 0 匹配）。
  - 在管理端打开浏览器 DevTools Network 面板，分别执行一次新建、编辑、状态切换、导入，确认 Request Payload 为 JSON 对象/数组而非字符串，HTTP 状态为 200/201。

---

### T02：修复 `/manage-api/sync/manifest` ETag 与缓冲缓存遗漏 `rolloutPercent`

- **要改哪些文件**：
  - `backend/server/routes/curriculum-routes.mjs`（约 L209、L296–L303）
  - 参考只读：`backend/server/lib/pipeline/index.mjs`（约 L341–L360）
- **具体做什么**：
  - **根因**：`curriculum-routes.mjs` 生成 `/manage-api/sync/manifest` 的 `etag` 与 `jsonBufferCache` 键时未纳入 `rolloutPercent`（灰度百分比）。当管理员将 `rolloutPercent` 从 `100` 调整为 `0` 回滚时，即使客户端不带 `If-None-Match` 仍命中旧缓冲返回 `100`，带 `If-None-Match` 则错误返回 `304`。
  - **改动**：在 `curriculum-routes.mjs:L299` 构造 `etag` 时追加灰度值后缀：
    ```js
    const etag = `${baseEtag}-g${packsInfo?.rolloutPercent ?? 100}`
    ```
    （请以该文件现有 `etag` 变量名与 `packsInfo` 字段名为准；同时确认 `L209` 及 `L296–L303` 范围内 `jsonBufferCache` 的缓存 key 使用了更新后的 `etag`。）
- **验收标准**：
  - 仅修改 `rolloutPercent`（例如 `100` → `0`）且不改其他词库内容时，`/manage-api/sync/manifest` 的 `ETag` 必然变化。
  - 客户端携带旧 `ETag` 请求时返回 `200` 及最新 `rolloutPercent: 0`，不再返回 `304` 或陈旧的 `100`。
- **如何验证**：
  - 执行：`node --check backend/server/routes/curriculum-routes.mjs`（退出码 0）。
  - 启动后端后连续执行两次 `curl -i http://localhost:<port>/manage-api/sync/manifest`，在两次之间将灰度从 `100` 改为 `0`，确认第二次响应 `ETag` 不同且 body 中的 `rolloutPercent` 立即变为 `0`。

---

### T03：核查管理端 `frontend/admin/src/api.js` 中 `shared/date-rng.mjs` 相对路径导入

- **要改哪些文件**：
  - 仅核查，确认有误才修改：`frontend/admin/src/api.js`（约 L2）
- **具体做什么**：
  - **背景说明**：在压平后的 `src.zip` 中，`api.js:L2` 出现 `import { localDateStr } from '../../../shared/date-rng.mjs'`。在**真实仓库路径** `frontend/admin/src/api.js` 下，向上 3 级正好到达仓库根目录的 `shared/date-rng.mjs`（合法）；只有当该文件被误放到 `frontend/src/api.js`（向上 2 级）时才会断链。
  - **改动**：确认 `frontend/admin/src/api.js` 所在层级以及 `frontend/src/` 下是否存在误复制的 `api.js`。**严禁盲目将 `frontend/admin/src/api.js` 的 `../../../` 改为 `../../`**。如果确实在 `frontend/src/` 下发现了多余的管理端 `api.js` 副本，再按仓库实际引用清理。
- **验收标准**：
  - `frontend/admin/src/api.js:L2` 的相对路径能正确解析到仓库根目录 `shared/date-rng.mjs`。
  - 学生端与管理端 `vite build` 均无 `Cannot resolve '../../../shared/date-rng.mjs'` 报错。
- **如何验证**：
  - 执行：`ls -la frontend/src/api.js frontend/admin/src/api.js shared/date-rng.mjs` 确认真实位置。
  - 执行管理端与学生端构建命令确认导入解析成功。

---

### T04：补齐学生端深色模式 `html[data-theme='dark']` 覆盖白名单

- **要改哪些文件**：
  - `frontend/src/style.css`（约 L54–L215）
- **具体做什么**：
  - **根因**：学生端组件内 0 处 `dark:` 前缀，深色模式完全依赖 `frontend/src/style.css` 中 `html[data-theme='dark']` 手动白名单，当前存在大量漏网类名导致深色模式下出现白底刺眼、深色字看不清、高亮边框扎眼：
    - **漏网深色文字（340+ 处）**：`text-emerald-700`（84）、`text-rose-700`（78）、`text-sky-700`（67）、`text-amber-700`（52）、`text-indigo-700`（51）、`text-violet-700`（10）、`text-cyan-900`（4）、`text-emerald-950`（3）、`text-sky-950`（2）、`text-slate-800`、`text-slate-700`。
    - **漏网渐变起点/终点**：`from-white`（17）、`from-blue-50`、`from-indigo-50/70` 及对应的 `via-*` / `to-*` 浅色渐变类。
    - **漏网边框（200+ 处）**：`border-amber-300`（63）、`border-emerald-300`（27）、`border-indigo-100`（24）、`border-rose-300`（23）、`border-sky-100`（21）、`border-rose-100`（21）、`border-sky-300`（20）、`border-amber-100`（14）、`border-indigo-300`（10）、`border-cyan-200`（6）。
    - **漏网半透明背景**：`bg-white/25`（8）、`bg-emerald-50/30`（5）、`bg-emerald-50/40`（3）、`bg-teal-50/60`（3）、`bg-stone-50/40`（2）、`bg-indigo-100/80`（2）、`bg-teal-100/70`（2）、`bg-amber-100/80`（2）、`bg-cyan-100`（2）。
  - **改动**：在 `frontend/src/style.css` 的 `html[data-theme='dark']` 规则块中补齐以上 Tailwind v4 转义类选择器映射（保持与文件既有 `html[data-theme='dark']` 风格一致，注意 `/` 与 `[` 需按 CSS 转义为 `\/` 等）：
    - 上述文字类统一映射为高可读浅色（主/深色文字 `#e7dfd5`，或对应柔和语义浅色变量，确保对比度 `>= 4.5:1`）。
    - 上述浅色渐变起点/中间/终点类映射到 `var(--xb-surface-soft)` 或透明叠加深底。
    - 上述边框类统一映射为 `var(--xb-border)`（或同色系低亮度深边框）。
    - 上述半透明浅色背景统一映射为 `var(--xb-surface-soft)` 或低透明度深色语义底。
- **验收标准**：
  - 切换深色模式后，在学生端首页、每日任务、数学/语文/英语模拟卷、挑战地图、错题库等核心页面肉眼检查无刺眼纯白卡片、无深色字压深底、无高饱和亮色边框残留。
  - 所有列出的漏网类名在 `frontend/src/style.css` 中均有对应 `html[data-theme='dark']` 覆盖规则。
- **如何验证**：
  - 构建前端并在浏览器将主题切到深色（`document.documentElement.dataset.theme = 'dark'`），逐一打开上述 6 个页面截图复查，并抽检 3 个 `text-emerald-700`、`text-sky-700`、`border-amber-300` 元素的 `getComputedStyle` 计算色值。

---

### T05：修复 `AppHeader.vue` 顶部图标与头像选择按钮 `<44px` 触控热区问题

- **要改哪些文件**：
  - `frontend/src/components/AppHeader.vue`（约 L46–L56、L158–L165、L168–L175、L190–L199）
  - `frontend/src/style.css`（约 L505–L515）
- **具体做什么**：
  - **根因**：`style.css:L505–L515` 的 `.touch-hit-expand::after` 仅在垂直方向扩展（`top/bottom: -8px; left/right: 0`），导致主题/静音/家长模式按钮在 360px 手机上宽度仅 `28px`（`sm` 为 `32px`，`md+` 为 `38px`）。同时头像选择按钮 `AppHeader.vue:L51`（`w-7 h-7`）完全没有任何热区扩展，实际触控面积仅 `28×28px`。
  - **改动**：
    1. 在 `frontend/src/style.css` 新增（或扩展）.touch-hit-expand-xy 伪元素规则：确保 `left: -4px; right: -4px; top: -8px; bottom: -8px;`。
    2. `AppHeader.vue:L46` 头像选择容器改为 `flex-wrap gap-1.5`，`L51` 头像按钮升级为 `min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl tablet-touch-btn`。
    3. `AppHeader.vue:L158–L165, L168–L175, L190–L199` 三个顶部图标按钮升级为 `w-9 h-9 md:w-[44px] md:h-[44px]` 并应用 `.touch-hit-expand-xy`。
- **验收标准**：
  - 360px 宽度下，头像选择按钮实体尺寸 `>= 40×40px` 且换行不溢出；主题/静音/家长按钮的 `::after` 有效点击热区宽 `>= 44px`、高 `>= 44px`。
  - 桌面端与平板端顶部导航不折行、不遮挡标题或积分徽章。
- **如何验证**：
  - 浏览器 DevTools 切至 `360×800` 视口，选中各按钮运行：
    `getBoundingClientRect()` 检查实体尺寸，并对 `.touch-hit-expand-xy` 检查 `getComputedStyle(el, '::after')` 的 `top/bottom/left/right` 与实际点击范围。

---

## 四、Phase B：后端 API 稳定性、并发与同步一致性

### T06：修复 5 个后端路由丢弃 async `sendJson` Promise 导致的 `unhandledRejection`

- **要改哪些文件**：
  - `backend/server/routes/papers-routes.mjs`（约 L15, 25, 31, 33, 39, 46, 54, 56, 61, 63）
  - `backend/server/routes/explore-routes.mjs`（约 L45, 51, 53, 59, 66, 74, 76, 81, 83）
  - `backend/server/routes/pipeline-routes.mjs`（约 L12, 27, 38, 48, 57, 61, 74, 76, 83, 84）
  - `backend/server/routes/audio-routes.mjs`（约 L10, 16, 21, 23, 26, 31, 33）
  - `backend/server/routes/ai-routes.mjs`（约 L158–L211 区间内所有 `sendJson` 调用）
- **具体做什么**：
  - **根因**：上述 5 个路由文件使用逗号表达式 `return sendJson(...), true`，导致 `sendJson` 返回的异步 Promise 被直接丢弃，脱离了 `backend/server/index.mjs` 外层的 `try/catch` 捕获范围，一旦序列化或写响应出错将触发未处理的 `unhandledRejection`。
  - **改动**：将所有 `return sendJson(...), true`（以及未 `await` 的 `sendJson(...)` 分支）统一改写为：
    ```js
    await sendJson(...);
    return true;
    ```
    同时确保所在路由处理函数均带有 `async` 关键字。
- **验收标准**：
  - 上述 5 个路由文件中不存在 `return sendJson(.*),\s*true` 或未 `await` 的 `sendJson(` 语句。
  - 所有 5 个文件均通过 `node --check` 语法检查。
- **如何验证**：
  - 执行：`rg -n "sendJson\([^)]*\),\s*true" backend/server/routes/`（预期 0 匹配）。
  - 执行：`for f in backend/server/routes/*.mjs; do node --check "$f"; done`（全部退出码 0）。

---

### T07：修复 `pipeline.run()` 过早快照 `state` 导致并发审批操作被回滚

- **要改哪些文件**：
  - `backend/server/lib/pipeline/index.mjs`（约 L145–L154、L219–L222）
- **具体做什么**：
  - **根因**：`pipeline.run()` 在执行长达数秒（最长 4s）的 `await fetchFeedTheme(...)` 之前就做了 `snapshot = structuredClone(state)` 和 `prevHash = cachedPublishedHash`。如果在抓取期间管理员并发执行了 `approve` / `reject` / `setSettings`，随后抓取或发布失败触发回滚 `state = snapshot`，就会把并发期间已提交的合法状态静默抹掉。
  - **改动**：将 `const snapshot = structuredClone(state)` 与 `const prevHash = cachedPublishedHash` 移到 `await fetchFeedTheme(...)` **完成之后**（即真正开始修改 `state` 之前），并确保回滚块 `L219–L222` 仅回滚本轮写操作产生的新增变更。
- **验收标准**：
  - `await fetchFeedTheme(...)` 之前不再生成 `state` 快照。
  - 模拟抓取等待期间触发并发 `approve`/`setSettings`，随后让流水线步骤抛错回滚，已提交的并发修改仍保留在 `state` 中。
- **如何验证**：
  - 执行：`node --check backend/server/lib/pipeline/index.mjs`。
  - 编写临时验证脚本或手动核对行号顺序：确认 `fetchFeedTheme` 调用行号严格小于 `structuredClone(state)` 行号。

---

### T08：修复 `audit.mjs` 首次 `append()` 导致内存缓存重复写入同一条记录

- **要改哪些文件**：
  - `backend/server/services/audit.mjs`（约 L98–L106）
- **具体做什么**：
  - **根因**：`append()` 在调用 `hydrate()` 加载磁盘文件之前先执行了 `appendFileSync(...)`。因此服务冷启动后第一次调用 `append()` 时，先写入磁盘 1 行 → 再 `hydrate()` 把刚写入的那 1 行读进内存 → 最后 `list.push(record)` 又推入 1 次，导致内存缓存出现 2 条重复记录（`cacheLen: 2, fileLines: 1`）。
  - **改动**：调整调用顺序，**先 `const list = hydrate()`**，再执行 `appendFileSync(...)`，最后 `list.push(record)`。
- **验收标准**：
  - 冷启动首次调用 `append()` 后，内存缓存长度严格等于磁盘文件行数（`cacheLen === 1 && fileLines === 1`）。
- **如何验证**：
  - 执行：`node --check backend/server/services/audit.mjs`。
  - 在临时目录执行 Node 脚本调用一次 `append({ action: 'test' })` 后读取缓存列表与文件行数，确认均为 `1` 且无重复项。

---

### T09：修复 `contentSync.js` 增量同步不删除服务端已移除词条的孤儿缓存问题

- **要改哪些文件**：
  - `frontend/src/api/contentSync.js`（约 L196–L238）
- **具体做什么**：
  - **根因**：增量同步逻辑仅新增或覆盖服务端 manifest 中存在的词条，从未清理本地 `nextTerms` 中已从服务端删除的键，导致管理员删除词条后，学生端 IndexedDB 仍永久残留这些孤儿词条。
  - **改动**：在增量合并完成处（`L196–L238`），对比 `manifestTerms` 的键集合与本地 `nextTerms`：
    ```js
    for (const key of Object.keys(nextTerms)) {
      if (!(key in manifestTerms)) {
        delete nextTerms[key];
        changedCount += 1;
      }
    }
    ```
    （请以该文件实际表示服务端词条字典的变量名和数据结构为准；若 `manifestTerms` 为 `Set`/数组，则按 `has()` 判定。）
- **验收标准**：
  - 服务端删除 1–2 个词条后，学生端触发增量同步，对应键会从 `nextTerms` 移除且 `changedCount` 正确递增并持久化回 IndexedDB。
  - 服务端仍保留的词条不受影响。
- **如何验证**：
  - 编写 Node/浏览器控制台单元测试：构造本地 3 条缓存、服务端 1 条 manifest，运行合并函数后确认输出仅剩 1 条且 `changedCount === 2`。

---

### T10：修复 `papers-store.mjs` 未调用 `fileCache.read()` 与 `math-engine/runtime.js` 空单元崩溃

- **要改哪些文件**：
  - `backend/server/lib/papers-store.mjs`（约 L148–L174、L176–L260）
  - `frontend/src/utils/math-engine/runtime.js`（约 L34、L63–L65、L146–L163）
- **具体做什么**：
  1. **`papers-store.mjs`**：初始化了 `createJsonFileCache`，但运行时各读取/写入处理函数从未调用 `fileCache.read()`，导致外部直接修改 `papers.json` 时内存永远感知不到（实测 `before: 1, after: 1`）。请在处理函数内统一改为通过 `fileCache.read(normalize)` 读取最新状态（或若该文件明确不需热重载，则移除未使用的 `createJsonFileCache` 包装以消除死代码和误导）。
  2. **`math-engine/runtime.js`**：当 `cfg.units` 为空数组或未匹配到单元时，`generateEnginePaper()` 直接解引用 `unitDef.unit` 会抛出 `TypeError: Cannot read properties of undefined (reading 'unit')`。请在解引用前增加空值守卫：
     ```js
     if (!unitDef) {
       return { modeId, title: cfg.label || '数学练习', questions: [] };
     }
     ```
- **验收标准**：
  - `papers-store.mjs` 外部修改 `papers.json` 后再次读取可反映最新条数（或无未使用缓存死代码）。
  - 向 `generateEnginePaper()` 传入空 `units` 配置时安全返回 `{ modeId, title, questions: [] }`，不抛 `TypeError`。
- **如何验证**：
  - 执行：`node --check backend/server/lib/papers-store.mjs && node --check frontend/src/utils/math-engine/runtime.js`。
  - 分别验证修改 `papers.json` 前后读取条数变化，以及调用 `generateEnginePaper` 传入 `{ units: [] }` 不报错。

---

## 五、Phase C：学生端动画、色彩体系、圆角边框与 360px 适配

### T11：修正跨学科配色泄漏（`MathPaperHall.vue` 与 `AppHeader.vue`）

- **要改哪些文件**：
  - `frontend/src/components/math-paper/MathPaperHall.vue`（约 L3, L6, L7, L15, L24, L35, L44, L52–L53, L93, L104）
  - `frontend/src/components/AppHeader.vue`（约 L251–L255）
- **具体做什么**：
  - `MathPaperHall.vue` 作为数学模拟卷大厅，上述行误用了英语主色 `indigo-*`。请将其统一替换为数学主色 `sky-*`（保持同亮度阶，如 `indigo-50` → `sky-50`、`indigo-500` → `sky-500`、`indigo-600` → `sky-600`、`indigo-700` → `sky-700`、`indigo-200` → `sky-200`）。
  - `AppHeader.vue:L254` 英语打卡气泡当前使用 `bg-violet-500 border-violet-500`，统一替换为英语主色 `bg-indigo-500 border-indigo-500`。
- **验收标准**：
  - `MathPaperHall.vue` 指定行不再残留 `indigo-*` 类名，整体视觉与数学模块 `sky-*` 体系一致。
  - `AppHeader.vue:L254` 英语气泡与英语模块 `indigo-*` 保持一致。
- **如何验证**：
  - 执行：`rg -n "indigo-" frontend/src/components/math-paper/MathPaperHall.vue`（预期无主色调泄漏）。
  - 浏览器打开数学模拟卷大厅与顶部打卡气泡目视确认浅色/深色模式配色和谐。

---

### T12：为顶层 Tab、学科切换与 `DailyHub` 进度条补齐过渡动画

- **要改哪些文件**：
  - `frontend/src/App.vue`（约 L62–L64）
  - `frontend/src/components/StudyHub.vue`（约 L30–L32）
  - `frontend/src/components/MathModule.vue`（约 L75–L76）
  - `frontend/src/components/DailyHub.vue`（约 L159）
- **具体做什么**：
  - `frontend/src/style.css` 已内置 `xb-page` 过渡类及 `prefers-reduced-motion` 支持，但动态组件缺少包裹：
    - 在 `App.vue:L62–L64`、`StudyHub.vue:L30–L32`（以及 `MathModule.vue:L75–L76` 的子视图切换处）的 `<KeepAlive>` 外层或内层正确包裹 `<Transition name="xb-page" mode="out-in">`（注意：Vue 3 中 `<Transition>` 应包裹在 `<KeepAlive>` **外部**且子元素需有唯一 `:key` 或直接包裹 `<component :is="...">`）。
    - 在 `DailyHub.vue:L159` 进度条填充元素上追加 `transition-[width] duration-300 ease-out`。
- **验收标准**：
  - 切换底部主导航 Tab、切换语/数/英学科及完成每日任务进度增长时，均有平滑且克制的过渡动画，无闪烁或布局跳动。
  - 系统开启 `prefers-reduced-motion: reduce` 时动画自动减弱/跳过。
- **如何验证**：
  - 浏览器逐一点切顶层 Tab、学科 Tab，观察过渡是否流畅且控制台无 Vue `<Transition>` 警告（如 "expects a single root node"）。

---

### T13：提升浅色模式低对比度文字并清理 57 处 `text-[10px]` 微小字号

- **要改哪些文件**：
  - `frontend/src/components/AppNav.vue`（约 L7, L15, L37）
  - `frontend/src/components/DailyHub.vue`（约 L161–L411 区间 15 处 `text-stone-400`；L194, L217, L259, L277, L369, L370 的 `text-[10px]`）
  - `frontend/src/components/ChallengeMapView.vue`（约 L16–L285 区间 12 处 `text-stone-400`；L83, L86, L91, L92, L99, L154, L157, L165 的 `text-[10px]`）
  - `frontend/src/components/VaultModule.vue`（约 L106–L365 区间 8 处 `text-stone-400`）
  - `frontend/src/components/math-paper/MathPaperHall.vue`（约 L64, L111, L114, L117）
  - `frontend/src/components/EvolutionGalleryModal.vue`（约 L57, L58, L95, L100, L124, L129）
  - `frontend/src/components/PetStatusCard.vue`（约 L34, L150, L172）
  - 以及全 `frontend/src/` 内其余 `text-stone-400`（共 112 处/37 文件）与 `text-[10px]`（共 57 处）。
- **具体做什么**：
  1. 将承担可读信息/辅助说明的 `text-stone-400` 升级为 `text-stone-500`（白底 4.83:1）或 `text-stone-600`（仅纯装饰性分隔符/禁用态图标可保留 `text-stone-400`）。
  2. 将 `AppNav.vue:L15` 激活态文字 `text-amber-600`（3.06:1）升级为 `text-amber-700`（4.86:1 on `bg-amber-50`）。
  3. 将学生端全部 57 处 `text-[10px]` 升级为至少 `text-[11px]`，按钮与正文标签升级为 `text-xs`（12px）。
- **验收标准**：
  - `rg "text-\[10px\]" frontend/src/` 结果为 0。
  - `AppNav.vue:L15` 激活态在 `bg-amber-50` 上对比度 `>= 4.5:1`。
  - 主要列表/卡片副文案不再使用低对比度 `text-stone-400`。
- **如何验证**：
  - 执行：`rg -c "text-\[10px\]" frontend/src/`（预期无输出）。
  - 执行：`rg -c "text-stone-400" frontend/src/`（仅保留少量纯装饰/禁用图标）。

---

### T14：收敛 90 处 `border-3/4` 混用并统一边框与圆角层级

- **要改哪些文件**：
  - `frontend/src/components/math-paper/PaperQuestionCard.vue`（约 L3, L78, L87, L112, L140, L187）
  - `frontend/src/components/math-paper/MathPaperHall.vue`（约 L3, L160, L182）
  - `frontend/src/components/FocusModule.vue`（约 L3, L64）
  - `frontend/src/components/EnglishModule.vue`（约 L73）
  - `frontend/src/components/ChallengeMapView.vue`（约 L2）
  - `frontend/src/components/DailyHub.vue`（约 L357）
  - 及其余 `frontend/src/` 内的 `border-3` / `border-4`（共 90 处/51 文件）。
- **具体做什么**：
  - 按统一设计层级收敛边框粗细与圆角：
    - 顶层容器、主面板、弹窗：`border-2 rounded-3xl`
    - 子卡片、答题框、选项容器：`border-2 rounded-2xl`
    - 徽章、状态标签、小按钮：`border rounded-full` 或 `border rounded-xl`
  - 重点排查上述 6 个核心文件中的 `border-3` / `border-4` 并按层级替换为 `border-2` 或 `border`。
- **验收标准**：
  - 核心页面不再出现厚重不一的 `border-3` / `border-4` 混用。
  - 同级卡片的圆角与边框视觉厚度统一。
- **如何验证**：
  - 执行：`rg -n "border-[34]\b" frontend/src/`，核对剩余项均为刻意保留的特效（如有），上述 6 个核心文件应为 0 处。

---

### T15：修复 360px 窄屏拥挤与绝对定位按钮重叠

- **要改哪些文件**：
  - `frontend/src/components/math-labs/DecimalShiftLab.vue`（约 L20–L31，如路径有子目录调整请以 `rg DecimalShiftLab` 为准）
  - `frontend/src/components/ChallengeMapView.vue`（约 L70–L105、L140–L170）
  - `frontend/src/components/PinyinLab.vue`（约 L131）
  - `frontend/src/components/ChineseDictation.vue`（约 L89）
- **具体做什么**：
  1. `DecimalShiftLab.vue:L20–L31`：`grid-cols-7` 在 360px 下每列仅 ~38px，极为拥挤。外层包裹 `overflow-x-auto`，网格增加 `min-w-[336px]` 并适当精简列内标签字号/内边距。
  2. `ChallengeMapView.vue:L70–L105, L140–L170`：双列卡片内的 `absolute bottom-1.5 right-1.5` 按钮在窄屏下易与文字/徽章重叠。改为正常文档流布局（卡片 `flex flex-col justify-between`，按钮置于底部一行 `mt-2 self-end`）。
  3. `PinyinLab.vue:L131` 与 `ChineseDictation.vue:L89`：`grid-cols-4` 改为响应式 `grid-cols-2 xs:grid-cols-4`。
- **验收标准**：
  - 在 `360×800` 视口下，4 个组件均无文字重叠、无按钮遮挡文字、无页面级横向滚动条（`DecimalShiftLab` 仅内部容器可横向滑动）。
- **如何验证**：
  - 浏览器 DevTools 切至 `360×800`，分别打开上述 4 个页面目视检查并执行 `document.documentElement.scrollWidth <= window.innerWidth`（预期 `true`）。

---

## 六、Phase D：管理端交互安全、断点修复、命名统一与脱敏

### T16：为 `PapersPanel` 与 `ExplorePanel` 删除操作接入 `ConfirmDialog` 二次确认与防连击

- **要改哪些文件**：
  - `frontend/admin/src/components/PapersPanel.vue`（约 L99–L120、L183–L218）
  - `frontend/admin/src/components/ExplorePanel.vue`（约 L85–L87、L128–L130、L421–L439）
  - 复用既有组件：`frontend/admin/src/components/ConfirmDialog.vue`（及 `useAdminDialog.js`）
- **具体做什么**：
  - **根因**：两面板的删除操作直接触发请求，无二次确认且无行级加载锁，容易误删或连点重复提交。
  - **改动**：
    1. 在删除触发函数内先调用 `ConfirmDialog`（配置 `danger: true`，确认按钮文案「确认删除」，清晰展示待删除条目标题/名称）。
    2. 新增 `const busyId = ref('')`，在执行删除/切换请求前设置 `busyId.value = item.id`，在 `finally` 中清空；当前行操作按钮绑定 `:disabled="busyId === item.id"`。
- **验收标准**：
  - 点击删除不再直接删数据，必须通过「确认删除」弹窗二次确认；点击取消不发出任何网络请求。
  - 请求进行中连续双击该行删除/切换按钮仅发出 1 次请求。
- **如何验证**：
  - 在管理端打开模拟卷与探索列表，分别点击删除 → 取消（确认无 DELETE 请求），再点击删除 → 确认（确认仅 1 次 DELETE 请求且完成后列表刷新）。

---

### T17：修复管理端缺失 `--breakpoint-xs`、九宫格孤儿卡与弹窗/抽屉细节

- **要改哪些文件**：
  - `frontend/admin/src/style.css`（约 L3–L5、L103–L108）
  - `frontend/admin/src/components/OverviewPanel.vue`（约 L68、L244–L279）
  - `frontend/admin/src/components/AudioPanel.vue`（约 L67）
  - `frontend/admin/src/components/ConfirmDialog.vue`（约 L7–L15）
  - `frontend/admin/src/components/BatchImportModal.vue`（约 L58–L66）
  - `frontend/admin/src/App.vue`（约 L14–L19、L154–L155）
- **具体做什么**：
  1. **补齐 Tailwind v4 `xs` 断点**：在 `frontend/admin/src/style.css:L3–L5` 的 `@theme` 块中添加 `--breakpoint-xs: 420px;`（否则 `OverviewPanel.vue`、`AudioPanel.vue` 中的所有 `xs:grid-cols-2` 均不会编译生效）。
  2. **修复九宫格孤儿卡**：`OverviewPanel.vue:L68` 的 9 张 `metricCards` 使用 `lg:grid-cols-4` 会留下第 3 行 1 张孤儿卡片。改为 `lg:grid-cols-3`（3×3 对称布局）。
  3. **统一弹窗按钮高度与移动端无障碍/热区**：
     - 对齐 `ConfirmDialog.vue:L7–L15` 与 `BatchImportModal.vue:L58–L66` 中主次按钮的高度/内边距（统一 `min-h-[38px] px-4 py-2` 或项目既有按钮类）。
     - `frontend/admin/src/App.vue` 移动抽屉：将 `role="dialog"`、`aria-modal="true"` 从遮罩层（backdrop）移到真正的抽屉面板节点上，并将移动端顶部 `<40px` 图标按钮扩充至 `min-w-[40px] min-h-[40px]`。
- **验收标准**：
  - 管理端 420px–639px 宽度下 `xs:grid-cols-2` 正常生效；桌面端 `OverviewPanel` 9 张指标卡呈 3×3 整齐排列无孤儿卡。
  - 弹窗取消/确认按钮高度完全一致；移动端抽屉 `role="dialog"` 位于面板容器上而非遮罩层；顶部图标热区 `>= 40px`。
- **如何验证**：
  - 构建管理端后检查输出 CSS 中包含 `420px` 媒体查询。
  - 分别在 `1280px`、`480px`、`360px` 视口检查 `OverviewPanel` 排列与抽屉/弹窗状态。

---

### T18：统一命名与发布时效文案、清理开发者术语/明文密码/废弃 SW 提示及筛选计数

- **要改哪些文件**：
  - 命名与发布时效：`frontend/src/components/DailyHub.vue`（约 L56）、`frontend/src/config/gradeNavConfig.js`（约 L7, L51, L74）、`frontend/src/components/ParentDashboard.vue`（约 L115, L118, L121）、`frontend/admin/src/components/PapersPanel.vue`（约 L6）
  - 开发者术语脱敏：`frontend/src/components/AuthView.vue`（约 L94）、`frontend/src/utils/sync.js`（约 L206）、`frontend/admin/src/components/ExplorePanel.vue`（约 L120, L217, L226–L229）、`frontend/admin/src/components/PaperImportModal.vue`（约 L7, L24, L31, L38, L42, L96）、`frontend/admin/src/components/ExploreImportModal.vue`（约 L19–L20, L57, L141）
  - 默认密码/命令/路径清理：`frontend/admin/src/components/LoginView.vue`（约 L57–L60, L64, L106）、`frontend/admin/src/App.vue`（约 L106）、`frontend/admin/src/api.js`（约 L50）、`frontend/admin/src/components/PapersPanel.vue`（约 L74）
  - 废弃 SW 提示与筛选计数 Bug：`frontend/admin/src/components/AudioPanel.vue`（约 L176–L179, L267）
- **具体做什么**：
  1. **统一功能命名**：上述文件内同一功能的不同称呼（「数学模拟卷」「互动卷」「自定义数学互动卷」「真题精选库」）统一规范为 **「模拟卷」**（可按科目加前缀如「数学模拟卷」「语文模拟卷」「英语模拟卷」）。
  2. **统一发布时效文案**：管理端「刷新后生效」「刷新立即生效」「立即发布」统一改为 **「已保存并发布，学生端刷新后生效」**。
  3. **清理开发者术语**：
     - `AuthView.vue:L94` 与 `sync.js:L206`：移除 `PocketBase`，将 `showToast('☁️ 已同步至 PocketBase 服务器')` 改为 `showToast('☁️ 学习进度已同步到云端')`。
     - `ExplorePanel.vue:L120, L217, L226–L229`：将原始题型英文枚举 `quiz` / `order` / `judge` / `match` / `offlineTask` 映射为中文（如「选择题」「排序题」「判断题」「连线题」「线下实践任务」）。
     - `PaperImportModal.vue` 与 `ExploreImportModal.vue`：`Dry Run 预校验` → `导入前预检`、`Schema Prompt` → `格式说明模板`、`merge` → `合并更新`、`skip` → `跳过已存在`。
  4. **敏感开发提示清理**：
     - `LoginView.vue`：默认密码 `admin123` 提示使用 `import.meta.env.DEV` 条件渲染（生产构建彻底不输出），同时移除用户可见的 `npm run server` 命令提示与 `backend/data/curriculum.json` 本地服务器路径提示。
     - 同样检查并清理 `frontend/admin/src/App.vue:L106`、`api.js:L50`、`PapersPanel.vue:L74` 中暴露给用户的开发命令或服务器物理路径。
  5. **`AudioPanel.vue` 修正**：
     - 删除/更新 `L176–L179` 关于已废弃 Service Worker 缓存的提示（学生端 `frontend/src/main.js:L5–L17` 已主动注销 SW）。
     - `L267` 主按钮计数 Bug：当 `selectedKinds.length > 0`（处于筛选状态）时显示 `filteredMissing.length`，未筛选时才显示全局缺失总数。
- **验收标准**：
  - 生产构建产物中搜索不到 `admin123`、`npm run server`、`backend/data/curriculum.json`、`PocketBase`（用户可见文案）、`Dry Run`、`Schema Prompt`。
  - `AudioPanel` 勾选某个音频类型筛选后，主操作按钮显示当前筛选下待生成/缺失数量，而非全局总数。
  - 三科「模拟卷」命名与「已保存并发布，学生端刷新后生效」文案一致。
- **如何验证**：
  - 执行构建后检索：`rg -n "admin123|npm run server|curriculum\.json|Dry Run|Schema Prompt|PocketBase" frontend/admin/dist/ frontend/dist/`（核对仅允许技术配置/代码内部标识符，无用户可见泄漏）。
  - 在 `AudioPanel` 切换筛选勾选框，确认按钮数字随 `filteredMissing.length` 实时变化。

---

## 七、最终总验收清单（全部任务完成后执行）

1. **后端语法与核心单测**：
   - `for f in $(find backend/server shared -name '*.mjs'); do node --check "$f" || exit 1; done` 全部通过（0 报错）。
   - 验证 `/manage-api/sync/manifest` 灰度变动后 `ETag` 更新且返回新值。
   - 验证 `audit.mjs` 冷启动首次 `append()` 不重复、`papers-store.mjs` 外部变更可见、`runtime.js` 空 `units` 不崩溃。
2. **双端生产构建**：
   - 学生端与管理端分别执行 `npm run build` 均 0 报错退出。
3. **关键交互冒烟**：
   - 管理端「探索」新建/编辑/启用切换/批量导入均返回 200（无双重 JSON 序列化错误）。
   - 管理端「模拟卷」「探索」删除均弹二次确认且防连击。
   - 学生端深色/浅色切换、360px 窄屏、`AppHeader` 触控热区、Tab/学科切换动画、增量同步删除词条全部正常。

---

## 八、执行与部署回填记录（2026-12-29）

- **代码提交**：`aaf4517`（`polish(v2.9.22): T01-T18 admin double-stringify/dialogs/xs/desensitize, backend etag/async/audit/pipeline, student dark/a11y/motion/360px`，97 个文件 `+690/-443`），已推送至 `origin/main`（未强推）。
- **门禁与构建结果**：
  - `backend/server/` 与 `shared/` 全量 `.mjs` `node --check` 全部通过（`ALL_MJS_OK`）。
  - `npm run build:verify`：`qa-check-all.mjs` **10/10**，学生端 `index-Ddmu0IBr.js`（raw `231.55 kB` / gzip `74.93 kB`）、`index-g_s-4Oeb.css`；管理端重建 `index-CHRcqx6t.js`（`227.24 kB` / gzip `70.14 kB`）、`index-50rAjD12.css`（含 `420px` 媒体查询）。
  - `npm test`：**90/90**（含 315 文件 AST 零未声明标识符门禁与 `<script setup>` 生命周期导入契约）；`npm run typecheck` 零错误；`npm run check:bundle` 通过。
  - **静态扫描**：`frontend/admin/src/` `body:\s*JSON\.stringify` 仅剩 `LoginView.vue:93` 原生 `fetch`；`backend/server/routes/*.mjs` 零 `sendJson(...), true`；`frontend/src/` 零 `text-[10px]`、零 `border-3`/`border-4`；双端生产构建产物 `admin123` / `npm run server` / `Dry Run` / `Schema Prompt` / `backend/data/curriculum.json` / `已同步至 PocketBase` **0 命中**。
  - **专项冒烟（`smoke_v2922_backend.mjs`）**：`T08` 冷启动首次 `append()` `cacheLen=1 fileLines=1`；`T10a` 外部改写 `papers.json` 后 `before=1 -> after=2`；`T10b` 空 `units` 安全返 `{ modeId, title, questions: [] }`；`T07` 本地回环 `feedUrl` 被 SSRF 规则正确拦截（`422`）。
  - **Playwright 双端实测（`pw_v2922.mjs`）**：学生端 `360×800` 首屏及底部导航切换均 `scrollW=360, innerW=360`，`0` 条 Vue `<Transition>` 警告，深色计算色值全部生效；管理端 `OverviewPanel` 桌面端为 `3` 列（3×3），`ExplorePanel` 删除弹确认框且取消 `DELETE=0`，`360px` 移动抽屉 `<aside>` 为 `role="dialog" aria-modal="true"`，零 `pageerror`。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio --no-local-build` 自动识别 `frontend + admin + backend` 增量发布成功，镜像 ID `dda9e94fec81`（`sha256:dda9e94fec81992b8d5efd18e33ac62ed0295468bf6127df139c4ab25217592e`）；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网 `/assets/index-Ddmu0IBr.js`、`/assets/index-g_s-4Oeb.css`、`/admin/` 及音频抽检 **16/16** 全返回 `200`；线上基线 SHA 记录为 `aaf4517`。
- **未验证项（需登录实网或真机目检）**：
  - **未验证**：登录管理后台真实联调「探索」新建/编辑/启用切换/批量导入 4 个写操作返回 200/201、`PapersPanel`/`ExplorePanel` 确认删除后仅发 1 次 `DELETE`、以及 `AudioPanel` 勾选类型筛选后主按钮数字动态变化。
  - **未验证**：线上 `/manage-api/sync/manifest` 实际切换 `rolloutPercent`（`100 -> 0`）抓 `curl -i` 对比 `ETag` 与 body；以及公网延迟源并发 `approve`/`setSettings` 期间 `pipeline.run()` 故障注入（`127.0.0.1` 被 SSRF 防护拦截）。
  - **未验证**：学生端登录态下 `AppHeader` 在 `360px` 视口的实体尺寸与 `::after` 热区、6 个核心页面深色模式人工截图复查、以及 `DecimalShiftLab`/`ChallengeMapView`/`PinyinLab`/`ChineseDictation` 在 `360×800` 真机子页目检。
