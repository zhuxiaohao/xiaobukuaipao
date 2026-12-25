# 小步成长乐园（xiaobukuaipao）英语 5 大子模块充实与 Bug 修复 Agent 开发文档

## 1. 文档元信息与执行目标

| 项目 | 说明 |
| :--- | :--- |
| 目标仓库 | `zhuxiaohao/xiaobukuaipao`（小步成长乐园 V2.0.0） |
| 基线版本 | `commit 24213999611f3e4222e5eb06b8416696146c6004` |
| 核心目标 | 1) 修复「词义连连看」`ReferenceError` 崩溃与全词库 55 处高版本乱码 Emoji（含 `🟰` 方框）；2) 打通 635 词图卡库、生词本与今日待复习词至「听音选图 / 词义连连看 / 字母拼词」；3) 升级「自然拼读」智能默认阶段与 2 个互动小测；4) 扩充「日常句型」对话配对至 84+ 题并新增「连词成句」玩法 |
| 适用对象 | 自主编程 Agent（按 T1 → T6 顺序执行） |

---

## 2. 现状问题与精确代码定位

1. **P0 崩溃 Bug（`frontend/src/components/EnglishModule.vue:567`）**：
   - `pickMatchRight(item)` 的答错分支写了 `recordVocabReview(q.word, false)`，但该函数作用域中变量名为 `target`（第 544 行），无 `q` 变量，答错时直接抛 `ReferenceError: q is not defined`，导致后续反馈更新和 650ms 抖动清除逻辑全部中断。
2. **P0 视觉 Bug（全词库 55 处高版本 Emoji 渲染为方框 `▯`）**：
   - `g1_s1` 中 `is`、`are` 使用 Unicode 14.0 的 `🟰`（`U+1F7F0`），全词库（`curriculum.json`、`terms/*.js`、`englishBank/*.js`、`phonicsBank.js`）另有 53 处 Unicode 12–16 Emoji（如 `🩷`、`🩶`、`🪑`、`🪟`、`🪵`、`🪭`、`🫘`、`🫣`、`🪴`、`🪖`、`🫷`、`🩹`、`🫵`、`🪆`、`🩳`、`🩴`、`🪥`、`🪞`、`🫁`、`🩸`、`🪶`、`🪢`、`🪁`），在 Windows 10 / 旧版 Android 平板字体下大量显示为方框。
3. **3 个核心单词游戏词池过小且割裂**：
   - `EnglishModule.vue:347-349` 的 `englishPool` 仅读取当前学期 `curriculum.englishUnits`（一上仅 57 词、单单元 6–10 词），完全未复用已建好的 635 词 `ENGLISH_VOCAB_BANK`、`vocabMastery` 生词本和今日待复习词。
   - 单元选择器仅渲染在 `listen`（L56–70）内部，`match` 与 `spell` 无任何词源/单元切换入口。
   - `listen` 未过滤 `is / are / do / a / it` 等抽象功能词，且未校验 4 个选项 Emoji 互不重复（如 `a` 与 `one` 同用 `1️⃣`、`hello` 与 `face` 同用 `😊`）。
4. **自然拼读空态与玩法单一**：
   - `EnglishModule.vue:435` 默认 `phonicsStage = ref('term')`，而 `g2_s2` ~ `g6_s2` 本学期 `phonics` 为空数组，切到「拼读卡片」直接显示空页；且缺少听音选字母组合、押韵词分类等检验玩法。
5. **日常句型互动薄弱**：
   - `englishDialogBank.js` 虽有 12 场景 144 句，但 `DIALOG_PAIRS` 情景对话全库仅 **15 组**；`EnglishDialogModule.vue` 只有列表点读，缺少把 144 句转化为互动练习的玩法。

---

## 3. 任务拆解总览（T1 – T6）

| 编号 | 任务模块 | 核心产出文件 | 验收标准 | 执行状态 |
| :--- | :--- | :--- | :--- | :--- |
| T1 | 修复连连看崩溃 + 全词库 Emoji 兼容性清洗与门禁 | `EnglishModule.vue`、`curriculum.json`、`terms/*.js`、`englishBank/*.js`、`phonicsBank.js`、`scripts/check_vocab_bank.mjs` | 零 `ReferenceError`，全库零 `U+1F7F0` 及 `>= U+1FA70` 高版本 Emoji | ✅ 已完成 |
| T2 | 统一英语游戏词池工具（接入 635 词 / 生词本 / 复习词） | `frontend/src/utils/englishGamePool.js` | 支持 4 大词源、过滤抽象虚词、保证 4 选项 Emoji 与中文互不重复 | ✅ 已完成 |
| T3 | 听音选图 / 词义连连看 / 字母拼词 玩法升级 | `frontend/src/components/EnglishModule.vue` | 顶部共享词源选择器；连连看 4/6/8 对+听音模式；拼词首字母提示+填空/全拼双模式 | ✅ 已完成 |
| T4 | 自然拼读智能默认阶段 + 2 个拼读小游戏 | `frontend/src/components/EnglishModule.vue`、`frontend/src/components/PhonicsQuiz.vue` | 高年级自动落入对应拼读阶段零空页；新增「听音选字母组合」与「押韵词家族」 | ✅ 已完成 |
| T5 | 日常句型扩容 84+ 对话 +「连词成句」+ 角色扮演 | `frontend/src/data/englishDialogBank.js`、`frontend/src/components/EnglishDialogModule.vue` | 12 场景 × >= 7 组对话（>= 84 组）；144 句全部支持「连词成句」闯关 | ✅ 已完成 |
| T6 | 单元测试与全链路验证 | `scripts/test_frontend_logic.mjs` | `npm run check:data`、`npm run check:vocab`、`npm run test`、`npm run build` 全绿 | ✅ 已完成 |

---

## 4. T1｜P0 Bug 修复与全词库安全 Emoji 规范

### 4.1 修复 `EnglishModule.vue:567` 崩溃
将 `pickMatchRight` 第 567 行：
```js
recordVocabReview(q.word, false)
```
改为：
```js
recordVocabReview(target.word, false)
```
并同步检查配对成功分支（L545–551），补上 `recordVocabReview(target.word, true)`，确保连连看答对也能推动 SRS 升阶。

### 4.2 全词库 Emoji 兼容性清洗（兼容 Unicode <= 11.0）
编写一次性校验/替换清单，将所有 `cp === 0x1F7F0` 或 `cp >= 0x1FA70` 的高风险 Emoji 替换为全平台（Windows 10 / iOS / Android / Linux）100% 兼容的经典 Emoji：

| 原高版本 Emoji | 替换安全 Emoji | 适用词例 |
| :---: | :---: | :--- |
| `🟰` (`U+1F7F0`) | `✨` / `💬` | `is`, `are`（同时在听音选图自动过滤或带中文标牌） |
| `🩷` / `🩶` | `🌸` / `🌫️` | `pink`, `gray` |
| `🪑` | `🛋️` / `📚` | `chair`, `desk`, `table` |
| `🪟` / `🪵` / `🪞` | `🏠` / `🌲` / `🔍` | `window`, `floor`, `mirror` |
| `🪭` / `🪴` / `🫘` | `💨` / `🌱` / `🥗` | `fan`, `plant`, `bean`, `green beans` |
| `🩳` / `🩴` / `🪖` | `👖` / `👟` / `⛑️` | `shorts`, `slippers`, `helmet` |
| `🪥` / `🩹` / `🩸` / `🫁` | `😁` / `🏥` / `💧` / `💓` | `toothbrush`, `hurt`, `blood`, `chest` |
| `🫣` / `🫵` / `🫷` | `😳` / `👉` / `✋` | `shy`, `your`, `pull` |
| `🪆` / `🪁` / `🪢` / `🪶` | `🧸` / `🎏` / `🏃` / `🍃` | `doll`, `kite`, `skip rope`, `thin` |

在 `scripts/check_vocab_bank.mjs` 和 `scripts/check_data.mjs` 中新增强制门禁：凡英语词条 `emoji` 包含 `cp === 0x1F7F0 || cp >= 0x1FA70` 直接报 FAIL。

---

## 5. T2｜统一英语游戏词池模块（`frontend/src/utils/englishGamePool.js`）

新建纯函数模块 `frontend/src/utils/englishGamePool.js`，供「听音选图」「词义连连看」「字母拼词」共用：

```js
export const ABSTRACT_FUNCTION_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'be', 'do', 'does', 'did',
  'it', 'this', 'that', 'these', 'those', 'what', 'how', 'who', 'where',
  'when', 'why', 'there', 'here', 'my', 'your', 'his', 'her', 'our', 'their',
])
```

导出 3 个核心函数：
1. `buildGameWordPool({ source, unitId, catId, level, termUnits, vocabBank, masteryMap, todayStr, mode })`：
   - `source === 'term'`：取当前学期全部或指定 `unitId` 的 `englishUnits`（自动用 `vocabBank` 补全音标与例句）。
   - `source === 'bank'`：取 `vocabBank`（635 词），支持按 `catId`（20 主题）与 `level`（L1/L2/L3）过滤。
   - `source === 'bookmarked'`：从聚合全词中筛选 `masteryMap[key]?.bookmarked === true`。
   - `source === 'due'`：从聚合全词中筛选 `isVocabDue(masteryMap[key], todayStr)`。
   - 若 `mode === 'spell'`，自动过滤仅保留 `/^[a-zA-Z]{2,12}$/` 的单词，支持 `lenFilter: 'all' | 'short' (2-5) | 'long' (6-12)`。
   - 若 `mode === 'listen'`，优先过滤 `ABSTRACT_FUNCTION_WORDS`（仅当过滤后词数 `< 4` 时回退全池，并对抽象词打标 `showCnOnOption: true`）。
2. `pickListenQuestion(pool, fallbackPool, recentWords = [])`：
   - 优先避开最近 5 题已考过的词（防止连续刷到同一个词）。
   - 抽取 3 个干扰项时，严格保证 4 个选项的 `word.toLowerCase()`、`emoji` 与 `cn` **三者均互不重复**。
3. `pickMatchPairs(pool, count = 4)`：
   - 抽取 `count`（4 / 6 / 8）组 `word` 与 `cn` 均互不重复的词对。

---

## 6. T3｜听音选图 / 词义连连看 / 字母拼词 玩法升级

修改 `frontend/src/components/EnglishModule.vue`：

1. **顶部共享词源条**（在 `listen` / `match` / `spell` 三个子 Tab 顶部统一渲染）：
   - 一级词源胶囊：`📖 本学期教材` / `📚 635 词主题库` / `⭐ 生词本 (N)` / `⏰ 今日复习 (N)`。
   - 二级细化筛选：
     - 选中「本学期教材」时：显示原有的 `全部 / Starter / Unit 1 ...` 胶囊。
     - 选中「635 词主题库」时：显示 `L1 / L2 / L3` 难度 + 20 主题下拉/胶囊。
   - 切换词源或筛选条件时自动刷新当前子游戏的题目，并动态加载 `loadEnglishVocabBank()`。
2. **🎧 听音选图增强**：
   - 选项按钮在大 Emoji 下方新增极简开关控制（或对抽象词强制显示）中文小标签；顶部加「连续答对连击数 `🔥 ×N`」与「已练题数」。
   - 补上键盘快捷键 1/2/3/4 选图与 Space 重播发音，方便 PC 端练习。
3. **🎯 词义连连看升级**：
   - 增加难度切换：`4 对（轻松）` / `6 对（标准）` / `8 对（挑战）`。
   - 增加模式切换：`看词连义` / `🎧 听音连义`（听音模式下左侧卡片显示 `🔊 词 1` ~ `🔊 词 N`，点击即播音，消除后亮出英文原词，极大提升听力辨词训练效果）。
   - 增加单局用时计时器（秒）与连击奖励文案。
4. **✏️ 字母拼词升级**：
   - 增加模式切换：`🌱 缺字母填空`（自动预填 50% 字母，仅挖空 1–3 个字母，适合 1–2 年级） vs `🔥 全字母拼写`（完整乱序字母池，适合 3–6 年级）。
   - 增加「💡 提示一个字母」按钮（自动填入当前第一个空位的正确字母，每词最多用 2 次；用提示不扣星或降为 +1⭐）。
   - 支持物理键盘直接敲击 `a–z` 与 `Backspace` 拼词。

---

## 7. T4｜自然拼读智能默认与 2 个拼读小游戏

1. **智能默认阶段（消除高年级空白页）**：
   - 在 `EnglishModule.vue` 中监听 `curriculum` 与当前年级 `grade`：若 `curriculum.value.phonics` 为空，自动调用 `selectPhonicsStage(grade <= 2 ? 'abc' : grade <= 4 ? 'magic_e' : 'blends')`，不再停留在空的 `'term'`。
2. **新建 `frontend/src/components/PhonicsQuiz.vue`**，在「🔤 自然拼读」顶部视角切换中增加第 3 个入口 **`🎮 拼读闯关`**：
   - **模式 A：🎧 听音选字母组合**（从 `PHONICS_BANK` 的 `blends` 与 `magic_e` 抽题，展示单词缺口如 `__ip` + 🚢 + 音频 *ship*，4 选 1 选出 `sh / ch / th / wh`）。
   - **模式 B：🧩 押韵词家族分类**（从 `cvc` 中选出 2 个押韵家族如 `-at` 与 `-ig`，连续给出 6 个词卡 `cat / pig / hat / big / mat / dig`，孩子点选归入正确家族，全对 +3⭐）。

---

## 8. T5｜日常句型扩容至 84+ 对话 +「连词成句」玩法

### 8.1 扩充 `frontend/src/data/englishDialogBank.js`
- 保留 12 大场景与 144 条 `DIALOG_SENTENCES`，将 `DIALOG_PAIRS` 从总计 15 组扩充至 **12 场景 × 7 组 = 84 组情景问答对话**，覆盖打招呼、自我介绍、课堂指令、餐饮点单、颜色数字、家人、天气季节、问路、购物询价、假期计划、运动爱好、情绪看病。

### 8.2 升级 `frontend/src/components/EnglishDialogModule.vue`
在顶部增加 3 模式切换标签：
1. **`📖 情景跟读`**（保留原有句型列表 + 情景对话，并在每条对话 B 角右侧增加独立的 `🎙️ 扮演 B 角跟读` 快捷录音按钮，点击先自动播 A 句再提示孩子读 B 句）。
2. **`🧩 连词成句`（零新增数据，144 句全变闯关题！）**：
   - 从当前场景（或全部 12 场景）抽取句子，自动按空格拆分为打乱的词块（标点附着在末词或单独处理，兼容缩略词如 `I'm`, `Don't`）。
   - 孩子点击 🔊 听整句发音 + 看中文提示，依次点选词块拼出完整英文句子；拼对播整句 + 奖励 +2⭐，支持清空重拼与「提示下一个词」。
3. **`🎭 情景问答测验`**：
   - 从 `DIALOG_PAIRS`（84 组）随机出题：播放并展示 A 句（如 *"How much is this T-shirt?"*），给出 1 个正确 B 句 + 3 个干扰 B 句，孩子选出最恰当的应答句，答对 +2⭐。

---

## 9. T6｜自动化测试与验收标准

1. 更新 `scripts/test_frontend_logic.mjs`：
   - 新增 `englishGamePool.js` 单测：验证 4 种词源切换、`pickListenQuestion` 4 选项 Emoji 与中文零重复、抽象虚词过滤、`pickMatchPairs(pool, 8)` 正常返回 8 对。
   - 新增 `DIALOG_PAIRS` 规模断言（总对话数 `>= 80`，12 场景每场景 `>= 6` 组）。
   - 新增全词库安全 Emoji 断言（零 `U+1F7F0` 与 `>= U+1FA70`）。
2. 验收命令与检查项：
   ```bash
   npm run check:data
   npm run check:vocab
   npm run test
   npm run build
   ```
   - 浏览器实测：打开 `听音选图` 零方框乱码；打开 `词义连连看` 故意点错无控制台报错且 650ms 后恢复；切换到 `635 词主题库` 可在 3 个单词游戏中畅玩全部 20 主题；`自然拼读` 在 3–6 年级下默认有内容且「拼读闯关」可玩；`日常句型` 的「连词成句」与「情景问答测验」流程顺畅。

---

## 10. 执行结果回填（2026-12-25）

| 项目 | 实际结果 |
| :--- | :--- |
| 基线提交 | `2421399` |
| T1 崩溃修复与 Emoji 清洗 | `EnglishModule.vue` `pickMatchRight` 答错分支 `q.word` → `target.word` 并补全答对分支 `recordVocabReview(target.word, true)`；全词库及生成脚本共清洗 **137 处**高版本不兼容 Emoji（27 种码点，含 `🟰`、`🩷`、`🩶`、`🪑`、`🪟`、`🪵`、`🪨`、`🪙`、`🪥`、`🪆`、`🪁`、`🫸` 等），同时区分 `desk`（`📋`）/ `table`（`🍽️`）/ `chair`（`🛋️`）；`check_vocab_bank.mjs` 与 `check_data.mjs` 已新增 `U+1F7F0` 及 `>= U+1FA70` 阻断门禁 |
| T2 统一词池工具 | 新增 `frontend/src/utils/englishGamePool.js`（`ABSTRACT_FUNCTION_WORDS`、`buildGameWordPool`、`pickListenQuestion`、`pickMatchPairs`） |
| T3 单词游戏升级 | `EnglishModule.vue` 新增顶部共享词源条（本学期教材 / 635 词主题库 / 生词本 / 今日复习），听音选图接入唯一 Emoji/中文选项与 `1–4` / `Space` 快捷键及连击/已练统计；连连看支持 `4 / 6 / 8` 对、`看词连义 / 听音连义` 与单局计时；拼词支持 `缺字母填空 / 全字母拼写`、词长筛选、提示一个字母（上限 2 次，提示后 +1⭐）及键盘 `a–z` / `Backspace` |
| T4 自然拼读升级 | `EnglishModule.vue` 在本学期 `phonics` 为空时按年级自动落入 `abc / magic_e / blends` 阶段；新增 `frontend/src/components/PhonicsQuiz.vue`（`听音选字母组合` + `押韵词家族`）并接入「🎮 拼读闯关」入口 |
| T5 日常句型扩容与玩法 | `englishDialogBank.js` 扩充 `DIALOG_PAIRS` 至 **12 场景 × 7 组 = 84 组对话**；`EnglishDialogModule.vue` 新增 3 模式切换（情景跟读 + 扮演 B 角跟读录音、144 句连词成句、84 组情景问答测验） |
| T6 校验与构建 | `npm run check:data`、`npm run check:vocab`（20 主题 / 635 条 / 627 唯一 / 100% 音频）、`npm run test`（`test_unit.mjs` + **39/39** 节点测试）、`npm run build`（`1.59s`，PWA `95` 预缓存）、`npm run check:bundle`（主入口 `index-CxIFpuNe.js` raw `174.26 kB` / gzip `58.27 kB`，5 数据分包独立拆分）全部通过 |
| Playwright 实测 | `听音选图`（635 词主题库 4 个唯一安全 Emoji）、`词义连连看`（故意点错零控制台错误且 650ms 后抖动清除、8 对渲染、`听音连义` `🔊 词 1`）、`字母拼词`（填空与提示入口）、`自然拼读`（拼读闯关双模式）、`日常句型`（84 组对话、连词成句、情景问答测验）、`375px` 零横向溢出、运行时错误 `0` |
| 说明 | 1) 本地 `doc/` 下其余 3 份由用户手动移动的旧文档未纳入本次提交；2) 本次仅执行代码更新与 GitHub 推送，暂未部署线上 |
