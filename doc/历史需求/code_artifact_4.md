# 小步成长乐园（`xiaobukuaipao`）内容大规模扩充与开源数据接入开发任务书

> **适用仓库**：`zhuxiaohao/xiaobukuaipao`
> **目标**：彻底解决当前应用内容体量偏小（语文趣味 40 题、英语对话 20 句、探索馆 24 篇、英语词卡 108 词、教材仅到二上）的问题，通过 **开源数据脚本接入 + 模块化内容扩容 + 高年级教材/教辅标准导入流水线** 三轨并行，将全站内容体量提升 **10 倍以上**，同时保持前端首屏轻量化（按需加载）与零版权风险。
> **执行原则**：按 **Phase 1（数据解耦与开源数据导入脚本）→ Phase 2（高频模块 10 倍扩容与算法增强）→ Phase 3（高年级教材体系与教辅一键导入工具）** 分阶段推进；每阶段完成后执行 `npm run check:data && npm test && npm run build:all`。

---

## 一、扩充目标与体量规划总览

| 模块 / 资产 | 当前体量 | 目标体量 | 落地方案 | 关键产出文件 |
| :--- | :--- | :--- | :--- | :--- |
| **语文趣味拓展**（反义词/量词/成语/歇后语） | 40 题（硬编码在 Vue 中） | **400+ 题**（支持后续脚本持续扩充） | 方案 1 + 方案 2 | `scripts/import_xinhua.mjs`, `frontend/src/data/chineseFunBank.js` |
| **语文听写与组词** | 仅单字表，缺双字词 | **每学期 200~400 双字词** | 方案 1 | `scripts/enrich_dictation_words.mjs`, `backend/data/curriculum.json` |
| **英语单词图卡库** | 108 词（9 类） | **600~800 词**（小学课标全覆盖，含音标与例句） | 方案 1 | `scripts/import_ecdict.mjs`, `frontend/src/data/englishBank.js` |
| **英语日常情景句型** | 20 句（4 场景） | **160+ 句**（12~16 个生活场景） | 方案 2 | `frontend/src/data/englishDialogBank.js` |
| **知识探索馆** | 24 篇（8 类 × 3 篇） | **96+ 篇**（8 类 × 12 篇，按年级分级） | 方案 2 | `frontend/src/data/explore/`（按分类拆分按需加载） |
| **数学思维拓展** | 5 类题型 | **10 类无限算法题型**（新增数独入门、天平代换、和差倍、周期、时间推理） | 方案 2 | `frontend/src/utils/mathBrainGen.js` |
| **高年级教材与教辅导入** | 仅 `g1_s1` / `g1_s2` / `g2_s1` | **支持 `g1_s1` ~ `g6_s2` 全 12 学期** + CSV/MD 一键转标准 JSON 导入后台 | 方案 3 | `scripts/import_textbook_csv.mjs`, `shared/textbookToc.js`, `frontend/admin/` |

---

## 二、Phase 1：方案 1 —— 开源公开数据集自动化导入脚本

> **设计原则**：原始开源大文件只下载到 `scripts/.cache/`（加入 `.gitignore`，**绝不提交进 Git**），由 Node 转换脚本清洗、过滤、适龄化、去重后，仅输出精简后的小学适龄数据到 `frontend/src/data/` 或 `backend/data/`。

### T1-01｜语文开源数据接入脚本（`scripts/import_xinhua.mjs`）

* **数据源**：GitHub 开源项目 `pwxcoo/chinese-xinhua`（MIT 协议，包含 `idiom.json`、`xiehouyu.json`、`ci.json`、`word.json`）。
* **脚本功能要求**：
  1. 支持本地缓存模式：若 `scripts/.cache/xinhua/` 下已有 JSON 文件则直接读取，否则提示下载命令或通过 `--fetch` 参数自动拉取。
  2. **成语筛选器（目标输出 150~200 条）**：
     * 仅保留 4 字成语；
     * 过滤掉含生僻字（不在小学 2500 常用字表内）或含义不适合儿童的条目；
     * 自动生成填空题格式：`{ cat: 'idiom', tag: '📜 成语填空', prompt: '画龙点 ( ? )', answer: '睛', options: [...], explain: '...' }`，干扰项从同声调/形近常用字中随机抽取 3 个且去重；
     * `explain` 截断并清洗为 ≤60 字的儿童易懂释义。
  3. **歇后语筛选器（目标输出 100~150 条）**：
     * 过滤掉含敏感词、粗俗词或谜底超过 6 个字的条目；
     * 自动生成选择题：`prompt: '${riddle} —— ( ? )'`，干扰项从其他歇后语谜底中抽取同字数项，防止孩子靠字数猜答案。
  4. **输出目标**：
     * 生成 `frontend/src/data/chineseFunBank.js`，保留原有手工精选的 40 题（反义词 + 量词 + 经典成语/歇后语）作为 `CORE_BANK`，合并脚本生成的扩展题库 `EXTENDED_BANK`，并支持 `ChineseFunModule.vue` 动态 `import()` 懒加载，不增加首屏体积。

### T1-02｜语文听写双字词语补全脚本（`scripts/enrich_dictation_words.mjs`）

* **痛点**：目前 `curriculum.json` 中 `dictation` 直接复用单字 `hanzi`，缺少一年级下/二年级学校必考的“双字词语听写”。
* **脚本功能要求**：
  1. 读取 `backend/data/curriculum.json` 各学期的 `chineseUnits`（每课的 `chars`）与 `scripts/.cache/xinhua/ci.json`（或内置小学常用双字词表）。
  2. 对每一课的生字，筛选出**完全由本学期已学生字组成的高频双字词**（每课 3~6 个词，如学了“春、风、冬、雪”自动匹配“春风、冬雪”）。
  3. 在不破坏现有 `chars` 字段的前提下，为每个 lesson 新增可选字段 `words: string[]`（或在 `dictation` 旁新增 `dictationWords`），并同步更新 `ChineseModule.vue` 报听写支持切换 **「单字听写 / 词语听写」** 模式。

### T1-03｜英语开源词典接入脚本（`scripts/import_ecdict.mjs`）

* **数据源**：GitHub 开源项目 `skywind3000/ECDICT`（MIT 协议，`ecdict.csv`，含 `word`, `phonetic`, `translation`, `tag`, `frq`）。
* **脚本功能要求**：
  1. 读取 `scripts/.cache/ecdict.csv`，筛选 `tag` 包含小学/基础高频标签或匹配小学课标 800 词表的单词（长度 2~12 个纯英文字母，排除专有名词缩写）。
  2. 自动清洗字段：
     * `ipa`：统一格式化为 `/.../`；
     * `cn`：提取第一个最核心的中文释义（去除词性冗余，控制在 2~6 个汉字）；
     * `cat`：通过内置主题关键词映射表归入 12 个儿童生活主题（`animals / food / family / school / body / clothes / nature / home / action / color_num / transport / weather`）；
     * `emoji`：建立 300+ 常用词 Emoji 映射字典，未命中时按分类给默认图标；
     * `ex` / `exCn`：优先保留原有 108 词的手工例句，新增词按词性/分类模板生成简单小学生例句（如 `I see a cute rabbit.` / `I like eating noodles.`）。
  3. **输出与懒加载**：
     * 输出 `frontend/src/data/englishBank.js`（目标 600~800 词），在 `EnglishVocabBank.vue` 中改为动态 `import('../data/englishBank.js')` 按需加载，避免拖慢主包。
     * 新增词条同步支持 `python scripts/gen_audio.py --refresh` 批量生成 MP3，确保离线也能点读。

---

## 三、Phase 2：方案 2 —— 模块化拆分、10 倍内容扩容与算法出题增强

### T2-01｜`ChineseFunModule.vue` 数据抽离与 400+ 题扩容

* **改动文件**：`frontend/src/components/ChineseFunModule.vue`、新建 `frontend/src/data/chineseFunBank.js`
* **实现要求**：
  1. 将原组件内联的 `BANK` 移出至 `frontend/src/data/chineseFunBank.js`。
  2. 补齐手工精选的反义词（扩充至 **80 题**）、近义词（新增分类 **50 题**）、量词搭配（扩充至 **60 题**），与 Phase 1 脚本生成的成语（150+ 题）和歇后语（100+ 题）合并，总量达到 **440+ 题**。
  3. **体验升级**：
     * 记录本轮已出过的题目 ID（避免短时间内连续抽到同一题）；
     * 新增「近义词」分类标签，并支持按年级难度筛选（低年级 1~2 / 中高年级 3~6）。

### T2-02｜`EnglishDialogModule.vue` 数据抽离与 16 场景 160+ 句扩容

* **改动文件**：`frontend/src/components/EnglishDialogModule.vue`、新建 `frontend/src/data/englishDialogBank.js`
* **实现要求**：
  1. 将 `SCENES` 与 `SENTENCES` 抽离至 `frontend/src/data/englishDialogBank.js`。
  2. 场景从 4 个扩充至 **12~16 个高频生活场景**（每个场景 10~12 句，总计 **150~180 句**）：
     * 问候与介绍、校园与礼貌、食物与喜好、数字与颜色（保留并扩充）
     * 家庭成员、天气与季节、时间与作息、动物与宠物、身体与健康、购物与问价、问路与出行、节日与祝福。
  3. **交互升级**：
     * 新增 **「情景问答对话模式」**：每组包含 `A 问 + B 答`（如 `A: What's the weather like today?` → `B: It's sunny and warm.`），支持一键连续播放整段对话，孩子可选择扮演 B 角跟读。

### T2-03｜`ExploreModule.vue` 按分类拆分懒加载 & 扩容至 96 篇

* **痛点**：当前 24 篇全部堆在单个 `exploreCatalog.js` 中，扩充到 100 篇后单文件体积过大。
* **改动文件**：`frontend/src/components/ExploreModule.vue`、重构 `frontend/src/data/exploreCatalog.js`、新建 `frontend/src/data/explore/*.js`
* **实现要求**：
  1. 目录拆分：
     * `frontend/src/data/explore/index.js` 仅存放轻量索引元数据（`id, category, title, icon, summary, grades, durationMin, difficulty, rewardStars, skillTrack`）；
     * 正文与互动挑战按 8 大分类拆分到 `science.js`、`space.js`、`history.js`、`geo.js`、`coding.js`、`reading.js`、`art.js`、`life.js`，点击卡片时再动态 `import()` 加载详情。
  2. **内容扩容**：8 大分类每类从 3 篇扩充至 **12 篇（总计 96 篇）**，严格遵守统一 Schema：
     * 必须包含 3~4 条适龄 `points`、1 个互动挑战（`order` 排序题或 `quiz` 4 选 1 题）、1 个 `offlineTask` 线下观察任务、以及 `source: '小步成长乐园原创科普编写'`。
     * 覆盖 1-2 年级、3-4 年级、5-6 年级均衡分布，确保探索馆的年级筛选器每个组合都有充足卡片。

### T2-04｜`MathBrainModule.vue` 算法无限出题器扩容（5 类 → 10 类）

* **改动文件**：`frontend/src/components/MathBrainModule.vue`、新建 `frontend/src/utils/mathBrainGen.js`
* **实现要求**：
  1. 将算法出题器从 Vue 组件抽离到纯 JS 文件 `frontend/src/utils/mathBrainGen.js`（便于单元测试校验无负数、选项无重复）。
  2. 在原有 5 类（找规律、图形代换、排队问题、间隔锯木、逆向猜数）基础上，新增 **5 类高频小学奥数/思维无限出题器**：
     * **周期规律（`cycle`）**：如“按 红、黄、蓝 顺序挂灯笼，第 14 盏是什么颜色？”
     * **和差问题（`sum_diff`）**：如“哥哥和弟弟共有 18 颗糖，哥哥比弟弟多 4 颗，哥哥有几颗？”
     * **倍数问题（`multiple`）**：如“苹果有 6 个，橘子是苹果的 3 倍，一共有几个？”
     * **时间推算（`time_logic`）**：如“现在是 8:20，再过 35 分钟是几点几分？”
     * **巧算凑整（`smart_calc`）**：如“19 + 28 + 11 = ?”（附凑整解题思路）。
  3. 每类题型均实现 `easy`（1-2 年级）与 `hard`（3-6 年级）双难度档位，并附带大白话 `explain`。

### T2-05｜自然拼读（`PhonicsLab.vue`）词族扩容

* **改动文件**：`frontend/src/components/PhonicsLab.vue`
* **实现要求**：
  1. 在现有短元音 CVC（16 个词尾）基础上，新增 **Level 2：长元音 Magic E（CVCE）词族**（如 `-ake, -ame, -ate, -ike, -ine, -ite, -oke, -one, -ope, -ube, -ute`，约 50+ 词）与 **Level 3：常见字母组合**（`sh-, ch-, th-, ee, oo, ar`）。
  2. 顶部增加 `CVC 短元音 / Magic E 长元音` 切换开关，保留自由拼词与听音拼词双模式。

---

## 四、Phase 3：方案 3 —— 高年级教材体系补齐与教辅一键导入流水线

### T3-01｜建立「CSV / Markdown 教辅表 → 标准 `curriculum.json`」一键转换工具

* **痛点**：家长或运营手头有课本生字表、英语单词表或教辅 PDF 提取文本时，手工写 JSON 极易出错。
* **新增文件**：`scripts/import_textbook_csv.mjs` + `scripts/templates/textbook_template.md`
* **实现要求**：
  1. 支持输入极简的 Markdown / CSV 模板文件，例如：
     ```markdown
     # term: g2_s2
     # label: 二年级·下册

     ## chinese: u1 | 第一单元 · 春天
     - 1 古诗二首: 诗,村,童,碧,妆,绿,丝,剪
     - 2 找春天: 冲,寻,姑,娘,吐,柳,荡,桃,杏

     ## english: u1 | Unit 1 Playtime
     - play football | 踢足球 | ⚽
     - fly a kite | 放风筝 | 🪁

     ## phonics
     - bike | 自行车 | 🚲
     ```
  2. 脚本自动完成：
     * 解析文本生成标准 `Term` 结构；
     * 自动从 `scripts/data/poemCatalog.js`（已有的 116 首全年级古诗库）匹配并注入该学期的必背古诗；
     * 自动生成 `phonics.letters`（`word.split('')`）；
     * 调用 `backend/server/lib/validate.mjs` 的 `validateTerm()` 做全量合规校验；
     * 支持 `--out <json>` 导出标准管理后台导入包，或 `--write-curriculum` 直接写入 `backend/data/curriculum.json` 并生成 `frontend/src/data/terms/<termId>.js`。

### T3-02｜补齐 `g2_s2` ~ `g6_s2` 教材目录骨架与二年级下册（`g2_s2`）完整内容

* **改动文件**：`shared/textbookToc.js`（或 `frontend/src/data/textbookToc.js`）、`backend/data/curriculum.json`、`frontend/src/data/terms/g2_s2.js`
* **实现要求**：
  1. 使用 T3-01 的标准格式，先行完整补齐 **二年级下册（`g2_s2`）** 的统编版语文写字表（8 单元）、人教新起点英语 2B 词汇（6 单元）、自然拼读（15+ 词）与古诗，使其成为第 4 个开箱即用的完整内置学期。
  2. 在 `textbookToc.js` 中补齐 `g2_s2` 的完整语文/数学/英语/古诗闯关目录，并在 `utils/challenge.js` 补齐 `g2_s2` 数学出题器（表内除法、混合运算、有余数除法、万以内数的认识、克和千克）。
  3. 为 `g3_s1` ~ `g6_s2` 预留标准 `textbookToc` 数学与古诗闯关目录（直接复用仓库里已有的全年级 116 首古诗与 `mathPaperHigher.js` 里的 3~6 年级数学单元能力），让高年级孩子切到 3~6 年级时「闯关冒险」不再显示“还在准备中”。

### T3-03｜管理后台支持「极简文本粘贴导入」& 每周专题扩充

* **改动文件**：`frontend/admin/src/components/DataPanel.vue`、`backend/server/lib/content-pipeline.mjs`
* **实现要求**：
  1. 在管理后台 `DataPanel.vue` 新增 **「📝 粘贴文本快速建课」** 选项卡：管理员可直接粘贴 T3-01 格式的 Markdown/文本，前端实时预览解析出的单元数/生字数/单词数，点击一键导入对应学期（调用现有 `PUT /manage-api/admin/terms/:id`）。
  2. 扩充 `backend/server/lib/content-pipeline.mjs` 中的内置每周专题库（`WEEKLY_THEMES`），从当前少量主题扩充至 **52 个全年不重样周专题**（按节气、传统节日、自然科普、校园生活轮播），即使未配置外部 `feedUrl` 也能全年每周自动更新。

---

## 五、自动化校验与验收门禁

每完成一个 Phase，必须执行以下检查并全部通过：

1. **数据与题库校验**：
   * 运行 `npm run check:data`（需扩展支持校验 `chineseFunBank.js`、`englishDialogBank.js`、`explore/` 所有文章的必填字段、选项去重及 `answer ∈ options`）。
   * 对 `mathBrainGen.js` 新增 5 类出题器跑 200 次随机压力测试（`scripts/test_frontend_logic.mjs`），断言：无 `NaN`/负数、选项长度为 4 且互不重复、`options.includes(answer)`。
2. **构建与体积门禁**：
   * 运行 `npm run build:all`，检查 `frontend/dist/assets/`：确认大体积扩充数据（`chineseFunBank`、`englishBank`、`englishDialogBank`、`explore/*`）均被 Vite 拆分为独立懒加载 chunk，**首屏主 JS 体积增幅不超过 15KB (gzip)**。
3. **音频生成验证**：
   * 运行 `python scripts/gen_audio.py --dry-run`（或增量检查模式），确认新增词条的 `audioKey` 命名规范无非法字符。
4. **全量测试与冒烟**：
   * `npm run check:data && npm test && npm run build:all && npm run test:smoke` 全部退出码 `0`。