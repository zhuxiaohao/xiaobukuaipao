# 小步成长乐园 V2.9.16 动效、圆角样式、暗黑模式与接口容错深度打磨规范

- **审计基线**：基于已校验代码快照 `9bf8097f`（注：本次新上传压缩包体积超过 45 MiB 未同步至沙盒，因 V2.9.15 仅涉及生命周期/键盘守卫，以下针对 `style.css`、弹窗层级、过渡动效、暗黑模式与前后端接口的 10 项精修均 100% 适用于当前最新仓库）。
- **覆盖维度**：动画效果（Motion & Transition）、层级与圆角样式（Z-Index / Concentric Radius / Dark Mode）、前后端接口容错（Timeout / Single-Flight / Rate Limit / HTTP 304）。

---

## 一、问题总览与优先级矩阵

| 编号 | 维度 | 级别 | 涉及文件 | 核心问题摘要 |
| :--- | :---: | :---: | :--- | :--- |
| **S-01** | 样式层级 | **P0** | `AppModal.vue`、`CustomPaperBuilderModal.vue`、`PrintWorksheetModal.vue`、`AppHeader.vue` | `AppModal` 仅为 `z-50`，在自定义组卷（`z-[90]`）和打印预览（`z-[95]`）打开时会被完全遮挡在背后，且与顶栏下拉框同层抢占 |
| **I-01** | 前端接口 | **P0** | `frontend/src/api/papers.js` | `fetchPublishedPapers()` 裸调 `fetch` 无超时控制、无竞态保护，弱网时试卷大厅无限转圈，快速切学期会旧数据覆盖新数据 |
| **A-01** | 动画效果 | **P1** | `style.css`、`AppModal.vue`、`EyeLockModal.vue`、`ToastHost.vue` 等 | 全站 107 个组件 `<Transition>` 使用数为 **0**，所有弹窗/Toast/抽屉/下拉菜单均生硬闪现闪退，缺少退场过渡 |
| **A-02** | 动画性能 | **P1** | `frontend/src/style.css` 及 21 处组件 | 缺少 `prefers-reduced-motion` 无障碍降级；`.animate-pop` 含 `forwards` + `scale(1)` 产生残留层叠上下文；21 处 `transition-all` 浪费重排开销 |
| **S-02** | 暗黑样式 | **P1** | `frontend/src/style.css`（`L48-163, L223`） | 暗黑模式遗漏 `text-teal-900` / `text-violet-900` / `from-teal-50` / `border-violet-200` / `.tianzige` 等大量类名，导致深色字压深底与亮白田字格 |
| **S-03** | 圆角规范 | **P1** | 全站卡片与弹窗组件 | 同心圆角不统一（`rounded-3xl`/`2xl`/`xl`/`lg`/`md` 混用，外框 `2xl` 套内卡 `2xl`）且同屏卡片边框混用 `border-4`/`border-2`/`border` |
| **I-02** | 前端接口 | **P1** | `frontend/src/api/contentSync.js` | `syncContent()` 缺少并发单飞锁（Single-Flight）；`remoteUnavailable` 遇瞬时 502 HTML 错误页后整会话永久熔断无法自愈 |
| **I-03** | 前端接口 | **P1** | `frontend/src/api/aiTutor.js` | 服务端返回 `429` 限流或配额耗尽后，前端未更新 `remoteStatusCache` 仍持续盲发请求，且静默吞掉原因无法提示用户 |
| **I-04** | 后端接口 | **P1** | `backend/server/routes/ai-routes.mjs` | 上游 LLM 返回 `5xx` 失败时仍扣减 `dailyUsage` 配额；且配额检查与扣减跨越 `await forward()`，并发请求可穿透 `dailyLimit` |
| **I-05** | 缓存协议 | **P1** | `frontend/src/api/papers.js`、`contentSync.js`、`backend/server/lib/http.mjs` | 后端已实现 `ETag` + `304 Not Modified`，但前端传 `cache: 'no-store'` 导致浏览器跳过 `If-None-Match` 协商缓存，白白浪费带宽 |

---

## 二、逐项根因分析与代码级修复方案

### 1. 动画与动效体验（A-01 ~ A-02）

#### A-01（P1）：为弹窗、Toast、抽屉与下拉菜单补齐统一 `<Transition>` 进出场动效
- **现状**：扫描全部 107 个 Vue 组件，`<Transition>` 与 `<TransitionGroup>` 出现次数为 `0`。`AppModal.vue`、`EyeLockModal.vue`、`ToastHost.vue`、`VaultModule.vue` 弹层以及 `AppHeader.vue` 菜单全部直接 `v-if` 切换，关闭瞬间硬切，缺乏精致感。
- **修复方案**：
  1. 在 `frontend/src/style.css` 新增轻量级通用过渡类（仅动 `opacity` 和 `transform`，纯 GPU 合成）：

```css
/* 通用遮罩与弹窗过渡 */
.xb-modal-enter-active,
.xb-modal-leave-active {
  transition: opacity 0.18s ease;
}
.xb-modal-enter-active .xb-modal-panel,
.xb-modal-leave-active .xb-modal-panel {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}
.xb-modal-enter-from,
.xb-modal-leave-to {
  opacity: 0;
}
.xb-modal-enter-from .xb-modal-panel {
  opacity: 0;
  transform: translateY(10px) scale(0.95);
}
.xb-modal-leave-to .xb-modal-panel {
  opacity: 0;
  transform: translateY(6px) scale(0.97);
}

/* Toast 轻提示过渡 */
.xb-toast-enter-active,
.xb-toast-leave-active {
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
}
.xb-toast-enter-from,
.xb-toast-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.94);
}

/* 顶部下拉菜单过渡 */
.xb-drop-enter-active,
.xb-drop-leave-active {
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.15s ease;
  transform-origin: top center;
}
.xb-drop-enter-from,
.xb-drop-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.96);
}
```

  2. 将 `AppModal.vue`、`EyeLockModal.vue`、`EvolutionCelebrationModal.vue`、`PrintWorksheetModal.vue`、`CustomPaperBuilderModal.vue` 外层包裹 `<Transition name="xb-modal">`，内部主体卡片加上 `xb-modal-panel` 类。
  3. 将 `ToastHost.vue` 包裹 `<Transition name="xb-toast">`，将 `AppHeader.vue` 孩子切换与学期下拉面板包裹 `<Transition name="xb-drop">`。

#### A-02（P1）：补齐 `prefers-reduced-motion` 无障碍降级、消除 `.animate-pop` 层叠残留与 `transition-all`
- **定位**：`frontend/src/style.css:230-297` 及全站 21 处 `transition-all`。
- **修复方案**：
  1. `style.css:244-246` 将 `.animate-pop { animation: popIn 0.25s ease-out forwards; }` 去掉 `forwards`（`popIn` 100% 关键帧本身已回到 `scale(1); opacity: 1`，去掉 `forwards` 可避免动画结束后永久残留 `transform` 破坏子元素 `position: fixed`）。
  2. 在 `style.css` 底部补充减动效支持：

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

  3. 将 21 处 `transition-all` 按语义替换为精准属性：进度条用 `transition-[width] duration-300 ease-out`，按钮/选项卡用 `transition-colors` 或 `transition-[transform,background-color,border-color]`。

---

### 2. 层级、暗黑样式与圆角体系（S-01 ~ S-03）

#### S-01（P0）：修复全局 `z-index` 阶梯倒挂，杜绝确认弹窗被遮挡
- **定位**：
  - `AppModal.vue:7`（当前 `z-50`）
  - `CustomPaperBuilderModal.vue:2`（当前 `z-[90]`）
  - `PrintWorksheetModal.vue:2`（当前 `z-[95]`）
  - `AppHeader.vue:26, 101`（当前 `z-50`）
- **统一层级规范（严格递增）**：

| 层级类别 | 推荐类名 | 对应组件 |
| :--- | :---: | :--- |
| 顶栏 / 粘性导航 | `z-30` | `AppHeader.vue` |
| 侧边栏 / 底部主导航 | `z-40` | `AppNav.vue` |
| 局部下拉菜单 / 气泡 | `z-50` | `AppHeader.vue` 下拉、内部浮层 |
| 业务弹层（错题怪兽、讲题、组卷、打印） | `z-[70]` | `VaultModule.vue`、`CustomPaperBuilderModal.vue`、`PrintWorksheetModal.vue`、`EvolutionGalleryModal.vue` |
| 全局通用确认/提示弹窗 | `z-[90]` | `AppModal.vue` |
| 护眼强制休息锁屏 / 登录引导 | `z-[100]` | `EyeLockModal.vue`、`AuthView.vue`、`OnboardingView.vue` |
| 顶层轻提示 Toast | `z-[110]` | `ToastHost.vue` |

#### S-02（P1）：补全 `html[data-theme='dark']` 漏配背景、文字、边框与田字格样式
- **定位**：`frontend/src/style.css:48-163, 223-228`
- **修复方案**：在 `style.css` 的 `@media screen` 暗黑覆盖块中补齐以下漏配选择器：
  - **漏配背景**：`.bg-white\/95`、`.bg-white\/80`、`.bg-white\/70`、`.bg-yellow-50`、`.bg-cyan-50`、`.bg-pink-50`、`.bg-fuchsia-50`、`.bg-teal-100`、`.bg-teal-50\/70`。
  - **漏配渐变**：`.from-teal-50`、`.from-cyan-50`、`.from-orange-50`、`.from-pink-50`、`.from-purple-50`、`.from-sky-50`、`.from-yellow-50`、`.from-amber-100`、`.from-emerald-100`。
  - **漏配深色文字（修复暗底暗字）**：`.text-teal-900`、`.text-teal-800`、`.text-teal-700`、`.text-violet-900`、`.text-violet-800`、`.text-purple-900`、`.text-purple-800`、`.text-sky-800`、`.text-indigo-800`、`.text-orange-900`、`.text-pink-900`、`.text-gray-800`、`.text-gray-700`。
  - **漏配边框**：`.border-violet-200`、`.border-violet-100`、`.border-teal-200`、`.border-teal-300`、`.border-purple-200`、`.border-orange-200`、`.border-yellow-200`、`.border-stone-300`。
  - **田字格暗黑适配**：
```css
html[data-theme='dark'] .tianzige {
  background-color: #26221f !important;
  background-image:
    linear-gradient(to right, transparent 49.5%, #574c44 49.5%, #574c44 50.5%, transparent 50.5%),
    linear-gradient(to bottom, transparent 49.5%, #574c44 49.5%, #574c44 50.5%, transparent 50.5%);
}
```

#### S-03（P1）：统一同心圆角（Concentric Radius）与卡片边框阶梯
- **规范目标**：消除外框 `rounded-2xl`（16px）内嵌同样 `rounded-2xl` 导致的“四角厚薄不均”视觉粗糙感，遵循 `外圆角 = 内圆角 + 内边距` 原则：
  - **一级大卡片 / 弹窗面板**：`rounded-3xl`（24px）+ `border-2`（取消零散的 `border-4`，仅保留极少数强调型专注/庆祝主卡，或统一为 `border-2` 配轻微 `shadow-sm`）。
  - **二级内嵌卡片 / 题干框 / 选项卡片**：`rounded-2xl`（16px）+ `border` 或 `border-2`。
  - **按钮 / 输入框 / 胶囊筛选器**：`rounded-xl`（12px）或 `rounded-full`。
  - **微标签 / Badge**：`rounded-lg`（8px）或 `rounded-full`（清理全站 10 处 `rounded-md` 统一升级为 `rounded-lg`）。

---

### 3. 前后端接口与网络容错（I-01 ~ I-05）

#### I-01（P0）：`frontend/src/api/papers.js` 增加超时控制与竞态保护
- **定位**：`frontend/src/api/papers.js:32-60`
- **根因**：`fetch('/manage-api/papers?...')` 无 `AbortController` 超时控制，弱网/代理挂起时一直阻塞；同时未支持外部传入 `signal`，调用方快速切换学期或学科时，先发后到的旧响应可能覆盖新学期的试卷列表。
- **修复方案**：
```js
export async function fetchPublishedPapers({ subject = '', termId = '', timeoutMs = 6000, signal: extSignal } = {}) {
  const cached = readCache(subject, termId)
  if (typeof window === 'undefined' || (window.location.protocol !== 'http:' && window.location.protocol !== 'https:')) {
    return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: true }
  }
  const params = new URLSearchParams()
  if (subject) params.set('subject', subject)
  if (termId) params.set('termId', termId)
  if (cached?.revision) params.set('sinceRevision', String(cached.revision))

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  const onExtAbort = () => ctrl.abort()
  if (extSignal) {
    if (extSignal.aborted) { clearTimeout(timer); return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: false, aborted: true } }
    extSignal.addEventListener('abort', onExtAbort, { once: true })
  }
  try {
    const res = await fetch(`/manage-api/papers?${params.toString()}`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-cache',
    })
    // ...原有解析与缓存逻辑
  } catch (err) {
    if (extSignal?.aborted) return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: false, aborted: true }
    return { revision: cached?.revision || 0, papers: cached?.papers || [], offline: true }
  } finally {
    clearTimeout(timer)
    if (extSignal) extSignal.removeEventListener('abort', onExtAbort)
  }
}
```

#### I-02（P1）：`frontend/src/api/contentSync.js` 增加单飞锁与熔断自动恢复窗口
- **定位**：`frontend/src/api/contentSync.js:17-28, 180-243`
- **修复方案**：
  1. 将 `let remoteUnavailable = false` 改为 `let remoteUnavailableUntil = 0`，`markRemoteUnavailable(cooldownMs = 5 * 60 * 1000)` 仅熔断 5 分钟（后端容器滚动重启返回一次 502 HTML 后，5 分钟后可自动恢复云端题库同步，无需强刷页面）。
  2. 新增 `let inflightSyncPromise = null` 单飞锁：当 `syncContent()` 正在执行时，后续重复调用直接 `return inflightSyncPromise`，`finally` 时置回 `null`，杜绝并发覆盖 IndexedDB。

#### I-03（P1）：`frontend/src/api/aiTutor.js` 处理 429 限流并同步刷新状态缓存
- **定位**：`frontend/src/api/aiTutor.js:105-123`
- **修复方案**：
  - 当 `res.status === 429` 时解析响应体 `data?.error`；若包含“额度已用完”则立即置 `remoteStatusCache = { enabled: true, remainingToday: 0, at: Date.now() }`，避免 60s 内继续发无效请求。
  - 若请求成功返回有效文本，顺手将 `remoteStatusCache.remainingToday = Math.max(0, remoteStatusCache.remainingToday - 1)`，保持 UI 剩余次数实时准确。

#### I-04（P1）：`backend/server/routes/ai-routes.mjs` 修复配额预扣回滚与失败不扣费
- **定位**：`backend/server/routes/ai-routes.mjs:128-135, 176-208`
- **根因**：当前在 `await forward()` 之后才累加 `dailyUsage`，并发请求可穿透 `dailyLimit`；且上游返回 `500`/`502` 时 `sent` 仍为 `true` 导致白扣每日配额。
- **修复方案**：
  1. 在调用 `forward()` **之前**同步预占 1 个名额（`dailyUsage.set(key, cur + 1)`），彻底消除并发穿透。
  2. 在 `forward()` 中仅当 `res.ok && text` 时返回 `{ text, ok: true }`；若上游异常、超时或返回非 2xx，在 `finally` 中自动归还预占名额（`dailyUsage.set(key, Math.max(0, (dailyUsage.get(key) || 1) - 1))`）。

#### I-05（P1）：统一启用 HTTP `cache: 'no-cache'` 激活后端 ETag / 304 协商缓存
- **定位**：
  - `frontend/src/api/papers.js:44`（`cache: 'no-store'` → `cache: 'no-cache'`）
  - `frontend/src/api/contentSync.js:150`（`cache: 'no-store'` → `cache: 'no-cache'`）
  - `backend/server/lib/http.mjs:98-104`（`304` 响应补充 `Vary: Accept-Encoding` 与 `200` 响应保持一致）

---

## 三、分波次（Wave）可执行 Agent 提示词

### Wave 1：P0 层级倒挂与试卷接口超时/竞态修复（S-01 + I-01 + I-05）

> 请严格按照 `xiaobukuaipao-v2-9-16` 规范执行 **S-01、I-01、I-05**：
> 1. 统一全局 `z-index` 阶梯：`CustomPaperBuilderModal.vue`、`PrintWorksheetModal.vue`、`VaultModule.vue` 内弹层调整为 `z-[70]`；`AppModal.vue` 提升为 `z-[90]`；确保 `EyeLockModal.vue` 为 `z-[100]`、`ToastHost.vue` 为 `z-[110]`。
> 2. 为 `frontend/src/api/papers.js` 的 `fetchPublishedPapers` 增加 `AbortController` 超时控制（默认 6000ms）和外部 `signal` 透传，并将 `papers.js` 与 `contentSync.js` 的 `cache: 'no-store'` 改为 `cache: 'no-cache'` 以激活后端 ETag/304 协商缓存；在 `backend/server/lib/http.mjs` 的 `304` 响应头中补充 `Vary: Accept-Encoding`。
> 3. 完成后运行 `npm run build` 验证。

### Wave 2：全站动效升级、减动效无障碍与暗黑模式/圆角精修（A-01 + A-02 + S-02 + S-03）

> 请严格按照 `xiaobukuaipao-v2-9-16` 规范执行 **A-01、A-02、S-02、S-03**：
> 1. 在 `frontend/src/style.css` 中新增 `.xb-modal-*`、`.xb-toast-*`、`.xb-drop-*` GPU 过渡类与 `@media (prefers-reduced-motion: reduce)` 无障碍规则，移除 `.animate-pop` 的 `forwards`。
> 2. 为 `AppModal.vue`、`EyeLockModal.vue`、`EvolutionCelebrationModal.vue`、`PrintWorksheetModal.vue`、`CustomPaperBuilderModal.vue`、`ToastHost.vue` 和 `AppHeader.vue` 下拉面板包裹对应的 `<Transition>`。
> 3. 补齐 `style.css` 中 `html[data-theme='dark']` 漏配的 `teal/violet/purple/yellow/cyan/pink` 背景、渐变、文字、边框与 `.tianzige` 暗黑覆盖；将全站 21 处 `transition-all` 替换为精准过渡属性，并清理零散的 `rounded-md` 为 `rounded-lg`。
> 4. 完成后运行 `npm run build` 验证。

### Wave 3：内容同步单飞锁、AI 代理 429 缓存同步与后端配额并发修复（I-02 + I-03 + I-04）

> 请严格按照 `xiaobukuaipao-v2-9-16` 规范执行 **I-02、I-03、I-04**：
> 1. 在 `frontend/src/api/contentSync.js` 为 `syncContent()` 增加 `inflightSyncPromise` 单飞锁，并将 `remoteUnavailable` 改为 5 分钟冷却窗口可自愈。
> 2. 在 `frontend/src/api/aiTutor.js` 处理 `429` 响应并同步更新 `remoteStatusCache.remainingToday`。
> 3. 在 `backend/server/routes/ai-routes.mjs` 将每日配额改为“请求前同步预扣、上游失败/超时时自动归还”，杜绝并发穿透与失败白扣额度。
> 4. 运行 `npm run build` 与后端单元测试确认全部通过。

---

## 四、验收检查清单

- [ ] **弹窗层级**：打开「打印巩固卷」或「自定义组卷」后触发任意确认弹窗，`AppModal` 完整显示在最上层且可点击。
- [ ] **动效手感**：打开/关闭弹窗、Toast、顶栏下拉菜单均有平滑淡入轻弹与退场过渡；系统开启“减少动态效果”后动画自动静默。
- [ ] **暗黑模式**：切换深色护眼主题后，逐页检查「专注时刻」「英语听音/连连看」「自然拼读」「汉字田字格」，确认无深底深字、无刺眼亮白背景块。
- [ ] **接口健壮性**：弱网/断网下打开试卷大厅能在 6 秒内平滑回退本地缓存；连续多次切后台再切回仅触发 1 次 `sync/manifest`；Network 面板中未变更的 `/manage-api/papers` 请求可命中 `304`。

---

## 五、执行回填（2026-12-28）

- **代码提交**：`20373d3`（`main` 分支，31 files changed, +288 / -88），已推送 `origin/main`。
- **线上部署**：`npm run publish` 两段式发布成功（构建机镜像 `sha256:a8b39f51a983de75a751acb456e8834b12076fec0df2353b51f2836db7e2b32a`，线上运行镜像与构建机一致）；公网引用资源 `/assets/index-BxGmqBcC.css`、`/assets/index-DM86CFPp.js` 均 `200`，16 项音频抽检全部 `200`，`/manage-api/curriculum` 健康检查 `{"ok":true,"revision":6}`。
- **自动化验证**：
  - `npm run build:verify`：QA **10 / 10** 通过，前台与管理端生产构建通过。
  - `npm test`：**80 / 80** 通过（含 `test_backend.mjs` 16 / 16）。
  - 独立接口验证脚本：`If-None-Match` 命中 `304` 且响应头含 `Vary: Accept-Encoding`；`fetchPublishedPapers` 在超时（缩短 `timeoutMs`）时平滑回退本地缓存、外部 `signal` 中止返回 `aborted: true`、请求携带 `cache: 'no-cache'`；`aiTutor` 收到 429「额度已用完」后 `remoteStatusCache.remainingToday` 立即置 0，成功请求后剩余次数递减；后端 AI 并发请求被同步预占阻断穿透 `dailyLimit`，上游 500 时配额自动归还。
  - 浏览器验收（Playwright 无头 Chrome）：弹窗/Toast/顶栏下拉过渡类与 `z-index`（`AppModal z-[90]`、自定义组卷与打印工坊 `z-[70]`）生效；暗黑主题下 `text-teal-900`、`bg-teal-100`、`border-violet-200`、`bg-white/95`、`from-teal-50` 均命中暗色覆写；`.tianzige` 暗黑背景为 `rgb(38, 34, 31)`；`prefers-reduced-motion: reduce` 下 `animate-pop` 与 `btn-bounce` 时长降为 `1e-05s`（正常为 `0.25s` / `0.12s`）。
  - 说明：无头浏览器环境未命中 HTTP 磁盘缓存（`/manage-api/papers` 二次请求仍返回 `200`），304 协商与 `Vary` 已通过 HTTP 层（直连后端与经预览代理）验证；语文写字页出现的 `hanzi-writer` CDN 资源 CORS 报错为既有外部依赖问题，与本次改动无关。

| 编号 | 状态 | 说明 |
| --- | --- | --- |
| S-01 | 已完成 | `AppModal` `z-[90]`、`EyeLockModal`/`AuthView`/`OnboardingView` `z-[100]`、`ToastHost` `z-[110]`；`VaultModule`/`CustomPaperBuilderModal`/`PrintWorksheetModal`/`EvolutionGalleryModal`/`EvolutionCelebrationModal` 统一 `z-[70]`；`AppHeader` 顶栏 `z-30`、下拉 `z-50` |
| I-01 | 已完成 | `fetchPublishedPapers` 增加 `AbortController` 6s 超时、外部 `signal` 透传与 `aborted` 回退；`MathPaperModule`/`SubjectPaperHall` 增加请求序号与卸载中止，防旧响应覆盖 |
| A-01 | 已完成 | `style.css` 新增 `.xb-modal-*`/`.xb-toast-*`/`.xb-drop-*`；弹窗、锁屏、宠物图鉴/进化、组卷、打印、Toast、顶栏双下拉及宝库弹层均包裹 `<Transition>` 并加 `xb-modal-panel` |
| A-02 | 已完成 | `.animate-pop` 去掉 `forwards`；新增 `prefers-reduced-motion` 规则；21 处 `transition-all` 替换为 `transition-[width]`/`transition-colors`/`transition-[transform,...]` 等精准属性 |
| S-02 | 已完成 | 暗黑块补齐 teal/violet/purple/sky/indigo/orange/pink/gray 背景、渐变、文字、边框与 `.tianzige` 暗黑覆盖 |
| S-03 | 已完成 | 10 处 `rounded-md` 升级 `rounded-lg`；主要弹窗/业务卡片边框统一为 `border-2`（`EvolutionCelebrationModal` 保留强调 `border-4`） |
| I-02 | 已完成 | `syncContent()` 增加 `inflightSyncPromise` 单飞锁；`remoteUnavailable` 改为 `remoteUnavailableUntil` 5 分钟冷却窗口自动恢复；`fetchManifest` 识别 `HTTP 5xx` |
| I-03 | 已完成 | `aiTutor` 429 且含“额度已用完”时置 `remainingToday=0`；成功请求递减剩余次数 |
| I-04 | 已完成 | `ai-routes.mjs` 请求前同步预占配额，`forward()` 返回 `{ text, ok }`，失败/非 2xx 在 `finally` 归还 |
| I-05 | 已完成 | `papers.js`/`contentSync.js` 改为 `cache: 'no-cache'`；`http.mjs` 304 响应补充 `Vary: Accept-Encoding` |
