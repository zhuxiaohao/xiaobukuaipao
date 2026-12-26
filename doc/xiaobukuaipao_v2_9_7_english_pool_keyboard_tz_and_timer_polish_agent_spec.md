# 小步成长乐园 V2.9.7 细节打磨 Agent 开发文档

> **基线提交**：`372c60ed5170448974c27d7c56828f9ce7b3e061`（已合入 V2.9.6）  
> **定位**：第五轮源码级深度打磨，聚焦英语小游戏词库兜底失效、键盘快捷键穿透弹窗与组合键误触、星星兑换与导出文件的 UTC 时区偏差、KeepAlive 失活定时器清理、课程冒险跨册排序及自然拼读统计口径。  
> **实施原则**：保持最小侵入改动、严守现有模块边界与向后兼容、所有修改均需通过构建与定向回归校验。

---

## 一、问题总览与优先级

| 优先级 | 编号 | 问题摘要 | 涉及文件 |
| :--- | :--- | :--- | :--- |
| P0 | T1 | 英语听音选图与词义连连看误写 `props.fallbackPool.value`，数组 prop 取 `.value` 恒为 `undefined`，导致小词池兜底彻底失效 | `frontend/src/components/english/WordListenGame.vue`、`frontend/src/components/english/WordMatchGame.vue` |
| P0 | T2 | 英语听音与拼词全局 `keydown` 监听未拦截 `Ctrl/Cmd/Alt` 组合键，且未判断弹窗打开状态，导致快捷键穿透弹窗或触发浏览器快捷键时误填字母 | `frontend/src/components/english/WordListenGame.vue`、`frontend/src/components/english/WordSpellGame.vue` |
| P1 | T3 | 星星兑换申请与审批时间使用 `toISOString()`（UTC，比北京时间慢 8 小时）直接展示在前端；3 处备份/导出文件名仍用 UTC 截断日期 | `shared/date-rng.mjs`、`frontend/src/store/ledger.js`、`frontend/src/store/backup.js`、`frontend/admin/src/api.js`、`backend/server/routes/curriculum-routes.mjs` |
| P1 | T4 | 英语游戏、自然拼读与探索挑战存在未追踪 `setTimeout` 及 `onDeactivated` 未清理定时器和重复生命周期钩子，切页后可能后台触发状态变更或重开计时器 | `frontend/src/components/english/WordListenGame.vue`、`WordMatchGame.vue`、`WordSpellGame.vue`、`frontend/src/components/PhonicsQuiz.vue`、`frontend/src/components/explore/useExploreChallenge.js` |
| P2 | T5 | 课程冒险跨册古诗按钮列表中「一上（`g1_s1`）」错排在「六下（`g6_s2`）」之后，且无目录空态文案仍硬编码“一年级上册 / 下册” | `frontend/src/components/challenge/ChallengeMapView.vue` |
| P2 | T6 | `PhonicsLab` 拼读测验答错时漏传 `'phonics'` 细分技能维度，导致自然拼读薄弱项统计失真；同时清理重复的 `onDeactivated` 钩子 | `frontend/src/components/PhonicsLab.vue` |

---

## 二、逐项详细改造规范

### T1（P0）：修复英语小游戏 `props.fallbackPool.value` 恒为 `undefined` 导致兜底失效

#### 现状与根因
- 父组件 `frontend/src/components/english/EnglishWordGames.vue` 第 86、94 行通过 `:fallback-pool="fallbackPoolAll"` 将计算属性数组传给子组件，Vue 模板已自动解包 `computed`，子组件收到的 `props.fallbackPool` 是普通 `Array`（定义见 `WordListenGame.vue:69`、`WordMatchGame.vue:101`：`fallbackPool: { type: Array, default: () => [] }`）。
- 但两个子组件均错误地访问了 `.value`：
  - `frontend/src/components/english/WordListenGame.vue:88`：
    ```js
    const picked = pickListenQuestion(props.buildPoolFor('listen'), props.fallbackPool.value, recentListenWords)
    ```
  - `frontend/src/components/english/WordMatchGame.vue:129`：
    ```js
    const pairs = pickMatchPairs(pool.length >= 2 ? pool : props.fallbackPool.value, matchSize.value)
    ```
- 当孩子切换到“生词本 / 错题词 / 单单元”且词池不足（听音不足 4 词以凑齐干扰项，或连连看不足 2 词）时，`props.fallbackPool.value` 为 `undefined`，兜底词池完全不生效，导致无法出题或选项缺失。

#### 改造要求
1. `frontend/src/components/english/WordListenGame.vue:88`：改为 `props.fallbackPool`。
   ```js
   const picked = pickListenQuestion(props.buildPoolFor('listen'), props.fallbackPool, recentListenWords)
   ```
2. `frontend/src/components/english/WordMatchGame.vue:129`：改为 `props.fallbackPool`。
   ```js
   const pairs = pickMatchPairs(pool.length >= 2 ? pool : props.fallbackPool, matchSize.value)
   ```
3. 全仓检查一次 `props.*.value`，确保无其他类似误用。

---

### T2（P0）：英语听音与拼词键盘快捷键增加修饰键与弹窗穿透守卫

#### 现状与根因
- `frontend/src/components/english/WordListenGame.vue:137-144`：
  ```js
  function onKeydown(e) {
    if (!props.active || props.activeTab !== 'listen') return
    const tag = String(e.target?.tagName || '').toLowerCase()
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return
    if (e.code === 'Space') { e.preventDefault(); playEnglishAudio(); return }
    const num = Number(e.key)
    if (num >= 1 && num <= 4 && engOptions.value[num - 1]) answerEnglish(engOptions.value[num - 1])
  }
  ```
- `frontend/src/components/english/WordSpellGame.vue:214-228`：
  ```js
  function onKeydown(e) {
    if (!props.active || spellLocked.value) return
    const tag = String(e.target?.tagName || '').toLowerCase()
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return
    if (e.key === 'Backspace') { ... }
    if (/^[a-zA-Z]$/.test(e.key)) { ... }
  }
  ```
- 存在三类交互缺陷：
  1. 未拦截 `e.ctrlKey || e.metaKey || e.altKey`：在拼词页按 `Ctrl+R` / `Cmd+C` / `Ctrl+A` 时会把字母 `r`、`c`、`a` 误填入拼写槽；在听音页按 `Alt+1` / `Cmd+1` 会误触发答题。
  2. 未拦截活跃模态框：当家长弹窗、护眼锁屏、生词测试或任意 `aria-modal="true"` 弹窗打开时，按 `Space`、`1–4`、`Backspace` 或字母键仍穿透触发背后的语音朗读和答题。
  3. 未判断 `e.target?.isContentEditable` 与输入法合成状态 `e.isComposing`。

#### 改造要求
1. 复用或抽离统一的键盘阻断判断（可与 `frontend/src/composables/useMathKeyboard.js` 对齐，例如导出 `isGlobalShortcutBlocked(e)` 工具函数，避免重复维护）：
   ```js
   export function isGlobalShortcutBlocked(e) {
     if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return true
     const el = e.target
     const tag = String(el?.tagName || '').toLowerCase()
     if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable) return true
     if (ui.modal?.visible || ui.eyeLock?.visible) return true
     if (typeof document !== 'undefined' && document.querySelector('[role="dialog"][aria-modal="true"]')) return true
     return false
   }
   ```
2. 在 `WordListenGame.vue:137-144` 与 `WordSpellGame.vue:214-228` 的 `onKeydown(e)` 入口处统一调用该守卫：
   - 满足阻断条件时立即 `return`。
   - `WordListenGame.vue` 在 `Space` 触发时同样保持仅在未阻断且 `props.active && props.activeTab === 'listen'` 时调用 `e.preventDefault()`。

---

### T3（P1）：修复兑换记录 UTC 时间偏差（慢 8 小时）与 3 处导出文件名 UTC 跨日偏移

#### 现状与根因
- **兑换记录时间偏差**：`frontend/src/store/ledger.js` 第 119、132、147 行直接写入 `new Date().toISOString().slice(0, 16).replace('T', ' ')`：
  - `requestRedeem`（line 119）：`time`
  - `approveRedeem`（line 132）：`handledAt`
  - `rejectRedeem`（line 147）：`handledAt`
  - 前端 `VaultModule.vue:262` 与 `ParentDiagnosisOverview.vue:259` 原样渲染 `h.time` / `r.time`，导致北京时间 20:30 发起的兑换在界面上显示为 `12:30`（且 00:00–08:00 跨日前移一天）。
- **导出/备份文件名 UTC 跨日偏移**：凌晨 00:00–08:00（北京时间）导出文件时日期落在昨天：
  - `frontend/src/store/backup.js:53`：`export async function downloadBackup(profile, dateStr = new Date().toISOString().slice(0, 10))`
  - `frontend/admin/src/api.js:96`：`const filename = match ? match[1] : \`xiaobu-curriculum-${new Date().toISOString().slice(0, 10)}.json\``
  - `backend/server/routes/curriculum-routes.mjs:337`：`const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')`

#### 改造要求
1. 在 `shared/date-rng.mjs` 中新增纯函数 `localDateTimeStr(d = new Date())`：
   ```js
   /** 使用本地时区格式化 YYYY-MM-DD HH:mm，用于面向用户展示的时间戳 */
   export function localDateTimeStr(d = new Date()) {
     const hh = String(d.getHours()).padStart(2, '0')
     const mm = String(d.getMinutes()).padStart(2, '0')
     return `${localDateStr(d)} ${hh}:${mm}`
   }
   ```
2. `frontend/src/store/ledger.js:119, 132, 147`：导入 `localDateTimeStr`（从 `../../../shared/date-rng.mjs` 或通过 `state.js` 统一透传），将三处 `new Date().toISOString().slice(0, 16).replace('T', ' ')` 全部替换为 `localDateTimeStr()`。
   - 注：数据同步字段（如 `updatedAt`、`exportedAt`、日志时间等机器可读 ISO 8601 字段）继续保留 `new Date().toISOString()`，不做改动。
3. 3 处导出/备份文件名改用本地日期：
   - `frontend/src/store/backup.js:53`：导入 `localDateStr`，改为 `dateStr = localDateStr()`。
   - `frontend/admin/src/api.js:96`：使用本地年-月-日格式化（可导入 `../../../shared/date-rng.mjs` 的 `localDateStr`，或在文件内提供 4 行本地日期 helper）替代 `new Date().toISOString().slice(0, 10)`。
   - `backend/server/routes/curriculum-routes.mjs:337`：导入 `localDateStr`（`../../../shared/date-rng.mjs`），改为 `const stamp = localDateStr().replace(/-/g, '')`。

---

### T4（P1）：补齐英语游戏、自然拼读与探索挑战的定时器追踪及 KeepAlive 失活清理

#### 现状与根因
1. `frontend/src/components/english/WordListenGame.vue`：
   - Line 131：`setTimeout(() => { engLocked.value = false }, 1500)` 未赋值给 timer 变量；若在锁定期间切题（`nextEnglishQuestion`）或切走/卸载组件，旧定时器仍会延迟触发。
   - Line 147：`onDeactivated(() => stopSpeaking())` 未调用 `cleanup()`，答对后 850ms 自动切题并播放下一题语音的 `engNextTimer` 会在切走 tab 后继续触发并在后台发声。
2. `frontend/src/components/english/WordMatchGame.vue`：
   - Line 183：`setTimeout(() => { if (matchWrongRight.value === item.word) matchWrongRight.value = '' }, 650)` 未追踪清理。
   - Line 189：`onDeactivated(() => { stopMatchClock(); stopSpeaking() })` 未清理 `matchTimer`；若刚配对通关就切走 tab，1.5 秒后 `matchTimer` 触发 `initMatchRound()` 并重新启动 `startMatchClock()` 计时器。
3. `frontend/src/components/english/WordSpellGame.vue`：
   - Lines 231–232：重复注册了两次 `onDeactivated(() => stopSpeaking())`，且未清理 `spellTimer`。
4. `frontend/src/components/PhonicsQuiz.vue`：
   - Line 328：`setTimeout(() => { if (rhymeWrongFam.value === fam) rhymeWrongFam.value = '' }, 650)` 未追踪，未在 `clearPhonicsAudioAndTimers()`（line 351）中清理。
5. `frontend/src/components/explore/useExploreChallenge.js`：
   - Line 119：`setTimeout(() => { if (wrongMatchRight.value === right) wrongMatchRight.value = '' }, 550)` 未追踪，在 `resetChallengeState()` 或组件失活/卸载时未清理。

#### 改造要求
1. `WordListenGame.vue`：
   - 声明 `let engLockTimer = null`，第 131 行改为先 `clearTimeout(engLockTimer)` 再赋值 `engLockTimer = setTimeout(...)`。
   - `nextEnglishQuestion()` 开头清理 `engNextTimer` 与 `engLockTimer`。
   - `cleanup()` 同时清理 `engNextTimer`、`engLockTimer` 并调用 `stopSpeaking()`；`onDeactivated(() => cleanup())`。
2. `WordMatchGame.vue`：
   - 声明 `let matchWrongTimer = null`，第 183 行改为先 `clearTimeout(matchWrongTimer)` 再赋值。
   - `initMatchRound()` 与 `onDeactivated()`、`onBeforeUnmount()` 统一清理 `matchTimer`、`matchWrongTimer`、`stopMatchClock()`、`stopSpeaking()`。
3. `WordSpellGame.vue`：
   - 删除第 231–232 行重复的 `onDeactivated`，合并为单条 `onDeactivated(() => cleanup())`。
4. `PhonicsQuiz.vue`：
   - 声明 `let rhymeWrongTimer = null`，第 328 行改为先 `clearTimeout(rhymeWrongTimer)` 再赋值，并在 `clearPhonicsAudioAndTimers()` 中补充 `clearTimeout(rhymeWrongTimer)`。
5. `useExploreChallenge.js`：
   - 声明 `let wrongMatchTimer = null`，第 119 行改为先 `clearTimeout(wrongMatchTimer)` 再赋值；在 `resetChallengeState()` 中调用 `clearTimeout(wrongMatchTimer)`，并注册 `onBeforeUnmount(() => clearTimeout(wrongMatchTimer))`（如未在 setup 顶层则暴露 `cleanup()` 供调用方清理）。

---

### T5（P2）：修正课程冒险跨册古诗排序与过期空态文案

#### 现状与根因
- `frontend/src/components/challenge/ChallengeMapView.vue:200-207`：
  ```js
  const POEM_EXTRA_TERMS = [
    { id: 'g1_s2', label: '一下' }, { id: 'g2_s1', label: '二上' },
    ...
    { id: 'g6_s2', label: '六下' }, { id: 'g1_s1', label: '一上' },
  ]
  ```
  `一上` 被误放在 `六下` 之后，破坏从一年级上册到六年级下册的自然浏览顺序。
- `frontend/src/components/challenge/ChallengeMapView.vue:18`：
  ```html
  这本教材的闯关地图还在准备中，先去一年级上册 / 下册闯关吧
  ```
  全 12 册均已开放，该兜底文案仍硬编码“一年级上册 / 下册”。

#### 改造要求
1. 将 `POEM_EXTRA_TERMS` 调整为按 `g1_s1` → `g6_s2` 顺序排列（`{ id: 'g1_s1', label: '一上' }` 置于首位）。
2. 将第 18 行空态文案更新为：`这本教材的闯关地图还在准备中，可以先切换其他已开放学期闯关`。

---

### T6（P2）：补齐 `PhonicsLab` 答错技能维度统计并清理重复钩子

#### 现状与根因
- `frontend/src/components/PhonicsLab.vue`：
  - Line 417 答对分支调用 `recordStat('english', true, 'phonics')`。
  - Line 426 答错分支调用 `recordStat('english', false)`，漏传第三个参数 `'phonics'`，导致自然拼读测验的错误记录不会计入 `phonics` 细分能力统计，家长端学情诊断会高估自然拼读正确率。
  - 同时文件内存在 2 处 `onDeactivated` 注册（其中末尾 line 436 为 `onDeactivated(stopSpeaking)`），应合并去重，确保失活时既停播语音又清理组件内定时器。

#### 改造要求
1. `frontend/src/components/PhonicsLab.vue:426`：改为 `recordStat('english', false, 'phonics')`。
2. 合并该文件中重复的 `onDeactivated` 钩子为单一清理回调（同步执行 `clearAllTimers()` + `stopSpeaking()`）。

---

## 三、QA 验收与自检清单

1. **构建与静态校验**
   - `frontend` 与 `frontend/admin` 执行生产构建零报错。
   - 后端单元测试 / 路由语法检查通过（重点验证 `curriculum-routes.mjs` 导入 `localDateStr` 路径无误）。
   - 全仓搜索 `props\.[a-zA-Z0-9_]+\.value\b` 返回 0 处。
2. **功能回归用例**
   - **T1 词库兜底**：在英语小游戏中选择仅含 1 个单词的“错题/生词”词池，分别进入「听音选图」与「词义连连看」，均能自动用全册词库补足干扰项/配对项并正常出题，不再出现空白。
   - **T2 键盘守卫**：在「听音选图」与「字母拼词」页面中，按下 `Ctrl+R` / `Cmd+C` / `Ctrl+A` 不误填字母、不触发答题；打开任意弹窗（如家长中心/护眼锁/模态确认框）后按 `Space`、`1–4`、`Backspace` 或字母键，背后游戏无任何响应。
   - **T3 时区一致**：在北京时间 00:00–08:00 或任意晚间时段发起一次星星兑换并在家长端确认/驳回，核对藏宝箱与家长端显示的 `time` / `handledAt` 与本机时间一致；分别触发用户数据备份、后台词库导出，确认文件名日期为本地当天。
   - **T4 定时器清理**：在「听音选图」答对瞬间、「词义连连看」通关瞬间立即切换模块或 tab，等待 2 秒后不应出现后台自动播音或自动重启计时器。
   - **T5 & T6**：课程冒险古诗跨册按钮顺序为 `一上 → 一下 → ... → 六下`；自然拼读测验故意答错 1 题后，检查 `profile.skillStats` 中 `phonics` 错题计数加 1。

---

## 四、执行回填（2026-12-26）

- **代码提交**：`86b53cc`（`fix(v2.9.7): 修复英语词池兜底、快捷键防穿透、兑换/导出UTC时区偏差与定时器清理`），已推送 `origin/main`（13 个文件，`+74 / -42`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:0f5c497ad02d9f1bad17ba5c5d93219372488293f07c5467f3cab919c87d309d`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-CQdT4jpy.js` 均为 `200`；同步接口 `revision: 6` 正常；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** 修复 `WordListenGame`/`WordMatchGame` 的 `props.fallbackPool.value` | 已完成 | `86b53cc` | 全仓扫描 `props\.[a-zA-Z0-9_]+\.value\b` 命中 **0 处** |
| **T2** 抽离 `isGlobalShortcutBlocked(e)` 并接入英语听音/拼词键盘监听 | 已完成 | `86b53cc` | `npm run build:all` 与 `npm run qa` 10/10 通过 |
| **T3** 新增 `localDateTimeStr` 并修复兑换记录与 3 处导出文件名 UTC 时区偏差 | 已完成 | `86b53cc` | `npm run build:all` 与 `node --test scripts/test_backend.mjs` 16/16 通过 |
| **T4** 补齐 5 处定时器追踪与 KeepAlive 失活清理 | 已完成 | `86b53cc` | `npm run build:all` 与 `npm run qa` 10/10 通过 |
| **T5** 修正 `ChallengeMapView.vue` 跨册古诗排序与过期空态文案 | 已完成 | `86b53cc` | `npm run build:all` 通过 |
| **T6** 补齐 `PhonicsLab.vue` 答错 `'phonics'` 维度统计并去除重复 `onDeactivated` | 已完成 | `86b53cc` | `npm run build:all` 通过 |

- **未验证项**：§三 第 2 条浏览器人工功能回归（1 词小词池兜底、快捷键与弹窗防穿透、北京时间兑换展示、切页无后台播音/重启计时、自然拼读错误统计）未执行。
