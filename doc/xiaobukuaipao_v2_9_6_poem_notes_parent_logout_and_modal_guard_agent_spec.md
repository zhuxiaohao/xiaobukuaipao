# 小步成长乐园 V2.9.6 Agent 开发文档：古诗 12 学期讲解修复、家长后台状态闭环与键盘弹窗防穿透

**适用基线**：`zhuxiaohao/xiaobukuaipao`（`commit acc0c311ce5f09c5c7a5ddfac8a1e59b6aefb63c`）  
**目标**：继续深度收口 7 项隐藏在核心路径中的真实 Bug 与体验缺陷——修复 2–6 年级古诗讲解被硬编码 `'g1_s1'` 屏蔽、家长后台退出登录破坏 `ui.sub` 响应式结构、家长自定义组卷点「开始作答」丢弃试卷、实体键盘穿透打印/组卷弹窗修改背后答案、以及 AI 每日配额按 UTC 错位清零等问题。

---

## 1. 问题总览与优先级

| 编号 | 优先级 | 模块 | 实测问题 | 根因定位 |
|---|---|---|---|---|
| **L1** | P0 | 语文古诗词库 | 12 学期古诗讲解文件（`g1_s1.json`–`g6_s2.json`）已齐全，但 2–6 年级默认打开本学期古诗点「讲解/赏析」全显示「暂时还没有讲解」；且切顶栏学期后索引越界可能空白 | `ChinesePoemVault.vue:218-220` 硬编码 `poemTermFilter === 'current' ? 'g1_s1' : ...`，且未 `watch(activeTerm)` 重置 `currentPoemIdx` |
| **L2** | P0 | 家长后台退出 & 自定义组卷 | ① 退出登录后把 `ui.tab` 设为已废弃的 `'math'`，并直接覆盖 `ui.sub` 丢掉 `today`/`study`/`mathTopic`/`mathTopicForced` 4 个字段；② 家长后台自定义组卷点「开始作答」直接把刚组好的 `paper` 扔掉，只跳回大厅 | `ParentDashboard.vue:111-137`；且第 55–56 行残留 5 个未使用的死导入 |
| **L3** | P0 | 数学实体键盘 | 在互动卷中打开「打印 A4 卷」或「自定义组卷」或顶栏学期下拉时，按键盘数字/方向键/回车会穿透弹窗修改背后试卷的答案或切题 | `frontend/src/composables/useMathKeyboard.js:14` 只检查 `ui.modal.visible` 与 `ui.eyeLock.visible`，未检测页面中其他 `[role="dialog"][aria-modal="true"]` 弹窗 |
| **L4** | P1 | AI 辅学后端配额 | 东八区部署下，AI 每日配额在每天早上 08:00 才重置而非午夜 00:00 | `backend/server/routes/ai-routes.mjs:21-23` 用 UTC 的 `toISOString().slice(0, 10)` 而非本地日期 `localDateStr` |
| **L5** | P1 | 家长后台弹窗按需挂载 | 进入家长后台即同步加载并挂载 `CustomPaperBuilderModal` 与 `PrintWorksheetModal` 两个重型弹窗 | `ParentDashboard.vue:36-43, 49-50` 未使用 `v-if` 与 `defineResilientAsyncTab` |
| **L6** | P2 | QA 门禁加固 | 缺少针对上述 5 项修复的防回归校验 | `scripts/qa-check-all.mjs` 补充静态断言 |

---

## 2. 逐项详细改造规格

### L1（P0）：修复 `ChinesePoemVault.vue` 12 学期古诗讲解与切学期索引越界

- **目标文件**：`frontend/src/components/chinese/ChinesePoemVault.vue`
- **具体修改**：
  1. 从 `../../store/app.js` 补引 `activeTerm`，从 `vue` 补引 `watch`。
  2. 修复第 218–220 行 `activeNoteSliceId()`：
     ```js
     function activeNoteSliceId() {
       return poemTermFilter.value === 'current' ? (activeTerm.value || 'g1_s1') : poemTermFilter.value
     }
     ```
  3. 增加 `watch(activeTerm, () => { ... })`：当顶栏切换学期且当前处于 `poemTermFilter.value === 'current'` 时，自动停止朗读，重置 `currentPoemIdx.value = 0`、`poemBlankMode.value = false`、`revealed.value = new Set()`，并在讲解面板已展开时立即调用 `ensurePoemNotesLoaded(activeNoteSliceId())` 加载新学期的古诗讲解切片。
  4. 同步检查 `poem` 计算属性与 `currentPoemIdx` 边界，确保切学期后不会因旧索引大于新学期诗数而出现空白卡片。

---

### L2（P0）：修复 `ParentDashboard.vue` 退出登录状态重置与自定义组卷直达开考

- **目标文件**：`frontend/src/components/ParentDashboard.vue`、`frontend/src/store/ui.js`、`frontend/src/components/MathPaperModule.vue`、`frontend/src/components/papers/SubjectPaperHall.vue`
- **具体修改**：
  1. **安全重置 UI 状态（`ParentDashboard.vue:131-137`）**：
     - 退出登录时调用 `ui.tab = 'today'`，并使用 `Object.assign(ui.sub, { today: 'hub', study: 'math', math: 'calc', mathTopic: '', mathTopicForced: false, chinese: 'dictation', english: 'listen', vault: 'monsters' })`（绝不直接替换 `ui.sub` 引用或漏写字段），同时重置 `ui.busyQuiz = false`。
     - 删除第 55–56 行未使用的导入（`downloadBackup`、`parseBackupPayload`、`restoreBackupProfile`、`saveProfile`、`showModal`）。
  2. **家长自定义组卷点「开始作答」真正启动该套试卷（不再丢弃）**：
     - 在 `frontend/src/store/ui.js` 新增轻量一次性暂存字段 `pendingCustomPaper: null`；
     - `ParentDashboard.vue:111-123` 的 `onParentCustomStart(paper)` 先写入 `ui.pendingCustomPaper = paper`，再按 `paper.subject` 调用 `switchTab('math' | 'chinese' | 'english', 'paper')`；
     - `MathPaperModule.vue` 与 `SubjectPaperHall.vue` 在 `onMounted` / `watch(() => ui.pendingCustomPaper)` 中消费匹配的 `ui.pendingCustomPaper`：取出并立即清空 `ui.pendingCustomPaper = null`，直接调用 `onCustomMathStart(paper)` / `activePaper.value = paper` 进入答题页。

---

### L3（P0）：加固 `useMathKeyboard.js` 弹窗防穿透守卫

- **目标文件**：`frontend/src/composables/useMathKeyboard.js`（第 9–16 行）
- **具体修改**：
  - 在原有 `ui.modal?.visible || ui.eyeLock?.visible` 基础上，增加通用 DOM 模态弹窗检测：
    ```js
    if (ui.modal?.visible || ui.eyeLock?.visible) return
    if (typeof document !== 'undefined' && document.querySelector('[role="dialog"][aria-modal="true"]')) return
    ```
  - 这样只要页面上打开了任何弹窗（打印预览、自定义组卷、宠物进化庆典、顶栏孩子/学期下拉框），实体键盘事件都不会穿透影响背后的口算/冲刺/互动卷。

---

### L4（P1）：修复 AI 每日配额按本地东八区自然日重置

- **目标文件**：`backend/server/routes/ai-routes.mjs`（第 7–23 行）
- **具体修改**：
  - 从 `../../../shared/date-rng.mjs` 导入 `localDateStr`；
  - 将第 21–23 行 `todayKey(nowMs)` 改为：
    ```js
    function todayKey(nowMs) {
      return localDateStr(new Date(nowMs))
    }
    ```
  - 与 `Dockerfile` 中的 `TZ=Asia/Shanghai` 及内容流水线日期口径完全统一，每天 00:00 准时重置日配额。

---

### L5（P1）：`ParentDashboard.vue` 两个重型弹窗改为 `v-if` + 异步按需加载

- **目标文件**：`frontend/src/components/ParentDashboard.vue`（第 36–50 行）
- **具体修改**：
  - 将 `CustomPaperBuilderModal` 与 `PrintWorksheetModal` 改为 `defineResilientAsyncTab(...)` 懒加载；
  - 模板中为两者分别加上 `v-if="customBuilderOpen"` 与 `v-if="printStudioOpen"`，未打开时不加载、不挂载。

---

### L6（P2）：补充 V2.9.6 防回归 QA 门禁（`scripts/qa-check-all.mjs`）

在 `scripts/qa-check-all.mjs` 新增静态检查：
1. `frontend/src/components/chinese/ChinesePoemVault.vue` 引入并使用 `activeTerm`，且 `activeNoteSliceId()` 不再硬编码返回 `'g1_s1'`；
2. `frontend/src/composables/useMathKeyboard.js` 包含 `[role="dialog"][aria-modal="true"]` 穿透守卫；
3. `frontend/src/components/ParentDashboard.vue` 的 `logout()` 重置 `ui.tab = 'today'` 且使用 `Object.assign(ui.sub, ...)` 保留完整子标签键；
4. `backend/server/routes/ai-routes.mjs` 使用 `localDateStr` 计算日配额日期，不再使用 `toISOString().slice(0, 10)`。

---

## 3. 验收命令与清单

1. `npm run build:all`（前端 + 管理后台双构建 0 报错）。
2. `npm run qa`（或 `node scripts/qa-check-all.mjs`）与 `node scripts/test_backend.mjs` 全部通过。
3. 浏览器实测：
   - 顶栏切换到 `三年级·上册` / `五年级·下册` / `六年级·上册`，进入 `语文 → 古诗` 点击「讲解/赏析」，正常加载对应学期古诗译文与赏析，不再提示「暂时还没有讲解」；
   - 数学互动卷答题页打开「打印 A4 卷」后按键盘数字键、方向键和回车，背后的题目与答案保持不动；
   - 家长后台自定义组卷点击「开始作答」，直接进入该套自定义试卷开始答题（而非退回大厅）；
   - 家长后台点击「退出登录」并重新登录后，顶部与底部导航、学科子标签状态全部正常无异常。

---

## 4. 执行回填（2026-12-26）

- **代码提交**：`6183d12`（`fix(v2.9.6): 修复古诗12学期讲解、家长退出与自定义组卷直达开考、键盘防穿透与AI本地日配额`），已推送 `origin/main`（8 个文件，`+86 / -19`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:5cdfd1f71ca217ae2f255cff4ed4d3e90ad04934491230d8f572f022ba8589a3`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-DvzliYb3.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **L1** 修复 `ChinesePoemVault.vue` 12 学期古诗讲解与切学期索引越界 | 已完成 | `6183d12` | `qa-check-all.mjs` Gate 7/7 与 `npm run build:all` 通过 |
| **L2** 修复 `ParentDashboard.vue` 退出登录状态重置与自定义组卷直达开考 | 已完成 | `6183d12` | `qa-check-all.mjs` Gate 7/7 与 `npm run build:all` 通过 |
| **L3** 加固 `useMathKeyboard.js` 通用模态弹窗防穿透守卫 | 已完成 | `6183d12` | `qa-check-all.mjs` Gate 7/7 通过 |
| **L4** 修复 AI 每日配额按东八区自然日重置（`localDateStr`） | 已完成 | `6183d12` | `node --test scripts/test_backend.mjs` **16/16 通过**；Gate 7/7 通过 |
| **L5** `ParentDashboard.vue` 两个重型弹窗改为 `v-if` + `defineResilientAsyncTab` | 已完成 | `6183d12` | `npm run build:all` 与 `check_bundle_budget.mjs` 通过 |
| **L6** QA 防回归门禁 | 已完成 | `6183d12` | `npm run qa` **10/10 通过**；`check_bundle_budget.mjs` 通过（主入口 `raw=91.73 kB / gzip=28.57 kB`） |

- **未验证项**：§3 第 3 条浏览器人工走查（高年级古诗讲解加载、弹窗防键盘穿透、家长后台自定义组卷直达开考与退出重登）未执行。
