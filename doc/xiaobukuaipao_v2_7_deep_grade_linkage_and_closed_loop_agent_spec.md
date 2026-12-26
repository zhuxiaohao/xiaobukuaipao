# 小步成长乐园 V2.7 学年学期深层联动收口与学习闭环升级 Agent 开发文档

> **审计基准**：`zhuxiaohao/xiaobukuaipao` @ `commit 54e3d0cd4350f06100acc3090d67152a68c850eb`  
> **前序验证**：V2.6 已落地，全站 7 处前端内容馆学年联动、`seed.mjs` 12 学期初始化与 `qa` 紧凑按钮清零（`剩余未扩展: 0 处`）均已达成。  
> **本轮核心**：向更底层的 **算法层、任务层、印刷层、错题层、诊断层** 推进学年学期全链路联动（T1–T5），并规划下一阶段最具价值的 **3 个产品闭环升级方向**（T6–T8：薄弱点一键靶向组卷、无人值守语音听写节拍器、家长周报一键导出）。

---

## 一、全站深层审计发现与开发蓝图

| 优先级 | 任务编号 | 所属维度 | 问题位置 / 演进目标 |
| :--- | :--- | :--- | :--- |
| **P0** | **T1** | 学年联动 · 每日任务池 | `frontend/src/utils/game.js:183-218`（`DAILY_QUEST_POOL`）18 个任务完全不按年级过滤，六年级会被抽到「拼音易混音答对 3 题」。改为按 `minGrade / maxGrade` 分龄抽取。 |
| **P0** | **T2** | 学年联动 · 每日一练题库 | `frontend/src/utils/daily.js:34-110` 离线兜底「每日一练」数学最高只到三年级加减乘除，语文永远只有「看拼音选字」。按 1–3 / 4 / 5–6 年级升级小数、分数、方程、百分数与园地/古诗接龙。 |
| **P1** | **T3** | 学年联动 · 错题怪兽库 | `frontend/src/components/VaultModule.vue:69, 413` 错题列表平铺全部历史学期且无学科/学期筛选。写入错题自动标记 `termId`，新增「当前学期 / 全部」+「学科」双筛选条。 |
| **P1** | **T4** | 学年联动 · 印刷工坊 | `frontend/src/components/PrintWorksheetModal.vue:423, 529` 切换学期缺少 `selectedUnitIdx` 越界重置；且未接入 3–6 年级高频刚需的 **语文园地背诵纸、PEP 核心句型默写纸、二类识字检测纸**。 |
| **P1** | **T5** | 学年联动 · 家长诊断引擎 | `frontend/src/utils/learningDiagnosis.js` 诊断权重未区分低/高段（高年级旧拼音错题仍占高权重）。按 `parseGradeNum(gradeTerm)` 动态调整各模块诊断权重。 |
| **P2** | **T6** | 下一阶段 · 诊断到组卷闭环 | 打通 `ParentDiagnosisOverview` 薄弱点 → 一键预填 `CustomPaperBuilderModal` 生成「本周薄弱点靶向巩固卷」（支持在线作答或 A4 打印）。 |
| **P2** | **T7** | 下一阶段 · 独立听写节拍器 | 为 `ChineseDictation.vue` 与英语默写新增「纸笔听写自动播报模式」（可设 4s/6s/10s 间隔、每词读 2 遍、自动推进 + 末尾一键自批勾选错词入本），彻底解放家长双手。 |
| **P2** | **T8** | 下一阶段 · 家长周报导出 | 在家长端新增「本周成长周报卡片」，支持一键导出 PNG 长图或 A4 打印（含打卡天数、三科正确率、套卷趋势、萌宠等级与下周建议）。 |

## 实施状态回填（2026-12-26 · Commit `60b2789`）

| 任务 | 状态 | 核心改动与验证结果 | 备注 / 遗留 |
| :--- | :--- | :--- | :--- |
| **T1（P0）每日任务池按年级分龄抽取** | **已完成（`60b2789`）** | `frontend/src/utils/game.js` 导入 `parseGradeNum`，为 `pinyin_3`（1–2）、`brain_2`（2–6）、`dialog_1`（3–6）补充 `minGrade`/`maxGrade`，`getDailyQuests` 按年级过滤抽取。验证：单测遍历 30 天断言 `g6_s2` 永不出现 `pinyin_3`、`g1_s1` 永不出现 `dialog_1`。 | — |
| **T2（P0）离线兜底每日一练分层出题** | **已完成（`60b2789`）** | `frontend/src/utils/daily.js`：数学 4 年级混入小数加减/凑整巧算/含括号混合运算，5–6 年级混入小数乘除/分数加减/简易方程/百分数折扣；语文 3–6 年级优先抽古诗接龙 + 语文园地日积月累；全程严格使用 `rnd` 确定性随机。验证：单测验证 `g6_s2` 同日确定性一致、无 `NaN`、含古诗接龙与语文园地。 | — |
| **T3（P1）错题怪兽库学期打标与双筛选** | **已完成（`60b2789`）** | `frontend/src/store/learning.js` 的 `addWrongQuestion` 自动写入 `termId`；`VaultModule.vue` 增加「本学期 / 全部学期」+「全科 / 数学 / 语文 / 英语」双筛选条、卡片学期学科徽章、本学期为空自动回退历史并提示。验证：`build:all` 与 `qa 10/10` 通过。 | 未在真实浏览器中逐项手测筛选交互。 |
| **T4（P1）印刷工坊越界重置与新纸型** | **已完成（`60b2789`）** | `PrintWorksheetModal.vue` 新增 `watch(activeTerm)` 重置 `selectedUnitIdx`；`hanzi` 纸型增加「写字表 / 识字表（二类认读字）」切换；新增 `garden_poem`（语文园地与古诗背诵检测纸）和 `key_sentences`（PEP 核心句型抄写/默写纸，中高段置顶）。验证：`build:all` 与 `check:bundle` 通过。 | 未在真实打印机/PDF 预览中校验 A4 分页效果。 |
| **T5（P1）家长诊断引擎按年级动态加权** | **已完成（`60b2789`）** | `frontend/src/utils/learningDiagnosis.js`：高年级（`>=3`）对 `pinyin_confuse` 降权 `0.4` 并标注「低段历史薄弱」；为 `paperHistory` `<85` 分试卷、未开启阅读、数学思维薄弱提供 `+15` 提权；跨学期记录降权并标注学期名。验证：单测验证 `g6_s2` 权重排序完全符合预期。 | — |
| **T6（P2）诊断 → 靶向巩固卷一键闭环** | **未完成（按需延后）** | — | 文档第 8 节明确列为「第二批（按需推进）」，待确认后单独开启。 |
| **T7（P2）纸笔听写无人值守语音节拍器** | **未完成（按需延后）** | — | 文档第 8 节明确列为「第二批（按需推进）」，建议下一轮优先开发。 |
| **T8（P2）家长周报一键导出长图/打印** | **未完成（按需延后）** | — | 文档第 8 节明确列为「第二批（按需推进）」，待确认后单独开启。 |

### 发布与线上核验摘要
- **代码提交**：`60b2789`（已推送 `origin/main`，7 个文件，`+583 / -53`）
- **验证结果**：`check:data`（12 学期 + 627/627 音频）、`npm run test` **62/62**、`npm run qa` **10/10**（`剩余未扩展: 0 处`）、`build:all`（`precache 153 entries`）、`check:bundle`（主入口 `index-BKxnIAyX.js raw=89.44 kB / gzip=27.63 kB`）全绿。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` → `120.27.157.65` 容器 `xiaobu-backend` 已重建启动
- **线上镜像**：`sha256:16c93b9981456670dfb370260b269ee5155bc6fa40d347cef005944fa1749db2`
- **健康检查**：`{"ok":true,"service":"xiaobu-admin","revision":6,"time":"2026-12-26T00:37:15.534Z"}`
- **公网入口**：`assets/index-COoWSc1I.js`（`200`）、`assets/index-GZKFq7XV.css`（`200`），16 个抽检音频均为 `200`
- **未验证项**：未在真实浏览器/打印机中逐页手测错题筛选与新 A4 纸型分页效果。

---

## 二、T1（P0）：每日动态任务池 `DAILY_QUEST_POOL` 按年级分龄抽取

### 2.1 问题定位
- `frontend/src/utils/game.js:183-218`：
  - `DAILY_QUEST_POOL` 分为 3 个槽位共 18 条任务，包含 `pinyin_3`（L199：「拼音易混音答对 3 题」）、`math_brain_3`、`dialog_3` 等；
  - `getDailyQuests(profile, dateStr)`（L217）直接按日期随机抽取，**完全未读取 `profile.gradeTerm`**，导致五六年级学生频繁刷到一年级拼音任务，一年级学生刷到高阶奥数或英语情景对话任务。

### 2.2 改造方案（`frontend/src/utils/game.js`）
1. 导入 `parseGradeNum` from `../../../shared/grade-stage.mjs`。
2. 为 `DAILY_QUEST_POOL` 中具有明显学段倾向的任务补充可选范围字段 `minGrade` / `maxGrade`（缺省为 `1..6` 全学段通用）：
   - `pinyin_3`（拼音易混音）：`minGrade: 1, maxGrade: 2`
   - `phonics_*`（自然拼读）：`minGrade: 1, maxGrade: 4`
   - `math_brain_*`（数学思维拓展）：`minGrade: 2, maxGrade: 6`
   - `dialog_*`（英语核心句型/对话）：`minGrade: 3, maxGrade: 6`
   - `reading_*`（语文/英语阅读）：全学段通用（已有对应分级内容）
3. 修改 `getDailyQuests(profile = {}, dateStr = gameDateStr())`：
   ```js
   const grade = parseGradeNum(profile?.gradeTerm || 'g1_s1')
   const picks = DAILY_QUEST_POOL.map((slot) => {
     const eligible = slot.filter((q) => grade >= (q.minGrade || 1) && grade <= (q.maxGrade || 6))
     const pool = eligible.length ? eligible : slot
     return pool[Math.floor(rnd() * pool.length)]
   })
   ```
4. **验收标准**：在 `scripts/test_frontend_logic.mjs` 遍历连续 30 天日期，断言 `gradeTerm: 'g6_s2'` 时 `getDailyQuests` 永不返回 `pinyin_3`，且始终返回 3 个有效任务。

---

## 三、T2（P0）：离线兜底「每日一练」按 1–6 年级分层出题

### 3.1 问题定位
- `frontend/src/utils/daily.js:34-72`（`genMathQuestion`）：即使 `termId` 是 `g5_s1` 或 `g6_s2`，数学每日一练仍只会生成 `1000 以内整数加减` 或 `表内乘除`，与高年级课纲严重脱节。
- `frontend/src/utils/daily.js:74-110`（`genChineseQuestions`）：语文每日一练仅从古诗和听写词里出「看拼音选字」，未利用二下～六下已补齐的 `garden`（语文园地日积月累）与古诗上下句接龙。

### 3.2 改造方案（`frontend/src/utils/daily.js`）
1. **`genMathQuestion(termId, rnd, capabilities)` 按年级升级**：
   - `grade <= 3`：保留现有 20/100/1000 加减与表内乘除逻辑；
   - `grade === 4`：随机混入 3 类四年级核心计算：
     - 两位小数加减（如 `3.45 + 1.28 = ?`）
     - 乘法分配律/凑整巧算（如 `25 × 12 = ?`、`125 × 8 = ?`）
     - 含括号四则混合运算（如 `(36 + 24) ÷ 5 = ?`）
   - `grade >= 5`：随机混入 4 类五六年级核心计算：
     - 小数乘除（如 `2.5 × 0.4 = ?`、`7.2 ÷ 0.8 = ?`）
     - 同分母/简单异分母分数加减（如 `1/2 + 1/4 = ?`，选项为规范分数字符串 `3/4`）
     - 一元一次简易方程求 $x$（如 `3x + 5 = 20，x = ?`）
     - 百分数与折扣（如 `原价 200 元打八折是多少元？`）
2. **`genChineseQuestions(cur, rnd, count, termId)` 按年级升级**：
   - `grade <= 2`：保持「看拼音选字」为主；
   - `grade >= 3`：优先抽取 1 道 **古诗上下句接龙**（从 `cur.poems` 取一句挖空下句）+ 1 道 **语文园地日积月累/成语理解**（从 `cur.chineseUnits[].garden` 抽取，若为空自动回退听写词看拼音选词）+ 1 道 **本册看拼音选词**。
3. **每日一练确定性保障**：所有新题型必须严格使用传入的 `rnd`（`mulberry32` 确定性伪随机），禁止使用 `Math.random()`，确保同一天同一学段生成的每日一练完全一致。

---

## 四、T3（P1）：错题怪兽库 `VaultModule.vue` 学期标记与双筛选

### 4.1 问题定位
- `frontend/src/components/VaultModule.vue:69, 413` 直接渲染全量 `store.profile.wrongQuestions`，孩子升年级后，一年级旧错题与六年级新错题混杂在一起，家长和孩子难以聚焦本学期错题。

### 4.2 改造方案
1. **错题写入自动打标（`frontend/src/store/learning.js`）**：
   - 在新增错题记录（`recordWrongQuestion` / `addWrongQuestion`）时自动写入 `termId: p.gradeTerm || 'g1_s1'`（旧存档中无 `termId` 的历史错题无需强制迁移，前端视为「历史学期」兼容展示）。
2. **`VaultModule.vue` 增加轻量双筛选条**：
   - **学期筛选**：`本学期（{{ currentTermShort }}）` / `全部学期`（若本学期暂无错题但历史有错题，自动回退显示 `全部学期` 并给出提示，避免空态误导）。
   - **学科筛选**：`全科` / `数学` / `语文` / `英语`（带各科待消灭数量徽章）。
   - 每张错题怪兽卡片右上角显示小标签（如 `六下 · 数学` 或 `历史 · 数学`）。
   - 切年级（`watch(activeTerm)`）时自动刷新筛选结果。

---

## 五、T4（P1）：印刷工坊 `PrintWorksheetModal.vue` 学年联动与中高段新纸型

### 5.1 问题定位
1. `PrintWorksheetModal.vue:423`：`selectedUnitIdx` 写死 `ref(0)`，当用户切换 `activeTerm` 后，若新学期的 `chineseUnits.length` 小于旧索引，单元下拉框与预览区会空白。
2. 当前印刷纸型未利用二下～六下补齐的 **二类识字表（`recognizeChars`）**、**语文园地（`garden`）** 与 **PEP 核心句型（`keySentences`）**。

### 5.2 改造方案（`frontend/src/components/PrintWorksheetModal.vue`）
1. **学期切换越界保护**：
   - 新增 `watch(activeTerm, () => { selectedUnitIdx.value = 0; refreshSeed() })`。
2. **扩充 2 种中高段高实用 A4 打印纸型**（低段也可按需切换，中高段默认置顶）：
   - **📜 语文园地 & 古诗背诵检测纸**（`kind === 'garden_poem'`）：
     - 从当前学期 `chineseUnits[].garden` 与 `poems` 中抽取本学期日积月累/古诗名句，生成「前半句提示 + 下划线默写空」的 A4 纸面检测卷，附可折叠/底部倒置参考答案。
   - **💬 PEP 核心句型抄写/默写纸**（`kind === 'key_sentences'`，当本学期 `englishUnits[].keySentences` 非空时自动显示）：
     - 支持「英文四线三格抄写」与「看中文默写英文核心句型」两种模式，直接服务 3–6 年级英语单元考前复习。
3. **识字表联动**：
   - 在 `kind === 'hanzi'`（田字格描红）中增加单选切换：`写字表（会写字）` / `识字表（二类认读字）`，让家长也能打印二类字认读注音纸。

---

## 六、T5（P1）：家长学情诊断 `learningDiagnosis.js` 按年级加权

### 6.1 问题定位
- `frontend/src/utils/learningDiagnosis.js` 扫描历史错题与各模块掌握度时未按当前年级调整权重：升入五六年级后，若旧存档残留一年级拼音/钟表记录，仍可能在薄弱点排行榜排在前面。

### 6.2 改造方案（`frontend/src/utils/learningDiagnosis.js`）
1. 导入 `parseGradeNum` from `../../../shared/grade-stage.mjs`，计算 `const grade = parseGradeNum(p.gradeTerm || 'g1_s1')`。
2. **低段专属项高年级降权**：
   - 当 `grade >= 3` 时，拼音易混音（`pinyin_confuse`）与钟表/人民币薄弱项的基础分 `score` 乘以 `0.4` 并标注 `低段历史薄弱`，不再抢占前三名「本周最需巩固」位次；
   - 当 `grade >= 3` 时，为 **三科百分制套卷（`paperHistory` 中 `< 85` 分试卷）**、**阅读理解未通关**、**数学思维拓展薄弱题型** 提供 `+15` 优先级加权。
3. **当前学期优先**：统计 `mathPaperMastery` 与 `paperHistory` 时，优先聚焦 `modeKey.startsWith(currentTerm)` 的本学期记录，跨学期旧记录单独标明学期名。

---

## 七、下一阶段产品演进建议（P2 高价值闭环扩展包 T6–T8）

当 T1–T5 完成后，整个「小步成长乐园」的 12 学期教材、互动玩法、三科套卷、音频、离线与跨端同步已达到非常完整的水准。下一阶段最值得投入的 **3 个“杀手级”家长/儿童高频功能** 如下（可按需逐个开启）：

### T6：诊断 → 靶向巩固卷一键闭环（高提分价值）
- **痛点**：家长看完「学情诊断」知道孩子“分数计算和第三单元生字弱”，但还要手动去组卷器一个个勾选。
- **方案**：
  - 在 `ParentDiagnosisOverview.vue` 每条薄弱诊断卡片增加一个 `min-h-[44px]` 按钮「📝 一键生成靶向巩固卷」；
  - 点击后直接携带 `{ subject, weakUnits, weakTags, wrongQuestions }` 打开 `CustomPaperBuilderModal.vue` 并自动预勾选对应薄弱单元与错题变式，1 秒产出专属 100 分巩固卷（支持在线答题或直接 A4 打印）。

### T7：纸笔听写「无人值守语音节拍器」（家长最高频刚需）
- **痛点**：平时听写生字词或默写英语单词，必须家长坐在旁边一句句念、等孩子写完再念下一个。
- **方案**：
  - 在 `ChineseDictation.vue` 与英语单词模块新增「✍️ 纸笔自动听写模式」：
    - 可配置参数：词数（10 / 15 / 20 词）、每词朗读次数（2 遍 / 3 遍）、书写等待间隔（4 秒 / 6 秒 / 10 秒）；
    - 自动播放自托管 MP3（带倒计时进度环 + 「暂停 / 重读当前词 / 下一个」大按钮）；
    - 全部播完后展开「核对答案清单」，孩子或家长只需轻点写错的词，一键收入 `wrongDictationWords` / 生词本并奖励星星。

### T8：家长周报一键生成长图 / 打印报告（成就感与分享闭环）
- **方案**：
  - 在 `ParentDashboard` 新增「📊 生成本周成长周报」按钮；
  - 复用 `buildLearningDiagnosis()` 数据渲染一张高颜值竖版周报卡片（包含：本周打卡天数、三科做题量与正确率对比上周、本周最高分套卷、萌宠当前形态与阶段立绘、下周 3 条具体辅导建议）；
  - 通过浏览器原生 `@media print`（一键保存 PDF/打印）或轻量 `<canvas>` 绘制导出 PNG（无需引入重型 `html2canvas`，保持主包体积极简）。

---

## 八、分阶段执行建议与最终回归命令

1. **第一批（必做 P0+P1，彻底完成全站学年联动收口）**：按序执行 **T1 → T2 → T3 → T4 → T5**。
2. **第二批（按需推进 P2 产品闭环）**：推荐优先顺序 **T7（纸笔自动听写节拍器）→ T6（诊断一键靶向组卷）→ T8（家长周报导出）**。

最终全量回归命令（要求全部退出码为 `0`）：

```bash
npm run check:data
npm run test
npm run qa
npm run build:all
npm run check:bundle
```
