# 小步成长乐园 V2.4 多端同步防丢、多孩隔离、PWA 扩容与单体收尾 Agent 开发文档

> **审计基准**：`zhuxiaohao/xiaobukuaipao` @ `commit 1466a69e5c7d3686e03d5b31ad9d39774c8e7f60`  
> **前置成果验证**：V2.2 与 V2.3 的全部核心文件均已落地（`lion_stage_5.png` 补齐、20 张宠物图通过、`explore/categories.js` 解耦、`shared/audio-keys.mjs`、`asyncTab.js`、`TabLoadState.vue`、`useDialogA11y.js`、`backend/server/routes/*`、`components/english/*`、`components/parent/*`、紧凑按钮 111 → 0、12 处弹窗 A11y 全达标）。本次深水区审计聚焦 **多端云同步数据丢失、多孩家庭状态污染、跨标签页覆盖、PWA 缓存天花板与最后 1 个 40KB+ Vue 单体**。

---

## 一、审计发现总览与优先级排期

| 优先级 | 任务编号 | 核心问题（已核实路径与行号） | 改造目标 |
| :--- | :--- | :--- | :--- |
| **P0** | **T1** | `frontend/src/api/pb.js:205-370`（`mergeChildState`）存在 **12+ 处多端云同步静默丢数据**：L213 `{ ...remote, ...local }` 忽略时间戳方向，且完全未合并 `paperHistory`、`chineseReadingDone`、`englishReadingDone`、`writingWorks`、`vocabMastery`、`wrongDictationWords`、`exploreCatsDone`、`counters`、`stats`、`claimedQuests`、`dailyExtra`、`focusSessions`、`retellRecords` 以及 `pet` 下的 `speciesExp` / `unlockedSpecies` / `unlockedDecor` / `unlockedAccessories`。 | 重构 `mergeChildState` 实现全字段 CRDT 式无损合并，并在 `test_frontend_logic.mjs` 补齐冲突合并单测。 |
| **P0** | **T2** | `frontend/src/App.vue:62-64` `<KeepAlive v-else :max="4">` 仅按 `:key="ui.tab"` 缓存，多孩家庭切换孩子时上一个孩子的做题状态/年级筛选/倒计时会残留给下一个孩子；`auth.js:137, 237` 切娃/登出未停音；`EvolutionCelebrationModal.vue:83-85` 是全站唯一漏网的 `speak()` 未调用 `stopSpeaking()` 组件。 | `<KeepAlive>` 绑定 `childId` 彻底隔离多孩缓存；切娃、登出及进化弹窗关闭/卸载统一停音。 |
| **P1** | **T3** | `frontend/src/` 无任何 `window.addEventListener('storage', ...)` 监听：双开浏览器标签页（如 Tab A 家长改设置/核销兑换，Tab B 孩子做题）时，后写入方会静默覆盖先写入方。 | 在 `store/sync.js` 新增跨标签页 `storage` 同步监听器，自动复用 `mergeChildState` 无损合入。 |
| **P1** | **T4** | `frontend/vite.config.js:119, 129` 中 `xiaobu-audio-v1` 上限 `3000` 条、`xiaobu-hanzi-data-v1` 上限 `1500` 条，已低于 V2.3 扩容后的实际音频总量（4,500+）与全学段汉字笔顺总量（2,500+）；且 `/manage-api/explore` 仍落在 `NetworkOnly` 未做离线回退。 | 扩容 Workbox 缓存上限（音频 6000 / 笔顺 3500）并为 `/manage-api/explore` 增加 `NetworkFirst` 离线缓存。 |
| **P2** | **T5** | `frontend/src/components/ChallengeModule.vue`（1,069 行 / 41.5 KB）是全前端最后 1 个超过 40 KB 的 Vue 单体组件。 | 按地图/答题/结算三视图拆分为 `components/challenge/` 3 个子组件，主壳瘦身至 < 300 行。 |
| **P2** | **T6** | `scripts/qa-check-all.mjs` 尚未对 `KeepAlive` 多孩 key 隔离与全站 `speak()`/`stopSpeaking()` 100% 配对做静态防回归门禁。 | 增补 2 条零成本静态断言进入 `npm run qa`。 |

---

## 二、T1（P0）：多端云同步 `mergeChildState` 全字段无损合并修复

### 2.1 问题定位（逐行实证）
对比 `frontend/src/api/pb.js:205-370` 与 `frontend/src/store/state.js:27-115`（`createEmptyProfile`）及 `frontend/src/utils/petEngine.js`（`normalizePetState`），发现两类严重数据丢失缺陷：

1. **时间戳合并方向写反（`pb.js:211-213`）**：
   - 第 211–212 行正确计算了 `base`（较新端）和 `other`（较旧端），但第 213 行写成了 `const merged = { ...remote, ...local }`。
   - 后果：即使云端 `remote` 比本机 `local` 更新（`remoteTs > localTs`），所有未单独处理的标量与对象字段（`nickname`、`gradeTerm`、`avatar`、`eyeLimitMin`、`customCurriculum`、`shopItems` 等）仍会被旧的 `local` 覆盖。
2. **12+ 项 V2.1+ 新增学习与宠物资产字段完全未做合并**：
   - 孩子在 iPad 上做完语文期末卷（`paperHistory`）+ 打卡 2 篇阅读理解（`chineseReadingDone`），家长在手机端解锁了阳光狮/小屋背景（`pet.unlockedSpecies` / `pet.unlockedDecor`）或同步了听写错词（`wrongDictationWords`），两端一同步就会静默丢失其中一端的全部进展。

### 2.2 全字段合并规则清单（修改 `frontend/src/api/pb.js:205-370`）

1. **修正基础对象合并顺序（L213）**：
   ```js
   const merged = { ...other, ...base }
   ```
2. **三科套卷历史 `paperHistory`**：
   - 按 `paperKey`（或 `${termId}:${subject}:${paperId}`）合并：若两端都有同一套卷记录，取更高 `bestScore` / `bestPct`、`attempts` 取较大值、`lastAt` 取较新时间；若结构为数组则按 `id` 去重按时间倒序截断至最新 200 条（兼容 `state.js` 对象与历史数组结构）。
3. **阅读与写作进度**：
   - `chineseReadingDone`：`[...new Set([...(remote.chineseReadingDone || []), ...(local.chineseReadingDone || [])])]`
   - `englishReadingDone`：`[...new Set([...(remote.englishReadingDone || []), ...(local.englishReadingDone || [])])]`
   - `exploreCatsDone`：`[...new Set([...(remote.exploreCatsDone || []), ...(local.exploreCatsDone || [])])]`
   - `wrongDictationWords`：`[...new Set([...(remote.wrongDictationWords || []), ...(local.wrongDictationWords || [])])]`
   - `writingWorks`：按 `item.id || \`${item.createdAt || ''}:${item.title || ''}\`` 去重合并，保留较新 `updatedAt` 版本，按时间倒序保留最新 100 篇。
   - `retellRecords`：按 `item.id || \`${item.date || ''}:${item.title || ''}\`` 去重合并，保留最新 100 条。
4. **SRS 词汇掌握度 `vocabMastery`**：
   - 遍历 `remote.vocabMastery` 与 `local.vocabMastery` 的全部词键：
     - 仅单端存在则直接保留；
     - 两端都存在时，比较 `lastReviewAt` / `updatedAt`（较新优先），同时确保 `correctCount`、`wrongCount`、`reps` 取较大值，避免刚复习升级的词被旧设备降级。
5. **全局能力统计 `counters` 与 `stats`**：
   - `counters`：对 `Object.keys({ ...remote.counters, ...local.counters })` 逐键取 `Math.max(Number(remote.counters?.[k]) || 0, Number(local.counters?.[k]) || 0)`。
   - `stats`：对 `['math', 'chinese', 'english']` 逐科取 `right = Math.max(...)`、`total = Math.max(...)`（并保证 `total >= right`）。
   - `focusSessions`：按日期 key 合并，单日对象按分钟数/次数取 `Math.max`（或数组按 `id` 去重）。
6. **当日任务与分项进度 `claimedQuests` & `dailyExtra`**：
   - 取较新的日期 `targetDate = [local.dailyExtra?.date, remote.dailyExtra?.date].filter(Boolean).sort().pop() || ''`。
   - 若两端都在 `targetDate` 同一天：
     - `claimedQuests`：`{ date: targetDate, ids: [...new Set([...(rQ.ids || []), ...(lQ.ids || [])])], bonusClaimed: Boolean(rQ.bonusClaimed || lQ.bonusClaimed) }`。
     - `dailyExtra`：数值字段逐项 `Math.max`，布尔字段（如 `practice`）取逻辑或 `||`，`engVocabCounts` 按词键逐项 `Math.max`。
   - 若跨天：直接取日期更新那一端的 `claimedQuests` 与 `dailyExtra`。
7. **宠物系统 `pet` 完整资产合并（升级 L347–365）**：
   - `speciesExp`：对 `['dino', 'lion', 'owl', 'unicorn']` 逐物种取 `Math.max(Number(lp.speciesExp?.[s]) || 0, Number(rp.speciesExp?.[s]) || 0)`。
   - `unlockedSpecies`：`[...new Set(['dino', ...(rp.unlockedSpecies || []), ...(lp.unlockedSpecies || [])])]`。
   - `unlockedDecor`：`[...new Set(['meadow', ...(rp.unlockedDecor || []), ...(lp.unlockedDecor || [])])]`。
   - `unlockedAccessories`：`[...new Set([...(rp.unlockedAccessories || []), ...(lp.unlockedAccessories || [])])]`。
   - `accessories`：`{ ...(olderPet.accessories || {}), ...(newerPet.accessories || {}) }`。
   - `activeSpecies`、`roomTheme`、`inventory`、`mood`、`hunger` 取 `newerPet`（交互时间较新端），最后过一遍 `normalizePetState(merged.pet)` 确保派生 `level`/`stage`/`unlockedStages` 绝对一致。

### 2.3 验收标准
- 在 `scripts/test_frontend_logic.mjs` 新增「多端并发冲突全字段合并」测试用例：构造 `local` 与 `remote` 分别拥有不同套卷成绩、不同阅读打卡、不同写作作品、不同词汇 SRS、不同宠物物种/装扮解锁、不同计数器与较新云端昵称，调用 `mergeChildState(local, remote)` 断言 **0 字段丢失、较新端标量生效**。

---

## 三、T2（P0）：多孩家庭切娃状态彻底隔离与全站停音收口

### 3.1 问题定位
1. `frontend/src/App.vue:62-64`：
   ```html
   <KeepAlive v-else :max="4">
     <component :is="activeTabComponent" :key="ui.tab" />
   </KeepAlive>
   ```
   当家长在多孩账号中通过 `switchChildProfile(childId)` 从一年级孩子切到五年级孩子时，`<KeepAlive>` 仅以 `ui.tab` 作为 key，导致缓存中的 `MathModule`、`ChineseModule`、`EnglishModule`、`ChallengeModule`、`ParentDashboard` 不会被销毁重建，上一个孩子的题干、已填答案、年级选中态与计时器直接串台给下一个孩子。
2. `frontend/src/store/auth.js:137`（`switchChildProfile`）与 `auth.js:237`（`logout`）未调用 `stopSpeaking()`。
3. `frontend/src/components/pet/EvolutionCelebrationModal.vue:83-85` 是全站最后一个调用 `speak()` 但未调用 `stopSpeaking()` 的组件：用户点「开心收下」或按 `Esc` 关闭弹窗后，进化播报语音仍在后台继续朗读。

### 3.2 具体改动清单

1. **`frontend/src/App.vue:62-64`**：
   - 将 `<KeepAlive>` 绑定按 `childId` 隔离的 key（切娃瞬间整组清空旧孩子的 4 个缓存槽位，无需等 LRU 淘汰）：
     ```html
     <KeepAlive v-else :key="store.profile?.childId || 'default'" :max="4">
       <component :is="activeTabComponent" :key="ui.tab" />
     </KeepAlive>
     ```
2. **`frontend/src/store/auth.js`**：
   - 导入 `stopSpeaking` from `../utils/audio.js`。
   - 在 `switchChildProfile(childId)` 入口及 `logout()` 入口调用 `stopSpeaking()`。
3. **`frontend/src/components/pet/EvolutionCelebrationModal.vue`**：
   - 导入 `stopSpeaking` 与 `onBeforeUnmount`。
   - `onClose()` 中先执行 `stopSpeaking()` 再调用 `clearPetEvolutionCelebration()`。
   - 新增 `onBeforeUnmount(() => stopSpeaking())`。

---

## 四、T3（P1）：浏览器多标签页 `localStorage` 并发覆写保护

### 4.1 问题定位
全站 `frontend/src/` 无任何 `storage` 事件监听器。在桌面端或 iPad 分屏/多标签页场景下，家长在 Tab A 打开「家长中心」审批积分兑换或修改自定义题库，孩子同时在 Tab B 继续做题时，Tab B 的 `saveProfile()` 会把不含 Tab A 修改的旧内存快照写回 `localStorage`，静默抹掉 Tab A 的审批/设置。

### 4.2 改造方案

1. **在 `frontend/src/store/sync.js` 新增跨标签页同步函数**：
   - 导出 `installCrossTabStorageSync()`，返回卸载函数 `uninstall()`：
     - 监听 `window.addEventListener('storage', onStorage)`；
     - 仅在 `e.key === ACCOUNTS_KEY && e.newValue && store.profile` 时触发；
     - 解析新 `accounts` 对象，定位当前 `username` 与 `childId` 对应的最新快照 `incoming`；
     - 若 `Number(incoming?.stateVersion || 0) > Number(store.profile?.stateVersion || 0)`：
       - 调用 `mergeChildState(store.profile, incoming)` 合并（无需 bump version 或重新触发 `localStorage.setItem` 避免死循环）；
       - 通过 `normalizeProfile(...)` 写回 `store.profile`；
       - 若余额或设置变化，静默同步响应式视图。
2. **在 `frontend/src/App.vue` 生命周期接入**：
   - `onMounted` 调用 `uninstallStorageSync = installCrossTabStorageSync()`；
   - `onBeforeUnmount` 调用 `uninstallStorageSync?.()` 清理监听。

---

## 五、T4（P1）：PWA 离线缓存上限扩容与探索馆离线化

### 5.1 问题定位
检查 `frontend/vite.config.js:76-133`：
1. **缓存容量天花板过低**：
   - L119 `xiaobu-audio-v1` 的 `maxEntries: 3000`：V2.3 补齐二类识字表（2,125 字）、语文园地（210 条）与 PEP 核心句型（258 条）后，全学段 MP3 总数已超过 **4,500 条**，多孩平板使用一段时间后会不断驱逐较早学期的离线音频。
   - L129 `xiaobu-hanzi-data-v1` 的 `maxEntries: 1500`：1–6 年级全学段生字+二类字笔顺 JSON 总数已超过 **2,500 字**，同样会提前触发 LRU 驱逐。
2. **探索馆接口未加入离线缓存**：
   - `/manage-api/papers` 已在 L79 配置 `NetworkFirst`（3s 超时回退缓存），但 `/manage-api/explore`（160 篇探索馆与 24 节气推荐）仍落入 L100 的 `NetworkOnly`，断网平板进入探索馆刷新接口时无法命中缓存。

### 5.2 具体改动清单（`frontend/vite.config.js`）
1. 在 `runtimeCaching` 中 `/manage-api/papers` 规则之后、`/manage-api/` `NetworkOnly` 规则之前，新增探索馆公开接口缓存规则：
   ```js
   {
     // 探索馆与 24 节气公开接口：网络优先（3s 超时回退缓存），保障断网平板可离线阅读
     urlPattern: ({ url }) => url.pathname.startsWith('/manage-api/explore'),
     handler: 'NetworkFirst',
     options: {
       cacheName: 'xiaobu-explore-v1',
       networkTimeoutSeconds: 3,
       expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 7 },
       cacheableResponse: { statuses: [0, 200] },
     },
   },
   ```
2. 将 `xiaobu-audio-v1` 的 `maxEntries` 由 `3000` 调整为 `6000`。
3. 将 `xiaobu-hanzi-data-v1` 的 `maxEntries` 由 `1500` 调整为 `3500`。

---

## 六、T5（P2）：前端最后 1 个 40KB+ 单体 `ChallengeModule.vue` 拆分

### 6.1 问题定位
V2.2 拆分 4 个大组件后，`frontend/src/components/ChallengeModule.vue`（1,069 行 / 41.5 KB）成为前端唯一超过 40 KB 的 Vue 组件。其模板天然由 3 个互斥视图组成：地图页（L4–174）、答题页（L175–352）、结算页（L353–421）。

### 6.2 拆分目录与职责边界
新建 `frontend/src/components/challenge/` 目录，拆分为 3 个纯子组件：
1. `frontend/src/components/challenge/ChallengeMapView.vue`（~260 行）：
   - 负责三科进度概览、关卡路线图节点渲染、116 首古诗拓展闯关面板、教具直达入口；
   - 通过 `emit('start-level', lv)`、`emit('start-extra-poem', lv)`、`emit('load-poem-term', termId)`、`emit('open-toy', toy)` 通知父容器。
2. `frontend/src/components/challenge/ChallengeQuizView.vue`（~280 行）：
   - 负责关卡目标条与连击展示、数学「过河搭桥」动画、语文果园摘字篮子、题干皮肤与选项触控区、护盾订正提示、题目语音重播；
   - 通过 `emit('choose', opt)`、`emit('next')`、`emit('play-audio')`、`emit('exit')` 与父容器解耦。
3. `frontend/src/components/challenge/ChallengeResultView.vue`（~130 行）：
   - 负责三星评定动画、星星奖励结算、「再挑战一次」与「返回地图」按钮。
4. `frontend/src/components/ChallengeModule.vue`（瘦身至 < 300 行）：
   - 保留闯关会话状态机（`phase: 'map' | 'quiz' | 'result'`）、题库构建、音频启停（`stopSpeaking`）与 `recordAnswer` / 奖励发放编排。

> **约束**：纯结构拆分，不改动任何闯关计分公式、连击逻辑、护盾机制与平板 48px+ 触控按钮尺寸。

---

## 七、T6（P2）：`scripts/qa-check-all.mjs` 防回归静态门禁增补

在 `scripts/qa-check-all.mjs` 的第 7 项「静态触控与安全扫描」中追加 2 条轻量静态规则（零外部依赖，执行耗时 < 20ms）：
1. **多孩 `KeepAlive` 隔离校验**：扫描 `frontend/src/App.vue`，断言 `<KeepAlive` 所在行包含 `childId`，防止后续重构丢失多孩切换缓存销毁逻辑。
2. **全站语音停音 100% 配对校验**：扫描 `frontend/src/**/*.vue`，凡调用 `speak(` 或 `speakParagraphs(` 的组件文件，必须同时包含 `stopSpeaking`（0 豁免），杜绝任何新组件切页/关窗漏停音。

---

## 八、分阶段执行顺序与最终回归验证

建议按以下 3 步推进（每步独立提交）：

1. **Step 1（P0 数据与多孩隔离）**：落地 **T1（`mergeChildState` 全字段合并 + 单测）** 与 **T2（`KeepAlive` 切娃隔离 + 3 处停音收口）**。
2. **Step 2（P1 并发与离线）**：落地 **T3（跨标签页 `storage` 同步）** 与 **T4（PWA 音频/笔顺扩容 + 探索馆离线缓存）**。
3. **Step 3（P2 架构收尾与门禁）**：落地 **T5（`ChallengeModule.vue` 三视图拆分）** 与 **T6（QA 防回归静态规则）**。

最终全量回归命令（全部退出码为 `0`）：

```bash
npm run check:data
npm run test
npm run qa
npm run build:all
npm run check:bundle
```
