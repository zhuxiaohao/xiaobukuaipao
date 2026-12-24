# 小步成长乐园（xiaobukuaipao）P1 模块拆分与重构实施方案

- **适用代码库**：`zhuxiaohao/xiaobukuaipao`（commit `2dd4699`，V2.0.0）
- **重构目标文件**：
  1. `frontend/src/store/app.js`（1,415 行）
  2. `frontend/src/components/MathModule.vue`（1,194 行）
  3. `frontend/src/components/ChineseModule.vue`（1,163 行）
- **核心原则**：
  - **零破坏性兼容**：保持 `store/app.js` 对外导出签名 100% 不变，全项目 25 个调用方无需同步改动。
  - **严格无环依赖（DAG）**：通过独立账本模块彻底切断 `learning` 与 `gamification` 之间的潜在循环依赖。
  - **分阶段可验证**：拆分为 3 个独立提交（PR），每步均可单独运行单元测试、构建与冒烟测试。

---

## 一、`frontend/src/store/app.js`（1,415 行）领域拆分方案

### 1.1 现状问题与约束
`app.js` 混合了初始档案、本地/云端持久化、多孩账号管理、学习统计与星星账本、宠物与徽章游戏化、家长后台配置 6 大职责，且被全项目 **25 个组件**直接引用（如 `ParentDashboard.vue` 引用 16 个符号、`DailyHub.vue` 引用 15 个符号、`AppHeader.vue` / `ChallengeModule.vue` / `EnglishVocabBank.vue` / `MathPaperModule.vue` 各引用 8 个符号）。

### 1.2 目标文件结构（Facade Barrel 模式）

在 `frontend/src/store/` 下拆分为 7 个单一职责模块 + 1 个兼容入口 `app.js`：

| 目标文件 | 预估行数 | 迁入的核心符号与职责（对应原 `app.js` 行号） |
| --- | --- | --- |
| `store/state.js` | ~170L | `localDateStr`、`todayStr`、`createEmptyProfile`、`ensureDailyExtra`、`store`（reactive 单例）；派生 computed：`activeTerm`、`termOptions`、`activeTermMeta`、`activeCapabilities`、`gradeLabel`、`isCloudMode`、`curriculum`、`getActiveCurriculum`（原 L29–366） |
| `store/sync.js` | ~200L | 本地账号存储（`ACCOUNTS_KEY` / `SESSION_KEY`）、`saveProfile`、云端防抖队列回放、`syncNow`、`loadRemoteCurriculum`、`checkContentSync`、`refreshPacks`（原 L282–343, L399–516） |
| `store/ledger.js` | ~120L | `rewardStars`、`starLedger` 记账与 `rewardEventKeys` 幂等校验、`redeemStarItem`、`approveRedeem`、`rejectRedeem`（原 L896–941, L998–1049） |
| `store/gamification.js` | ~240L | `streakDays`、`petState`、`dailyQuests`、`rewardPetFromActivity`、`clearPetEvolutionCelebration`、`petTouchHead`、`addPetExp`、`checkBadges`、`noteMonsterDefeated`、`applyReviewResult`、`recordDailyPractice`、`claimQuest`、`feedPet`、`getFamilyLeaderboard`（原 L368–398, L1077–1323） |
| `store/learning.js` | ~180L | `recordStat`、`recordChallengeResult`、`completeExploreItem`、`toggleExploreFavorite`、`recordMathPaperResult`、`addWrongQuestion`（原 L799–895, L942–997, L1050–1076） |
| `store/auth.js` | ~250L | `submitAuth`、`guestLogin`、`switchChildProfile`、`addChildProfile`、`completeOnboarding`、`handleLogout`、`initStore`（原 L517–798） |
| `store/parent.js` | ~110L | `saveParentSettings`、`archiveMasteredWrongQuestions`、`parentAdjustStars`、`addCustomDictation`、`addCustomEnglish`、`saveServerSettings`、`restoreProfile`、`backupProfileJson`（原 L1324–1415） |
| `store/app.js`（保留） | ~60L | 纯 Barrel 转发层：`export * from './state.js'` 等，对外 100% 保持原 API 兼容 |

### 1.3 单向无环依赖图（DAG）

原代码中 `learning.js`（如 `recordChallengeResult`）需要发星并触发徽章检测，而 `gamification.js`（如 `claimQuest`）也需要发星。将星星账本独立为 `store/ledger.js` 后，依赖关系严格单向无环：

```text
profileUtils.js / utils/*
  └── store/state.js
        └── store/sync.js
              └── store/ledger.js
                    └── store/gamification.js
                          ├── store/learning.js
                          ├── store/auth.js
                          └── store/parent.js
                                └── store/app.js (Facade Barrel)
```

---

## 二、`frontend/src/components/MathModule.vue`（1,194 行）子模块拆分方案

### 2.1 现状问题
`MathModule.vue` 已将互动卷（`MathPaperModule.vue`）、玩算理（`MathInteractive.vue`）、思维拓展（`MathBrainModule.vue`）拆为独立子组件，但仍将 **口算天天练、认识钟表、小步龙小店、60 秒闪电口算冲刺** 4 个完整玩法（559 行模板 + 635 行脚本）内联在主文件中，并用 `resetAll()` 硬绑定所有子模块状态。

### 2.2 目标文件结构（新建 `frontend/src/components/math/`）

| 目标文件 | 预估行数 | 拆分内容（对应原 `MathModule.vue` 行号） | 关键重构要点 |
| --- | --- | --- | --- |
| `composables/useCanvasScratchpad.js` | ~85L | 手写草稿板指针坐标与绘制逻辑（原 L624–670：`toggleScratch`、`clearScratch`、`scratchPos`、`onScratchDown/Move/Up`） | 抽取为通用 Composable，同时复用于语文离线描红 Canvas，消除重复手写逻辑 |
| `math/MathCalcPractice.vue` | ~280L | 口算天天练（模板 L37–201 + 脚本 L584–823） | 封装 `generateQuestion`、`buildVisualAid`（凑十法/破十法图解）、数字键盘及可折叠草稿板 |
| `math/MathClockLab.vue` | ~150L | 认识钟表（模板 L202–268 + 脚本 L824–885） | 独立维护看表选时/自由拨钟状态，复用现有 `math-paper/ClockSVG.vue` |
| `math/MathMarketGame.vue` | ~340L | 小步龙小店（模板 L269–489 + 脚本 L886–1061） | 独立封装接单、算总价、收款凑钱/找零、金币解锁货架及 `readProfileShopProgress` / `saveShopProgress` |
| `math/MathSprintGame.vue` | ~165L | 60 秒闪电口算冲刺（模板 L490–550 + 脚本 L1076–1194） | 增加 `onDeactivated` 与 `onBeforeUnmount` 自动清理倒计时 `clearInterval`，防止切 Tab 后后台空转 |
| `MathModule.vue`（瘦身后） | ~110L | 顶部信息条 + 7 子模式导航栏 + `<KeepAlive>` 动态渲染 | 全部子模块改用 `defineAsyncComponent` 按需懒加载；通过绑定 `:key="activeTerm + ':' + subTab"` 在学期切换时自动重置子组件，彻底移除 `resetAll()` |

---

## 三、`frontend/src/components/ChineseModule.vue`（1,163 行）子模块拆分方案

### 3.1 现状问题
`ChineseModule.vue` 已拆分 `PinyinLab.vue` 和 `ChineseFunModule.vue`，但仍内联了 **自动报听写、Hanzi Writer 笔顺描红 + 离线 Canvas、拼音听音选字、12 学期古诗宝库 + 讲解懒加载 + 跟读录音** 4 大重型模块（483 行模板 + 680 行脚本）。

### 3.2 目标文件结构（新建 `frontend/src/components/chinese/`）

| 目标文件 | 预估行数 | 拆分内容（对应原 `ChineseModule.vue` 行号） | 关键重构要点 |
| --- | --- | --- | --- |
| `chinese/ChineseDictation.vue` | ~285L | 自动报听写 + 纸面自查批改 + 错词本闭环（模板 L24–167 + 脚本 L526–721） | 封装单元筛选、10 字翻组与自动播报定时器；在 `onDeactivated` 中自动执行 `stopDictationPlay()`，防止切页后继续后台报读 |
| `chinese/ChineseHanziWriter.vue` | ~300L | 汉字笔顺动画与描红（模板 L168–278 + 脚本 L722–947） | 隔离 `hanzi-writer` DOM 实例生命周期（切页/卸载时清理实例，避免 `<KeepAlive>` 切回后重复挂载）；离线手写板兜底直接复用 `useCanvasScratchpad.js` |
| `chinese/ChinesePinyinQuiz.vue` | ~155L | 拼音拼装台（集成 `PinyinLab.vue`）+ 听音选字辨音（模板 L279–326 + 脚本 L948–1034） | 封装防瞎蒙锁定状态与写字表自动出题逻辑 |
| `chinese/ChinesePoemVault.vue` | ~265L | 1–6 年级 12 学期古诗宝库 + `poemNotes.js` 懒加载 + 挖空背诵 + 跟读录音（模板 L327–478 + 脚本 L1035–1142） | 独立管理 `selectPoemTerm` 动态导入与 `useVoiceRecorder`，在 `onDeactivated` 时自动停止录音与朗读 |
| `ChineseModule.vue`（瘦身后） | ~95L | “认·读·写·拼·练·拓”顶部导航栏 + `<KeepAlive>` 动态渲染 | 仅负责 `goLearningStep` / `isStepActive` 路由与切页时调用 `stopSpeaking()`，移除 `resetAll()` |

---

## 四、分阶段实施路径与验收清单（已回填执行状态 · 2026-12-24）

### 执行结果总览

| 阶段 | 目标 | 状态 | 实际产出与行数 |
| --- | --- | --- | --- |
| **Phase 1** | 拆分 `frontend/src/store/app.js`（原 1,415L） | ✅ 已完成 | `state.js`(255L) · `sync.js`(203L) · `ledger.js`(153L) · `gamification.js`(275L) · `learning.js`(144L) · `auth.js`(292L) · `parent.js`(100L) · `app.js` 门面(81L)；通过 `registerLedgerHooks` 切断账本与游戏化循环依赖 |
| **Phase 2** | 抽离 `useCanvasScratchpad.js` 并拆分 `MathModule.vue`（原 1,194L） | ✅ 已完成 | `useCanvasScratchpad.js`(72L) · `MathCalcPractice.vue`(352L / 11.12kB) · `MathClockLab.vue`(135L / 3.61kB) · `MathMarketGame.vue`(394L / 11.96kB) · `MathSprintGame.vue`(189L / 4.55kB) · `MathModule.vue`(72L / **3.26kB**，较拆分前 `73.89kB` 显著瘦身) |
| **Phase 3** | 拆分 `ChineseModule.vue`（原 1,163L） | ✅ 已完成 | `ChineseDictation.vue`(316L / 8.09kB) · `ChineseHanziWriter.vue`(285L / 6.99kB) · `ChinesePinyinQuiz.vue`(167L / 15.58kB) · `ChinesePoemVault.vue`(260L / 7.98kB) · `ChineseModule.vue`(78L / **2.69kB**，较拆分前 `44.47kB` 显著瘦身) |

### Phase 1：拆分 `frontend/src/store/app.js`
- [x] 按 DAG 从底层向上依次新建 `state.js` → `sync.js` → `ledger.js` → `gamification.js` → `learning.js` → `auth.js` → `parent.js`。
- [x] 将 `app.js` 改为纯 Barrel 转发层，确认所有既有导出名称与行为完全一致。
- [x] 运行验证：`npm test`（✅ `test_unit.mjs` + 18/18 通过）与 `npm run build`（✅ 无循环依赖告警、无未定义导出）。

### Phase 2：抽离 `useCanvasScratchpad.js` 并拆分 `MathModule.vue`
- [x] 新建 `frontend/src/composables/useCanvasScratchpad.js`（同时复用于数学草稿板与语文离线描红 Canvas）。
- [x] 依次拆出 `MathCalcPractice.vue`、`MathClockLab.vue`、`MathMarketGame.vue`、`MathSprintGame.vue`。
- [x] 瘦身 `MathModule.vue` 并改为 `defineAsyncComponent` + `<KeepAlive>`，通过 `:key="`${activeTerm}:${ui.sub.math}`"` 切学期自动重置子状态。
- [x] 生命周期加固：`MathSprintGame.vue` 在 `onDeactivated` 与 `onBeforeUnmount` 自动清理倒计时 `clearInterval`。

### Phase 3：拆分 `ChineseModule.vue`
- [x] 依次拆出 `ChineseDictation.vue`、`ChineseHanziWriter.vue`、`ChinesePinyinQuiz.vue`、`ChinesePoemVault.vue`。
- [x] 瘦身 `ChineseModule.vue` 并统一切页 `stopSpeaking()`。
- [x] 生命周期加固：`ChineseDictation.vue` 切出停播、`ChineseHanziWriter.vue` 切出清理实例防重复挂载、`ChinesePoemVault.vue` 切出停播停录。

### 全量验收结果（2026-12-24）
- **`npm run check:data`**：✅ `g1_s1`（81 关）、`g1_s2`（71 关）、`g2_s1`（66 关）、`chineseFunBank`（370 题）、`englishDialogBank`（12 场景 / 144 句）全部通过。
- **`npm test`**：✅ `test_unit.mjs` + **18/18** 通过（0 失败 / 0 跳过）。
- **`npm run build:all`**：✅ 学生端（141 modules，PWA 59 条预缓存，1.20s 构建完成）与管理后台（25 modules，817ms 构建完成）均通过。
- **`npm run test:smoke`**：⏸ 本轮未执行无头浏览器冒烟与线上发布（如需可随时继续执行）。

### 全量端到端验收命令
```bash
npm run check:data
npm run test
npm run build:all
# 另开终端启动预览服务后运行无头冒烟测试：
npm run preview -- --port 4173 --strictPort
npm run test:smoke
```
