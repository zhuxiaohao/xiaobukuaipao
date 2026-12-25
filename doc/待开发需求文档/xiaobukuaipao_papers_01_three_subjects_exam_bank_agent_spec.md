# 试卷中心升级（文档 1/2）：语数英三科标准套卷库、错题重考卷、百分制批改与 A4 打印联动 Agent 开发文档

> **基线提交**：`0f152c403dd3b4d32f582a2b6b15006639ec7e4c`  
> **配套文档**：本文档负责学生端三科标准套卷库与批改/打印闭环；文档 2 负责自定义组卷器、后端 `/manage-api/papers`、管理后台真题导入与开源数据集清洗导入。  
> **核心目标**：解决“目前只有数学 2 张模拟卷、语文和英语无试卷”的问题——在零破坏现有 `MathPaperModule.vue` 的前提下，将数学扩充至 **每学期 16+ 套阶梯标准卷**，并复用现有大题库零成本上线 **语文 100 分互动卷（每学期 10+ 套）** 与 **英语 100 分互动卷（每学期 10+ 套）**，支持历史最高分、满分印章、错题重考卷与一键 A4 打印。

---

## 1. 统一试卷套卷体系与确定性出卷架构

### 1.1 为什么用“确定性种子 + 无限重刷”？
- 每套标准卷分配唯一 `paperId`（如 `math_g1_s1_final_a`），使用 `shared/date-rng.mjs` 的 `mulberry32(hashSeed(paperId + '_' + attemptSeed))`：
  - 默认 `attemptSeed = 'std'`：保证每次打开「期末模拟卷 A」题型与结构稳定，方便记录该套卷的**历史最高分、通关星级（⭐/⭐⭐/⭐⭐⭐）与满分印章**。
  - 点击卷面右上角 **“🎲 换一组新数字重考”** 时递增 `attemptSeed`，即刻变为全新数字的同结构平行卷，实现“套卷成体系 + 题库刷不完”。

### 1.2 三科每学期标准套卷矩阵

| 学科 | 套卷分类 | 每学期套数 | 题量与分值 | 难度与定位 |
| :--- | :--- | :--- | :--- | :--- |
| **数学** | 单元过关卷（U1–U8） | 6–8 套 | 8 题 / 100 分 | 单单元精准验收 |
| **数学** | 月考卷（第 1–4 次月考） | 4 套 | 10 题 / 100 分 | 覆盖每 2 个单元阶段复盘 |
| **数学** | 期中模拟卷 A / B | 2 套 | 12 题 / 100 分 | A 卷基础达标；B 卷易错培优 |
| **数学** | 期末模拟卷 A / B / C | 3 套 | 16 题 / 100 分 | A 基础 / B 综合 / C 冲刺（含 `mathBrainGen` 压轴思维题 2 题） |
| **数学** | ⚡ 专属错题重考卷 | 动态 1 套 | 8–12 题 | 从 `wrongQuestions` 抽数学错题 + 同知识点变式 |
| **语文** | 单元过关卷（前/中/后阶段） | 4 套 | 12 题 / 100 分 | 按单元覆盖字词/拼音/古诗 |
| **语文** | 期中模拟卷 A / B | 2 套 | 14 题 / 100 分 | 完整四维语文试卷结构 |
| **语文** | 期末模拟卷 A / B / C | 3 套 | 16 题 / 100 分 | 全册综合 + 阅读理解压轴 |
| **语文** | ⚡ 专属错题重考卷 | 动态 1 套 | 10 题 | 聚合听写/拼音/趣味语文错题 |
| **英语** | 单元过关卷（Unit 1–6） | 4–6 套 | 12 题 / 100 分 | 单元词汇 + 拼读 + 句型 |
| **英语** | 期中模拟卷 A / B | 2 套 | 14 题 / 100 分 | 听力 + 拼读 + 情景 + 阅读 |
| **英语** | 期末模拟卷 A / B / C | 3 套 | 16 题 / 100 分 | 全册综合 + 分级阅读理解 |
| **英语** | ⚡ 专属错题与生词重考卷 | 动态 1 套 | 10 题 | 联动 `vocabSrs.js` 到期生词 + 英语错题 |

---

## 2. 数学互动卷扩充（`mathPaper.js` + `MathPaperModule.vue`）

### 2.1 `frontend/src/utils/mathPaper.js` 扩展
1. 保留现有 `PAPER_UNITS` 与 `PAPER_MODES`，新增 `buildTermPaperCatalog(termId)`，为 `g1_s1 ~ g6_s2` 全部 12 学期生成完整的 16+ 套试卷清单（包含 `id, category: 'unit'|'monthly'|'midterm'|'final'|'wrong', tier: 'A'|'B'|'C', title, subtitle, units, count, includeBrain: boolean`）。
2. **C 卷压轴思维题接入**：当 `paper.includeBrain === true` 时，最后 2 题调用 `generateBrainQuestion(cat, grade >= 4)` 并封装为统一 `mathPaper` 选择题格式，让期末冲刺卷真正有“压轴拉分题”。
3. **错题重考卷生成器 `generateWrongRetryPaper(profile, termId)`**：
   - 筛选 `wrongQuestions` 中 `subject === 'math' && !q.review?.mastered` 的条目，不足 8 题时按错题所在单元自动补齐同知识点新题。

### 2.2 `MathPaperModule.vue` 卷库大厅升级
- 顶部增加试卷分类筛选条（`ScrollPillBar`：`全部 / 单元卷 / 月考 / 期中 / 期末 / 错题卷`），每张试卷卡片显示：
  - 卷号与难度徽标（`A 卷·基础` / `B 卷·培优` / `C 卷·冲刺`）
  - 历史最高分（如 `🏆 96 分`）、通关星星与 `💯 满分印章`
  - 两个大触控按钮（`tablet-touch-btn`）：**“✍️ 开始作答”** 与 **“🖨️ 打印 A4 卷”**。

---

## 3. 新增语文 & 英语 100 分互动试卷引擎（复用现有全站大题库）

### 3.1 新增目录结构
```text
frontend/src/utils/papers/
├── paperHistory.js          # 统一成绩记录、满分印章、按学期/学科汇总（持久化到 store.profile.paperHistory）
├── chinesePaperGen.js       # 语文 100 分自动组卷与判分引擎
└── englishPaperGen.js       # 英语 100 分自动组卷与判分引擎

frontend/src/components/papers/
├── SubjectPaperHall.vue     # 通用语文/英语试卷大厅（套卷列表 + 成绩印章 + 错题重考 + 入口）
└── SubjectPaperRunner.vue   # 通用语文/英语百分制答题与红笔批改器（支持平板双栏、听力播放、打印导出）
```

### 3.2 `chinesePaperGen.js`（语文 100 分标准四维试卷结构）
完全复用已有数据源（`terms/<termId>.js`、`poems/<termId>.js`、`chineseFunBank.js`、`pinyinCatalog.js`、`chinese-reading/{low,mid,high}.js`）：
1. **第一大题 · 拼音与字词辨析（20 分，4 题 × 5 分）**：
   - 低年级（1–2）：易混平翘舌/前后鼻音听辨或看词选拼音（来自 `pinyinCatalog.js` 与当前学期生字）。
   - 中高年级（3–6）：易错字音、形近字辨析与词义选择。
2. **第二大题 · 趣味语文与成语积累（25 分，5 题 × 5 分）**：
   - 从 `chineseFunBank.js`（709 题）按当前年级抽取成语、反义词、近义词、歇后语或病句/修辞题。
3. **第三大题 · 古诗默写与赏析（25 分，5 题 × 5 分）**：
   - 从当前学期 `poems/<termId>.js` 抽取“补全诗句上下句”、“作者/朝代匹配”与“诗意理解”。
4. **第四大题 · 短文阅读理解（30 分，1 篇短文含 3 小题 × 10 分）**：
   - 异步加载对应学段的 `chinese-reading/{low,mid,high}.js`（60 篇），嵌入完整段落文本与 3 道理解小题。

### 3.3 `englishPaperGen.js`（英语 100 分标准四维试卷结构）
完全复用已有数据源（`englishBank` 635 词、`phonicsBank.js` 126 规则、`englishDialogBank.js` 12 场景、`english-readers/level{1,2,3}.js` 48 篇、`vocabSrs.js`）：
1. **Part 1 · Listening 听音选词/选图（25 分，5 题 × 5 分）**：调用 `speak(word, 'en-US', 0.85)` 播音，4 选 1（附重播按钮）。
2. **Part 2 · Phonics & Spelling 自然拼读与词义（25 分，5 题 × 5 分）**：从 `phonicsBank.js` 与本学期词汇出音素辨析与看图选词。
3. **Part 3 · Everyday Dialog 日常情景问答（20 分，4 题 × 5 分）**：从 `englishDialogBank.js` 抽上句选最佳下句答语。
4. **Part 4 · Reading Comprehension 分级短文阅读（30 分，1 篇短文含 3 小题 × 10 分）**：异步加载对应等级的 `english-readers/level{1,2,3}.js`。

### 3.4 入口挂载（无缝融入现有学科结构）
- `frontend/src/components/ChineseModule.vue`：在 7 步学习条末尾新增 **`8 卷`（语文模拟卷）**，渲染 `<SubjectPaperHall subject="chinese" />`。
- `frontend/src/components/EnglishModule.vue`：在顶部模式条末尾新增 **「📝 英语模拟卷」**，渲染 `<SubjectPaperHall subject="english" />`。
- `SubjectPaperRunner.vue` 必须遵循全局停音规范（切换题目、交卷、`onDeactivated`、`onBeforeUnmount` 均调用 `stopSpeaking()`），平板横屏采用左题干/短文 + 右答题卡分栏。

---

## 4. 百分制红笔批改报告与 A4 打印联动

1. **红笔批改报告**：交卷后立即展示总分（如 `95 / 100`）、各大题得分条、星级奖励（`>= 95` 分盖 `💯 满分/卓越印章` + `+8⭐`）、一键 **“📥 将全部错题收入错题怪兽”** 按钮。
2. **A4 一键打印联动（`PrintWorksheetModal.vue`）**：
   - 在 `PrintWorksheetModal.vue` 中新增接受外部传入 `customPaper` Prop 的能力：任意数学/语文/英语标准套卷点“🖨️ 打印 A4 卷”，直接按标准小学试卷版式（页眉姓名/班级/得分栏 + 一二三大题编号 + 选配末页参考答案）渲染并调用 `window.print()`。

---

## 5. 验收与质量门禁

1. **三科组卷压力测试**（接入 `frontend/scripts/qa-check-all.mjs`）：
   - 遍历 `g1_s1 ~ g6_s2` 全部 12 学期，分别调用数学、语文、英语组卷函数各生成 1 套期中卷与 1 套期末卷，断言：
     - 每套卷满分严格等于 `100` 分、无空题干、无重复选项、答案索引合法。
     - 同一 `paperId + 'std'` 连续生成两次题目顺序完全一致；更换 `attemptSeed` 后题目内容发生变化。
2. **存档与平板验收**：
   - `store.profile.paperHistory` 旧存档缺失时自动初始化 `{}` 不报错。
   - 768px / 1024px / 1280px 平板视口下三科试卷大厅、答题器、批改报告零横向溢出，所有操作按钮 `>= 44px`。

---

## 6. 实施状态回填（2026-12-25）

- **代码提交**：`1bc85fc`（`1bc85fcdd62bb18c355642356407be842cfbabe9`，已推送 `origin/main`）
- **线上部署**：`https://xbkp.21weixiao.com/`，镜像 `sha256:5d449954841aa006e8dbed7b1c3c0d698c5518b05a13d04025921c4910bc3182`（回滚镜像 `sha256:8a3ea78c23d5c04899791f52c28fb1e87bd05cbe9093d3d6feeb73da75e0b3ca`），健康检查 `revision: 5`

| 任务项 | 状态 | 产物与验证结果 |
| :--- | :--- | :--- |
| 数学 16+ 套阶梯套卷库、确定性种子、C 卷思维压轴与错题重考 | 已完成 | `frontend/src/utils/papers/mathPaperCatalog.js` + `MathPaperModule.vue`；12 学期 × 16+ 套（实测一上 17 套内置 + 1 套远程真题）；QA `9/9` 满分 100、同种子一致、换种子变化 |
| 历史最高分、星级与满分印章持久化 | 已完成 | `frontend/src/utils/papers/paperHistory.js` + `frontend/src/store/state.js`（`paperHistory: {}`）；旧存档缺字段安全返回 0 分不报错 |
| 语文 100 分四维互动试卷引擎 | 已完成 | `frontend/src/utils/papers/chinesePaperGen.js`（复用 `CONFUSE_DRILLS` / `CHINESE_FUN_BANK` / `poems` / `chinese-reading`）；`ChineseModule.vue` 新增 `8 卷` |
| 英语 100 分四维互动试卷引擎 | 已完成 | `frontend/src/utils/papers/englishPaperGen.js`（复用 `englishBank` / `phonicsBank` / `DIALOG_PAIRS` / `english-readers` / `vocabSrs`）；`EnglishModule.vue` 新增 `📝 英语模拟卷` |
| 通用试卷大厅、答题器、红笔批改报告与停音 | 已完成 | `SubjectPaperHall.vue`、`SubjectPaperRunner.vue`（含阅读双栏、语音重播、全错题一键收入、`stopSpeaking()`） |
| A4 一键打印联动 | 已完成 | `PrintWorksheetModal.vue` 新增 `customPaper` Prop（页眉得分栏、分大题排版、末页参考答案开关）；Playwright 截图目视通过 |
| 72 套三科压测 QA 门禁 | 已完成 | 按仓库约定接入根目录 `scripts/qa-check-all.mjs` 门禁 `9/9` 通过（整体 `8/9`，仅无关遗留 `2/7` 缺 `lion_stage_5.png`） |
| 真实扬声器人工听测 & 物理打印机出纸 | 未完成 | 代码与浏览器打印预览已验，未连接物理扬声器与打印机人工实测 |

### 仓库差异处理记录（按推荐模式）
1. 文档路径 `frontend/scripts/qa-check-all.mjs` → 实际挂载于根目录 `scripts/qa-check-all.mjs` 门禁 `9/9`。
2. `pinyinCatalog.js` 实际导出 `CONFUSE_DRILLS`、`englishDialogBank.js` 实际导出 `DIALOG_PAIRS`，已按真实导出对齐。
3. `mathBrainGen.js` 压轴题采用同步 `Math.random` 种子包装保证确定性且不改动原文件；剔除依赖网格视觉的 `magic_square`。

