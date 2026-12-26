# 小步成长乐园 V2.9.3 Agent 开发文档：全站细节深度打磨与一致性修复

**适用基线**：`zhuxiaohao/xiaobukuaipao`（`commit eed43d65b7bfaeaf6e52b20c67a75b9a00c44948`）  
**目标**：对 V2.9 / V2.9.1 / V2.9.2 落地后的全站代码进行一次系统性细节打磨，一次性解决 **8 项真实存在的体验断层与隐性 Bug**（护眼/暗色主题被硬编码底色遮死、家长后台离线语音包与去 SW 冲突、错题复习漏掉 3 种思维图示、今日必复习听音错题无喇叭、试卷大厅筛选空态像白屏等）。

---

## 1. 问题总览与优先级

| 编号 | 优先级 | 模块 | 实测问题 | 根因定位 |
|---|---|---|---|---|
| **D1** | P0 | 护眼/暗色主题 | 顶栏切换「护眼绿 / 深色模式」整页底色不变，暗色下卡片刺眼 | `App.vue:15` 等 6 处硬编码 `bg-[#FAF6ED]` 盖住 `var(--xb-bg)`，且 `style.css` 缺少暗色卡片覆写 |
| **D2** | P0 | 家长后台 | 「离线语音包管理」下载到 Cache Storage，但 V2.9.2 去 SW 后既不被 `<audio>` 读取、刷新即被清空 | `ParentBackupPanel.vue:18-50` 仍调用 `offlineAudioPack.js`，与 `main.js:11-16` 清 `caches` 冲突 |
| **D3** | P0 | 错题怪兽/复习 | 鸡兔同笼、盈亏、逻辑排除 3 类思维题进错题本后弹出空黄框 | `WrongVisualPreview.vue:19-52` 只渲染 3 种思维图示，漏掉 `assumption_bars` / `surplus_bars` / `logic_table` |
| **D4** | P1 | 今日必复习 | 语文听写/识字/拼音、英语听音错题在「今日必复习」里没有 `🔊 听读音` 按钮 | `srsEngine.js:103-114` 硬编码 `kind: 'math'` 且未透传 `audioKey/audioText/audioLang`；`UnifiedReviewRunner.vue:29` 仅放行 `dictation/vocab` |
| **D5** | P1 | 每日一练/口算 | 每日一练错题丢图丢音频、口算错题未显式写 `subject` | `DailyHub.vue:576-582` 漏传 `visual/audioKey/explanation`；`MathCalcPractice.vue:337` 缺 `subject: 'math'` |
| **D6** | P1 | 数学/语英试卷大厅 | 点击「🏛️ 真题」或无数据的分类标签时下方一片空白，极易误判白屏 | `MathPaperHall.vue:80-132` 与 `SubjectPaperHall.vue:59-115` 缺少 `filteredCatalog.length === 0` 空态卡片 |
| **D7** | P2 | 架构与学期联动 | `ChineseReadingHub` 残留第三层 `<KeepAlive>`；5 个模块仍手读 `store.profile?.gradeTerm` | `ChineseReadingHub.vue:22` 未拆除内层 `<KeepAlive>`；各模块未统一导入 `activeTerm` |
| **D8** | P2 | QA 门禁 | 缺少针对上述 7 项细节的防回归自动化校验 | `scripts/qa-check-all.mjs` 补充静态断言与单测 |

---

## 2. 逐项详细改造规格

### D1（P0）：彻底打通默认 / 护眼绿 / 深色三套主题

1. **移除硬编码米黄底色**：
   - 将以下文件中覆盖整屏的 `bg-[#FAF6ED]` 替换为 `bg-[var(--xb-bg)]`：
     - `frontend/src/App.vue`（第 3 行加载态、第 15 行 `.app-root`）
     - `frontend/src/components/AuthView.vue`
     - `frontend/src/components/OnboardingView.vue`
     - `frontend/src/components/EyeLockModal.vue`
     - `frontend/src/components/pet/EvolutionGalleryModal.vue`
   - `frontend/src/components/math-paper/PaperQuestionCard.vue` 中的卡片底色若使用 `bg-[#FAF6ED]`，同步改为 `bg-[var(--xb-bg)]`。
2. **完善 `frontend/src/style.css` 三套主题语义变量与暗色容器适配**：
   - 为 `:root`、`html[data-theme='green']`、`html[data-theme='dark']` 补充 `--xb-surface`、`--xb-surface-soft`、`--xb-border`、`--xb-muted`：
     ```css
     :root {
       --xb-bg: #faf6ed;
       --xb-fg: #4a3f35;
       --xb-surface: #ffffff;
       --xb-surface-soft: #f5f5f4;
       --xb-border: #e7e5e4;
       --xb-muted: #78716c;
     }
     html[data-theme='green'] {
       --xb-bg: #eef5ec;
       --xb-fg: #263826;
       --xb-surface: #f7fbf5;
       --xb-surface-soft: #e6f0e3;
       --xb-border: #cfe0ca;
       --xb-muted: #526852;
     }
     html[data-theme='dark'] {
       --xb-bg: #1c1917;
       --xb-fg: #f5f0e8;
       --xb-surface: #292524;
       --xb-surface-soft: #322d2b;
       --xb-border: #44403c;
       --xb-muted: #a8a29e;
       color-scheme: dark;
     }
     ```
   - 在 `html[data-theme='dark']` 下补充轻量卡片/顶栏/文字降亮覆写（不破坏彩色按钮与 SVG 图形）：
     - `header`, `nav`, `.bg-white`, `.bg-white\/90`, `.bg-white\/85` 映射到 `background-color: var(--xb-surface)`；
     - `.text-stone-900`, `.text-stone-800`, `.text-stone-700` 映射到 `color: var(--xb-fg)`；`.text-stone-500`, `.text-stone-400` 映射到 `color: var(--xb-muted)`；
     - `.border-stone-200`, `.border-stone-100` 映射到 `border-color: var(--xb-border)`；
     - `html[data-theme='green']` 下 `.bg-white` 轻度柔和为 `var(--xb-surface)`（浅豆沙绿纸张感，避免纯白刺眼）。
   - **验收**：点击右上角主题按钮循环切换 3 次，整页背景、顶栏、侧边栏、卡片底色与正文对比度均即时切换且清晰可读。

---

### D2（P0）：移除家长后台失效的「离线语音包管理」

- **目标文件**：`frontend/src/components/parent/ParentBackupPanel.vue`、`frontend/src/utils/offlineAudioPack.js`
- **具体修改**：
  1. 在 `ParentBackupPanel.vue` 中删除第 18–50 行「🎧 离线语音包管理」卡片、第 60 行 `offlineAudioPack.js` 导入，以及 `stats`、`progress`、`downloading`、`online`、`refreshStats`、`startDownload`、`cancelDownload`、`clearCache` 和 `online/offline` 监听器。
  2. 保留第 3–16 行「💾 学习档案备份与恢复」完整功能（导出 JSON、智能合并导入、覆盖还原）。
  3. 确认全仓无其他文件引用 `offlineAudioPack.js` 后，删除 `frontend/src/utils/offlineAudioPack.js`（同时检查 `scripts/` 是否有单测引用它，若有则一并清理）。

---

### D3（P0）：补全 `WrongVisualPreview.vue` 缺失的 3 种思维图示与防空框兜底

- **目标文件**：`frontend/src/components/math-paper/WrongVisualPreview.vue`
- **具体修改**：
  1. 复用 `MathBrainModule.vue:152-187` 的结构，在 `WrongVisualPreview.vue` 中补齐以下 3 种 `visual.type` 渲染：
     - `assumption_bars`：展示「假设法对照条」（假设全是某动物的腿数进度条 + 实际总数与差值）；
     - `surplus_bars`：展示「盈亏分配对比」（方案一 / 方案二 / 总差额与每人分配差）；
     - `logic_table`：支持可选 prop `revealAnswer: { type: Boolean, default: false }`——未揭晓答案时仅渲染空白人物×属性框架提示（不剧透 `✓` 答案），揭晓答案或自查解析模式下再展示完整排除表。
  2. 外层容器增加 `v-if="hasSupportedVisual"` 计算属性判断：仅当 `visual?.component` 有效或 `visual?.type` 属于这 6 种且 `visual.payload` 非空时才渲染外层黄色卡片，**彻底杜绝空黄框**。

---

### D4（P1）：打通「今日必复习」的听音错题音频播放

- **目标文件**：`frontend/src/utils/srsEngine.js`、`frontend/src/components/review/UnifiedReviewRunner.vue`
- **具体修改**：
  1. `srsEngine.js`：
     - 在 `toQueueItem` 返回对象中补充 `audioKey: extra.audioKey || ''`、`audioText: extra.audioText || ''`、`audioLang: extra.audioLang || ''`；
     - 在 `collectDueReviewQueue`（第 103–114 行）遍历 `profile.wrongQuestions` 时，透传 `audioKey: q.audioKey || ''`、`audioText: q.audioText || ''`、`audioLang: q.audioLang || ''`，并将 `kind` 设为 `'wrong'`（保留 `subject` 为 `'math' | 'chinese' | 'english'`，不影响原有按科目分桶与 `applyReviewResult` 的 `wq:` 前缀识别）。
     - 检查 `applyReviewResult` 中是否依赖 `kind === 'math'` 判断错题本来源——若有，同步兼容 `kind === 'wrong' || kind === 'math'`（或按 `id.startsWith('wq:')` 判断）。
  2. `UnifiedReviewRunner.vue`：
     - 第 29 行音频条显示条件改为：
       `v-if="current.kind === 'dictation' || current.kind === 'vocab' || current.audioKey || current.audioText"`；
     - 辅助提示文案按题型区分：听写/单词显示「听到后输入或拼出答案」，选择题错题显示「点击可重听题目发音」；
     - `playPrompt(item)` 优先使用 `playAudioKey` / `speak`：若存在 `item.audioKey` 则优先播自托管音频（失败回退 `speak(item.audioText || item.word || item.prompt, item.audioLang || (item.subject === 'english' ? 'en-US' : 'zh-CN'))`）。

---

### D5（P1）：对齐每日一练与口算的错题写入字段

- **目标文件**：`frontend/src/components/DailyHub.vue`、`frontend/src/components/math/MathCalcPractice.vue`
- **具体修改**：
  1. `DailyHub.vue:576-582` 补全字段透传（与 `ChallengeModule.vue:217-226` 保持一致）：
     ```js
     addWrongQuestion({
       type: q.type || '每日一练',
       subject: q.subject,
       prompt: q.prompt,
       answer: q.answer,
       options: q.options,
       ...(q.explanation || q.explain ? { explanation: q.explanation || q.explain } : {}),
       ...(q.visual ? { visual: JSON.parse(JSON.stringify(q.visual)), visualSource: q.visualSource || 'paper' } : {}),
       ...(q.audioKey || q.audioText
         ? {
             audioKey: q.audioKey || '',
             audioText: q.audioText || '',
             audioLang: q.audioLang || (q.subject === 'english' ? 'en-US' : 'zh-CN'),
           }
         : {}),
     })
     ```
  2. `MathCalcPractice.vue:337-342` 显式补充 `subject: 'math'`。

---

### D6（P1）：数学与语/英试卷大厅补齐空态提示卡片

- **目标文件**：`frontend/src/components/math-paper/MathPaperHall.vue`、`frontend/src/components/papers/SubjectPaperHall.vue`
- **具体修改**：
  1. 在 `MathPaperHall.vue:80` 的 `<div class="grid ...">` 前加入 `v-if="!filteredCatalog.length"` 空态卡片（原 grid 改为 `v-else`）：
     - 若 `catalogFilter === 'remote'`：提示「当前学期暂无后台发布的真题卷，可在管理后台导入真题，或先练习本学期内置标准套卷」；
     - 若 `catalogFilter === 'wrong'`：提示「当前还没有生成专属错题卷，先做几套练习或去错题本消灭错题怪兽吧」；
     - 其他空态：提示「当前分类下暂无试卷」；
     - 统一提供一个 `min-h-[44px]` 按钮「查看全部套卷」，触发 `emit('update:catalogFilter', 'all')`。
  2. 在 `SubjectPaperHall.vue:59` 同样加入 `v-else-if="!filteredCatalog.length"` 空态卡片（`v-else` 渲染 grid），区分 `filterCat === 'remote'` 与其他分类，并提供「查看全部套卷」按钮重置 `filterCat = 'all'`。
  3. 同步检查：当顶部 `activeTerm` 切换时，若 `MathPaperModule.vue` / `SubjectPaperHall.vue` 当前停留在 `remote` 且新学期无远程真题，保持清晰空态或自动回退 `'all'`（推荐回退 `'all'`，切学期立刻看到新学期全部套卷）。

---

### D7（P2）：拆除 `ChineseReadingHub` 残留内层 `<KeepAlive>` 并统一 `activeTerm`

- **目标文件**：
  - `frontend/src/components/chinese/ChineseReadingHub.vue`
  - `frontend/src/components/EnglishReaderModule.vue`
  - `frontend/src/components/ExploreModule.vue`
  - `frontend/src/components/FocusModule.vue`
  - `frontend/src/components/chinese/ChineseReadingLab.vue`
  - `frontend/src/components/chinese/ChineseWritingCoach.vue`
- **具体修改**：
  1. `ChineseReadingHub.vue:22-25` 移除 `<KeepAlive>` 外壳，直接保留 `<ChineseReadingLab v-if="tab === 'read'" />` 与 `<ChineseWritingCoach v-else />`，避免 3 层嵌套 `<KeepAlive>`。
  2. 将上述 5 个业务组件中读取 `store.profile?.gradeTerm` 的位置统一改为从 `store/app.js`（或 `store/state.js`）导入并使用 `activeTerm`（`activeTerm.value`），确保全站学期状态单一事实来源。

---

### D8（P2）：补充防回归门禁（`scripts/qa-check-all.mjs`）

在 `scripts/qa-check-all.mjs` 新增 V2.9.3 静态与逻辑检查：
1. `frontend/src/App.vue` 不包含硬编码 `bg-[#FAF6ED]`；
2. `frontend/src/components/parent/ParentBackupPanel.vue` 不再引用 `offlineAudioPack`；
3. `frontend/src/components/math-paper/WrongVisualPreview.vue` 包含全部 6 种思维图示标识（`magic_grid`、`travel_line`、`tree_line`、`assumption_bars`、`surplus_bars`、`logic_table`）；
4. `frontend/src/components/math-paper/MathPaperHall.vue` 与 `frontend/src/components/papers/SubjectPaperHall.vue` 均包含 `!filteredCatalog.length` 空态处理；
5. `scripts/test_srs_engine.mjs` 补充单测：验证带 `audioKey` / `audioText` 的 `wrongQuestions` 经 `collectDueReviewQueue` 导出后保留音频字段且 `applyReviewResult` 正常升阶/重置。

---

## 3. 验收命令与清单

按顺序执行并全部通过：

1. `npm run build:all`（前端 + 管理后台双构建 0 报错）。
2. `node scripts/test_srs_engine.mjs` 与 `npm run qa`（或 `node scripts/qa-check-all.mjs`）全部通过。
3. 浏览器实测：
   - 顶栏护眼主题按钮切换「默认米黄 / 护眼绿 / 深色模式」三态均有清晰视觉变化且文字可读；
   - 家长后台「备份与恢复」页不再显示失效的离线语音包下载区；
   - 数学/语文/英语试卷大厅点击「🏛️ 真题」时显示友好空态卡片与一键返回「全部」按钮；
   - 思维拓展答错鸡兔同笼/盈亏/逻辑题后，错题怪兽与「今日必复习」弹窗正常展示图示，无空黄框；
   - 听写/识字/英语单词错题进入「今日必复习」后正常显示并可点击 `🔊 听读音`。

---

## 4. 执行回填（2026-12-26）

- **代码提交**：`25346e2`（`fix(v2.9.3): 打通护眼/暗色主题、移除失效离线语音包、补全思维图示/听音复习/试卷空态与统一activeTerm`），已推送 `origin/main`（25 个文件，`+231 / -270`，含删除 `frontend/src/utils/offlineAudioPack.js`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:cedd5ba917cd436cc2e875e40ef0a86d41b2e3327101f718ce19357956d5185f`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-DABSk6hZ.css` 与 `/assets/index-Dl6gtjN4.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **D1** 护眼/暗色三套主题打通 | 已完成 | `25346e2` | `qa-check-all.mjs` Gate 7/7 校验 `App.vue` 无硬编码 `bg-[#FAF6ED]`；`npm run build:all` 通过 |
| **D2** 移除家长后台失效离线语音包及 `offlineAudioPack.js` | 已完成 | `25346e2` | 全仓零引用残留，文件已删除；`qa-check-all.mjs` Gate 7/7 通过 |
| **D3** `WrongVisualPreview.vue` 补全 3 种思维图示并防空黄框 | 已完成 | `25346e2` | `qa-check-all.mjs` Gate 7/7 校验全部 6 种图示通过 |
| **D4** 「今日必复习」透传音频字段并打通 `🔊 听读音` | 已完成 | `25346e2` | `node --test scripts/test_srs_engine.mjs` 全部通过（含新增音频透传/升阶/重置单测） |
| **D5** 每日一练透传 `visual`/`audioKey`/`explanation`，口算补 `subject: 'math'` | 已完成 | `25346e2` | `npm run build:all` 与 `npm run qa` 通过 |
| **D6** 数学与语/英试卷大厅空态提示卡片 + 切学期重置 `remote` | 已完成 | `25346e2` | `qa-check-all.mjs` Gate 7/7 校验 `!filteredCatalog.length` 通过 |
| **D7** 拆除 `ChineseReadingHub` 第 3 层 `<KeepAlive>` 并统一 5 模块读取 `activeTerm` | 已完成 | `25346e2` | `qa-check-all.mjs` Gate 7/7 校验通过 |
| **D8** QA 防回归门禁与 SRS 单测 | 已完成 | `25346e2` | `npm run qa` **10/10 通过**；`test_srs_engine.mjs` 通过；`check_bundle_budget.mjs` 通过（主入口 `raw=91.61 kB / gzip=28.52 kB`） |

- **已知非本次引入的历史测试失败（未修改无关代码）**：`node --test scripts/test_frontend_logic.mjs` 中 **25/26 通过**，仅 #20 `V2.4 T1 多端并发冲突全字段合并` 因测试样本写死 `2026-12-25` 而当前系统时间已跨天（`2026-12-26`）触发宠物心情自然衰减 `90 -> 80`，与 V2.9.3 无关。
- **未验证项**：§3 第 3 条浏览器人工视觉走查（三态主题对比度、思维图示实图、听音按钮实播）未执行。
