# 小步成长乐园（xiaobukuaipao）第二轮深度审计修复与加固任务书

> **基线 Commit**：`dd5a6eecac71b6f8d662724a679a41e1ce7244ff`  
> **任务目标**：修复第一轮改造引入的 4 个回归 Bug，排查并根治 PWA 缓存、多端并发同步、iPad 录音、小数判分与自动化测试失效问题，收口剩余工程债。  
> **执行原则**：严格按 **Batch A（P0 阻断与回归）→ Batch B（P1 体验与细节闭环）→ Batch C（P2 架构卫生与全套门禁）** 分批提交；每批完成后必须运行 `npm run check:data && npm test && npm run build:all`，最终必须跑通 `npm run test:smoke`。

---

## 一、问题全景清单（共 16 项）

| 编号 | 级别 | 类型 | 问题摘要 | 核心涉及文件 |
| :--- | :--- | :--- | :--- | :--- |
| **R2-P0-01** | P0 | 线上隐患 | PWA Service Worker 预缓存构建版 `index.html`，回访用户丢失 `window.__XIAOBU_REMOTE_API__`，内容自动同步静默失效 | `frontend/vite.config.js`, `frontend/src/api/contentSync.js`, `backend/server/index.mjs` |
| **R2-P0-02** | P0 | 回归 Bug | 家长后台「数学互动卷掌握度」仍用旧裸键查找，迁移 `${termId}::${modeId}` 后看板全部空白 | `frontend/src/components/ParentDashboard.vue` |
| **R2-P0-03** | P0 | 回归 Bug | PocketBase `mergeChildState` 不回写本地、`Math.max(stars)` 复活已消费星星、漏合并 8 类数据、同版本号并发互覆 | `frontend/src/api/pb.js`, `frontend/src/store/app.js` |
| **R2-P0-04** | P0 | 回归 Bug | `dailyExtra` 未统一封装：`MathPaperModule` 计数跨天不重置，其他模块跨天重置时互相清空 `mathPaperFruits` / `engVocabCounts` | `frontend/src/store/app.js`, `frontend/src/components/MathPaperModule.vue`, `frontend/src/components/EnglishVocabBank.vue` |
| **R2-P0-05** | P0 | 测试损坏 | `smoke_test.mjs` 与新导航/护眼改造脱节导致 100% 失败；护眼测试入口从 Header 删除后未补进 `ParentDashboard` | `scripts/smoke_test.mjs`, `frontend/src/components/ParentDashboard.vue`, `frontend/src/components/AppHeader.vue` |
| **R2-P0-06** | P0 | 判分缺陷 | 高年级互动卷小数/负数判分仅做字符串全等，输入 `"2.0"` / `"05"` / `"-0"` 会被误判错 | `frontend/src/utils/mathPaper.js` |
| **R2-P1-01** | P1 | 回归 Bug | `audio.js` 同时绑定 `onerror` 和 `play().catch()`，MP3 404 时触发两次 `fallbackTTS` 互相掐断 | `frontend/src/utils/audio.js` |
| **R2-P1-02** | P1 | 平台兼容 | `useVoiceRecorder.js` 硬编码 `audio/webm`，iPad / iOS Safari 录音回放失败，且异常未释放麦克风轨 | `frontend/src/composables/useVoiceRecorder.js` |
| **R2-P1-03** | P1 | 体验缺陷 | `PetStatusCard` 背包有食物时隐藏了「每日免费喂食」按钮；3 个定时器未在卸载时清理 | `frontend/src/components/pet/PetStatusCard.vue` |
| **R2-P1-04** | P1 | 体验与防重复 | 数学互动卷交卷可能同时触发“每 5 题里程碑”与“交卷掉落”双份果子且 Toast 互盖；英语词卡领满 2 次后的提示语违和且错题未入库 | `frontend/src/components/MathPaperModule.vue`, `frontend/src/components/EnglishVocabBank.vue`, `frontend/src/store/app.js` |
| **R2-P1-05** | P1 | 冗余与同步 | `MathModule` 仍保留重复内联钟表 SVG 未复用 `ClockSVG`；`shopProgress` 仍双写 `localStorage` 且 `watch` 漏监听 `unlocked` | `frontend/src/components/MathModule.vue` |
| **R2-P1-06** | P1 | 后台残缺 | 管理后台 3 处组件未改用新写的 `termEmoji(id)`、`AUDIT_ACTION` 缺 5 种动作标签、流水线审计日志仍用 `TERM_LABELS`、`validateTerm` 允许保存全空学段 | `frontend/admin/src/App.vue`, `OverviewPanel.vue`, `TermEditor.vue`, `utils.js`, `content-pipeline.mjs`, `validate.mjs` |
| **R2-P1-07** | P1 | 状态一致 | `ChallengeModule` 的 `startExtraPoemLevel` 漏调 `scrollTop()` 与统一清理状态 | `frontend/src/components/ChallengeModule.vue` |
| **R2-P2-01** | P2 | 仓库卫生 | 根目录仍提交了 `codebase.md`(2.8MB) 与 `frontend-core.md`(828KB)，`.gitignore`/`.dockerignore` 未屏蔽；`poemCatalog.js`(312KB) 仍在 `frontend/src/data/` | `.gitignore`, `.dockerignore`, `scripts/build_g2_data.mjs`, `scripts/import_poem_catalog.mjs` |
| **R2-P2-02** | P2 | 架构解耦 | 前后端重复维护 `parseTermId` / `defaultCapabilitiesForTerm`，后端跨目录直接 import `frontend/src/data/` | `shared/`, `backend/server/lib/term-format.mjs`, `frontend/src/data/curriculum.js`, `Dockerfile` |
| **R2-P2-03** | P2 | 质量门禁 | 补齐后端单测（`test_backend.mjs`）、多端同步与小数判分单测（`test_frontend_logic.mjs`）及新导航全流程冒烟（`smoke_test.mjs`） | `scripts/test_backend.mjs`, `scripts/test_frontend_logic.mjs`, `scripts/smoke_test.mjs` |

---

## 二、Batch A：P0 阻断与回归 Bug 详设

### R2-P0-01｜修复 PWA Service Worker 接管后 `window.__XIAOBU_REMOTE_API__` 丢失

* **根因分析**：
  * `backend/server/index.mjs` 通过 `injectRemoteFlag` 在运行时向 `index.html` 注入 `<script>window.__XIAOBU_REMOTE_API__ = true;</script>`。
  * 但 `frontend/vite.config.js` 的 `VitePWA` 使用 `globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}']` 将**未注入标记的构建版 `dist/index.html`** 写入预缓存，并开启 `navigateFallback: '/index.html'`。
  * 结果：用户第二次打开生产站（或安装为平板桌面 PWA）时，SW 直接返回预缓存 HTML，`window.__XIAOBU_REMOTE_API__` 为 `undefined`，`isRemoteEnabled()` 返回 `false`，线上题库增量同步和每日/每周内容包彻底失效。
* **修复方案（双保险）**：
  1. **`frontend/src/api/contentSync.js`（改造 `isRemoteEnabled()`）**：
     * 不再强依赖服务端 HTML 注入的全局标记。改为：
       * 若 `window.__XIAOBU_REMOTE_API__ === true` 或 `import.meta.env.DEV`，直接返回 `true`；
       * 否则在 `http:` / `https:` 协议下默认允许探测（首次调用 `/manage-api/sync/manifest` 若返回 404/非 JSON 再自动在当次会话降级静默关闭，避免纯静态部署反复报错）。
  2. **`frontend/vite.config.js`（优化 Workbox 策略）**：
     * `navigateFallback` 保留离线可用能力，同时在 `runtimeCaching` 中为 `/manage-api/*` 显式配置 `NetworkOnly`（防止任何浏览器缓存策略拦截实时 manifest/packs）。
     * 在 `runtimeCaching` 中对 `request.mode === 'navigate'` 使用 `NetworkFirst`（timeout 3s，离线回退预缓存），确保联网时能拿到最新服务端注入的 `index.html` 与最新版本资源。

---

### R2-P0-02｜修复家长后台「数学互动卷掌握度看板」空白回归

* **根因分析**：
  * `frontend/src/store/app.js` 已将 `mathPaperMastery` 的键迁移为 `${termId}::${modeId}`（例如 `g1_s1::u1`、`g2_s1::midterm`）。
  * `frontend/src/components/ParentDashboard.vue` 的 `mathPaperRows` 仍使用裸 `u.id` / `p.id` 去查 `m[d.id]`，导致 `m['u1']` 恒为 `undefined`，看板永远为空。
* **修复方案（`frontend/src/components/ParentDashboard.vue`）**：
  1. 重写 `mathPaperRows` computed，为每条定义生成带学期前缀的完整键 `key: '${termId}::${u.id}'`：
     ```js
     const mathPaperRows = computed(() => {
       const m = store.profile?.mathPaperMastery || {}
       const defs = [
         ...PAPER_UNITS.map((u) => ({ key: `g1_s1::${u.id}`, icon: u.icon, title: `一上·第${u.unit}单元·${u.title}` })),
         ...PAPER_MODES.map((p) => ({ key: `g1_s1::${p.id}`, icon: p.icon, title: `一上·${p.title}` })),
         ...ALL_PAPER_TERMS.filter((t) => t.id !== 'g1_s1').flatMap((t) => [
           ...getHigherTermUnits(t.id).map((u) => ({ key: `${t.id}::${u.id}`, icon: u.icon, title: `${t.label}·${u.title}` })),
           ...getHigherTermModes(t.id).map((p) => ({ key: `${t.id}::${p.id}`, icon: p.icon, title: `${t.label}·${p.title}` })),
         ]),
       ]
       return defs
         .filter((d) => m[d.key]?.attempts > 0)
         .map((d) => ({ id: d.key, ...d, ...m[d.key] }))
     })
     ```
  2. 同步确认模板中 `v-for="row in mathPaperRows"` 使用 `:key="row.id"` 正常渲染。

---

### R2-P0-03｜重构 PocketBase 多端安全合并与本地回写闭环

* **根因分析（`frontend/src/api/pb.js`）**：
  1. `saveChildState` 合并出 `mergedState` 上传云端后，**未将 `mergedState` 回写给本地 `store.profile`**，导致本地 `stateVersion` 永久滞后，每次保存反复触发合并，且本机界面无法看到另一端新增进度。
  2. `merged.stars = Math.max(local.stars, remote.stars)` 存在致命账本漏洞：设备 A 兑换扣星（50 → 30）后若触发合并，会把已花费的 20⭐ 凭空恢复。
  3. 仅合并了 6 个字段，`wrongQuestions`、`dailyRecords`、`shopProgress`、`starLedger`、`redeemHistory`、`skillPoints`、`dailyPractice`、`pet.inventory` 均被 `{ ...remote, ...local }` 直接覆盖丢失。
  4. 并发冲突判断写死 `remoteVer > localVer`：若两台设备都从 v10 出发各自修改变成 v11，`11 > 11` 为 `false`，后提交的设备会静默覆写前一台设备的改动；且 `childId` 缺失时的 `loadChildState()` 分支完全未走合并逻辑。
* **修复方案（`frontend/src/api/pb.js` + `frontend/src/store/app.js`）**：
  1. **将 `mergeChildState(local, remote)` 导出为纯函数**（便于单元测试），按字段语义精确合并：
     * **星级账本与余额**：按 `id` 对 `starLedger` 去重并按 `time` 倒序保留前 300 条；按 `id` 对 `redeemHistory` 去重（同 `id` 取非 `pending` 的终态 `approved`/`rejected`）；`stars` 不再用 `Math.max`，改为**基于 `updatedAt` 较新的一方余额，叠加另一方在 `starLedger` 中新增且未出现在当前 `starLedger` 的 `delta` 差额**（并确保 `>= 0`），彻底杜绝“消费复活星星”。
     * **`dailyRecords`**：按 `date` + `subject` 取 `correct_count` / `wrong_count` 较大值（只增不减）。
     * **`skillPoints`**：5 条成长路线逐项取较大值。
     * **`shopProgress`**：`gold` / `customers` 取较大值，`unlocked` 取并集。
     * **`wrongQuestions`**：按 `prompt + answer` 合并，保留较大 `wrongCount`，已 `mastered` 状态优先或按最新 `lastWrongAt` 决策。
     * **`pet`**：`totalExp` 取较大值并调用 `derivePetFromTotalExp` 重算 `level`/`stage`/`unlockedStages`；`inventory` 仅当另一端 `lastInteractAt` 更新时按差值同步或取新端快照，避免无故复制食物。
     * **`challengeProgress` / `mathPaperMastery` / `exploreDone` / `badges` / `rewardEventKeys` / `historyDates` / `dailyPractice`**：均做按项取优或并集合并。
  2. **修复并发触发条件（引入 `lastSyncedVersion`）**：
     * 在本地档案或内存记录上次成功从云端同步/写入时的基准版本号 `lastSyncedVersion`（不进 `stateVersion` 计数）。
     * 仅当 `remoteVer !== lastSyncedVersion`（说明云端在我们上次同步之后被其他设备改动过，即使 `remoteVer === localVer` 也能准确捕获并发）时触发 `mergeChildState`。
  3. **合并结果必须回写本地**：
     * `saveChildState` 返回 `{ childId, mergedState, syncedVersion }`（兼容所有调用方）；在 `store/app.js` 的 `syncNow()` / `processOp()` 收到 `mergedState` 后，若当前仍激活同一个 `childId`，将 `mergedState` 合并更新到 `store.profile` 并更新 `lastSyncedVersion`（且不再重新入队引发死循环）。
  4. **统一兜底分支**：`loadChildState()` 找到的 `existing` 记录同样执行相同的版本检查与合并逻辑。

---

### R2-P0-04｜统一封装 `ensureDailyExtra`，修复跨天不重置与跨模块数据互覆

* **根因分析**：
  * `MathPaperModule.vue` 直接操作 `p.dailyExtra.mathPaperFruits`，未校验 `p.dailyExtra.date !== todayStr()`，跨天后计数器永远卡在 3。
  * `store/app.js` 与 `EnglishVocabBank.vue` 各自散落重置代码 `p.dailyExtra = { date: today, monsters: 0, practice: false }`，每次跨天或初始化会把其他字段（`mathPaperFruits`、`engVocabCounts`）抹掉。
* **修复方案**：
  1. 在 `frontend/src/store/app.js` 新增并导出 `ensureDailyExtra(p = store.profile)`：
     ```js
     export function ensureDailyExtra(p = store.profile) {
       if (!p) return null
       const today = todayStr()
       if (!p.dailyExtra || p.dailyExtra.date !== today) {
         p.dailyExtra = {
           date: today,
           monsters: 0,
           practice: false,
           mathPaperFruits: 0,
           engVocabCounts: {},
         }
       } else {
         if (typeof p.dailyExtra.mathPaperFruits !== 'number') p.dailyExtra.mathPaperFruits = 0
         if (!p.dailyExtra.engVocabCounts || typeof p.dailyExtra.engVocabCounts !== 'object') {
           p.dailyExtra.engVocabCounts = {}
         }
       }
       return p.dailyExtra
     }
     ```
  2. 同步更新 `createEmptyProfile`、`normalizeProfile`、`noteMonsterDefeated`、`recordDailyPractice`、`MathPaperModule.vue`、`EnglishVocabBank.vue`，**全站禁止直接覆写 `p.dailyExtra = { ... }`**，全部通过 `ensureDailyExtra(p)` 获取和更新，且变更后确保走 `saveProfile()`。

---

### R2-P0-05｜补齐家长后台「测试护眼锁屏」入口 & 全面修复 `scripts/smoke_test.mjs`

* **根因分析**：
  * `AppHeader.vue` 移除了防误触的 `🔒` 按钮，但 `ParentDashboard.vue` 未补上对应按钮（`AppHeader.vue` 中的 `defineEmits(['toggle-eye', 'hard-lock'])` 残留死事件）。
  * `scripts/smoke_test.mjs` 仍按旧导航名（`今日乐园 / 数学乐园 / 闯关乐园 / 成长宝库`）和旧按钮 `button[title="测试护眼硬锁屏"]` 查找元素，目前执行必挂。
* **修复方案**：
  1. **`frontend/src/components/ParentDashboard.vue`**：在「孩子档案与护眼设置」卡片的 `护眼提醒时长` 旁边新增按钮 `🔒 立即测试护眼锁屏`（加 `data-testid="parent-test-eyelock"`），点击调用 `openEyeLock()`（或通过 `ui` / 事件触发 `App.vue` 的 `triggerHardLock` 以保持暂停计时器与播报语音行为一致）。
  2. **`frontend/src/components/AppHeader.vue` & `App.vue`**：清理 `AppHeader` 未使用的 `hard-lock` emit，统一把 `triggerHardLock` 挂载到 `ui` action 或通过 `ParentDashboard` 触发。
  3. **`scripts/smoke_test.mjs`**：
     * 更新全部导航选择器为最新 6 项标签（`乐园 / 冒险 / 学科 / 探索 / 成长 / 宝库`）以及顶部右上角 `button[title="家长后台"]`。
     * 在解锁家长后台后点击 `data-testid="parent-test-eyelock"` 验证护眼锁屏，同时验证「家长紧急跳过（需乘法验证）」可正常拦截错误答案、放行正确答案。
     * 新增 4 组关键回归冒烟步骤：
       1. 数学互动卷故意答错 1 题交卷 → 进「宝库」消灭该错题怪兽（确认无空白弹窗）→ 进家长后台确认「数学互动卷掌握度」正常显示非空记录；
       2. 闯关「拓展古诗」完成 1 关 → 点「再来一次」无报错；
       3. 数学「小步龙小店」结账赚金币 → JSON 备份恢复后金币保留；
       4. 首页 `PetStatusCard` 验证食物按钮显示与每日免费喂食共存；
       5. 390px 手机竖屏 & 1024px 平板横屏无横向溢出，0 console/page error。

---

### R2-P0-06｜修复高年级数学互动卷小数与负数等价判分

* **根因分析**：
  * `frontend/src/utils/mathPaper.js` 的 `normalizeToken` 只替换全角符号，未处理数值等价形式。
  * `mathPaperHigher.js` 中 `1.4 + 0.6` 生成 `ans = 2`，`validSets = [["2"]]`。若学生用小数键盘输入 `"2.0"`、`"2.00"`、`"+2"`、`"02"` 或 `"-0"`，会被误判错误。
* **修复方案（`frontend/src/utils/mathPaper.js`）**：
  * 增强 `normalizeToken(val)`：在完成全角运算符替换后，若字符串符合纯数字正则 `/^[+-]?(?:\d+\.?\d*|\.\d+)$/`，使用 `Number(s)` 规范化为标准数值字符串（特别处理 `-0` → `"0"`，避免 `Object.is(-0, 0)` 异常）；对非数字字符串（如 `"+"`、`"长方体"`、`">"`) 保持原样返回。
  * 同时在 `MathKeypad.vue` / `MathPaperModule.vue`（`decimal` 模式）检查边界输入：连续点两次 `"-"` 正确切换正负号，且 `maxLen` 允许包含负号和小数点（如 `"-12.34"` 共 6~8 字符，将 `decimal` 模式下长度上限放宽至 `8`）。

---

## 三、Batch B：P1 体验缺陷、边缘 Bug 与后台收口

### R2-P1-01｜修复 `audio.js` MP3 失败时触发双重 `fallbackTTS`

* **改动文件**：`frontend/src/utils/audio.js`
* **实现要求**：
  * 在 `playMp3` 内部引入 `let failed = false` 幂等锁：
    ```js
    let failed = false
    const markFail = () => {
      if (failed) return
      failed = true
      audio.onerror = null
      entry.failedAt = Date.now()
      if (activeAudio === audio) activeAudio = null
      onFail()
    }
    ```
  * 在 `audio.play()` 成功（`.then(...)`）或被 `stopActiveMp3()` 主动暂停时清空 `audio.onerror = null`，避免旧实例残留错误回调。

---

### R2-P1-02｜修复 `useVoiceRecorder.js` 在 iPadOS / iOS Safari 录音回放失效

* **改动文件**：`frontend/src/composables/useVoiceRecorder.js`
* **实现要求**：
  1. 封装 `pickSupportedAudioMimeType()`（优先尝试 `audio/mp4`、`audio/webm;codecs=opus`、`audio/webm`，按 `MediaRecorder.isTypeSupported` 选择，全不支持则不传 `mimeType` 由浏览器决定）。
  2. `onstop` 组装 `Blob` 时改为：
     ```js
     const mime = chunks[0]?.type || rec?.mimeType || 'audio/webm'
     const blob = new Blob(chunks, { type: mime })
     ```
  3. 在 `catch` 分支与 `onBeforeUnmount` 中确保 `if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null }`，防止权限/启动失败或切页时麦克风占用不释放。

---

### R2-P1-03｜优化 `PetStatusCard.vue`（免费喂食与食物共存 + 定时器清理）

* **改动文件**：`frontend/src/components/pet/PetStatusCard.vue`
* **实现要求**：
  1. 拆分布局，避免背包有食物时把「每日免费喂食」按钮隐藏：
     * 经验条下方右侧保留「🍎 每日免费喂」/「今日已喂」主按钮；
     * 当 `foodButtons.length > 0` 时，在卡片内单独一行展示紧凑的「🎒 零食投喂」栏：`🍎×N`、`🌿×N`、`🍬×N`，点击对应食物直接喂食。这样在 390px 竖屏也不会挤压经验提示文案，且孩子随时能领每日免费喂食。
  2. 在 `onBeforeUnmount` 中清理 `bubbleTimer`、`animTimer`、`floatTimer`。

---

### R2-P1-04｜消除互动卷双份掉果子 & 完善英语词卡上限提示与错题入库

* **改动文件**：`frontend/src/components/MathPaperModule.vue`、`frontend/src/components/EnglishVocabBank.vue`、`frontend/src/store/app.js`
* **实现要求**：
  1. **`store/app.js`（`rewardStars`）**：支持 `meta.skipFoodDrop === true` 选项（与现有 `skipPetExp` 保持一致）。`MathPaperModule.vue` 与 `EnglishVocabBank.vue` 在自身单独处理食物掉落时传入 `skipFoodDrop: true`，防止一次交卷触发双重掉食物 + 两个 Toast 互盖。
  2. **`MathPaperModule.vue` 结算区**：当 `allowFood === true` 时在结算卡显式展示 `· 掉落 1 个 🍎 数学小果`；当 `correct === 0` 时展示 `还没有答对题目哦，看看解析再试一次！`。
  3. **`EnglishVocabBank.vue`**：
     * 小测中答错的单词调用 `addWrongQuestion({ type: '英语单词', subject: 'english', prompt: `"${target.word}" 的意思是？`, answer: `${target.emoji} ${target.cn}`, options: qz.items[qz.idx].options.map(o => `${o.emoji} ${o.cn}`) })`。
     * 结算页区分「0 分」与「今日已领满 2 次奖励」两种文案：`used >= 2 && qz.correct > 0` 显示 `"今日该主题奖励已领满，练习真认真！"`，而不是误导性的 `"再多练练就能拿星星哦！"`。

---

### R2-P1-05｜`MathModule.vue` 复用 `ClockSVG.vue` & 清理小店冗余双写

* **改动文件**：`frontend/src/components/MathModule.vue`
* **实现要求**：
  1. 删除 `MathModule.vue` 手写钟表 `<svg>` 和 `clockMarks / hourAngle / minuteAngle` 计算，直接导入并渲染 `<ClockSVG :hour="clockHour" :minute="clockMinute" svg-class="w-56 h-56 sm:w-64 sm:h-64 drop-shadow-sm" />`，保证全站只有一套钟表图形源码。
  2. 清理 `MathModule.vue` 中向 `localStorage` 双写 `xiaobu_shop_progress_v1::*` 的冗余代码（旧数据一次性迁移逻辑已由 `store/app.js:normalizeProfile` 承担），所有小店读写单一数据源绑定 `store.profile.shopProgress`，并修正 `watch` 监听完整对象（含 `unlocked.length`）。

---

### R2-P1-06｜收口管理后台硬编码、审计映射与空学段保护

* **改动文件**：
  * `frontend/admin/src/App.vue`
  * `frontend/admin/src/components/OverviewPanel.vue`
  * `frontend/admin/src/components/TermEditor.vue`
  * `frontend/admin/src/utils.js`
  * `backend/server/lib/content-pipeline.mjs`
  * `backend/server/lib/validate.mjs`
* **实现要求**：
  1. 管理后台 3 个组件全部改为调用 `termEmoji(id)`（替代 `TERM_EMOJI[id] || '📚'`），确保 `g2_s2` ~ `g6_s2` 显示对应年级图标。
  2. `frontend/admin/src/utils.js` 的 `AUDIT_ACTION` 补全 5 个后台已有但漏映射的动作：`create`（新增学段）、`pipeline-run`（生成草稿）、`pipeline-publish`（发布内容包）、`pipeline-reject`（驳回内容包）、`pipeline-settings`（流水线设置）。
  3. `backend/server/lib/content-pipeline.mjs` 审计日志改为使用 `termMeta(pack.termId, getTerms()[pack.termId]).label`。
  4. `backend/server/lib/validate.mjs` 在 `validateTerm` 增加兜底守卫：当 `chineseUnits.length === 0 && englishUnits.length === 0 && poems.length === 0 && phonics.length === 0` 时返回错误 `"学段不能全部为空，请至少保留 1 个语文单元、英语单元、古诗或拼读卡"`（允许先填完一科保存草稿，但阻止误清空整学期）。

---

### R2-P1-07｜对齐 `ChallengeModule.vue` 拓展古诗开局逻辑

* **改动文件**：`frontend/src/components/ChallengeModule.vue`
* **实现要求**：
  * 抽出共享内部函数 `enterQuiz(lv, qs)` 供 `startLevel` 和 `startExtraPoemLevel` 共同调用，统一执行 `clearAdvance()`、重置全部答题/连击/护盾状态、`scrollTop()` 以及按需延迟 250ms 自动朗读，消除两套开局逻辑漂移。

---

## 四、Batch C：P2 仓库卫生、架构解耦与全套测试门禁

### R2-P2-01｜清理仓库大文件 & 补全 ignore 规则

1. 从仓库根目录删除误提交的 `codebase.md`（2.8MB）和 `frontend-core.md`（828KB）。
2. 在 `.gitignore` 与 `.dockerignore` 末尾追加：
   ```gitignore
   codebase.md
   frontend-core*.md
   *.zip
   ```
3. 将仅被构建脚本使用的 `frontend/src/data/poemCatalog.js`（312KB）移至 `scripts/data/poemCatalog.js`，并同步更新 `scripts/build_g2_data.mjs` 与 `scripts/import_poem_catalog.mjs` 的 import 路径。

---

### R2-P2-02｜抽离 `shared/` 共享元数据，解除后端对 `frontend/src/` 的跨目录耦合

1. 新建 `shared/term-meta.mjs`，统一导出 `TERM_ORDER`、`TERM_LABELS`、`TERM_SHORT_LABELS`、`parseTermId`、`defaultCapabilitiesForTerm`、`sortTermIds`、`termMeta`。
2. 将 `frontend/src/data/textbookToc.js` 移至 `shared/textbookToc.js`（或在 `frontend/src/data/textbookToc.js` 保留一层 `export * from '../../../shared/textbookToc.js'` 兼容旧路径）。
3. `backend/server/lib/term-format.mjs` 与 `frontend/src/data/curriculum.js` 均从 `shared/term-meta.mjs` 导入，消除重复实现。
4. 更新 `Dockerfile`：在 `build` 和 `runtime` 阶段增加 `COPY shared ./shared`，确保 Docker 镜像构建通过。

---

### R2-P2-03｜补齐自动化测试门禁

1. **`scripts/test_backend.mjs`** 新增 4 个用例：
   * `g2_s1` 完整数据通过 `PUT /manage-api/admin/terms/g2_s1` 保存返回 200；
   * 尝试保存 4 项全空学段返回 422；
   * 新增 `g2_s2` 学段后，流水线生成的周专题副标题包含 `"二年级·下册"`，且每日一练不含 `"的正确写法是"` 或 `·` 假选项；
   * 流水线 `pruneOldPacks` 正确清理超期草稿并保留当日/当周及已发布记录，`approve/reject` 正确刷新 `publishedHash`。
2. **`scripts/test_frontend_logic.mjs`** 新增 3 个用例：
   * `mergeChildState` 纯函数测试：验证消费扣星后并发合并不会复活星星、同版本号并发合并保留双端 `challengeProgress`/`mathPaperMastery`/`dailyRecords`/`shopProgress`/`wrongQuestions`；
   * `gradeQuestion` 小数/负数等价测试：`"2.0"` / `"02"` 等价于 `"2"`，`"-0"` 等价于 `"0"`，`"1.50"` 等价于 `"1.5"`；
   * `ParentDashboard` 同款 `mathPaperMastery` 键映射校验：验证 `g1_s1::u1`、`g2_s1::midterm` 能正确命中标签与统计。
3. **`scripts/smoke_test.mjs`** 按 R2-P0-05 完成重写并验证全部步骤通过。

---

## 五、最终交付验收标准（全部通过方可交付）

1. `npm run check:data` 退出码 `0`；
2. `npm test`（含 `test_unit.mjs` + `test_frontend_logic.mjs` + `test_backend.mjs`）全部通过，0 skip / 0 fail；
3. `npm run build:all` 学生端与管理后台构建均无报错，且验证 `dist` 产物中不包含 `poemCatalog` 或 `codebase.md`；
4. `npm run test:smoke` 全流程通过，页面控制台错误为 `0`，390px 竖屏与 1024px 平板横屏均无横向溢出；
5. `git status` 检查无遗留大文件（`codebase.md`、`frontend-core.md`、`*.zip`）及未清理临时脚本。