# 英语分级短文阅读（L1–L3）+ 数学高年级 6 大经典思维题型 Agent 开发文档

> **基线提交**：`b221cd2ec7cab630134690958dd9a3ddd869687b`  
> **核心目标**：补齐中高年级学科进阶空白——（1）在英语模块新增 **L1–L3 分级小短文阅读（48 篇）**，打通“635 词图卡 → 日常句型 → 短文阅读 → 点击生词一键入生词本（联动 `vocabSrs.js`）”完整学习闭环；（2）在数学思维拓展（`mathBrainGen.js` + `MathBrainModule.vue`）新增 4–6 年级最经典的 **6 大奥数启蒙题型**及 SVG 可视化图示解析。

---

## 模块 A：英语分级小短文阅读（`EnglishReaderModule.vue`）

### A.1 数据架构（按级别懒加载，共 48 篇）

```text
frontend/src/data/english-readers/
├── index.js      # 分级元数据 + 动态加载器 loadReaderLevel(level)
├── level1.js     # L1 启蒙级（1-2 年级，16 篇，每篇 35-65 词，重复句式 + 绘本风主题）
├── level2.js     # L2 进阶级（3-4 年级，16 篇，每篇 70-110 词，校园/自然/节日/小动物故事）
└── level3.js     # L3 冲刺级（5-6 年级，16 篇，每篇 110-160 词，科普/环保/旅行/日记与小寓言）
```

**单篇英语短文 Schema**：
```js
{
  id: 'en_read_l1_01',
  level: 'L1',                          // 'L1' | 'L2' | 'L3'
  theme: 'animals',                     // animals | school | family | nature | festival | science | daily
  title: 'Ben and His Little Dog',
  titleCn: '本和他的小狗',
  icon: '🐶',
  wordCount: 46,
  sentences: [                          // 按句拆分，用于逐句点读与高亮同步
    {
      en: 'Ben has a little brown dog.',
      cn: '本有一只棕色的小狗。',
      focusWords: ['little', 'brown', 'dog']  // 关联词库重点词，点击弹释义+加生词本
    },
    {
      en: 'Its name is Milo.',
      cn: '它的名字叫米洛。',
      focusWords: ['name']
    }
  ],
  glossary: {                           // 文中超出基础词表或重点词的即点即查释义
    little: { ipa: '/ˈlɪtl/', cn: '小的；年幼的' },
    brown: { ipa: '/braʊn/', cn: '棕色的' },
    dog: { ipa: '/dɒɡ/', cn: '狗' }
  },
  questions: [                          // 每篇 2-3 道理解题（含 1 道听力/细节题）
    {
      prompt: 'What color is Milo?',
      promptCn: '米洛是什么颜色的？',
      options: ['White', 'Brown', 'Black'],
      answer: 1,
      explain: '文中第一句提到：Ben has a little brown dog.'
    }
  ]
}
```

### A.2 入口接入与核心交互（`frontend/src/components/EnglishModule.vue` + `EnglishReaderModule.vue`）
1. **入口位置**：在 `EnglishModule.vue` 顶部子模块切换条（单词图卡 / 听音选图 / 词义连连看 / 字母拼词 / 自然拼读 / 日常句型）末尾新增 **「📖 分级阅读」**（使用 `ScrollPillBar` 横向滚动，不破坏手机与平板布局）。
2. **逐句点读 + 全文连播**：
   - 顶部提供 **“🔊 全文连播 / ⏹️ 停止”** 与 **“显示/隐藏中文翻译”** 切换按钮（均带 `tablet-touch-btn`）。
   - 全文连播按 `sentences` 队列逐句调用 `speak(s.en, 'en-US', rate)`（支持 `0.75x 慢速 / 0.9x 正常` 语速切换），并实时高亮当前朗读句。
   - 点击任意单句旁的 `🔊` 可单句重听。
3. **点击单词即查 + 一键加入生词本（深度联动 `store/learning.js` & `vocabSrs.js`）**：
   - 将句子中的英文单词切分为可点击 token；点击单词时：
     1. 优先从 `glossary` 或已加载的 635 词 `ENGLISH_VOCAB_BANK`（通过 `normalizeVocabKey(word)` 匹配）查出音标与中文释义，并立即播放该词读音。
     2. 在底部/悬浮气泡展示单词卡片，并提供 **“⭐ 加入生词本 / ★ 已在生词本”** 按钮，直接调用 `toggleVocabBookmark(normalizedWord)`（复用 `frontend/src/store/learning.js:159`），使该词自动进入英语词卡的“生词本 & 艾宾浩斯 SRS 复习队列”。
4. **平板横屏左右双栏（`lg:grid-cols-12 gap-5`）**：
   - 左栏（7 列）：英文短文正文 + 逐句播放 + 单词气泡释义。
   - 右栏（5 列）：2–3 道阅读理解小题，全部答对奖励 `+4⭐`，记录至 `store.profile.englishReadingDone` 并更新 `recordStat('english', true, 'reading')`。
5. **KeepAlive 音频防泄漏**：在 `onDeactivated` 与 `onBeforeUnmount` 立即清空连播队列并调用 `stopSpeaking()`。

---

## 模块 B：数学高年级 6 大经典思维题型扩展（`mathBrainGen.js` + `MathBrainModule.vue`）

### B.1 现状与新增题型总览
`frontend/src/utils/mathBrainGen.js` 现有 10 类基础/中段题型。本次扩展 **6 类 4–6 年级核心奥数启蒙题型**，并在 `BRAIN_CATEGORIES` 中按难度分组（基础 1–3 年级 / 进阶 4–6 年级），默认按学生当前年级高亮推荐：

| 新增分类 ID | 名称 | 核心数学模型与出题参数约束 | 可视化解析方式 |
| :--- | :--- | :--- | :--- |
| `chicken_rabbit` | 🐔 鸡兔同笼 | 随机生成鸡数 `c ∈ [3, 18]`、兔数 `r ∈ [2, 15]`，保证总头数 `H = c + r`、总脚数 `F = 2c + 4r` 严格为正整数解；支持变体（自行车/三轮车、龟鹤、大小船） | **假设法步进图解**：展示“假设全是鸡 → 少算几只脚 → 每换 1 只兔多 2 只脚”3 步算式 + 图标对照 |
| `travel` | 🚄 行程相遇/追及 | 生成整除速度与时间：`v1, v2 ∈ [40, 90]`、`t ∈ [2, 6]`，支持“相向相遇求距离/时间”与“同向追及求时间”，杜绝出现无限循环小数 | **SVG 线段示意图**：标注甲乙起点、方向箭头、速度与相遇/追及点 |
| `surplus_deficit` | 🎁 盈亏问题 | 设人数 `n ∈ [4, 15]`、方案一每人 `a` 个多/少 `p` 个、方案二每人 `b` 个多/少 `q` 个，确保 `(p±q) / (b-a) === n` 严格整除 | **分配对比条**：上下两行直观呈现“盈+亏”或“大盈-小盈”差额 |
| `tree_grid` | 🌲 植树与方阵 | 覆盖 4 种经典模型：两端都栽（`间隔+1`）、只栽一端/环形封闭（`间隔数`）、两端不栽（`间隔-1`）、实心/最外层方阵人数（`4×(边长-1)`） | **SVG 点阵/路段标尺图**：直观数出端点与间隔关系，彻底避免加 1 减 1 混淆 |
| `logic_deduce` | 🕵️ 逻辑推理 | 3–4 人名次/职业/颜色配对推理，或“三人中只有一人说真话”经典真假命题；程序内置穷举校验器保证**有且仅有唯一解** | **推理排除表（✓ / ✗ 矩阵）**：解析中展示每条线索如何排除错误项 |
| `magic_square` | 🔢 九宫幻方/数独 | 生成标准 3×3 洛书变体幻方（平移+旋转+线性缩放 `k*x + b`）挖空 1–2 格求缺数，或 4×4 迷你数独求指定标红格数字 | **内联网格棋盘**：高亮幻和行/列/对角线，一步看懂“幻和 = 中心数 × 3” |

### B.2 算法严谨性与防错约束（`mathBrainGen.js`）
1. **反推构造法**：所有应用题均由答案（`c, r, t, n`）正向反推题干条件，**100% 保证整数解、无负数、无逻辑矛盾**。
2. **干扰项设计**：针对每类题型编写“高频易错干扰项”（例如植树问题专门放入 `间隔数`、`间隔数+1`、`间隔数-1`；鸡兔同笼放入鸡兔互换答案），让孩子真正理解而不是蒙对。
3. **新增可视化数据结构字段**：`generateBrainQuestion()` 返回对象新增可选 `visual` 字段：
   ```js
   {
     category: 'travel',
     question: '...',
     options: [...],
     answer: 2,
     explain: '...',
     steps: ['第 1 步：...', '第 2 步：...'],   // 分步讲解数组
     visual: { type: 'travel_line' | 'tree_line' | 'magic_grid' | 'logic_table', payload: { ... } }
   }
   ```

### B.3 `MathBrainModule.vue` UI 升级
1. 顶部增加 **“全部 / 1–3 年级启蒙 / 4–6 年级进阶”** 难度分层筛选 + `ScrollPillBar` 分类条。
2. 答题卡在平板横屏（`lg:grid-cols-12`）下左放题干+可视化图示（`magic_grid` 在答题前即渲染棋盘，`travel_line`/`tree_line` 可在点击“💡 看画图提示”或交卷后展开），右放选项与分步解析。
3. 新增 **“💡 画图提示”** 按钮（`tablet-touch-btn`）：卡壳时可先看线段图/模型提示再作答，不直接剧透最终答案。

---

## 验收与质量门禁

1. **英语短文数据校验脚本**（`frontend/scripts/check-english-readers.mjs`）：
   - 断言 L1 / L2 / L3 各 `>= 16` 篇（总计 `>= 48` 篇），每篇 `sentences.length >= 4`、`questions.length >= 2`、无空字符串与越界 `answer`。
2. **数学思维生成器压力测试**（`frontend/scripts/test-math-brain.mjs`）：
   - 对 6 个新增题型各连续生成 **500 道题**（共 3000 题），断言：
     - 无抛出异常、选项去重后均为 4 项、正确答案唯一且存在于 `options` 中。
     - `logic_deduce` 唯一解验证通过、`magic_square` 每行/列/对角线幻和严格相等。
3. **联动与平板验证**：
   - 在英语短文中点击生词加入生词本 → 切到「单词图卡 → 生词本」确认该词已入库并计入 SRS 统计。
   - `cd frontend && npm run build` 确认 `english-readers/*.js` 生成 3 个独立懒加载 chunk；4 组平板视口无横向溢出且主按钮 `>= 44px`。

---

## 实施与验收状态回填（2026-12-25）

- **代码提交**：`e8401b5`（`e8401b55ee147fa47c1e6ea625543ba1e231458c`，已推送 `origin/main`）
- **线上部署**：已生效（镜像 `sha256:7802f2e91ef82d06b3742707a81cee08c4d1366e18f00e831acebf5cc7661e69`，回滚镜像 `sha256:9e5ac69be5a2138635ee5d702abd98d8ab67b682bdf7783c99c41cb7d9f43cc3`）

| 任务 / 验收项 | 状态 | 验证证据与说明 |
| :--- | :--- | :--- |
| L1–L3 英语分级短文 48 篇分包与校验 | 已完成 | `frontend/src/data/english-readers/{index,level1,level2,level3}.js`；`npm run check:en-readers` 通过（L1/L2/L3 各 16 篇，共 48 篇）；独立分包：`level1` `26.22/9.25 kB`、`level2` `37.88/14.92 kB`、`level3` `52.44/21.75 kB` |
| `EnglishReaderModule.vue` 与 `EnglishModule.vue` 入口 | 已完成 | 已接入「📖 分级阅读」Tab，含全文连播/语速 `0.75x/0.9x`/翻译切换、点击单词查词联动 `toggleVocabBookmark` & SRS、`lg+` 双栏、`KeepAlive` 停播 |
| 数学 6 类高年级奥数题型与 3000 题压测 | 已完成 | 沿用现有 `{ cat, tag, prompt, options, answer: <值>, explain }` 契约并追加 `steps`/`visual`；`npm run test:math-brain` **3000 题零异常**，`npm run test` **40/40**（含 16 类 × 2 难度 × 200 次全量压测） |
| `MathBrainModule.vue` 难度分组、画图提示与 SVG 图示 | 已完成 | 支持 1–3/4–6 年级分组、SVG 线段图/标尺图/假设对比条/盈亏条/逻辑排除表/幻方数独棋盘 |
| 构建 budgets 与平板验证 | 已完成 | `npm run build:all`（`2.88s` / PWA `115` 预缓存）、`npm run check:bundle`（主入口 `208.18/69.58 kB`）；`768×1024` & `1024×768` 实测 `english-reader-list/detail` 与 `math-brain` 均 `overflow=0.0px small=0`；`test:tablet`（24/24）、`test:tablet:v2`（68/68）全绿 |
| 校验脚本路径说明 | 已完成（按仓库约定） | 置于根目录 `scripts/check_english_readers.mjs`、`scripts/test_math_brain.mjs` |
| 待人工真机抽检 | 未在真机验证 | 英语短文长句 TTS 连播在安卓平板/iPad 实机上的断句停顿与点击单词入生词本后的跨天 SRS 复习手感待实测 |
