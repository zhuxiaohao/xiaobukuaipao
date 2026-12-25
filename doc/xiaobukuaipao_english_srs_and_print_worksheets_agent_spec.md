# 小步成长乐园（xiaobukuaipao）英语生词本 + 艾宾浩斯复习闭环 & 语/英 A4 默写单打印 Agent 开发文档

## 1. 文档元信息与执行目标

| 项目 | 说明 |
| :--- | :--- |
| 目标仓库 | `zhuxiaohao/xiaobukuaipao`（小步成长乐园 V2.0.0） |
| 基线版本 | `commit 4455565ed74284e2dad3dca1fc89ae71dbe52a73` |
| 核心目标 | 1) 构建英语单词「掌握度 + 生词本收藏 + 简版艾宾浩斯间隔复习（SRS）」学习闭环，持久化至 `store.profile.vocabMastery`；2) 将现有 `PrintWorksheetModal.vue` 从 3 种模板扩展至 5 种，新增**「语文看拼音写词语听写单」**与**「英语单词默写单」**A4 打印纸，并与生词本/错题本联动 |
| 适用对象 | 自主编程 Agent（按 T1 → T5 顺序执行） |
| 兼容性约束 | `profile.vocabMastery` 必须通过 `createEmptyProfile` 与 `normalizeProfile` 平滑迁移，老用户档案无该字段时自动初始化为空对象 `{}`，不影响 PocketBase 同步 |

---

## 2. 现状核查与切入点

1. **档案状态层**：`frontend/src/store/state.js`（L25–76 `createEmptyProfile`、L100–150 `normalizeProfile`）已维护 `wrongQuestions`、`wrongDictationWords`、`mathPaperMastery`，但缺少英语单词粒度的掌握度与复习时间记录。
2. **英语图卡组件**：`frontend/src/components/EnglishVocabBank.vue` 目前只有浏览、搜索和 5 题听音小测，无「收藏生词」「已掌握」「今日到期复习」入口，词库扩充至 600+ 词后难以聚焦薄弱词。
3. **A4 打印工坊**：`frontend/src/components/PrintWorksheetModal.vue`（209 行）已具备完善的 `@media print` 样式与 3 个 Tab：
   - `hanzi`：田字格单字听写纸
   - `wrong`：到期错题重练卷（含可撕答案页）
   - `calc`：口算 50 题（含种子编号与参考答案）
   - 依赖：`pinyin-pro` 已在 `package.json:34` 安装（`^3.29.5`），可直接用于生成带声调的看拼音写词语纸！

---

## 3. 任务拆解总览（T1 – T5）

| 编号 | 任务模块 | 核心产出文件 | 验收标准 |
| :--- | :--- | :--- | :--- |
| T1 | 艾宾浩斯间隔复习（SRS）纯函数引擎 | `frontend/src/utils/vocabSrs.js` | 支持 5 阶间隔（0/1/3/7/15 天）、答对升阶、答错回退、到期判断、统计汇总，零外部依赖 |
| T2 | 档案状态持久化与 Store 动作封装 | `frontend/src/store/state.js`、`frontend/src/store/learning.js`、`frontend/src/store/app.js` | 新增 `profile.vocabMastery` 及 `toggleVocabBookmark` / `markVocabKnown` / `recordVocabReview` 动作并触发 `saveProfile()` |
| T3 | `EnglishVocabBank.vue` 生词本与今日复习闭环 | `frontend/src/components/EnglishVocabBank.vue` | 卡片支持标星收藏与掌握状态切换；筛选栏新增「⭐ 生词本」「⏰ 今日复习」「🌱 未掌握」；小测结果自动驱动 SRS 升降阶 |
| T4 | `PrintWorksheetModal.vue` 新增语/英 A4 默写单 | `frontend/src/components/PrintWorksheetModal.vue` | 新增 `dictation_words`（看拼音写词语）与 `english_dictation`（英语默写单）2 个 Tab，A4 打印排版无截断、带折起/撕下答案区 |
| T5 | 单元测试与打印预览回归验证 | `scripts/test_frontend_logic.mjs` | SRS 引擎单测全覆盖，打印组件多视口与 `@media print` 无溢出，`npm run test` & `npm run build` 全绿 |

---

## 4. T1｜艾宾浩斯间隔复习引擎（`frontend/src/utils/vocabSrs.js`）

新建无 Vue 依赖的纯函数模块 `frontend/src/utils/vocabSrs.js`，使用仓库统一的本地日期工具 `localDateStr`（`shared/date-rng.mjs`）避免 UTC 跨日偏移。

### 4.1 单词掌握度记录 Schema

存放在 `store.profile.vocabMastery[wordKey]`（其中 `wordKey = word.trim().toLowerCase()`）：

```js
{
  stage: 2,             // 0=未学/重学, 1=初识(1天), 2=熟悉(3天), 3=巩固(7天), 4=熟练(15天), 5=已掌握(30天)
  bookmarked: true,     // 是否加入「⭐ 生词本」
  right: 3,             // 累计答对次数
  wrong: 1,             // 累计答错次数
  lastReview: '2026-12-25', // 最近复习日期（YYYY-MM-DD）
  nextReview: '2026-12-28', // 下次应复习日期（YYYY-MM-DD）
}
```

### 4.2 核心导出函数与算法规则

```js
export const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 15, 30]
```

1. `normalizeVocabKey(word)`：返回 `String(word || '').trim().toLowerCase()`。
2. `addDays(dateStr, days)`：基于本地 `YYYY-MM-DD` 安全加减天数，返回 `YYYY-MM-DD`。
3. `applyVocabReview(prevRecord, isCorrect, todayStr)`：
   - **答对（`isCorrect === true`）**：`nextStage = Math.min(5, (prev.stage || 0) + 1)`，`right + 1`，`nextReview = addDays(todayStr, SRS_INTERVAL_DAYS[nextStage])`。
   - **答错（`isCorrect === false`）**：`nextStage = Math.max(0, Math.min(1, (prev.stage || 0) - 2))`（回退至 0 或 1），`wrong + 1`，`nextReview = todayStr`（当天即可再次复习），并自动设 `bookmarked = true`（答错自动进生词本，方便集中消灭）。
4. `toggleVocabMastered(prevRecord, todayStr)`：
   - 若当前 `stage >= 4`，重置为 `stage: 1, nextReview: addDays(todayStr, 1)`；
   - 否则直接标记为 `stage: 5, nextReview: addDays(todayStr, 30)`。
5. `isVocabDue(record, todayStr)`：
   - 已学过（存在记录且 `stage < 5`）且 `!record.nextReview || record.nextReview <= todayStr` 时返回 `true`。
6. `getVocabSrsSummary(wordList, masteryMap, todayStr)`：
   - 返回 `{ total, mastered, learning, dueCount, bookmarkedCount }`，供顶部统计条与家长看板复用。

---

## 5. T2｜档案持久化与 Store 动作封装

### 5.1 `frontend/src/store/state.js`
- 在 `createEmptyProfile`（L25–76）新增字段：`vocabMastery: {}`。
- 在 `normalizeProfile`（L100–150）新增安全清洗逻辑：
  - 若 `incoming?.vocabMastery` 是普通对象，逐项校验保留合法的 `{ stage, bookmarked, right, wrong, lastReview, nextReview }`（上限保留最近/最活跃 2000 条防止异常膨胀）；否则置为 `{}`。

### 5.2 `frontend/src/store/learning.js` 与 `frontend/src/store/app.js`
在 `learning.js` 中新增 3 个动作并从 `app.js` 统一 re-export：
- `toggleVocabBookmark(word)`：切换 `bookmarked`，立即 `saveProfile()`。
- `toggleVocabKnown(word)`：调用 `toggleVocabMastered`，立即 `saveProfile()`。
- `recordVocabReview(word, isCorrect)`：调用 `applyVocabReview`，立即 `saveProfile()`。

---

## 6. T3｜`EnglishVocabBank.vue` 生词本与今日复习闭环

在 `frontend/src/components/EnglishVocabBank.vue` 中集成 SRS 状态：

1. **顶部复习状态条**（紧凑单行，移动端自动折行）：
   - 展示：`⏰ 今日待复习 {{ srsSummary.dueCount }}`、`⭐ 生词本 {{ srsSummary.bookmarkedCount }}`、`✅ 已掌握 {{ srsSummary.mastered }} / {{ srsSummary.total }}`。
   - 当 `dueCount > 0` 时，显示高亮快捷按钮 **`🚀 开始今日复习小测（{{ Math.min(10, srsSummary.dueCount) }} 词）`**，点击直接以到期词池启动听音小测。
2. **新增状态筛选胶囊**（与主题/难度筛选叠加）：
   - `all`（全部） / `due`（⏰ 今日待复习） / `bookmarked`（⭐ 生词本） / `unmastered`（🌱 未掌握） / `mastered`（✅ 已掌握）。
3. **词卡顶部操作角标**：
   - 左上角：⭐ 收藏按钮（点击 `toggleVocabBookmark(w.word)`，已收藏呈琥珀色实心星）。
   - 右上角：掌握度徽标（点击 `toggleVocabKnown(w.word)` 一键标记「已认识」；已有复习记录时显示 `Lv.1`~`Lv.5` 小圆点或 `待复习` 提示）。
4. **小测双向联动**：
   - `answerQuiz(opt)` 中，无论答对或答错，均调用 `recordVocabReview(target.word, ok)`。
   - 答错时除了原有 `addWrongQuestion(...)`，因 `applyVocabReview` 会自动标星，结算页提示「答错的词已自动加入 ⭐ 生词本，下次优先复习」。
   - 英语模块 `EnglishModule.vue` 的「听音选图」「字母拼词」答对/答错也可同步调用 `recordVocabReview(word, ok)`，打通全英语模块掌握度。

---

## 7. T4｜`PrintWorksheetModal.vue` 新增语文/英语 A4 默写单

在 `frontend/src/components/PrintWorksheetModal.vue` 的 `tabs`（L148–152）中新增 2 个 Tab：

```js
const tabs = [
  { id: 'hanzi', label: '✍️ 田字格单字纸' },
  { id: 'dictation_words', label: '📝 看拼音写词语' },
  { id: 'english_dictation', label: '🔤 英语默写单' },
  { id: 'wrong', label: '👾 错题重练卷' },
  { id: 'calc', label: '🔢 口算 50 题' },
]
```

### 7.1 新增 Tab A：`dictation_words`（语文看拼音写词语 A4 听写单）

- **参数控制栏（`no-print`）**：
  - 来源选择：`当前单元词语`（复用 `selectedUnitIdx`） / `本学期全部词语（随机 16 词）` / `语文错词本（wrongDictationWords）`。
  - 题量选择：`12 词` / `16 词` / `20 词`（默认 16 词，恰好一页 A4 2 列 × 8 行，不跨页截断）。
  - 开关：`显示拼音提示`（默认开启；关闭后变为纯听写空白词语格）。
  - 按钮：`🔄 换一组词`。
- **拼音自动生成**：
  - 使用已安装的 `pinyin-pro`：`pinyin(word, { type: 'array', toneType: 'symbol' })`，将每个汉字的带声调拼音精准对齐到其下方的田字格正上方。
- **A4 排版规范**：
  - 采用 `grid grid-cols-2 gap-x-8 gap-y-5`；每条词语为一个 `break-inside-avoid` 单元，含编号 + 逐字「拼音四线三格 + 44px × 44px 田字格（`.tianzige`）」。
  - 底部虚线分隔：`家长批改参考答案（可沿虚线折起）`，按编号列出对应汉字词语。

### 7.2 新增 Tab B：`english_dictation`（英语单词默写单 A4）

- **参数控制栏（`no-print`）**：
  - 词源选择：
    - `当前学期教材词`（`curriculum.englishUnits`）
    - `⭐ 英语生词本`（`vocabMastery` 中 `bookmarked === true` 的词）
    - `⏰ 今日待复习词`（`isVocabDue` 为真的词）
    - `图卡词库随机抽测`（从 `loadEnglishVocabBank()` 抽取）
  - 默写模式：
    - `cn2en`：看中文写英文（带四线三格英语书写线）
    - `en2cn`：看英文写中文（带音标可选开关）
    - `mixed`：中英混合（奇数题看中写英，偶数题看英写中）
  - 题量选择：`15 词` / `20 词` / `30 词`（默认 20 词，2 列 × 10 行一页 A4）。
  - 按钮：`🔄 换一组词`。
- **A4 排版规范**：
  - 每道题包含序号、题干（中文或英文 + 可选音标）、以及规范书写线（看中写英使用 CSS 绘制的 4 线 3 格浅灰英文练习线，方便小学生规范写手写体）。
  - 底部附带 `break-before-page` 或虚线折起区的**参考答案（编号 + 英文 + 音标 + 中文）**。
- **空状态处理**：当选择「生词本」或「待复习词」但数量为 0 时，显示清晰提示并提供一键切换至「当前学期教材词」的按钮。

---

## 8. T5｜自动化测试与验收标准

### 8.1 新增 `scripts/test_frontend_logic.mjs` 用例
1. **SRS 引擎全路径测试（`vocabSrs.js`）**：
   - 新词首次答对：`stage` 0 → 1，`nextReview = today + 1 天`。
   - 连续答对至 `stage === 5` 后不再越界，`nextReview = today + 30 天`。
   - `stage === 3` 时答错：`stage` 回退至 1、`bookmarked` 自动置 `true`、`nextReview === today`。
   - `isVocabDue` 边界测试：昨天到期（`true`）、今天到期（`true`）、明天到期（`false`）、`stage === 5` 已掌握（`false`）。
2. **Profile 标准化兼容性测试**：
   - 旧版不含 `vocabMastery` 的 profile 经 `normalizeProfile` 后自动得到 `{}` 且不丢弃其他字段。

### 8.2 验收命令与检查项
```bash
npm run test
npm run build
```
- 打开英语 → 单词图卡：点击 ⭐ 收藏与「已掌握」，刷新页面后状态持久化；完成一次听音小测后，答对词升阶、答错词自动进入 ⭐ 生词本。
- 打开家长后台 → 🖨️ 混合学习印刷工坊：切换到「看拼音写词语」和「英语默写单」，确认拼音声调与田字格对齐、英文四线三格清晰，浏览器打印预览（A4 纵向）无内容溢出或截断。
