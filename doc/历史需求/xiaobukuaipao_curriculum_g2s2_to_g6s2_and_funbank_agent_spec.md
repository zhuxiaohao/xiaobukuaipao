# 小步成长乐园（xiaobukuaipao）2下–6下全学段语文/英语词库补齐与趣味拓展 Agent 开发文档

## 1. 文档元信息与执行目标

| 项目 | 说明 |
| :--- | :--- |
| 目标仓库 | `zhuxiaohao/xiaobukuaipao`（小步成长乐园 V2.0.0） |
| 基线版本 | `commit 4455565ed74284e2dad3dca1fc89ae71dbe52a73` |
| 核心目标 | 1) 补齐 `g2_s2` 至 `g6_s2` 共 9 个学期的统编版语文写字表/听写词与人教 PEP 英语单元词；2) 建立系统化自然拼读库（Phonics 26 字母 + CVC + 字母组合）；3) 扩充 `chineseFunBank.js`（新增多音字、形近字辨析与高年级成语/近反义词）；4) 保持 `curriculum.js` 按学段懒加载不撑爆首屏包 |
| 适用对象 | 自主编程 Agent（按 T1 → T6 顺序执行，可独立于其他文档并行推进） |
| 前置事实核验 | `frontend/src/data/poems/g1_s1.js` ~ `g6_s2.js` 与 `poem-notes/*.json` 已覆盖 12 学期；当前仅 `frontend/src/data/terms/` 缺少 `g2_s2` ~ `g6_s2` 共 9 个学段文件，且 `g2_s1` 听写词仅 11 条、自然拼读仅 4 条 |

---

## 2. 现状数据缺口盘点

| 学段 ID | 语文写字生字 | 语文听写词 | 古诗 | 英语单元词 | 自然拼读 | 状态 |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `g1_s1` | 100 | 33 | 6 (+课标合并) | 57 | 12 | 已有，需补齐每课听写词至 >= 60 |
| `g1_s2` | 200 | 31 | 8 (+课标合并) | 45 | 12 | 已有，需补齐每课听写词至 >= 100 |
| `g2_s1` | 250 | 11 | 6 (+课标合并) | 49 | 4 | 已有，**听写词严重偏少（11）**，需补齐至 >= 120 |
| `g2_s2` ~ `g6_s2`（9 学期） | 0 | 0 | 已有 `poems/*.js` | 0 | 0 | **完全缺失 `terms/g*_s*.js` 与 `curriculum.json` 节点** |

其他薄弱模块：
- `frontend/src/data/chineseFunBank.js`（303 行）：现有反义词 80、近义词 50、量词 60、成语 120、歇后语 60（约 370 题），缺少小学中高年级高频必考的**多音字辨析**与**形近字组词**两个题型。
- `frontend/src/data/englishDialogBank.js`（214 行）：覆盖场景较少，缺少 3–6 年级问路、购物、点餐、假期计划、比较级等课标高频交际句型。

---

## 3. 任务拆解总览（T1 – T6）

| 编号 | 任务模块 | 核心产出文件 | 验收标准 |
| :--- | :--- | :--- | :--- |
| T1 | 2下–6下学段生成脚本与数据文件 | `scripts/build_upper_terms_data.mjs`、`frontend/src/data/terms/g2_s2.js` ~ `g6_s2.js` | 9 个学段文件全部落盘，每学期含语文 8 单元（写字表 + 听写词）与英语 6 单元核心词 |
| T2 | 补齐 1上–2上听写词与同步 `curriculum.json` | `scripts/build_term_data.mjs`、`backend/data/curriculum.json`（经 `seed:server` 或同步脚本） | 12 学期全量接入 `backend/data/curriculum.json`，`g2_s1` 听写词 >= 120 |
| T3 | `curriculum.js` 12 学期异步加载器接入 | `frontend/src/data/curriculum.js`、`frontend/src/store/state.js` | `g2_s2`~`g6_s2` 走 `loadBuiltinTerm(termId)` 动态导入，禁止静态 `import` 打进主包 |
| T4 | 系统化自然拼读（Phonics）独立词库 | `frontend/src/data/phonicsBank.js`、`frontend/src/components/EnglishModule.vue` | 覆盖 26 字母基础音 + 5 组 CVC 短元音 + 16 组常见字母组合（>= 120 词） |
| T5 | `chineseFunBank.js` 扩容至 700+ 题 & `englishDialogBank.js` 扩容 | `frontend/src/data/chineseFunBank.js`、`frontend/src/components/ChineseFunModule.vue`、`frontend/src/data/englishDialogBank.js` | 新增多音字 80 题 + 形近字 80 题 + 成语/近反义词扩充；日常句型扩充至 12 场景 120+ 句 |
| T6 | 质检脚本、音频词表导出与回归测试 | `scripts/check_data.mjs`、`scripts/test_frontend_logic.mjs` | `npm run check:data`、`npm run gen:wordbank`、`npm run test`、`npm run build` 全绿 |

---

## 4. T1｜补齐 2下–6下语文与英语教材词库

### 4.1 统编版语文写字表与听写词目标规模（9 学期）

新建 `scripts/build_upper_terms_data.mjs`，参照 `scripts/build_term_data.mjs` 的结构与 `pinyin-pro` 自动注音机制，生成 `frontend/src/data/terms/g2_s2.js` 至 `g6_s2.js`：

| 学段 | 语文单元数 | 写字表目标字数 | 每学期听写词语数（`lesson.words`） | 英语教材口径 | 英语单元数 & 词数 |
| :--- | :---: | :---: | :---: | :--- | :---: |
| `g2_s2` | 8 | 200–250 字 | >= 120 词 | 人教新起点 2B | 6 单元 / >= 48 词 |
| `g3_s1` | 8 | 200–250 字 | >= 140 词 | 人教 PEP 3A | 6 单元 / >= 60 词 |
| `g3_s2` | 8 | 200–250 字 | >= 140 词 | 人教 PEP 3B | 6 单元 / >= 60 词 |
| `g4_s1` | 8 | 200–250 字 | >= 140 词 | 人教 PEP 4A | 6 单元 / >= 65 词 |
| `g4_s2` | 8 | 200–250 字 | >= 140 词 | 人教 PEP 4B | 6 单元 / >= 65 词 |
| `g5_s1` | 8 | 180–200 字 | >= 140 词 | 人教 PEP 5A | 6 单元 / >= 70 词 |
| `g5_s2` | 8 | 180–200 字 | >= 140 词 | 人教 PEP 5B | 6 单元 / >= 70 词 |
| `g6_s1` | 8 | 160–180 字 | >= 120 词 | 人教 PEP 6A | 6 单元 / >= 70 词 |
| `g6_s2` | 6 | 120–140 字 | >= 100 词 | 人教 PEP 6B | 4 单元 / >= 55 词 |

### 4.2 单学段文件标准 Schema（与 `g1_s1.js` 保持 100% 一致）

每个 `frontend/src/data/terms/g{grade}_s{sem}.js` 导出 `G{grade}_S{sem}_DATA`：

```js
export const G3_S1_DATA = {
  chineseUnits: [
    {
      id: 'u1',
      title: '第一单元 · 校园生活',
      lessons: [
        {
          title: '大青树下的小学',
          chars: ['晨', '绒', '球', '汉', '艳', '服', '装', '扮', '读', '静', '停', '粗', '影'],
          words: ['早晨', '绒球', '鲜艳', '服装', '打扮', '朗读', '安静', '粗壮'],
        },
      ],
    },
  ],
  englishUnits: [
    {
      id: 'eu1',
      title: 'Unit 1 Making friends',
      words: [
        { word: 'name', cn: '名字', emoji: '📛' },
        { word: 'nice', cn: '友好的', emoji: '😊' },
      ],
    },
  ],
  poems: [], // 古诗由 frontend/src/data/poems/g3_s1.js 按需合并，避免双份冗余
  phonics: [], // 系统拼读由 T4 的 phonicsBank.js 统一提供，此处可保留本学期代表词 8-12 条
}
```

### 4.3 `GRADE_OPTIONS` 文案更新

同步更新 `frontend/src/data/curriculum.js:35-43` 的 `GRADE_OPTIONS`，将 `g2_s2` ~ `g6_s2` 的占位描述「语文英语按题库录入进度开放」替换为真实的各学期生字/古诗/英语单元摘要。

---

## 5. T2｜补齐低年级听写词并同步后台 `curriculum.json`

1. 检查 `scripts/build_term_data.mjs` 与 `frontend/src/data/terms/g1_s1.js`、`g1_s2.js`、`g2_s1.js`：
   - 为每篇课文补全 `words: [...]`（2–4 字常见课内词语，严格来自该课及之前学过的写字表），使 `g1_s1 >= 60` 词、`g1_s2 >= 100` 词、`g2_s1 >= 120` 词。
2. 编写或更新 `scripts/sync_builtin_to_curriculum_json.mjs`：
   - 将 12 个学期的内置数据安全合并到 `backend/data/curriculum.json`：**仅补充缺失学段或空单元，绝不覆盖家长已在后台手工编辑过的非空单元**。
   - 在 `package.json` 新增 `"gen:upper-terms": "node scripts/build_upper_terms_data.mjs"`。

---

## 6. T3｜12 学期真按需懒加载（防止主包膨胀）

现状风险：`frontend/src/data/curriculum.js:8-10` 静态导入了 3 个学期（约 70KB）。若再静态导入 9 个学期，首屏主包将额外暴增 ~280KB。

改造要求：
1. 在 `frontend/src/data/curriculum.js:80-84` 的 `builtinTermLoaders` 中注册全部 12 个学段的动态 `import()`：
   ```js
   const builtinTermLoaders = {
     g1_s1: () => import('./terms/g1_s1.js').then((m) => m.G1_S1_DATA),
     // ... 补齐 g2_s2 ~ g6_s2
     g6_s2: () => import('./terms/g6_s2.js').then((m) => m.G6_S2_DATA),
   }
   ```
2. `g2_s2` ~ `g6_s2` **禁止**在 `curriculum.js` 顶部做静态 `import`。
3. 在 `frontend/src/store/state.js` 中增加响应式缓存 `store.builtinTerms = reactive({})` 以及加载函数 `ensureTermLoaded(termId)`：
   - 切换年级（`gradeTerm` 变化）或初始化 profile 时，自动调用 `loadBuiltinTerm(termId)` 并同时合并 `loadTermPoems(termId)`，写入 `store.builtinTerms[termId]`。
   - `curriculum` computed 优先级保持不变：`store.remoteTerms?.[term] || store.builtinTerms[term] || DEFAULT_CURRICULUM[term] || EMPTY_CURRICULUM`。
4. 在 `frontend/vite.config.js` 的 `manualChunks` 中，确保 `frontend/src/data/terms/` 下的每个学期保留独立按需 chunk（或按年级分组 `term-g2` ~ `term-g6`）。

---

## 7. T4｜系统化自然拼读（Phonics）独立词库

新建 `frontend/src/data/phonicsBank.js`（动态 `import()` 懒加载），按小学自然拼读教学梯度组织 **4 大阶段、>= 120 词**：

| 阶段 ID | 名称 | 适用年级 | 涵盖规则与词例 |
| :--- | :--- | :---: | :--- |
| `abc` | 26 字母自然音 | 1 年级 | A–Z 每字母 1–2 个代表词（apple, bear, cat...，26–36 词） |
| `cvc` | 5 大短元音 CVC | 1–2 年级 | `-at/-an/-ap`, `-et/-en/-ed`, `-ig/-in/-it`, `-og/-op/-ot`, `-ug/-un/-ut`（35 词） |
| `magic_e` | 长元音与 Magic E | 2–4 年级 | `a_e` (cake), `i_e` (bike), `o_e` (home), `u_e` (cute), `ai/ay`, `ee/ea`, `oa/ow`（30 词） |
| `blends` | 辅音组合与双元音 | 3–6 年级 | `sh, ch, th, wh, ph, ck, ng, oo, ou, ow, ar, er, ir, or, ur`（35 词） |

每条数据结构兼容现有 `EnglishModule.vue` 的自然拼读卡片：
```js
{ stage: 'cvc', pattern: '-at', word: 'cat', letters: ['c', 'a', 't'], cn: '猫', emoji: '🐱', ipa: '/kæt/' }
```
在 `EnglishModule.vue` 的「🔤 自然拼读」Tab 顶部增加阶段胶囊（`本学期` / `26字母` / `短元音CVC` / `长元音` / `字母组合`），同时在 `scripts/export_wordbank.mjs` 中纳入 `phonicsBank.js` 的新词与字母音，确保 `en_<word>.mp3` 和 `ph_<letter>.mp3` 全量可生成。

---

## 8. T5｜语文趣味拓展库与英语日常句型扩容

### 8.1 `frontend/src/data/chineseFunBank.js` 扩容（370 题 → 700+ 题）

保留现有 5 个题型（反义词、近义词、量词、成语、歇后语），完成以下扩充：
1. **新增题型 6：`polyphone`（多音字辨析，>= 80 题）**
   - 结构：`{ type: 'polyphone', grade: 2, prompt: '“音乐”中的“乐”读作？', answer: 'yuè', options: ['yuè', 'lè', 'yào', 'luò'], tip: '表示音乐/乐器读 yuè；表示快乐读 lè。' }`
   - 覆盖小学 1–6 年级高频必考多音字（长、乐、行、好、重、背、教、空、觉、发、间、数、量、转、倒、切、模、供、冠、泊等）。
2. **新增题型 7：`similar_char`（形近字辨析，>= 80 题）**
   - 结构：`{ type: 'similar_char', grade: 2, prompt: '请选择正确的字组成词语：（ ）天', answer: '晴', options: ['晴', '睛', '清', '请'], tip: '日字旁“晴”与太阳天气有关；目字旁“睛”与眼睛有关。' }`
   - 覆盖小学高频易混字组（青/清/晴/睛/请/情、辩/辨/辫/瓣、燥/躁/澡/噪、幕/墓/慕/暮、厉/历、已/己/巳、拔/拨等）。
3. **现有题型增量**：
   - 反义词 80 → 120 组（补充中高年级双音节反义词：谦虚/骄傲、鼓励/打击、精致/粗糙等）。
   - 近义词 50 → 90 组。
   - 成语 120 → 180 条，为每条补充 `grade: 1..6` 分级标签，支持 `ChineseFunModule.vue` 按当前年级优先推题。
4. 在 `frontend/src/components/ChineseFunModule.vue` 顶部题型切换栏加入「多音字」「形近字」入口。

### 8.2 `frontend/src/data/englishDialogBank.js` 扩容

在现有日常对话基础上扩充至 **12 大小学交际场景、>= 120 组对话**（按 `level: 1 | 2 | 3` 分级）：打招呼、自我介绍、课堂指令、水果餐饮、问颜色数字、介绍家人、谈论天气季节、问路与场所、购物询价、周末与假期计划、爱好与运动、看病与情绪表达。

---

## 9. T6｜校验脚本与自动化测试验收

1. 更新 `scripts/check_data.mjs`：
   - 校验 12 个学段均存在有效语文单元与英语单元，无空 `chars`、无重复 `lesson.title`。
   - 校验 `CHINESE_FUN_BANK.length >= 650`，包含全部 7 类题型，每题 `options.includes(answer)` 且选项无重复。
   - 校验 `PHONICS_BANK.length >= 120`，所有 `letters` 与 `word` 合法。
2. 更新 `scripts/test_frontend_logic.mjs`：
   - 新增 `loadBuiltinTerm('g3_s1')` ~ `loadBuiltinTerm('g6_s2')` 异步加载测试。
   - 新增 `chineseFunBank` 多音字与形近字题型校验。
3. 执行全链路验证命令：
   ```bash
   npm run gen:upper-terms
   npm run check:data
   npm run gen:wordbank
   npm run test
   npm run build
   ```
   - **验收红线**：全部命令退出码为 0；`frontend/dist/assets/` 中 `g2_s2` ~ `g6_s2` 为独立按需 chunk，主入口包体积增量 `< 5 KB`。
