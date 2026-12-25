# 小步成长乐园（xiaobukuaipao）家长端薄弱点诊断闭环与首屏分包性能优化 Agent 开发文档

## 1. 文档元信息与执行目标

| 项目 | 说明 |
| :--- | :--- |
| 目标仓库 | `zhuxiaohao/xiaobukuaipao`（小步成长乐园 V2.0.0） |
| 基线版本 | `commit 4455565ed74284e2dad3dca1fc89ae71dbe52a73` |
| 核心目标 | 1) 将 `ParentDashboard.vue` 从「只读数据展示」升级为「全科薄弱点诊断 + 一键生成针对性巩固打印卷 / 专项特训」闭环；2) 清理 145KB 冗余孤儿文件 `poemNotes.js`，优化全仓库静态大词库的 Vite 异步分包并建立构建体积预算门禁 |
| 适用对象 | 自主编程 Agent（按 T1 → T5 顺序执行） |
| 代码基线核实 | `ChinesePoemVault.vue:193` 已通过 `import.meta.glob('../../data/poem-notes/*.json')` 实现古诗注释按学段懒加载，但 145KB 的旧单文件 `frontend/src/data/poemNotes.js` 仍残留在仓库中；`ParentDashboard.vue` 已有 7 天打卡、各科正确率、`weakTags`、`mathPaperRows` 与五维雷达图，但缺少行动闭环 |

---

## 2. 现状瓶颈与优化空间

### 2.1 家长端学情看板缺「行动闭环」
- `frontend/src/components/ParentDashboard.vue`（993 行）目前在 L62–101 展示了 `weakTags` 和 `mathPaperRows`，但家长看到「20以内退位减法（5 题待消灭）」或「数学某单元得分 65%」后，无法一键拉起针对性巩固练习或打印一份专属薄弱点巩固卷。
- 缺少**近 7 天学习趋势对比**（本周 vs 上周总题量/正确率变化）以及**三科薄弱点聚合清单**（数学低分单元 + 语文高频错听写词 + 英语未掌握/高频错词）。

### 2.2 前端打包与资源清理隐患
通过全仓库文件体积盘点，发现以下可优化项：

| 文件路径 | 当前体积 | 现状问题 | 优化动作 |
| :--- | :---: | :--- | :--- |
| `frontend/src/data/poemNotes.js` | **145 KB (4320 行)** | 已被 `poem-notes/*.json` 替代，前端零引用，仅被 `scripts/import_poem_notes.mjs` 写入 | 移除孤儿文件，更新导入脚本直接生成 `poem-notes/*.json` |
| `frontend/src/data/exploreCatalog.js` | 27 KB | 检查是否被主入口同步引用，应归入独立 chunk | `manualChunks` 独立分包 `data-explore` |
| `frontend/src/data/chineseFunBank.js` | 18 KB（扩容后 ~45 KB） | 已懒加载，需显式命名 chunk 便于体积追踪 | `manualChunks` 独立分包 `data-chinese-fun` |
| `frontend/src/data/englishDialogBank.js` | 14 KB（扩容后 ~30 KB） | 被 `EnglishModule.vue` 同步导入，未进入「日常句型」Tab 也会加载 | 改为进入 `dialog` 子 Tab 时动态 `import()` |
| `frontend/src/data/terms/*.js` | 70 KB（12 学期后 ~350 KB） | 需避免全量打进主包 | `manualChunks` 按学段/年级独立拆包 |

---

## 3. 任务拆解总览（T1 – T5）

| 编号 | 任务模块 | 核心产出文件 | 验收标准 |
| :--- | :--- | :--- | :--- |
| T1 | 学情薄弱点诊断纯函数引擎 | `frontend/src/utils/learningDiagnosis.js` | 聚合数学单元掌握度、错题本、语文错词、英语生词/错词，输出带优先级评分的薄弱项与本周对比指标 |
| T2 | 家长端「薄弱点诊断与巩固建议」面板 | `frontend/src/components/ParentDashboard.vue` | 展示本周 vs 上周趋势、三科 Top 薄弱点卡片，每项支持「一键打印巩固卷」与「去专项练一练」 |
| T3 | `PrintWorksheetModal.vue` 接入「薄弱点专属巩固卷」 | `frontend/src/components/PrintWorksheetModal.vue` | 支持通过 `preset` Prop 接收家长端传入的定向巩固清单，一键生成混合巩固 A4 试卷（含答案页） |
| T4 | 孤儿大文件清理与全数据分包优化 | `scripts/import_poem_notes.mjs`、`frontend/vite.config.js`、`frontend/src/components/EnglishModule.vue` | 删除 `poemNotes.js`，`englishDialogBank.js` 改懒加载，Vite `manualChunks` 全覆盖 |
| T5 | 构建体积预算门禁与回归测试 | `scripts/check_bundle_budget.mjs`、`scripts/test_frontend_logic.mjs`、`package.json` | 新增 `npm run check:bundle`，主入口 JS gzip 体积受控，`npm run test` & `npm run build` 全绿 |

---

## 4. T1｜学情薄弱点诊断引擎（`frontend/src/utils/learningDiagnosis.js`）

新建无 Vue 依赖的纯函数模块 `frontend/src/utils/learningDiagnosis.js`，输入 `store.profile` 与当前日期 `todayStr`，输出结构化诊断报告：

```js
/**
 * @param {Object} profile - store.profile
 * @param {string} todayStr - YYYY-MM-DD
 * @returns {{
 *   weeklyTrend: { thisWeekDays: number, lastWeekDays: number, thisWeekDone: number, lastWeekDone: number, deltaDone: number },
 *   weakItems: Array<{
 *     id: string,
 *     subject: 'math' | 'chinese' | 'english',
 *     title: string,
 *     reason: string,
 *     severity: 'high' | 'medium',
 *     score: number,        // 排序权重，越高越需要优先巩固
 *     actionType: 'print_consolidation' | 'go_module',
 *     targetTab: string,
 *     targetSub?: string,
 *     payload: Object,      // 传给巩固卷或练习模块的精确数据
 *   }>,
 *   consolidationPack: {
 *     mathQuestions: Array,
 *     chineseWords: Array<string>,
 *     englishWords: Array<{ word: string, cn: string }>,
 *     totalCount: number,
 *   }
 * }}
 */
export function buildLearningDiagnosis(profile, todayStr)
```

### 4.1 诊断与打分规则
1. **近 7 天 vs 上 7 天趋势（`weeklyTrend`）**：
   - 读取 `profile.historyDates` 和 `profile.dailyRecords`（按日期统计完成任务数），计算本周（含今天共 7 天）与前 7 天的活跃天数与练习量差值。
2. **数学薄弱点提取**：
   - 扫描 `profile.mathPaperMastery`：凡 `bestPct < 80` 的单元记为薄弱单元（`< 60` 为 `high`，`60–79` 为 `medium`）。
   - 扫描 `profile.wrongQuestions` 中 `subject === 'math'` 且未消灭的题目，按 `type` 聚合，待消灭数 `>= 2` 标为薄弱题型。
3. **语文薄弱点提取**：
   - 扫描 `profile.wrongDictationWords`（高频错听写词）及 `wrongQuestions` 中 `subject === 'chinese'` 的错题，按出现频次排序取前 12 个易错词/字。
4. **英语薄弱点提取**：
   - 扫描 `profile.vocabMastery`（若存在）中 `wrong > 0` 或 `bookmarked === true` 的词，合并 `wrongQuestions` 中 `subject === 'english'` 的错题，取前 12 个待巩固词。
5. **一键巩固包组装（`consolidationPack`）**：
   - 自动汇总最多 8 道数学待消灭错题 + 8 个语文易错词 + 8 个英语待巩固词（总计最多 24 题，刚好排满 1 页 A4 巩固卷）。

---

## 5. T2｜家长端「薄弱点诊断与一键巩固」UI 升级

在 `frontend/src/components/ParentDashboard.vue` 的「📊 学情小看板」（L30–125）下方新增诊断区：

1. **本周对比迷你指标条（3 列网格）**：
   - 本周学习天数（vs 上周 `+/-N 天`）
   - 待巩固薄弱项总数（高优先级标红、0 项标绿）
   - 快捷行动按钮：**`🖨️ 一键生成本周薄弱项巩固卷`**（当 `consolidationPack.totalCount > 0` 时高亮可点；点击将 `consolidationPack` 传入 `PrintWorksheetModal` 并直接打开巩固卷预览）。
2. **三科薄弱点诊断卡片列表（最多展示 Top 6，可展开全部）**：
   - 每张卡片包含：学科色标（数学蓝 / 语文琥珀 / 英语紫）、薄弱项名称、原因说明（如「最近最高分 68%，待消灭 3 题」）、优先级徽标。
   - 右侧提供直达按钮 **`去巩固 →`**：点击自动关闭/锁定家长模式并调用 `switchTab` + `switchSubTab` 跳转至对应学科练习页（如数学错题本、语文听写、英语生词本）。
3. **响应式约束**：
   - 手机端（`< 640px`）指标条与诊断卡片单列堆叠，按钮触控高度 `>= 40px`，避免在 375px 宽度下文字挤压换行错位。

---

## 6. T3｜`PrintWorksheetModal.vue` 支持「薄弱项专属巩固卷」

扩展 `frontend/src/components/PrintWorksheetModal.vue`：

1. **新增 Prop**：
   ```js
   defineProps({
     open: { type: Boolean, default: false },
     preset: { type: Object, default: null }, // { kind: 'consolidation', pack: consolidationPack }
   })
   ```
2. **新增内部模式 `consolidation`（当存在 `preset?.pack` 或家长主动切入时可用）**：
   - **A4 卷面分 3 个清晰区块**（有数据才渲染对应区块）：
     - **一、数学错题重练**：每题保留作答横线与序号。
     - **二、语文易错词看拼音写词语**：使用 `pinyin-pro` 自动注音 + 田字格。
     - **三、英语高频错词默写**：看中文写英文四线三格。
   - **底部独立答案页（`break-before-page`）**：按一、二、三分区列出全部标准答案，家长可沿虚线撕下批改。
3. 当 `open` 变为 `true` 且传入 `preset?.kind` 时，通过 `watch` 自动切换到对应 `kind`；关闭弹窗后重置 `preset` 避免下次打开串台。

---

## 7. T4｜孤儿大文件清理与全数据分包优化

### 7.1 清理 145KB 孤儿文件 `frontend/src/data/poemNotes.js`
1. 确认全仓库前端代码零引用 `poemNotes.js`（已核实仅 `scripts/import_poem_notes.mjs` 引用）。
2. 删除 `frontend/src/data/poemNotes.js`。
3. 更新 `scripts/import_poem_notes.mjs`：移除写入单一 `poemNotes.js` 的逻辑，改为直接按学段输出/更新 `frontend/src/data/poem-notes/g1_s1.json` ~ `g6_s2.json`，彻底消除双份冗余。

### 7.2 `englishDialogBank.js` 改为按需懒加载
- 检查 `frontend/src/components/EnglishModule.vue` 对 `englishDialogBank.js` 的导入方式：
  - 移除顶部静态 `import`，改为在用户首次切换到 `ui.sub.english === 'dialog'` 时执行 `await import('../data/englishDialogBank.js')` 并缓存结果（加载期间显示简洁骨架态）。

### 7.3 完善 `frontend/vite.config.js` 的 `manualChunks`（L118–127）
补齐大体积静态数据模块的显式拆包规则，防止 Rollup 将其误合并进主入口 `index-*.js`：

```js
manualChunks(id) {
  if (id.includes('node_modules')) {
    if (id.includes('vue')) return 'vendor-vue'
    if (id.includes('pocketbase')) return 'vendor-pb'
    if (id.includes('hanzi-writer')) return 'vendor-hanzi'
    if (id.includes('pinyin-pro')) return 'vendor-pinyin'
    return
  }
  if (id.includes('utils/math-engine/terms/')) return 'math-engine-terms'
  if (id.includes('data/englishBank/') && !id.includes('categories.js')) return 'data-english-vocab'
  if (id.includes('data/englishDialogBank.js')) return 'data-english-dialog'
  if (id.includes('data/phonicsBank.js')) return 'data-english-phonics'
  if (id.includes('data/chineseFunBank.js')) return 'data-chinese-fun'
  if (id.includes('data/exploreCatalog.js')) return 'data-explore'
}
```

---

## 8. T5｜构建体积预算门禁与回归验收

### 8.1 新增 `scripts/check_bundle_budget.mjs`
新建零依赖 Node 脚本，在 `npm run build` 后扫描 `frontend/dist/assets/*.js`（使用 `node:zlib` 的 `gzipSync` 计算真实 gzip 体积）：
- **首屏主入口 `index-*.js`**：raw `<= 260 KB`，gzip `<= 85 KB`。
- **单数据 chunk 上限**：任何 `data-*.js` 均不得合并进 `index-*.js`；输出所有 chunk 的 raw / gzip 体积排行榜。
- 超出预算时打印超标文件名与建议排查方向，并以非 0 退出码终止。
- 在 `package.json` 新增 `"check:bundle": "node scripts/check_bundle_budget.mjs"`。

### 8.2 更新 `scripts/test_frontend_logic.mjs`
- 新增 `buildLearningDiagnosis` 单元测试：
  - 空 profile 返回 `weakItems: []`、`consolidationPack.totalCount === 0` 且不抛异常。
  - 模拟含低分数学单元（55%）、2 个语文错词、3 个英语错词的 profile，验证 `weakItems` 按严重度降序排列且 `consolidationPack` 完整收集三科内容。
  - 验证近 7 天 vs 上 7 天打卡统计边界准确。

### 8.3 最终验收命令
```bash
npm run test
npm run build
npm run check:bundle
```
- **验收标准**：
  1. `frontend/src/data/poemNotes.js` 已彻底移除且古诗讲解在 12 学期下正常展示。
  2. `npm run check:bundle` 通过，主入口 JS gzip 体积符合预算，各词库均为独立 chunk。
  3. 家长端解锁后可见本周对比指标、薄弱点诊断卡，点击「一键生成本周薄弱项巩固卷」可正常弹出并打印 A4 混合巩固卷。
