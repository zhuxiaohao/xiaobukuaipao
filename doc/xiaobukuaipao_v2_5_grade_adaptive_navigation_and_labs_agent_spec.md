# 小步成长乐园 V2.5 全科按年级动态适配（数学顶栏分流、玩算理过滤与语英高段导航）Agent 开发文档

> **审计基准**：`zhuxiaohao/xiaobukuaipao` @ `commit 1466a69e5c7d3686e03d5b31ad9d39774c8e7f60`  
> **问题起源**：切换到「六年级·下册」后，数学顶栏仍固定显示 1–2 年级专属的「🏪 小店」「⏰ 钟表」；「玩算理」因全局 `ui.sub.mathTopic` 未随年级重置仍停留在低年级「分饼干除法（10 ÷ 2）」，且 11 个高低段玩法全部平铺未过滤，导致六年级置顶的「📦 神秘礼盒方程」被滚动挤出视野。本文档系统性解决 **数学、语文、英语全科按年级/学段动态适配** 问题。

---

## 一、改造目标与优先级总览

| 优先级 | 任务编号 | 涉及文件 | 核心改动 |
| :--- | :--- | :--- | :--- |
| **P0** | **T1** | `shared/grade-stage.mjs`（新建）+ `frontend/src/components/MathModule.vue` | 统一 1–6 年级三段分层（低段 1–2 / 中段 3–4 / 高段 5–6）；数学顶栏按年级动态展示，3–6 年级将「小店」「钟表」收进「低段复习」入口并自动纠偏当前 Tab。 |
| **P0** | **T2** | `frontend/src/components/math-interactive/topicsConfig.js` + `frontend/src/components/MathInteractive.vue` | 修正 `pizza_frac`/`geo_cut` 适用上限至 6 年级；默认只展示本年级适龄实验室（带「查看全部 11 个」开关）；切换年级时自动清除过期 `ui.sub.mathTopic` 并选中当前年级第 1 推荐项。 |
| **P1** | **T3** | `frontend/src/components/MathBrainModule.vue` + `frontend/src/components/math/MathSandbox.vue` | 思维拓展切年级自动切对应难度分组（低/中/高段）；自由教具箱按年级排序并切默认教具（3–6 年级默认分数墙）。 |
| **P1** | **T4** | `frontend/src/components/ChineseModule.vue` + `frontend/src/components/EnglishModule.vue` | 语文 3–6 年级将「阅 / 卷 / 读 / 练 / 拓」前置、「认 / 拼」后置；英语 3–6 年级将「日常句型 / 分级阅读 / 模拟卷 / 字母拼词」前置。 |
| **P2** | **T5** | `scripts/test_frontend_logic.mjs` + `scripts/qa-check-all.mjs` | 补齐 1–6 年级导航分流、玩算理默认选中与过滤规则的自动化单测与回归断言。 |

## 实施状态回填（2026-12-25 · Commit `685a395`）

| 任务 | 状态 | 核心改动与验证结果 | 备注 / 遗留 |
| :--- | :--- | :--- | :--- |
| **T1（P0）统一学段分层与数学顶栏动态分流** | **已完成** | 新建 `shared/grade-stage.mjs`（`parseGradeNum`/`getGradeStage`/`GRADE_STAGE_META`）与 `frontend/src/utils/gradeNavConfig.js`；改造 `MathModule.vue`（3–6 年级将 `market`/`clock` 收进「📚 低段复习」折叠条，并显示当前复习项名称；低段切入中高段自动切回 `paper` 并 `stopSpeaking()`）。验证：`npm run test` **59/59**、`npm run qa` **10/10**、`build:all` 通过。 | 未跑 Playwright 真机交互验收，待浏览器手测。 |
| **T2（P0）玩算理按年级过滤与自动切默认项** | **已完成** | `topicsConfig.js` 修正 `pizza_frac` 与 `geo_cut` 上限至 6 年级，复用 `shared/grade-stage.mjs` 导出 `parseGradeNum`，新增 `filterTopicsForGrade` 并以 `|minGrade - g|` 作为 `dist === 0` 次级排序键（6 年级默认顺序：`eq_balance → geo_cut → pizza_frac`）；`MathInteractive.vue` 增加「展开全部 11 个玩法 / 只看 X 年级推荐」开关、消费 `ui.sub.mathTopicForced` 深链标记（`ChallengeModule.vue` 与 `store/ui.js`），切年级自动清除过期 `mathTopic` 并选中第 1 推荐项。验证：单测覆盖 1/4/6 年级过滤与排序全通过。 | — |
| **T3（P1）思维拓展与自由教具箱联动** | **已完成** | `MathBrainModule.vue` 按 `getGradeStage(activeTerm)` 在挂载与切年级时自动切 `basic`/`advanced` 分组并重置 `category` 刷新题目；`MathSandbox.vue` 为 6 个教具补充 `stages` 与推荐徽章，3–6 年级默认置顶选中 `fraction`（分数墙），1–2 年级默认 `clock`。验证：`build:all` 与 `qa 10/10` 通过。 | — |
| **T4（P1）语文与英语按年级动态导航** | **已完成** | `ChineseModule.vue` 消费 `getChineseStepsForGrade`（3–6 年级 `阅 → 卷 → 读 → 练 → 拓 → 写 → 认 → 拼`，低段切中高段停留在 `pinyin` 自动切 `reading`）；`EnglishModule.vue` 消费 `getEnglishTabsForGrade` 改为 `v-for` 渲染（3–6 年级前置「核心句型 / 分级阅读 / 模拟卷 / 字母拼词」，低段切中高段停留在 `phonics` 自动切 `dialog`）。验证：单测与 `build:all` 通过（`EnglishModule` chunk 75.04 kB）。 | — |
| **T5（P2）自动化单测与回归验证** | **已完成** | `scripts/test_frontend_logic.mjs` 新增「V2.5 全科按年级动态适配」测试组；`npm run test` **59/59**、`npm run qa` **10/10**（含 `剩余未扩展: 2 处`）、`npm run build:all`（`precache 153 entries`）、`npm run check:bundle`（主入口 `index-Cs9AAg_r.js raw=89.42 kB / gzip=27.63 kB`）全绿。 | `scripts/qa-check-all.mjs` 静态门禁已通过，未额外改动。 |

### 发布与线上核验摘要
- **代码提交**：`685a395`（已推送 `origin/main`，12 个文件，`+412 / -123`）
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` → `120.27.157.65` 容器 `xiaobu-backend` 已重建启动
- **线上镜像**：`sha256:e69501056c556ff8559ed70f0144dc7c869e3aef6e76cc412bae5a9b552ff09b`
- **健康检查**：`{"ok":true,"service":"xiaobu-admin","revision":6,"time":"2026-12-25T14:26:03.508Z"}`
- **公网入口**：`assets/index-DG3TS1UM.js`（`200`）、`assets/index-BHW0Vqdr.css`（`200`），16 个抽检音频均为 `200`
- **未验证项**：未在真实浏览器/平板上执行第 6 节手动/Playwright 切年级视觉验收（强刷 `Ctrl+Shift+R` 可立即体验新版）。

---

## 二、T1（P0）：统一学段分层工具与 `MathModule.vue` 数学顶栏动态分流

### 2.1 新建 `shared/grade-stage.mjs`（前后端与测试共用，零 Vue 依赖）
```js
// shared/grade-stage.mjs
export function parseGradeNum(gradeTerm) {
  const m = /^g([1-6])/i.exec(String(gradeTerm || ''))
  return m ? Number(m[1]) : 1
}

/**
 * 小学三学段分层：
 * - 'low'  : 1–2 年级（启蒙具象段：20/100 加减、人民币、钟表、拼音识字、英语启蒙）
 * - 'mid'  : 3–4 年级（进阶过渡段：乘除、小数分数初识、图形面积、阅读写作、PEP 起步）
 * - 'high' : 5–6 年级（小升初冲刺段：方程、分百比、组合图形、奥数思维、真题套卷）
 */
export function getGradeStage(gradeTermOrNum) {
  const g = typeof gradeTermOrNum === 'number' ? gradeTermOrNum : parseGradeNum(gradeTermOrNum)
  if (g <= 2) return 'low'
  if (g <= 4) return 'mid'
  return 'high'
}

export const GRADE_STAGE_META = {
  low: { id: 'low', label: '低段启蒙（1–2年级）', short: '低段' },
  mid: { id: 'mid', label: '中段进阶（3–4年级）', short: '中段' },
  high: { id: 'high', label: '高段冲刺（5–6年级）', short: '高段' },
}
```

### 2.2 `frontend/src/components/MathModule.vue`（重构 L76–89）

1. **导出纯函数 `getMathTabsForGrade(gradeNum)`**（可置于 `frontend/src/utils/gradeNavConfig.js` 方便单测）：
   - **1–2 年级（`low`）**：
     - `playTabs`：`paper（📝 互动卷）`、`interactive（🍎 玩算理）`、`sandbox（🧰 教具箱）`、`brain（🧠 思维拓展）`、`market（🏪 小店）`、`clock（⏰ 钟表）`
     - `reviewTabs`：`[]`（已在主栏展示，无需额外折叠）
   - **3–4 年级（`mid`）**：
     - `playTabs`：`paper（📝 互动卷）`、`interactive（🍎 玩算理）`、`brain（🧠 思维拓展）`、`sandbox（🧰 教具箱）`
     - `reviewTabs`：`market（🏪 小店）`、`clock（⏰ 钟表）`（收进「低段复习」轻量切换按钮）
   - **5–6 年级（`high`）**：
     - `playTabs`：`paper（📝 互动卷）`、`brain（🧠 思维拓展）`、`interactive（🍎 玩算理）`、`sandbox（🧰 教具箱）`
     - `reviewTabs`：`market（🏪 小店）`、`clock（⏰ 钟表）`（收进「低段复习」轻量切换按钮）
   - `drillTabs` 全学段保持：`calc（🔢 口算）`、`sprint（⚡ 冲刺）`。

2. **「低段复习」折叠入口交互（3–6 年级显示）**：
   - 在顶部 `ScrollPillBar` 末尾（`drillTabs` 之后）仅当 `reviewTabs.length > 0` 时渲染一个 `min-h-[44px]` 柔和按钮 `📚 低段复习`；点击后切换内联二级浮条（或展开 `market`/`clock` 两个 44px 按钮），不占用高年级主导航视觉重心。
   - 若用户主动通过「低段复习」进入 `market` 或 `clock`，顶栏该按钮高亮显示 `📚 低段复习 · 小店`。

3. **切换年级自动纠偏（`watch(activeTerm, ...)`）**：
   - 当 `activeTerm` 从低段（1–2 年级）切换到中高段（3–6 年级），且当前 `ui.sub.math` 正处于 `'market'` 或 `'clock'` 时：
     - 自动调用 `switchSubTab('math', 'paper')`（并 `stopSpeaking()`），避免用户切到六年级却还停留在「一年级认识人民币找零」页面。

---

## 三、T2（P0）：`MathInteractive.vue` 与 `topicsConfig.js` 按年级过滤与自动切默认项

### 3.1 修正 `frontend/src/components/math-interactive/topicsConfig.js`

1. **修正高年级适用范围（L16–18）**：
   - `pizza_frac`（切披萨分数）：`minGrade: 3, maxGrade: 6`（原为 `maxGrade: 5`，六年级分百应用题与分数乘除同样高度适用）
   - `geo_cut`（图形割补）：`minGrade: 4, maxGrade: 6`（原为 `maxGrade: 5`，六年级组合图形面积同样适用）
   - `eq_balance`（神秘礼盒方程）：`minGrade: 5, maxGrade: 6`
   - 保持 `eq_balance` 在 6 年级排在第一位（可增加 `priorityWeight` 或按 `maxGrade` 降序作为 `dist === 0` 时的次级排序键，确保 6 年级默认顺序为：`eq_balance（神秘礼盒方程） → geo_cut（图形割补） → pizza_frac（切披萨分数）`）。

2. **新增 `filterTopicsForGrade(currentGrade, showAll = false)`**：
   - 先调用 `sortTopicsForGrade(currentGrade)` 得到全量有序列表；
   - 当 `showAll === false`（默认状态）：
     - 仅返回 `recommended === true`（`dist === 0`）的适龄玩法列表；
     - 兜底保护：若某年级命中数 `< 3`，自动补足距离最近的玩法至 3 个，确保每个年级都有丰富内容。
     - 实际各年级默认展示数量：
       - **1 年级**：6 个（彩珠分合机、凑十法、破十法、青蛙跳数轴、天平比大小、小棒捆十）
       - **2 年级**：7 个（凑十法、破十法、青蛙跳数轴、天平比大小、小棒捆十、乘法积木、分饼干除法）
       - **3 年级**：4 个（天平比大小、乘法积木、分饼干除法、切披萨分数）
       - **4 年级**：3 个（切披萨分数、图形割补 + 距离最近 1 项）
       - **5 年级**：3 个（神秘礼盒方程、图形割补、切披萨分数）
       - **6 年级**：3 个（神秘礼盒方程、图形割补、切披萨分数）
   - 当 `showAll === true`：返回全部 11 个实验室（适龄项置顶带「推荐」徽章，其余项标注学段标签如 `1–2年级`）。

### 3.2 修复 `frontend/src/components/MathInteractive.vue` 切年级锁定旧玩法 Bug

1. **新增「仅看本年级 / 查看全部 11 个」开关**：
   - `const showAllTopics = ref(false)`
   - `const visibleTopics = computed(() => filterTopicsForGrade(currentGradeNum.value, showAllTopics.value))`
   - 在顶部工具栏左侧文案旁（L30）放置一个 `min-h-[44px]` 切换按钮：
     - 默认显示：`📂 展开全部 11 个玩法`
     - 展开后显示：`🎯 只看 {{ currentGradeNum }} 年级推荐`
2. **修复 `onMounted` 与新增 `watch(currentGradeNum)` 自动切默认项（重构 L190–207）**：
   - 规则区分「主动深链」与「陈旧残留」：
     - 若 `ui.sub.mathTopic` 在**当前年级的推荐列表**（`recommendedTopics`）中，则尊重并选中它；
     - 若 `ui.sub.mathTopic` 不在当前年级推荐列表中（例如从二年级「分饼干除法」切到六年级），则在切换年级或首次挂载时**自动选中 `recommendedTopics[0].id`**（六年级即 `eq_balance`「神秘礼盒方程」），并同步更新 `ui.sub.mathTopic = ''`，重置 `showAllTopics.value = false`，调用 `replayScene()`。
   - **唯一例外**：若用户是从「闯关地图」点击某个特定教具直达按钮跳入（可由 `ui.sub.mathTopicForced = true` 一次性标记，消费后立即清零），则自动开启 `showAllTopics.value = true` 并选中目标玩法。
   - 当 `topic` 变更或年级切换时，确保 `ScrollPillBar` 的 `:active-key="topic"` 触发重新滚动定位到首位。

---

## 四、T3（P1）：`MathBrainModule.vue` 与 `MathSandbox.vue` 同步按年级联动

### 4.1 `frontend/src/components/MathBrainModule.vue`
- 当前痛点：切到高年级后，`groupFilter` 可能停留在默认的 `'all'` 或低段组。
- 改造方案：
  - 根据 `getGradeStage(activeTerm.value)` 映射默认分组（例如 `low -> 'basic'` / 低段、`mid -> 'mid'` / 中段、`high -> 'advanced'` / 高段奥数；具体 ID 以 `GROUPS` 现有值为准，若 `GROUPS` 只有 `all / basic / advanced` 则 1–2 年级默认 `basic`、3–6 年级默认 `advanced`）。
  - 在 `onMounted` 及 `watch(activeTerm)` 时自动切换 `groupFilter` 到当前学段对应分组，并将 `category` 重置为 `visibleCategories.value[0]?.id`，立即刷新一道适龄题目。

### 4.2 `frontend/src/components/math/MathSandbox.vue`
- 当前痛点：`activeTool` 写死默认 `'clock'`（自由拨动钟表），六年级点开教具箱第一眼看到的还是认钟表。
- 改造方案：
  - 为 `tools` 每项补充 `stages: ['low'] | ['low', 'mid'] | ['mid', 'high']`：
    - `clock`（钟表）：`['low']`
    - `counter`（位值计数器）：`['low', 'mid']`
    - `bond`（凑十/分合图解）：`['low']`
    - `fraction`（分数墙）：`['mid', 'high']`
    - 其余几何/数轴教具按实际学段标注。
  - 按 `getGradeStage(activeTerm.value)` 将当前学段适用的教具排到最前面并加「推荐」角标；`onMounted` 与 `watch(activeTerm)` 时自动将 `activeTool` 设为排序后的第 1 项（1–2 年级默认 `clock`/`bond`，3–6 年级默认 `fraction`）。

---

## 五、T4（P1）：语文 `ChineseModule.vue` 与英语 `EnglishModule.vue` 按年级动态导航

统一将导航配置收敛至 `frontend/src/utils/gradeNavConfig.js`（纯函数导出，便于单测），并在两个模块中消费：

### 5.1 `frontend/src/components/ChineseModule.vue`（重构 L62–71）
- **低段（1–2 年级）**：保持启蒙识字拼音顺序，不改变低年级使用习惯：
  `认（识字闯关） → 读（古诗） → 写（描红） → 拼（拼音实验室） → 练（听写） → 拓（趣味/园地） → 阅（阅读理解） → 卷（模拟卷）`
- **中高段（3–6 年级）**：把高年级核心提分模块前置，拼音启蒙后置弱化（可加轻量提示或收尾）：
  `阅（阅读与写作） → 卷（语文套卷） → 读（古诗文） → 练（听写） → 拓（语文园地） → 写（硬笔描红） → 认（生字识记） → 拼（拼音复习）`
- **切年级默认 Tab 联动**：
  - 在 `watch(activeTerm)` 中，若由 1–2 年级切入 3–6 年级且当前停留在 `pinyin`（拼音实验室），自动切至 `reading`（阅读理解与写作），同时 `stopSpeaking()`。

### 5.2 `frontend/src/components/EnglishModule.vue`（重构 L9–73）
当前 8 个英文 Tab 是写死的 8 个 `<button>`，改为由 `computed(() => getEnglishTabsForGrade(currentGradeNum.value))` 驱动 `v-for` 渲染：
- **启蒙段（1–2 年级）**：
  `📚 单词图卡 → 🎧 听音选图 → 🔤 自然拼读 → 📖 分级阅读 → 🎯 词义连连看 → 💬 日常句型 → ✏️ 字母拼词 → 📝 英语模拟卷`
- **PEP 主课段（3–6 年级）**：
  `📚 单词图卡 → 💬 核心句型（标签随高年级自动展示「核心句型」） → 📖 分级阅读 → 📝 英语模拟卷 → ✏️ 字母拼词 → 🎧 听音选图 → 🎯 词义连连看 → 🔤 自然拼读`
- **切年级默认 Tab 联动**：
  - 若由 1–2 年级切入 3–6 年级且当前停留在 `phonics`（自然拼读），自动切至 `dialog`（核心句型）或 `vocab`，保持进入即见本册 PEP 重点内容。

---

## 六、T5（P2）：自动化单测与 QA 回归验证

1. **在 `scripts/test_frontend_logic.mjs` 新增「全科按年级动态适配」测试组**：
   - 数学顶栏：
     - `getMathTabsForGrade(1).playTabs` 包含 `market`、`clock`；
     - `getMathTabsForGrade(6).playTabs` **不包含** `market`、`clock`，且 `reviewTabs` 包含两者；
   - 玩算理过滤与排序：
     - `filterTopicsForGrade(6, false)` 第 1 项必须为 `eq_balance`，包含 `geo_cut`、`pizza_frac`，**不包含** `make10`、`break10`、`cookie_div`；
     - `filterTopicsForGrade(6, true)` 返回全部 11 项且第 1 项为 `eq_balance`；
     - `filterTopicsForGrade(1, false)` 包含 `bond`、`make10`、`break10` 且**不包含** `eq_balance`；
   - 语英导航排序：
     - `getChineseStepsForGrade(6)[0].key === 'reading'`，`getChineseStepsForGrade(1)[0].key === 'know'`；
     - `getEnglishTabsForGrade(6)` 中 `dialog`、`reader`、`paper` 均排在 `phonics` 之前。
2. **手动/Playwright 验收检查表**：
   - 在顶部切换年级 `一年级·上册` → `六年级·下册`：
     - 数学顶栏立刻隐藏「小店 / 钟表」（归入「低段复习」）；
     - 「玩算理」立刻自动选中「📦 神秘礼盒方程」并生成方程天平题，仅显示 3 个高段实验室，横向条无需滚动即可一眼看全；
     - 点击「展开全部 11 个玩法」可查看其余低段实验室，再次切回低年级自动恢复适龄默认项；
     - 语文顶栏第 1 项变为「阅」，英语顶栏将「核心句型 / 分级阅读 / 模拟卷」前置。

最终回归命令（全部退出码为 `0`）：

```bash
npm run test
npm run qa
npm run build:all
npm run check:bundle
```
