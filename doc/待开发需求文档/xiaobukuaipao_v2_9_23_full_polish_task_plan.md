# 小步成长乐园（xiaobukuaipao）V2.9.23 深度打磨与可靠性修复任务清单

> **文档说明**：本清单基于最新上传的 `src.zip`（较 V2.9.22 基线变更 **86 个文件**，全库 `114` 个 `.mjs`/`.js` 文件 `node --check` 语法检查 `OK=114 FAIL=0`）的 3 路并行审计结果汇总生成，共 **30 项已验证新问题/残留问题**，拆解为 **18 个可独立执行的顺序小任务（T01–T18）**。
>
> 执行者看不到此前的对话记录，因此本文档包含**全部必要的设计基线、V2.9.22 已落地项确认、真实仓库路径、问题行号、根因、可直接落地的改动代码/文案、验收标准与验证命令**。请严格按 T01 → T18 顺序逐项执行，每完成一项运行验证命令后再进入下一项。

---

## 一、V2.9.22 已落地项确认与设计基线（执行前必读）

### 1.1 V2.9.22 已验证落地（无需重复返工）
- **后端基建**：`http.mjs` 预压缩/ETag 304 与 `X-Request-ID`、`auth.mjs` 无状态 HMAC-SHA256 与可信代理校验、`ssrf.mjs` IPv4/IPv6 内网阻断、`ai-routes.mjs` 同步配额预占与 `finally` 退回、`json-store-helpers.mjs` 原子写与 `(mtimeMs, size)` 缓存、`migrate-terms.mjs` 乐观并发锁、`audit.mjs` 日志轮转与内存环缓存。
- **学生端视觉**：`transition-all` 已清零（0 处）；`text-[9px]`/`text-[10px]` 已清零（0 处）；盒子 `border-3`/`border-4` 已清零（仅保留有意设计的 `border-l-4`/`border-b-4`）；无扩展热区的小 `<button>` 已清零；全部 11 个弹窗面板已统一 `rounded-3xl`；全局 `:focus-visible` 已就绪。
- **管理端交互**：6 个弹窗与抽屉均已接入 `useAdminDialog`（Esc 关闭 + 焦点恢复）及 `role="dialog"` / `aria-modal="true"` / `aria-label`；`ConfirmDialog` 已替换原生弹窗；`api()` 已无双重 `JSON.stringify`；`LoginView.vue` 开发提示已通过 `import.meta.env.DEV` 隔离。

### 1.2 压缩包路径提示与设计基线
- **真实路径**：本次压缩包在 Windows 下将 `frontend/src` 与 `frontend/admin/src` 压平；本清单已全部还原为真实仓库路径（管理端 `frontend/admin/src/...`，学生端 `frontend/src/...`）。
- **学科主色**：数学 = `sky-*`，英语 = `indigo-*`，语文 = `amber-*`/`emerald-*`（允许拼音等场景保留既有 `rose-*`）。
- **深色模式机制**：学生端组件内无 `dark:` 前缀，100% 依赖 `frontend/src/style.css` 中 `html[data-theme='dark']` 选择器白名单映射；深色底色 `#292524` 上文字对比度需 `>= 4.5:1`。
- **浅色模式对比度**：白底可读文字禁止使用 `text-stone-400`（2.52:1）和 `text-stone-300`（1.49:1），请使用 `text-stone-500`（4.83:1）或 `text-stone-600`（7.51:1）。
- **命名与文案规范**：
  - 模拟卷统一称呼为 **「模拟卷」**（避免混用「真题卷」「同步真题」）。
  - 面向管理员/家长的界面不得出现 `backend/`、`scripts/`、`gen_audio.py`、`--force`、`manifest.json`、`Schema` 及原始英文枚举（如 `inserted`/`updated`/`explore.create`）。

---

## 二、任务总览（30 项发现 → 18 个独立任务）

| 阶段 | 任务 | 优先级 | 核心模块 | 主要改动 |
| --- | --- | --- | --- | --- |
| Phase A：接口/同步/并发 | T01 | P1 | `ai-routes.mjs` | 修复 `explain-mistake` 拒绝空 `userAnswer` 返回 400 |
| Phase A：接口/同步/并发 | T02 | P1 | `explore-store.mjs` | 修复版本回滚时 `<=` 误返回 `unchanged: true` |
| Phase A：接口/同步/并发 | T03 | P1 | `contentSync.js` | `kvSet` 返回 `false` 时不删兜底、不推进 `META_KEY` |
| Phase A：接口/同步/并发 | T04 | P1 | `pb/records.js` | `pushRewards` 失败不跳过重试、读失败不重复 `.create()` |
| Phase A：接口/同步/并发 | T05 | P1 | `pipeline/index.mjs` | 消除 `await` 跨快照回滚与 `busy` 并发写 |
| Phase A：接口/同步/并发 | T06 | P2 | `json-store-helpers.mjs`, `audio-jobs.mjs`, `syncQueue.js` 等 | XSS 正则对齐、音频缓存补 `size`、同步队列 3 处隐患 |
| Phase A：接口/同步/并发 | T07 | P2 | `curriculum-routes.mjs`, `admin/src/api.js`, `store/auth.js` | 原子写、超时、SDK token 修复与 4 组工具去重 |
| Phase B：学生端视觉与动画 | T08 | P0 | `frontend/src/style.css` | 补齐 19 类（201 处）深色模式漏网文字色 |
| Phase B：学生端视觉与动画 | T09 | P1 | `frontend/src/style.css` | 补齐 31 类浅色背景、17 类边框、5 类光环深色映射 |
| Phase B：学生端视觉与动画 | T10 | P1 | 学生端多组件, `MathPaperModule.vue` | 升级 41 处低对比度灰字 + 修复数学错误页 `bg-indigo-600` |
| Phase B：学生端视觉与动画 | T11 | P1 | `DailyHub.vue`, `VocabQuizModal.vue`, `MathModule.vue` | 为 2 个弹窗和 1 个展开栏补 `<Transition>` |
| Phase B：学生端视觉与动画 | T12 | P2 | `style.css`, `MathBrainModule.vue`, `MathModule.vue` 等 | 减少动效重置、进度条过渡、Tab `btn-bounce` |
| Phase B：学生端视觉与动画 | T13 | P2 | `AppHeader.vue`, `AppNav.vue`, `DailyHub.vue` 等 | 将高频导航/徽章 `text-[11px]` 升为 `text-xs` |
| Phase C：管理端交互与文案 | T14 | P1 | `utils.js`, `PaperImportModal.vue`, `LoginView.vue` 等 | 修正 5 处误替换文案、补 9 个审计动作、映射 `r.action` |
| Phase C：管理端交互与文案 | T15 | P1 | `AudioPanel.vue`, `DataPanel.vue`, `PipelinePanel.vue` 等 | 清理暴露的服务器路径、脚本命令、`--force`、`Schema` |
| Phase C：管理端交互与文案 | T16 | P1 | `DailyHub.vue`, `MathPaperHall.vue`, `papers-routes.mjs` 等 | 统一 `模拟卷` vs `真题卷`/`同步真题` 命名 |
| Phase C：管理端交互与文案 | T17 | P1/P2 | `PapersPanel.vue`, `ExplorePanel.vue`, `PipelinePanel.vue`, `DataPanel.vue` | 补齐内联加载错误重试态与审批全局防连击 |
| Phase C：管理端交互与文案 | T18 | P2 | 3 个导入弹窗, `PipelinePanel.vue`, `AudioPanel.vue`, `utils.js` | 弹窗视觉与禁用守卫统一、陈旧文案与重复映射清理 |

---

## 三、Phase A：后端接口契约、同步可靠性与并发安全

### T01：修复 `explain-mistake` 拒绝空 `userAnswer` 返回 HTTP 400

- **要改哪些文件**：
  - `backend/server/routes/ai-routes.mjs`（约 L142–L151，参考 L202）
  - 只读对照：`frontend/src/api/aiTutor.js`（约 L190–L194）
- **具体做什么**：
  - **根因**：前端允许未作答时传 `userAnswer: ''` 求提示，后端 L202 也写了 `input.second || '未作答'`，但 `validateInput()` 对两个接口都强制要求 `!second`，导致所有未作答求助均返回 HTTP 400。
  - **改动**：按接口区分校验必填项：
    ```js
    function validateInput(pathname, body) {
      const question = String(body?.question || '').trim()
      const isRetell = pathname === '/manage-api/ai/evaluate-retell'
      const second = isRetell
        ? String(body?.transcript || '').trim()
        : String(body?.userAnswer || '').trim()
      if ((isRetell && !second) || (!isRetell && !question)
        || question.length > MAX_INPUT_CHARS || second.length > MAX_INPUT_CHARS) {
        return null
      }
      return { question, second }
    }
    ```
- **验收标准**：
  - `POST /manage-api/ai/explain-mistake` 传 `{ question: '1+1=?', userAnswer: '' }` 不再返回 400（走 `'未作答'` 分支）。
  - `POST /manage-api/ai/evaluate-retell` 传空 `transcript` 仍返回 400。
- **如何验证**：
  - `node --check backend/server/routes/ai-routes.mjs`
  - 用 Node 脚本导入 `createAiRoutes` 并调用 `handlePublic` 分别传入 `{ question: '1+1=?', userAnswer: '' }` 和空 `transcript` 校验状态码。

---

### T02：修复 `explore-store.mjs` 服务端版本回滚时错误返回 `unchanged: true`

- **要改哪些文件**：
  - `backend/server/lib/explore-store.mjs`（约 L200–L202）
  - 对照参考：`backend/server/lib/papers-store.mjs`（约 L182）
- **具体做什么**：
  - **根因**：`getPublicExplore` 使用了 `store.revision <= sinceRevision`。当服务端回滚或恢复旧备份导致版本低于客户端缓存版本时，接口仍返回 `unchanged: true`，导致客户端永久停留在已删除/陈旧内容上。
  - **改动**：将 `<=` 改为 `===`（与 `papers-store.mjs` 对齐）：
    ```js
    if (sinceRevision !== null && Number.isFinite(sinceRevision) && store.revision === sinceRevision) {
      return { revision: store.revision, updatedAt: store.updatedAt, unchanged: true, items: [], hiddenIds: getHiddenIds() }
    }
    ```
- **验收标准**：
  - 当 `store.revision === 2` 且 `sinceRevision === 5` 时，返回完整 `items` 且 `unchanged` 不为 `true`。
  - 当 `sinceRevision === 2` 时仍正常返回 `unchanged: true`。
- **如何验证**：
  - `node --check backend/server/lib/explore-store.mjs`
  - 单测调用 `getPublicExplore({ sinceRevision: 5 })`（库版本为 2）与 `{ sinceRevision: 2 }` 对比输出。

---

### T03：修复 `contentSync.js` 在 `kvSet` 返回 `false` 时误删兜底并推进 `META_KEY`

- **要改哪些文件**：
  - `frontend/src/api/contentSync.js`（约 L113–L127）
  - 只读对照：`frontend/src/utils/kvStore.js`（约 L67–L86）
- **具体做什么**：
  - **根因**：`kvSet()` 捕获所有异常并返回布尔值 `false`（不抛出）。`writeTermsCache()` 未检查返回值就无条件执行 `localStorage.removeItem(TERMS_KEY)` 并写入新 `META_KEY`，导致存储配额不足或隐私模式下直接销毁最后可用的离线缓存且误记“已缓存新版本”。
  - **改动**：
    ```js
    async function writeTermsCache(terms, meta) {
      memoryTermsCache = terms
      let persisted = false
      try {
        persisted = await kvSet(TERMS_KEY, terms)
        if (persisted && typeof indexedDB !== 'undefined') {
          try { localStorage.removeItem(TERMS_KEY) } catch {}
        }
      } catch {}
      if (persisted) {
        safeSet(META_KEY, JSON.stringify(meta))
      }
    }
    ```
- **验收标准**：
  - 当 `kvSet` 返回 `false` 时，不调用 `localStorage.removeItem(TERMS_KEY)`，不更新 `META_KEY`。
- **如何验证**：
  - `node --check frontend/src/api/contentSync.js`
  - 模拟 `kvSet` 返回 `false` 调用 `writeTermsCache`，断言 `localStorage` 原值保留且 `META_KEY` 未变更。

---

### T04：修复 `pb/records.js` 同步失败永久跳过重试及读失败重复 `.create()`

- **要改哪些文件**：
  - `frontend/src/api/pb/records.js`（约 L40–L50、L123–L129、L157–L160）
- **具体做什么**：
  - **根因**：
    1. `runWithConcurrency()` 捕获错误返回 `null`，但 `pushRewards()` 忽略返回值直接执行 `lastRewardsHashByUser.set(userId, signature)`，导致失败条目永不重试。
    2. `pushDailyRecords()` 与 `pushRewards()` 均吞掉 `getFullList()` 异常后用空 `existingMap` 继续，把已有记录全部当成新记录 `.create()`，制造云端重复行。
  - **改动**：
    1. 移除吞掉 `getFullList()` 错误的空 `catch {}`，让错误直接向上抛出，中止本轮写入等待下次重试。
    2. 在 `pushRewards()` 中检查并发写入结果：
       ```js
       if (tasks.length) {
         const results = await runWithConcurrency(tasks, 4)
         if (results.some((r) => r === null)) return false
       }
       lastRewardsHashByUser.set(userId, signature)
       return true
       ```
- **验收标准**：
  - `getFullList()` 抛错时发起 **0 次** `.create()`。
  - 任意 `.update()`/`.create()` 失败时，`lastRewardsHashByUser` 不更新，下轮同步自动重试。
- **如何验证**：
  - `node --check frontend/src/api/pb/records.js`
  - 使用 mock client 分别测试 `getFullList` reject 和单条 `update` reject，断言行为符合验收标准。

---

### T05：修复 `pipeline/index.mjs` 并发回滚覆盖与 `busy` 竞争

- **要改哪些文件**：
  - `backend/server/lib/pipeline/index.mjs`（约 L155–L226、L244–L273）
- **具体做什么**：
  - **根因**：
    1. `run()` 在执行 `await buildWeeklyPack(...)`（L179）之前就快照了 `state`（L155）。若异步期间有并发 `approve`/`reject`/`setSettings` 落盘，随后 `run()` 抛错回滚 L223 会覆盖内存里的已提交变更。
    2. `ensureDailyDrafts()` 在 `run()` 返回 `{ busy: true }` 时未提前返回，继续执行 `autoPublish` 并发改写 `state.packs`。
  - **改动**：
    1. 将所有 `await buildWeeklyPack(...)` 先收集到本地数组，不提前修改 `state`；等全部异步完成后，在同步段内快照、应用到 `state` 并 `persist()`，失败仅回滚同步写入。
    2. 在 `ensureDailyDrafts()` 调用 `run()` 后增加：`if (result.busy) return result`。
- **验收标准**：
  - `run()` 异步阶段内并发提交的审批/设置修改不会被后续 `run()` 报错回滚。
  - `run()` 返回 `busy: true` 时，`ensureDailyDrafts()` 立即返回不触发 `autoPublish`。
- **如何验证**：
  - `node --check backend/server/lib/pipeline/index.mjs`
  - 检查代码顺序：所有 `await buildWeeklyPack` 均位于 `structuredClone(state)` 之前；`ensureDailyDrafts` 包含 `if (result.busy) return result`。

---

### T06：XSS 正则对齐、音频缓存补 `size` 与同步队列 3 处隐患

- **要改哪些文件**：
  - `backend/server/lib/json-store-helpers.mjs`（约 L8）
  - `backend/server/services/audio-jobs.mjs`（约 L179–L181）
  - `frontend/src/api/pb/syncQueue.js`（约 L27、L65）
  - `frontend/src/api/pb/client.js`（约 L189–L197）
  - `frontend/src/store/sync.js`（约 L201–L208）
- **具体做什么**：
  1. **`json-store-helpers.mjs:L8`**：将 `XSS_RE` 对齐 `backend/server/lib/pipeline/pack-validators.mjs:L23`：
     ```js
     const XSS_RE = /<\s*(?:script|iframe|object|embed|svg)\b|\b(?:javascript|vbscript)\s*:|\bon[a-z]{2,20}\s*=/i
     ```
  2. **`audio-jobs.mjs:L179–L181`**：`manifestCache` 命中条件与写入同时纳入 `st.size`：
     ```js
     if (manifestCache && manifestCache.mtimeMs === st.mtimeMs && manifestCache.size === st.size) return manifestCache.data
     const data = JSON.parse(await fs.readFile(file, 'utf8'))
     manifestCache = { mtimeMs: st.mtimeMs, size: st.size, data }
     ```
  3. **同步队列与版本跟踪**：
     - `syncQueue.js:L65` `processOp()` 传参改为 `op.childId && op.childId !== 'default' ? op.childId : ''`，避免无效 `getOne('default')` 404 请求。
     - `client.js:L189–L197` `createChild()` 创建成功后调用 `setLastSyncedVersion(created.id, Number(payload.state?.stateVersion || 0))`。
     - `store/sync.js:L201–L208` `syncNow()` 检查 `res.droppedCount`：若 `> 0`，弹警告 toast 告知丢弃条数，而非无条件显示「已同步到云端」。
- **验收标准**：
  - `checkNoXssDeep` 能拦截 `<iframe`、`<svg`、`vbscript:`、`onclick=`。
  - 同 `mtimeMs` 不同字节大小覆写 `manifest.json` 能立即刷新缓存。
  - 首次无 `childId` 同步不再请求 `getOne('default')`；存在 `droppedCount > 0` 时用户能看到警告提示。
- **如何验证**：
  - 运行 `node --check` 覆盖以上 5 个文件。
  - 用 Node 复现校验 `checkNoXssDeep` 对 `<iframe src="...">`、`<div onclick="x()">` 返回非空错误数组。

---

### T07：原子写复用、管理端超时、SDK Token 修复与 4 组工具去重

- **要改哪些文件**：
  - `backend/server/routes/curriculum-routes.mjs`（约 L188–L195、L327–L331）
  - `frontend/admin/src/api.js`（约 L35–L51、L72–L82）
  - `frontend/src/store/auth.js`（约 L111、L274）
  - 重复工具收敛：`frontend/src/api/pb/records.js:L53`、`frontend/src/api/contentSync.js:L52`、`frontend/src/utils/daily.js:L523,L526`、`frontend/src/utils/vocabSrs.js:L15`、`frontend/src/utils/math-engine/prng.js:L38`、`frontend/src/utils/challenge-engine/helpers.js:L10`、`frontend/src/utils/math-paper-gen/sharedHelpers.js:L38`、`backend/server/lib/pipeline/weekly-topic.mjs:L20`（统一复用 `shared/date-rng.mjs`）
- **具体做什么**：
  1. `curriculum-routes.mjs`：`persistState()` 复用 `../lib/json-store-helpers.mjs` 的 `atomicWriteJson(dataFile, state)`；`sync-builtin` 在 `if (resMig.mutated) state = loadCurriculum()` 后立即调用 `resetPublicCache()`。
  2. `frontend/admin/src/api.js`：在 `api()` 与 `downloadExport()` 中添加 `AbortController` 超时（建议 `15000` ms）并在 `finally` 中 `clearTimeout(timer)`。
  3. `frontend/src/store/auth.js`：
     - `L111` 改为读取 `pb.getPb().authStore.token`（而非不存在的 `pb.getAuthRecord()?.token`）。
     - `L274` 改为 `loadRemoteCurriculum().catch(() => {})` 防止未捕获 Promise rejection。
  4. 工具去重：将重复实现的 `localDateStr`、`hashSeed`（FNV-1a `2166136261`）、`shuffle`、`addDays` 收敛至 `shared/date-rng.mjs` 并改用 import。
- **验收标准**：
  - `curriculum-routes.mjs` 写入失败不残留 `.tmp` 文件。
  - 管理端请求挂起超 15s 自动中止并给出网络超时提示。
  - `rg -n "2166136261" frontend/src/api/` 返回 0 匹配。
- **如何验证**：
  - 全库运行 `for f in $(find backend/server shared -name '*.mjs'); do node --check "$f" || exit 1; done`。

---

## 四、Phase B：学生端深色模式、对比度、色彩与动画微交互

### T08：补齐 `frontend/src/style.css` 缺失的 19 类（201 处）深色模式文字色

- **要改哪些文件**：
  - `frontend/src/style.css`（约 L212–L234）
- **具体做什么**：
  - **根因**：学生端无 `dark:` 前缀，深色模式下现有白名单仅覆盖 6 个色系的 `-700`，以下 **19 类 / 201 处**深色文字在 `#292524` 底上对比度不足（如 `text-indigo-600` 仅 **2.41:1**、`text-violet-600` 仅 **2.66:1**、`text-rose-600` 仅 **3.23:1**、`text-sky-600` 仅 **3.70:1**、`text-emerald-600` 仅 **4.03:1**）。
  - **改动**：在 `frontend/src/style.css` 的 `@media screen` 区块补齐以下映射：
    ```css
    html[data-theme='dark'] .text-emerald-600 { color: #34d399 !important; }
    html[data-theme='dark'] .text-amber-600 { color: #fbbf24 !important; }
    html[data-theme='dark'] .text-rose-600,
    html[data-theme='dark'] .text-red-600,
    html[data-theme='dark'] .text-red-700 { color: #fb7185 !important; }
    html[data-theme='dark'] .text-sky-600 { color: #38bdf8 !important; }
    html[data-theme='dark'] .text-orange-600,
    html[data-theme='dark'] .text-orange-700,
    html[data-theme='dark'] .text-orange-800 { color: #fdba74 !important; }
    html[data-theme='dark'] .text-indigo-600 { color: #a5b4fc !important; }
    html[data-theme='dark'] .text-violet-600 { color: #c4b5fd !important; }
    html[data-theme='dark'] .text-teal-600 { color: #5eead4 !important; }
    html[data-theme='dark'] .text-pink-700,
    html[data-theme='dark'] .text-pink-800,
    html[data-theme='dark'] .text-fuchsia-800 { color: #f9a8d4 !important; }
    html[data-theme='dark'] .text-teal-950,
    html[data-theme='dark'] .text-orange-950,
    html[data-theme='dark'] .text-cyan-950,
    html[data-theme='dark'] .text-fuchsia-950 { color: var(--xb-fg) !important; }
    ```
- **验收标准**：
  - 上述全部 19 类文字在 `html[data-theme='dark']` 下对比度均 `>= 4.5:1`（对 `#292524`）。
- **如何验证**：
  - 运行静态扫描确认 `frontend/src/` 内已无漏网的 `text-*-600/700/800/950` 类。

---

### T09：补齐 `frontend/src/style.css` 浅色背景、渐变、边框与光环深色映射

- **要改哪些文件**：
  - `frontend/src/style.css`（约 L54–L120、L161–L170、L236–L264）
- **具体做什么**：
  1. **补齐 31 类（53 处）浅色背景与 `from-indigo-100`**（来自 `utils/petEngine.js:189`）：
     ```css
     html[data-theme='dark'] .bg-white\/75 { background-color: var(--xb-surface) !important; }
     html[data-theme='dark'] .bg-white\/20 { background-color: rgba(255, 255, 255, 0.14) !important; }
     html[data-theme='dark'] .bg-stone-200,
     html[data-theme='dark'] .bg-stone-200\/70,
     html[data-theme='dark'] .bg-stone-50\/60,
     html[data-theme='dark'] .bg-slate-200 { background-color: #3f3a36 !important; }
     html[data-theme='dark'] .bg-amber-200,
     html[data-theme='dark'] .bg-amber-200\/80,
     html[data-theme='dark'] .bg-amber-50\/90,
     html[data-theme='dark'] .bg-amber-50\/20,
     html[data-theme='dark'] .bg-sky-200,
     html[data-theme='dark'] .bg-sky-200\/70,
     html[data-theme='dark'] .bg-emerald-200,
     html[data-theme='dark'] .bg-emerald-50\/50,
     html[data-theme='dark'] .bg-violet-50\/50,
     html[data-theme='dark'] .bg-orange-50\/80,
     html[data-theme='dark'] .bg-orange-50\/40,
     html[data-theme='dark'] .bg-rose-50\/40,
     html[data-theme='dark'] .bg-indigo-200,
     html[data-theme='dark'] .bg-purple-200 { background-color: #2f2a27 !important; }
     html[data-theme='dark'] .from-indigo-100 {
       background-image: none !important;
       background-color: var(--xb-surface-soft) !important;
     }
     ```
  2. **补齐 17 类（48 处）边框与 5 类（6 处）光环**：
     - 边框：`border-emerald-100`、`border-teal-100`、`border-orange-100`、`border-pink-200`、`border-fuchsia-200`、`border-amber-200\/70`、`border-amber-200\/80`、`border-orange-300`、`border-violet-300`、`border-slate-300`、`border-cyan-300` 统一映射为 `border-color: var(--xb-border) !important;`；`border-white` 映射为 `border-color: var(--xb-surface) !important;`。
     - 光环：`ring-sky-200\/70`、`ring-indigo-300`、`ring-emerald-200`、`ring-violet-300\/60`、`ring-amber-300\/70` 统一映射为 `--tw-ring-color: var(--xb-border) !important;`。
- **验收标准**：
  - 深色模式下 `AppHeader` / `AppNav` 分隔线、红点边框及上述卡片无刺眼白/浅色残留。
- **如何验证**：
  - 浏览器切至 `data-theme="dark"` 检查首页、`AppHeader`、`AppNav`、`VaultModule`、`DailyHub`、`MathInteractive`。

---

### T10：升级学生端低对比度灰字并修复 `MathPaperModule` 跨学科配色泄漏

- **要改哪些文件**：
  - `text-stone-400`（36 处学生端非家长页）：`DailyHub.vue:166,179,224`、`AuthView.vue:75`、`EnglishDialogModule.vue:570`、`ExploreModule.vue:75`、`PinyinLab.vue:113,404` 及其他命中的学生端组件
  - `text-stone-300`（5 处）：`EnglishModule.vue:109`、`english/WordSpellGame.vue:76`、`math-interactive/DecimalShiftLab.vue:28`、`math-interactive/NumberBondLab.vue:122`、`math-paper/VerticalCalcBoard.vue:9`
  - `frontend/src/components/MathPaperModule.vue:12`
- **具体做什么**：
  1. 将可读标签和禁用态文字按钮中的 `text-stone-400`（2.52:1）与 `text-stone-300`（1.49:1）升级为 `text-stone-500`（4.83:1）或 `text-stone-600`（7.51:1）。
  2. 将 `MathPaperModule.vue:12` 试卷大厅加载异常卡片中的 `bg-indigo-600`（英语色）替换为 `bg-sky-600`（数学色）。
- **验收标准**：
  - `grep -rn 'text-stone-[34]00' frontend/src/components/ | grep -v parent/` 不再出现可读文本标签。
  - `grep -rn 'indigo-' frontend/src/components/MathPaperModule.vue` 返回 0 匹配。
- **如何验证**：
  - 执行上述两条 `grep` 命令检查输出。

---

### T11：为 2 个学生端弹窗和 1 个展开栏补齐 `<Transition>` 过渡

- **要改哪些文件**：
  - `frontend/src/components/DailyHub.vue`（约 L350–L357）
  - `frontend/src/components/english/vocab/VocabQuizModal.vue`（约 L3–L11）
  - `frontend/src/components/MathModule.vue`（约 L57–L60）
- **具体做什么**：
  - `DailyHub.vue:350-357` 与 `VocabQuizModal.vue:3-11` 外层包裹 `<Transition name="xb-modal">`，内部卡片分别加上 `xb-modal-panel` 类名（与其他 8 个学生端弹窗保持一致）。
  - `MathModule.vue:57-60` 展开年级复习栏外层包裹 `<Transition name="xb-drop">`。
- **验收标准**：
  - 全部 `role="dialog"` 弹窗均包裹在 `<Transition>` 内，开关过渡流畅无生硬闪烁。
- **如何验证**：
  - `grep -rn 'role="dialog"' frontend/src/components/` 复查，并在浏览器点击开关 3 处组件确认动画与无控制台 Vue 警告。

---

### T12：补齐 `prefers-reduced-motion` 重置、进度条过渡与 Tab `btn-bounce`

- **要改哪些文件**：
  - `frontend/src/style.css`（约 L608–L623）
  - `frontend/src/components/MathBrainModule.vue`（约 L156）
  - `frontend/src/components/math-paper/WrongVisualPreview.vue`（约 L56）
  - `frontend/src/components/MathModule.vue`（约 L23, L35, L46）
  - `frontend/src/components/EnglishModule.vue`（约 L9）
- **具体做什么**：
  1. 在 `style.css:L617-622` 的 `prefers-reduced-motion` `transform: none;` 选择器列表中补充：
     `.xb-modal-enter-from .xb-modal-panel, .xb-modal-leave-to .xb-modal-panel, .xb-toast-enter-from, .xb-toast-leave-to, .xb-drop-enter-from, .xb-drop-leave-to, .xb-page-enter-from, .xb-page-leave-to`。
  2. 为 `MathBrainModule.vue:156` 与 `WrongVisualPreview.vue:56` 的进度条填充 `<div>` 追加 `transition-[width] duration-300 ease-out`。
  3. 为 `MathModule.vue:23,35,46` 与 `EnglishModule.vue:9` 的主 Tab 按钮追加 `btn-bounce` 类名（与 `ChineseModule.vue` 对齐）。
- **验收标准**：
  - 系统减弱动效开启时所有 `.xb-*` 过渡无位移缩放跳动；两处假设对比条平滑伸缩；三科主 Tab 按压反馈一致。
- **如何验证**：
  - `grep -rn ':style=".*width:' frontend/src/components/ | grep -v 'transition'` 仅匹配静态尺寸容器。

---

### T13：提升高频导航与徽章的 `text-[11px]` 至 `text-xs`（12px）

- **要改哪些文件**：
  - 优先处理高频框架：`frontend/src/components/AppHeader.vue`（L7, 13, 29, 85, 90, 106, 128, 141, 180, 260）、`frontend/src/components/AppNav.vue`（L7, 37）、`frontend/src/components/DailyHub.vue`（L161, 369, 370）、`frontend/src/components/MathInteractive.vue`（L22, 29, 38）
  - 视情况顺带审阅其余高频交互组件中的 `text-[11px]`（全库共 259 处）。
- **具体做什么**：
  - 将可点击按钮、底部主导航文字、头部下拉标签、测验题号徽章从 `text-[11px]` 升为 `text-xs`（12px）。仅纯辅助 `tabular-nums` 计数/年级区间提示可保留 `text-[11px]`。
- **验收标准**：
  - 底部主导航标签全部 `>= 12px`（`text-xs`）；360px 下不出现文字截断或换行溢出。
- **如何验证**：
  - `grep -rn 'text-\[11px\]' frontend/src/components/AppHeader.vue frontend/src/components/AppNav.vue frontend/src/components/DailyHub.vue` 确认显著减少，360px 视口检查导航不挤换行。

---

## 五、Phase C：管理端文案校准、错误态、防连击与枚举脱敏

### T14：修正 5 处误替换文案、补齐 9 个审计动作标签并映射 `r.action`

- **要改哪些文件**：
  - `frontend/admin/src/components/LoginView.vue:64`
  - `frontend/admin/src/components/DataPanel.vue:76`
  - `frontend/admin/src/components/OverviewPanel.vue:14`
  - `frontend/admin/src/components/ExplorePanel.vue:447`
  - `frontend/admin/src/components/PapersPanel.vue:206`
  - `frontend/admin/src/utils.js:21-35`
  - `frontend/admin/src/components/PaperImportModal.vue:79`
- **具体做什么**：
  1. **修正 5 处全局误替换的 `已保存并发布，学生端刷新后生效`**：
     - `LoginView.vue:64` → `保存后的修改会在学生端刷新后生效`
     - `DataPanel.vue:76` → `导入覆盖后立即发布，学生端刷新生效`
     - `OverviewPanel.vue:14` → `统编语文写字表 · 古诗 · 人教英语单元词汇 · 自然拼读，统一编辑与校验；保存后学生端刷新即可生效。`
     - `ExplorePanel.vue:447` → `notify(field === 'status' ? (next.status === 'published' ? '已发布，学生端刷新后生效' : '已下线为草稿') : (next.pinned ? '已置顶推荐' : '已取消置顶'))`
     - `PapersPanel.vue:206` → `notify(!p[key] ? '已置顶推荐' : '已取消置顶')`
  2. **在 `frontend/admin/src/utils.js` 的 `AUDIT_ACTION` 补齐 9 个动作映射**：
     `restore`（回滚快照）、`explore.create`（新建科普）、`explore.update`（更新科普）、`explore.import`（导入科普）、`explore.delete`（删除科普）、`papers.create`（新建模拟卷）、`papers.update`（更新模拟卷）、`papers.import`（导入模拟卷）、`papers.delete`（删除模拟卷）。
  3. **在 `PaperImportModal.vue:79` 将 `{{ r.action }}` 改为中文**：
     ```js
     const ACTION_LABEL = { inserted: '新增', updated: '更新', skipped: '跳过', invalid: '失败' }
     const actionLabel = (a) => ACTION_LABEL[a] || a
     ```
- **验收标准**：
  - 管理端静态文案与下线/取消置顶提示不再错误显示 `已保存并发布`。
  - 操作日志与试卷导入预览表不再显示原始英文枚举。
- **如何验证**：
  - `grep -rn "已保存并发布" frontend/admin/src/` 仅出现在保存/发布成功回调内。
  - `grep -rnE "action: '[^']+'" backend/server/routes/ | sort -u` 与 `utils.js` 逐项核对 100% 覆盖。

---

### T15：清理管理端暴露的服务器路径、CLI 命令与开发术语

- **要改哪些文件**：
  - `frontend/admin/src/components/AudioPanel.vue:9,60,62,115-116,170,211,224`
  - `frontend/admin/src/components/DataPanel.vue:32,121,150`
  - `frontend/admin/src/components/PipelinePanel.vue:10`
  - `frontend/admin/src/components/ExplorePanel.vue:8`
  - `frontend/admin/src/components/PaperImportModal.vue:116`
- **具体做什么**：
  - `AudioPanel.vue`：移除 `backend/audio/`、`manifest.json`、`scripts/wordbank.json`、`python scripts/gen_audio.py --refresh`、`(--force)`，改为：
    - `L9`：`整学期朗读 MP3 由服务端统一生成，学生端同源优先播放。`
    - `L60/L62`：`清单：{{ status.manifestPresent ? '已生成' : '尚未生成' }}` / `音频存储：{{ status.audioDirExists ? '可访问' : '目录未就绪' }}`
    - `L115-117`：`自动按当前后台题库同步词库并生成朗读音频，已存在文件默认跳过。`
    - `L170`：`强制重新生成全部音频`
  - `DataPanel.vue:121,150`、`PipelinePanel.vue:10`、`ExplorePanel.vue:8`：从副标题移除 `backend/data/*.json` / `*.jsonl`。
  - `PaperImportModal.vue:116`：`Schema` 改为 `标准格式`（`符合小步成长乐园标准格式的 JSON 数组`）。
- **验收标准**：
  - 生产管理端可见文案中不再包含 `backend/`、`scripts/`、`gen_audio.py`、`--force`、`manifest.json`、`Schema`。
- **如何验证**：
  - `grep -rnE "backend/|scripts/|gen_audio\.py|--force|manifest\.json|Schema" frontend/admin/src/components/`（预期 0 条可见文案命中）。

---

### T16：统一 `模拟卷` vs `真题卷` / `同步真题` 术语漂移

- **要改哪些文件**：
  - `frontend/src/components/DailyHub.vue:57`
  - `frontend/src/components/MathPaperModule.vue:104,151`
  - `frontend/src/components/math-paper/MathPaperHall.vue:85,112`
  - `frontend/src/components/SubjectPaperHall.vue:64,90,173,205`
  - `backend/server/routes/papers-routes.mjs:33,46,58,66`
- **具体做什么**：
  - 将上述文件中对同一试卷库混用的「真题卷」「同步真题」「真题精选」统一规范为 **「模拟卷」**（例如 `DailyHub.vue:57` → `1~6 年级同步模拟卷`），与 `gradeNavConfig.js`、`ParentDashboard.vue`、`PapersPanel.vue` 保持一致。
- **验收标准**：
  - 全站试卷入口、大厅标题、每日任务副标题及后端审计日志描述统一使用「模拟卷」。
- **如何验证**：
  - `grep -rnE "真题卷|同步真题" frontend/src/components/ backend/server/routes/`（预期 0 匹配）。

---

### T17：补齐管理端 4 个面板内联错误态与 `PipelinePanel` 全局防连击

- **要改哪些文件**：
  - `frontend/admin/src/components/PapersPanel.vue`（约 L68–L75、L191–L193）
  - `frontend/admin/src/components/ExplorePanel.vue`（约 L57–L60、L366–L368）
  - `frontend/admin/src/components/PipelinePanel.vue`（约 L16、L155、L164、L214–L216、L251–L253、L291–L315）
  - `frontend/admin/src/components/DataPanel.vue`（约 L111、L169、L237–L238、L272–L273）
- **具体做什么**：
  1. 参照 `AudioPanel.vue:18-21`，为上述 4 个面板新增 `loadError = ref('')`（`DataPanel` 区分 `snapshotsError` / `auditError`），在请求失败的 `catch` 中记录并在空状态分支之前渲染带 `重试` 按钮的玫瑰红内联错误横幅，避免接口 500 时误显示“暂无数据”。
  2. 在 `PipelinePanel.vue` 的 `approve(id)` 与 `reject(id)` 顶部添加 `if (busyId.value) return`，并将 `L155, L164` 按钮禁用条件由 `busyId === p.id` 改为 `Boolean(busyId)`，防止多卡片并发改写 `packs.json`。
- **验收标准**：
  - 模拟 500 响应时，4 个面板均展示可点击「重试」的内联错误横幅而非空数据文案。
  - 快速连点「通过并发布」/「驳回」（同卡或跨卡）仅发出 1 次请求。
- **如何验证**：
  - 浏览器 DevTools 拦截上述接口返回 500 检查页面表现，并测试快速连点审批按钮观察 Network 面板请求数。

---

### T18：统一导入弹窗视觉/守卫、修正陈旧按钮文案与清理重复映射

- **要改哪些文件**：
  - `frontend/admin/src/components/PaperImportModal.vue:3,90-105,197`
  - `frontend/admin/src/components/ExploreImportModal.vue:23`
  - `frontend/admin/src/components/BatchImportModal.vue:9`
  - `frontend/admin/src/components/PipelinePanel.vue:215`
  - `frontend/admin/src/components/AudioPanel.vue:277,280-283,338-344`
  - `frontend/admin/src/components/PapersPanel.vue:147-154`
  - `frontend/admin/src/utils.js:2,10`
- **具体做什么**：
  1. **弹窗视觉与交互对齐**：
     - `PaperImportModal.vue`：外层改为 `bg-white border-2 border-[#EDE3D3]`，按钮复用 `.btn-ghost` / `.btn-primary`；`:disabled` 增加 `!rawJson.trim()`；`res.summary.invalid === 0` 时自动 `emit('close')`（与 `ExploreImportModal.vue` 对齐）。
     - `BatchImportModal.vue:9`：关闭按钮统一为 `admin-touch-btn inline-flex items-center justify-center w-9 h-9 rounded-xl bg-stone-100 text-stone-500 font-bold`。
  2. **文案一致性修正**：
     - `PipelinePanel.vue:215`：「立即生成今日草稿」→「立即生成今日内容」（匹配 L48 按钮名）。
     - `ExploreImportModal.vue:23`：`📋 复制 AI 批量生成提示词` → `📋 复制格式说明模板`（匹配 L141 toast 及 `PaperImportModal.vue:31`）。
  3. **重复常量与图标倒挂清理**：
     - 移除 `AudioPanel.vue` 重复声明的 `TERM_SHORT`、`GRADE_CN`、`termShort()`，直接使用已导入的 `termShortLabel(m.term)`。
     - `PapersPanel.vue:147-154` 的 `TERMS` 标签改为基于 `termShortLabel` 派生。
     - `frontend/admin/src/utils.js:2` 移除使二年级上册比下册“更成熟”的 `g2_s1: '🌳'` 覆盖（统一走 L10 递增规则）。
- **验收标准**：
  - 3 个导入弹窗容器底色、关闭按钮尺寸、主次按钮样式及空文本禁用完全一致。
  - `grep -nE "GRADE_CN|TERM_SHORT" frontend/admin/src/components/AudioPanel.vue` 返回 0 匹配。
  - `termEmoji('g2_s1') === termEmoji('g2_s2')`。
- **如何验证**：
  - 执行 `grep` 检查，并逐一打开 3 个导入弹窗对比视觉与空输入按钮状态。

---

## 六、最终总验收清单

1. **语法检查**：`for f in $(find backend/server shared -name '*.mjs'); do node --check "$f" || exit 1; done` 全部通过（0 报错）。
2. **双端生产构建**：学生端与管理端分别执行 `npm run build` 均 0 报错退出。
3. **关键回归冒烟**：
   - `explain-mistake` 允许空 `userAnswer` 求提示，`evaluate-retell` 仍拦截空 `transcript`。
   - `explore-store` 版本回滚时不返回 `unchanged: true`。
   - 深色模式下无漏网深色字/浅色背景/浅色边框；浅色模式可读灰字对比度达标；学生端弹窗过渡流畅。
   - 管理端无误替换文案、无原始英文枚举、无 exposed 服务器路径/脚本、加载失败显示内联重试态。

---

## 七、执行与部署回填记录（2026-12-29）

- **代码提交**：`069d014`（`polish(v2.9.23): T01-T18 可靠性修复/深色模式/对比度/动画/管理端脱敏与错误态`，67 个文件，含 V2.9.22 任务文档归档及本清单纳入），已推送 `origin/main`（未强推）。
- **总验收门禁**：`backend/server` + `shared` 全量 `.mjs` `node --check` = `ALL_MJS_OK`；`npm run qa` **10/10**；`npm test` **90/90**；`npm run build:all` 学生端 319 modules / 管理端 32 modules 均 0 报错；`npm run typecheck` 0 错误；`npm run check:bundle` 通过（主入口 `index-DaNA-JC5.js` raw `230.50 kB` / gzip `74.54 kB`，5 个数据分包独立）；独立行为验收脚本 `verify_v2923.mjs` **13/13**；浏览器实测 `pw_v2923.mjs` **11/11**；线上双端首屏 `pw_online.mjs` **2/2**（`pageerror=0`）。

### T01–T18 逐项状态

| 任务 | 状态 | commit | 验证结果 |
| --- | --- | --- | --- |
| T01 | 已完成 | `069d014` | `node --check` OK；`handlePublic` 实测 `explain-mistake` 空 `userAnswer` → 200（`未作答` 分支）、空 `question` → 400、601 字 → 400、`evaluate-retell` 空 `transcript` → 400 |
| T02 | 已完成 | `069d014` | `node --check` OK；`createExploreStore` 实测 `revision=2, sinceRevision=5` → `unchanged≠true` 且 `items=1`，`sinceRevision=2` → `unchanged:true` |
| T03 | 已完成 | `069d014` | `node --check` OK；mock `kvSet=false` → `removeItem(TERMS_KEY)` 0 次且旧 `TERMS_KEY` / `META_KEY` 保留；`kvSet=true` → `removeCalls=1` 且 `META_KEY` 更新 |
| T04 | 已完成 | `069d014` | `node --check` OK；mock client 实测 `getFullList` reject → 异常上抛且 `.create()` 0 次；单条 `update` reject → `pushRewards` 返 `false`、`lastRewardsHashByUser` 不更新 |
| T05 | 已完成 | `069d014` | `node --check` OK；静态顺序断言 `await buildWeeklyPack` 位于 `structuredClone(state)` 之前、`ensureDailyDrafts` 含 `if (result.busy) return result`；行为测试证明异步期并发 `setSettings` 在 `run()` persist 失败后内存与磁盘均保留，busy 时不触发重复审计 |
| T06 | 已完成 | `069d014` | 5 文件 `node --check` OK；`checkNoXssDeep` 拦截 `<iframe`/`<svg`/`vbscript:`/`onclick=` 等 5 类载荷且安全文本 0 误报；同 `mtimeMs` 不同 `size`（19→56）刷新 `manifestCache`；`createChild` 版本写入 3/默认 1；归一化 `childId` 后无 `getOne('default')`；`droppedCount>0` 警告文案断言通过 |
| T07 | 已完成 | `069d014` | 全库 `.mjs` `node --check` OK；`atomicWriteJson` 复用且 rename 失败 0 `.tmp` 残留、`resetPublicCache()` 就位；管理端 `api()`/`downloadExport()` 15s `AbortController` 超时文案实测；`pb.js` 补导出 `getPb` 后 `auth.js:111` token 生效、L274 `.catch(() => {})`；`shared/date-rng.mjs` 新增 `addDays`，8 处重复工具收敛，`grep -rn "2166136261" frontend/src/api/` 0 匹配 |
| T08 | 已完成 | `069d014` | `@media screen` 内 19 类深色文字色映射 19/19；相对亮度对比度 **5.64:1–13.37:1**（对 `#292524` 全 ≥4.5:1）；`npm run qa` 10/10 |
| T09 | 已完成 | `069d014` | 21 类背景/渐变 + 12 类边框 + 5 类光环映射逐条命中（38/38），均在 `@media screen` 内；`npm run qa` 10/10 |
| T10 | 已完成 | `069d014` | `grep -rn 'text-stone-[34]00' frontend/src/components/ \| grep -v parent/` **0 匹配**（含漏列 `PrintWorksheetModal.vue` 14 处）；`MathPaperModule.vue` `indigo-` **0 匹配**、`bg-sky-600` 就位；`npm run qa` 10/10 |
| T11 | 已完成 | `069d014` | 3 处 `<Transition>` + 2 处 `xb-modal-panel` 静态命中，`@vue/compiler-sfc` 3 文件编译 OK，`npm run qa` 10/10；浏览器实测 `DailyHub` 弹窗过渡 `transition=0.22s, 0.18s` 且学生端 Vue 警告 0 条（`VocabQuizModal`/`MathModule` 展开栏为编译+QA+静态验证，未单独点击实测） |
| T12 | 已完成 | `069d014` | `prefers-reduced-motion` 8 个 `.xb-*` 选择器、`MathBrainModule.vue:156` 与 `WrongVisualPreview.vue:56` `transition-[width]`、三科主 Tab `btn-bounce` 逐项命中；`:style width` 扫描仅静态尺寸容器；`npm run qa` 10/10 |
| T13 | 已完成 | `069d014` | 4 个高频框架 37 处 `text-[11px]` 升为 `text-xs`，保留 4 处纯辅助 `tabular-nums`/提示；`AppNav.vue` 底部导航 0 处 `text-[11px]`；`npm run qa` 10/10 |
| T14 | 已完成 | `069d014` | `grep "已保存并发布"` 仅余保存/发布成功回调；`AUDIT_ACTION` 23 键覆盖后端全部 21 个审计动作（含 `pipeline-auto-publish`），独立验收 **18/18 动作 0 缺失**；`PaperImportModal` 导入预览枚举已中文化；`npm run qa` 10/10 + `build:admin` OK |
| T15 | 已完成 | `069d014` | `backend/\|scripts/\|gen_audio.py\|--force\|manifest.json\|Schema\|edge-tts` 在 `frontend/admin/src/components/` **0 命中**，管理端生产产物 `frontend/admin-dist` 同关键词 **0 命中**（含文档漏列 `AudioPanel.vue:183,200,211,224`） |
| T16 | 已完成 | `069d014` | `真题卷\|同步真题\|真题精选\|🏛️ 真题` 在 `frontend/src/components/` 与 `backend/server/routes/` **0 匹配**（学生端+后端全量，含真实路径 `papers/SubjectPaperHall.vue`）；`node --check` OK；`npm test` 90/90 |
| T17 | 已完成 | `069d014` | 4 面板 5 个错误状态与内联「重试」横幅静态断言通过；浏览器模拟 500 实测 `PapersPanel`/`ExplorePanel`/`PipelinePanel` 横幅可见且点击重试恢复、`DataPanel` 双横幅重试按钮数=2；mock 2 个待审包跨卡连点「通过并发布」仅发 **1 次** 请求；管理端 `pageerror=0` |
| T18 | 已完成 | `069d014` | 3 个导入弹窗容器/关闭按钮/按钮样式/空文本禁用/自动关闭对齐；`AudioPanel.vue` `GRADE_CN\|TERM_SHORT` **0 匹配**且统一用 `termShortLabel`；`termEmoji('g2_s1') === termEmoji('g2_s2') === '🌿'`；`npm run qa` 10/10 + `build:admin` OK |

### 线上部署与验证

- **两段式发布**：`npm run publish` 首次因构建机 SSH banner 瞬时超时失败（未触碰线上），重试成功；构建机镜像 `sha256:f18e2b1ed900e50748098a5abcde61df0b34662b107f8c2608af7eee2355ca21` 已传输至线上，健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`，音视频/资源抽检 16/16 返回 200，线上运行镜像与构建机一致。
- **前端产物补齐**：因 `docker-compose.yml` 将 `frontend/dist`、`frontend/admin-dist` 只读挂载宿主机目录，而 `pipeline_deploy.py` 的 `EXCLUDES_RSYNC` 排除了两者，镜像内新 dist 被宿主机旧挂载覆盖；已使用 `deploy_remote.py` 既有 `do_sync_static_dir()` 原子替换线上两处 dist 并重建 `backend` 容器。公网现引用学生端 `assets/index-DaNA-JC5.js` / `index-8aWLMSb0.css`、管理端 `/admin/assets/index-LGiIj91K.js` / `index-nV_tRsX7.css`，4 个资源均 200，线上双端首屏浏览器实测 `pageerror=0`。
- **未验证 / 需处理**：
  - `npm run test:smoke` 旧用例在第 12 步等待「商城」按钮超时（当前 `VaultModule.vue` 已无该按钮，仅保留 HTML 注释），属基线遗留的测试与 UI 文案漂移，非本次 T01–T18 引入；本次改用 `pw_v2923.mjs` 11/11 与 `pw_online.mjs` 2/2 完成浏览器验证。
  - `pipeline_deploy.py` 未同步 `frontend/dist` 与 `frontend/admin-dist` 的缺口不在 T01–T18 范围内，未修改发布脚本；建议后续在 `mirror_build_to_prod` 补齐 dist 同步，避免每次发布都需手工补同步。
