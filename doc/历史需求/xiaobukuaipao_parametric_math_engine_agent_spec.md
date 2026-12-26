# 小步成长乐园（xiaobukuaipao）参数化数学出题引擎完整开发文档（人教版 1~6 年级下册《提优训练》全覆盖）

> **文档定位**：可直接移交编程 Agent（如本地 Coding Agent）独立执行的工程实施规范。
> **代码基准**：`zhuxiaohao/xiaobukuaipao` V2.0.0（commit `2dd4699`），本次仅输出开发文档，未修改仓库源码。
> **规则来源**：PASS 绿卡图书《小学学霸冲A卷·提优训练》人教版 1~6 年级下册（6 册 PDF，每册 36 页，共约 168 课时节次）。
> **核心原则**：100% 原创参数化生成（零原题照搬、零版权风险、零外部图片依赖），答案反推生成保证数学严密性，完全向后兼容现有 `MathPaperModule.vue` 交互与错题本体系。

## 1. 项目现状概述与兼容红线

### 1.1 现有数学互动卷架构（基于源码实测）

| 模块 | 文件路径 | 行数 | 核心职责与现状 |
| :--- | :--- | :--- | :--- |
| 交互试卷前端主视图 | `frontend/src/components/MathPaperModule.vue` | 867 | 负责学期切换（`g1_s1`~`g6_s2`）、大厅选卷、答题交互（6 种 `interaction.kind`）、SVG 视觉组件分发（L196–220）、提交判分、写入错题本与掌握度 |
| 一年级上题库 + 公共判分 | `frontend/src/utils/mathPaper.js` | 1,375 | 导出 `PAPER_UNITS`、`PAPER_MODES`、`generatePaper()`、`gradeQuestion()`、`formatPaperStarRating()`、`formatUserAnswer()`、`formatCorrectAnswer()`、`toWrongQuestionEntry()`；含 22 个出题函数 |
| 一下~六下题库引擎 | `frontend/src/utils/mathPaperHigher.js` | 951 | 导出 `ALL_PAPER_TERMS`、`getHigherTermUnits()`、`getHigherTermModes()`、`generateHigherPaper()`；11 个学期压缩在单文件 951 行内，每单元仅 1~3 个极简文字变体，`visual` 全部为 `null` |
| 数学专用软键盘 | `frontend/src/components/math-paper/MathKeypad.vue` | 83 | 支持 4 种 `keyboardType`：`digits`、`compare`、`math_full`、`decimal`（支持 `.` 和 `-`），尚不支持分数 `/` 或时间 `:` |
| 现有 SVG 视觉组件 | `frontend/src/components/math-paper/*.vue` | 6 个图形组件 | `ClockSVG.vue`、`BraceEquationSVG.vue`、`CounterSVG.vue`、`NumberBondSVG.vue`、`IsometricCubesSVG.vue`、`SceneVisuals.vue`（均仅在 `g1_s1` 使用，高年级未复用） |
| 自动化测试 | `scripts/test_frontend_logic.mjs` | L175–410 | 校验 `generatePaper`、`generateHigherPaper`、`gradeQuestion`、`toWrongQuestionEntry` 与 `mathPaperMastery` 合并逻辑 |

### 1.2 现有 5 大核心瓶颈

1. **题量硬编码偏少**：`mathPaper.js` 中期中 10 题、期末 16 题、单单元 6 题（L20–30, L1175）；`mathPaperHigher.js` 中期中仅 8 题、期末仅 10 题、单单元 6 题（L908–909, L940），无法满足真实提优刷题需求。
2. **无同卷去重机制**：`generatePaper()`（`mathPaper.js:1152–1189`）与 `generateHigherPaper()`（`mathPaperHigher.js:914–949`）在补足题量时使用纯随机 `pick()`，同一套试卷内可能抽到高度相似甚至数字完全相同的重复题。
3. **无难度梯度与课时蓝图**：现有出题器无 `difficulty`（基础 / 变式 / 冲A压轴）分层，无法按「难点突破 → 节节冲A」的递进结构组卷。
4. **高年级零图形支撑**：`mathPaperHigher.js` 所有题目 `visual: null`，导致几何图形、百数表、竖式谜、复式统计表、折线图、数轴、圆柱圆锥等核心考法完全缺失。
5. **缺少思路引导与分步解析**：现有 `explanation` 仅为单句短文本，缺少《提优训练》核心的「难点突破」方法口诀与分步列式解析。

### 1.3 不可破坏的兼容红线

1. **保留全部既有导出签名**：`mathPaper.js` 与 `mathPaperHigher.js` 的现有导出名称、参数顺序与返回结构（`{ modeId, title, questions }`）必须保持兼容，确保 `scripts/test_frontend_logic.mjs` 无需修改旧断言即可通过。
2. **保留存储键格式**：`store.profile.mathPaperMastery` 的键名格式 `${termId}::${modeId}`（`MathPaperModule.vue:586`）与错题本结构 `toWrongQuestionEntry(q)`（`mathPaper.js:1328–1375`）不得破坏。
3. **不新增第三方运行时依赖**：所有图形全部用原生 Vue 3 + 内联 SVG 实现，不引入 ECharts / Chart.js / KaTeX 等重型库，保障离线 PWA 体积与平板触控流畅度。
4. **保持纯客户端零外链**：禁止加载任何外部图片 URL 或外部字体。

## 2. 参数化出题引擎总体架构设计

### 2.1 目标目录结构

```text
frontend/src/utils/math-engine/
  index.js                  # 统一入口：注册表、按学期/模式组卷、对外桥接 API
  prng.js                   # 可复现 Mulberry32 PRNG、整数/小数/分数随机工具、洗牌与不重复采样
  mathHelpers.js            # gcd/lcm、分数化简/运算、安全小数定点运算（消除 0.1+0.2 误差）、干扰项生成器
  blueprint.js              # 组卷蓝图引擎：单元配额分配、难度梯队(1/2/3)、指纹去重与降级兜底
  validators.js             # 题目运行时不变量断言（防 NaN、防重复选项、防非法几何/余数）
  terms/
    g1_s2.js                # 一年级下册（6 单元，24+ 参数化模板）
    g2_s2.js                # 二年级下册（6 单元，24+ 参数化模板）
    g3_s2.js                # 三年级下册（8 单元，26+ 参数化模板）
    g4_s2.js                # 四年级下册（9 单元，28+ 参数化模板）
    g5_s2.js                # 五年级下册（8 单元，26+ 参数化模板）
    g6_s2.js                # 六年级下册（6 单元含总复习，28+ 参数化模板）

frontend/src/components/math-paper/
  HundredGridSVG.vue        # [新增] 百数表挖空 / 4x4 数独 / 格点平移与轴对称
  VerticalAlgoSVG.vue       # [新增] 整数与小数竖式计算 / 竖式图形谜与文字谜
  Geometry2DSVG.vue         # [新增] 平面图形拼组 / 缺砖墙 / 周长面积拼剪 / 三角形角边 / 组合阴影
  DataChartSVG.vue          # [新增] 复式统计表 / 复式条形图 / 单复式折线图
  NumberLineSVG.vue         # [新增] 数轴（负数 / 小数 / 分数定位与区间）
  Solid3DSVG.vue            # [新增] 长方体正方体 / 圆柱圆锥 / 倒置水瓶与排水法示意图
  AbacusAndCoinSVG.vue      # [新增] 人民币面额组合 / 算盘珠子读数
  FractionVisualSVG.vue     # [新增] 分数等分圆饼与长条 / 喝果汁进度杯
```

### 2.2 统一数据契约（100% 兼容 `MathPaperModule.vue`）

#### A. 题目模板定义 `TemplateSpec`

每个具体题型（对应 PDF 中一类可参数化考法）必须注册为标准 `TemplateSpec`：

```js
/**
 * @typedef {Object} TemplateSpec
 * @property {string} id                // 全局唯一模板 ID，如 'g1_s2_u2_extra_cond'
 * @property {string} termId            // 'g1_s2' .. 'g6_s2'
 * @property {number} unit              // 单元号 1..9
 * @property {string} section           // 对应课时节次名称，如 '20以内退位减法·多余条件'
 * @property {1|2|3} difficulty         // 1=基础夯实, 2=变式提升, 3=冲A压轴
 * @property {string} methodTip         // 「难点突破」简短口诀/思路锦囊（<= 60 字）
 * @property {string[]} tags            // 能力标签，如 ['word_problem', 'reverse_calc']
 * @property {(ctx: GenContext) => QuestionObj} generate
 */
```

#### B. 生成的题目对象 `QuestionObj`（在既有字段上做纯增量扩展）

```js
{
  // === 原有必填字段（保持完全兼容）===
  id: 'g1_s2_u2_extra_cond_lx8a2',
  termId: 'g1_s2',
  unit: 2,
  type: 'extra_cond',
  score: 10,
  title: '草地上有 14 只小鸡和 5 只小鸭，跑走了 6 只小鸡，草地上还剩几只小鸡？',
  ttsText: '草地上有14只小鸡和5只小鸭，跑走了6只小鸡，草地上还剩几只小鸡？',
  visual: null, // 或 { component: 'Geometry2DSVG', props: { ... } }
  interaction: {
    kind: 'slots', // 沿用 'slots' | 'choice' | 'match_pairs' | 'draw_count' | 'paint_ordinal' | 'counter_build'
    keyboardType: 'digits', // 扩展支持 'digits' | 'compare' | 'math_full' | 'decimal' | 'fraction' | 'time'
    slots: [{ id: 's1', slotType: 'number', placeholder: '?' }],
    slotLabels: ['只'], // 可选，多槽位时标明含义（如 ['商', '余数'] 或 ['分子', '分母']）
    unitSuffix: '只',
  },
  answer: {
    validSets: [['8']],
    // === 增量可选判分规则 ===
    matchMode: 'exact', // 'exact' | 'numeric' | 'fraction_equiv' | 'unordered_set'
    tolerance: 0,       // matchMode === 'numeric' 时允许的浮点误差（如 0.01）
  },
  explanation: '求“还剩几只小鸡”与“5 只小鸭”无关，去掉多余条件：14 - 6 = 8（只）。',

  // === 增量扩展字段（UI 渐进增强，旧代码自动忽略）===
  templateId: 'g1_s2_u2_extra_cond',
  section: '多余条件应用题',
  difficulty: 2,
  methodTip: '先看问题问谁，划掉和问题无关的多余条件，再列减法算式。',
  steps: [
    '找出有效信息：原有小鸡 14 只，跑走小鸡 6 只',
    '识别多余条件：5 只小鸭与问题无关',
    '列式计算：14 - 6 = 8（只）',
  ],
  fingerprint: 'g1_s2_u2_extra_cond:14:6', // 同卷去重指纹
}
```

### 2.3 核心引擎机制

1. **答案反推生成（Reverse Construction）**：
   - 严禁“先随机生成条件再硬算看能不能整除”。例如：有余数除法先随机定除数 $d \in [3, 9]$、商 $q \in [2, 9]$、余数 $r \in [1, d-1]$，再反算被除数 $N = d \cdot q + r$；分数约分先定最简分数 $\frac{p}{q}$（满足 $\gcd(p, q)=1$）和公因数 $k \in [2, 6]$，反推原分数 $\frac{pk}{qk}$；鸡兔同笼先定鸡 $c$、兔 $r$，反推总头数 $H=c+r$ 与总脚数 $F=2c+4r$。
2. **定点小数运算（Zero Floating-Point Drift）**：
   - 在 `mathHelpers.js` 提供 `decAdd(a, b, scale)`、`decSub`、`decMul`、`decDiv` 与 `formatNum(n, maxDec)`，内部全部按 $10^{\text{scale}}$ 转整数计算后再还原字符串，彻底杜绝 `0.1 + 0.2 = 0.30000000000000004`。
3. **组卷蓝图与题量档位（Blueprint Presets）**：
   - **单元专项**：默认 **标准练 10 题**（难度分布 4 基础 / 4 变式 / 2 冲A），大厅可选 **精简 6 题** 或 **冲A提优 15 题**。
   - **期中模拟卷**：默认 **16 题**（覆盖前半学期全部单元，每单元保底 2~3 题，难度配比 50% 基础 / 35% 变式 / 15% 冲A）。
   - **期末模拟卷**：默认 **24 题**（覆盖全册全部单元，每单元保底 2~3 题，压轴固定含 3~4 道跨知识点冲A题）。
   - **同卷去重算法**：每个模板在生成时构造 `fingerprint`；组卷器维护 `usedFingerprints = new Set()` 与 `usedTemplates = new Map()`，优先选择未用过的模板；若碰撞则最多重试 12 次，仍碰撞则记录降级而不死循环。
4. **种子化随机（Deterministic Seeding）**：
   - 组卷入口支持 `options = { count, difficultyMix, seed }`；传入数字 `seed` 时使用 Mulberry32 PRNG，便于自动化回归测试与未来“分享同一张试卷”功能。

## 3. 人教版 1~6 年级下册《提优训练》全套参数化出题规则蓝图

以下 6 张完整蓝图严格对应 6 册 PDF 的目录与每节「难点突破 + 节节冲A」考法。编程 Agent 须按表逐一实现 `terms/g1_s2.js` ~ `terms/g6_s2.js`。

### 3.1 一年级下册（`g1_s2`，6 单元，24 模板）

| 单元 | 模板 ID | 对应课时/考法 | 难度 | 反推生成约束（数学不变量） | 交互 `kind` | 视觉组件 | 「难点突破」口诀 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | `g1_s2_u1_shape_count` | 认识平面图形与组合计数 | 1 | 随机组合 3~5 种基础图形（长方/正方/三角/圆/平行四边形），总数 $\in [6,12]$，指定问某一种的数量 | `slots` | `Geometry2DSVG` | 按顺序边数边做记号，分清长方形和正方形 |
| U1 | `g1_s2_u1_brick_gap` | 补砖墙（缺了几块砖） | 2 | 4~6 行错缝砌砖墙，每行标准砖数 $W \in [5,7]$，挖空中间 2~3 行连续缺口，逐行用 $W - \text{已有}$ 求和 | `slots` | `Geometry2DSVG` | 先数完整的一行有几块，再一行一行算缺少的块数 |
| U1 | `g1_s2_u1_tangram_pair` | 七巧板拼组辨析 | 2 | 七巧板 7 块固定构成（5 个三角形+1 正方形+1 平行四边形），考“2 个完全相同的三角形能拼成什么”或图形编号识别 | `choice` | `Geometry2DSVG` | 两个完全一样的三角形，重合长边或短边可拼成正方形、大三角形或平行四边形 |
| U1 | `g1_s2_u1_cube_opposite` | 展开图找对面（折正方体） | 3 | 生成标准 1-4-1 型 6 格展开图，填 1~6 不重复数字，用固定对面映射表 `(0↔2, 1↔3, 4↔5)` 提问某数字对面 | `slots` | `Geometry2DSVG` | 同一排“隔一个就是对面”，剩下两头互为对面 |
| U2 | `g1_s2_u2_sub20_break10` | 20 以内退位减法（破十法） | 1 | $a \in [11,18]$，$b \in [a-9, 9]$（保证个位不够减），先算 $10-b$ 再加 $a-10$，双槽位填过程或单槽位填结果 | `slots` | `NumberBondSVG` | 破十法：把十几分成 10 和几，先用 10 减，再把剩下的合起来 |
| U2 | `g1_s2_u2_extra_cond` | 含多余条件的减法应用题 | 2 | 主体 $A$ 总数 $T \in [11,18]$，减少 $k \in [T-9, 9]$；干扰主体 $B$ 数量 $d \in [3,9]$ 明确不参与运算，答案 $T-k$ | `slots` | `null` | 先看问题问谁，划掉与问题无关的多余信息再列式 |
| U2 | `g1_s2_u2_compare_diff` | 求一个数比另一个数多/少几 | 2 | 大数 $M \in [11,18]$，小数 $m \in [4,9]$，差 $M-m \ge 3$；随机切换“多几”或“少几”问法 | `slots` | `BraceEquationSVG` | 比多比少都用减法：大数减小数等于相差数 |
| U2 | `g1_s2_u2_max_fill` | 括号里最大能填几（20 以内） | 3 | 形如 `15 - □ > 7` 或 `□ + 6 < 14`，先求临界等式解 $x_0$，最大整数解为 $x_0 - 1$（保证 $\ge 1$） | `slots` | `null` | 先把大于/小于号看成等号算出临界数，再减 1 得最大整数 |
| U3 | `g1_s2_u3_place_read` | 100 以内数的组成与读写 | 1 | $t \in [2,9], o \in [0,9]$，$N = 10t+o$；计数器读数或“由 $t$ 个十和 $o$ 个一组成” | `slots` | `CounterSVG` | 几个十就在十位写几，几个一就在个位写几，没有用 0 占位 |
| U3 | `g1_s2_u3_hundred_grid` | 百数表局部截块填数 | 2 | 选锚点 $r \in [2,8], c \in [2,8]$，截取十字或 2×2 局部块，给 1 个已知数求上下（$\pm 10$）左右（$\pm 1$）挖空数 | `slots` | `HundredGridSVG` | 百数表里：左右相邻相差 1，上下相邻相差 10 |
| U3 | `g1_s2_u3_relative_size` | 多一些/多得多/少一些/少得多 | 2 | 基准数 $x \in [25,75]$；生成 3 个选项：接近值（$\pm [3,7]$）、悬殊值（$\pm [25,45]$）、反向值，确保唯一匹配描述 | `choice` | `null` | 相差很小用“多/少一些”，相差很大用“多/少得多” |
| U3 | `g1_s2_u3_bead_make_num` | 用 $k$ 颗珠子摆两位数（最值/个数） | 3 | 珠子数 $k \in [4,9]$，能摆出的两位数共 $k$ 个（十位 $1..k$），最大为 $10k$，最小为 $10 + (k-1)$ | `slots` | `CounterSVG` | 把珠子全放十位得最大数；十位放 1 颗其余放个位得最小数 |
| U4 | `g1_s2_u4_oral_add_sub` | 100 以内口算加减（含进退位） | 1 | 随机生成两位数加减一位数或整十数，结果 $\in [10,99]$ | `slots` | `null` | 相同数位才能相加减，个位满十向十位进 1，不够减向十位借 1 |
| U4 | `g1_s2_u4_vertical_calc` | 100 以内笔算竖式填空 | 2 | 进位加法或退位减法，$a,b \in [15,79]$，答案 $\in [12,98]$，展示标准竖式并挖空结果 | `slots` | `VerticalAlgoSVG` | 相同数位对齐，从个位算起，别忘了进位小 1 或退位点 |
| U4 | `g1_s2_u4_vertical_puzzle` | 竖式图形谜（求图形代表的数字） | 3 | 先定合法两位数竖式（唯一解，个位无歧义），将其中一个数位替换为图形符号（★/▲），求符号代表的数字 $d \in [1,9]$ | `slots` | `VerticalAlgoSVG` | 从个位入手推理，注意是否发生进位或退位 |
| U4 | `g1_s2_u4_package_sub` | 同数连减（装袋问题） | 2 | 每袋装 $m \in [4,8]$ 个，袋数 $q \in [3,5]$，余 $r \in [1,m-1]$，总数 $N = mq+r$，问“最多能装满几袋” | `slots` | `null` | 每次减去同样多的数，减了几次就能装满几袋，剩下的不够装一袋 |
| U5 | `g1_s2_u5_qty_relation` | 求比一个数多/少几的数 | 1 | 基准量 $A \in [15,65]$，差量 $d \in [5,25]$，保证结果 $\in [10,95]$；区分“谁多谁少”再决定加减 | `slots` | `BraceEquationSVG` | 先判断求大数还是求小数：求大数用加法，求小数用减法 |
| U5 | `g1_s2_u5_two_step_rel` | 连续两问数量关系应用题 | 2 | 第一步算 $B = A \pm d$，第二步算 $A + B$；两空槽位分别填两个问题答案 | `slots` | `null` | 第一问的结果就是第二问的条件，按顺序分两步算 |
| U5 | `g1_s2_u5_give_equal` | 移多补少（给几个同样多） | 3 | 差值 $2k$ 为偶数（$k \in [3,9]$），甲 $= B + 2k$，乙 $= B$，问甲给乙几个两人同样多（答案 $k$） | `slots` | `BraceEquationSVG` | 先算出相差多少，再把相差的一半分给少的一方 |
| U5 | `g1_s2_u5_queue_overlap` | 排队问题（前后加自己） | 3 | 前面 $a \in [4,12]$ 人、后面 $b \in [4,12]$ 人，总人数 $a+b+1$；或从前数第 $a$、从后数第 $b$，总人数 $a+b-1$ | `slots` | `null` | “前有几、后有几”要加 1；“从前第几、从后第几”重复数了自己要减 1 |
| U6 | `g1_s2_u6_rmb_convert` | 人民币复名数换算 | 1 | $y \in [1,9]$ 元 $j \in [1,9]$ 角 $\leftrightarrow (10y+j)$ 角；或角与分换算 | `slots` | `AbacusAndCoinSVG` | 1 元 = 10 角，1 角 = 10 分，元换角添一个 0 |
| U6 | `g1_s2_u6_rmb_change` | 欢乐购物街（付钱与找零） | 2 | 选 2 件商品单价（如 $3$ 元 $5$ 角 + $4$ 元 $8$ 角），付整张 $10$ 元或 $20$ 元，求应付或找回（分元/角两空） | `slots` | `AbacusAndCoinSVG` | 元加元、角加角，满 10 角换成 1 元；不够减时拆 1 元当 10 角 |
| U6 | `g1_s2_u6_rmb_exact_pay` | 刚好买哪两样（组合凑整） | 3 | 给定预算 $T$（如 15 元）和 4 件商品价格，其中有且仅有一对商品价格之和恰好等于 $T$ | `choice` | `AbacusAndCoinSVG` | 固定一件商品，用总钱数减去它的价格，看剩下的是否正好对应另一件 |
| U6 | `g1_s2_u6_rmb_exchange` | 人民币换币张数 | 2 | 1 张大额（20/50/100 元）换小额（5/10/20 元），保证整除，求张数 | `slots` | `AbacusAndCoinSVG` | 看大面值里包含几个小面值，用总数除以小面值 |

### 3.2 二年级下册（`g2_s2`，6 单元，24 模板）

| 单元 | 模板 ID | 对应课时/考法 | 难度 | 反推生成约束（数学不变量） | 交互 `kind` | 视觉组件 | 「难点突破」口诀 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | `g2_s2_u1_clock_exact` | 认识几时几分（精确到 5 分/1 分） | 1 | $h \in [1,12]$，$m \in \{5,10,\dots,55\}$ 或任意 1~59 分，双槽位填 `时` 和 `分` | `slots` | `ClockSVG` | 时针刚走过几就是几时，分针走一大格是 5 分、一小格是 1 分 |
| U1 | `g2_s2_u1_elapsed_time` | 经过时间计算（同小时与跨小时） | 2 | 起点 $(h_1, m_1)$，跨度 $\Delta m \in \{15,20,25,30,35,40,45,50\}$，终点 $(h_2, m_2)$，给起止求经过或给起点+经过求终点 | `slots` | `ClockSVG` | 跨小时先补到整时，再加整时后的分钟数 |
| U1 | `g2_s2_u1_time_unit` | 时分秒单位换算与比较 | 1 | $1\text{时}=60\text{分}$，$1\text{分}=60\text{秒}$，比较如 `1时20分 ○ 90分` | `slots` | `null` | 先统一成较小单位（分或秒），再比大小 |
| U1 | `g2_s2_u1_schedule_infer` | 时刻表推理（哪段时间做某事） | 3 | 给定 3 段不重叠活动时间表，问某个具体时刻（钟面显示）正在做什么 | `choice` | `ClockSVG` | 先读出钟面时刻，再对照时间段排除不在范围内的选项 |
| U2 | `g2_s2_u2_div_rem_basic` | 有余数的除法（双槽位商和余数） | 1 | 除数 $d \in [3,9]$，商 $q \in [2,9]$，余数 $r \in [1,d-1]$，被除数 $N = dq+r$ | `slots` | `null` | 想除数的乘法口诀，积要最接近且小于被除数，余数必须比除数小 |
| U2 | `g2_s2_u2_max_rem_reverse` | 余数最大时求被除数 | 2 | 已知 `□ ÷ d = q …… △`，除数 $d \in [4,9]$，商 $q \in [3,9]$，最大余数 $r_{\max}=d-1$，最大被除数 $dq+d-1$ | `slots` | `null` | 余数最大比除数小 1，再用“商×除数+余数”算出被除数 |
| U2 | `g2_s2_u2_ceil_floor` | 租船“进一法”与买物“去尾法” | 2 | 总数 $N = dq+r$（$r \in [1,d-1]$）；随机切换“至少租几条船（$q+1$）”或“最多买几本（$q$）” | `slots` | `null` | 坐船装车剩下的也要装，用“进一法”商+1；买东西钱不够买一件，用“去尾法”只取商 |
| U2 | `g2_s2_u2_cycle_pattern` | 周期规律问题（第 $N$ 个是什么） | 3 | 周期长度 $p \in [3,5]$（如红黄蓝绿循环），目标位 $N = pq+r$（$q \in [4,9]$），$r=0$ 取周期最后一个，否则取第 $r$ 个 | `choice` | `SceneVisuals` | 先找一组有几个，用总数除以每组个数，看余数定位置，无余数看最后一个 |
| U3 | `g2_s2_u3_mult_div_rel` | 倍的认识与乘除应用 | 1 | 1 倍量 $a \in [3,9]$，倍数 $k \in [2,8]$，总数 $a \cdot k$；随机问“是几倍”或“是多少” | `slots` | `BraceEquationSVG` | 求一个数是另一个数的几倍用除法；求一个数的几倍是多少用乘法 |
| U3 | `g2_s2_u3_two_step_mix` | 乘加/乘减/除加两步应用题 | 2 | 如买 $k$ 支单价 $p$ 元的笔再买 1 本 $c$ 元的书（或还剩多少元），保证结果正整数 | `slots` | `null` | 先找中间隐藏问题，算出第一步再算第二步 |
| U3 | `g2_s2_u3_age_multiple` | 几年前/几年后年龄倍数问题 | 3 | 设目标年子龄 $c \in [4,8]$，母龄 $k \cdot c$（$k \in [3,5]$），偏移 $\Delta \in [1,4]$ 年，反推今年年龄 | `slots` | `null` | 每过一年，两人的年龄同时增加 1 岁，但年龄差永远不变 |
| U3 | `g2_s2_u3_restore_wrong` | 将错就错（把除号看成乘号/减号） | 3 | 先定正确式 `A ÷ d = q`，若看成 `A - d = wrong`（已知 `wrong`），先算 $A = \text{wrong} + d$ 再算 $q = A \div d$ | `slots` | `null` | 先按“错误的算法”倒推出原来的未知数，再按正确算式重新计算 |
| U4 | `g2_s2_u4_abacus_read` | 万以内数与算盘读数 | 1 | 4 位数 $N \in [1020,9876]$（含中间 0 或末尾 0），算盘上珠 1 颗表 5、下珠 1 颗表 1 | `slots` | `AbacusAndCoinSVG` | 算盘上一颗上珠表示 5，一颗下珠表示 1，空档表示 0 |
| U4 | `g2_s2_u4_approx_num` | 近似数（约是几千/几百） | 2 | 选整千 $T \in \{2000,\dots,9000\}$ 偏移 $\pm [12, 180]$，或选 4 个数中最接近某整千的数 | `choice` | `null` | 看这个数离哪个整百或整千更近，相差越小越接近 |
| U4 | `g2_s2_u4_digit_compose` | 用 4 张数字卡片组最大/最小/读零四位数 | 2 | 给定含 1 个 0 的 4 张不重复数字卡，问最大四位数、最小四位数（0 不能在首位）或只读一个零的数 | `slots` | `null` | 组最大数从大到小排；组最小数把非零最小数放首位，其余从小到大排 |
| U4 | `g2_s2_u4_hundred_calc` | 整百整千数加减与估算够不够 | 2 | 两件商品价格 $p_1, p_2 \in [210, 680]$，预算 $B$ 严格高于上界或低于下界（确保估算无歧义） | `choice` | `null` | 问“够不够”往大估都够就一定够；往小估都不够就一定不够 |
| U5 | `g2_s2_u5_add_sub_3digit` | 三位数加减三位数（连续进退位） | 1 | $a,b \in [125, 875]$，保证至少一次进位或隔位退位（如 $503 - 268$） | `slots` | `VerticalAlgoSVG` | 隔位退位减法：十位是 0 先向百位借 1 当 10，再借 1 给个位，十位剩 9 |
| U5 | `g2_s2_u5_vertical_puzzle3` | 三位数竖式谜 | 3 | 先生成合法 3 位数加/减竖式，隐藏 1~2 个有唯一推理链的数位 | `slots` | `VerticalAlgoSVG` | 从个位或最高位找突破口，结合进退位逐位锁定 |
| U5 | `g2_s2_u5_sudoku_4x4` | 4×4 推理数独（每行每列 1~4 不重复） | 3 | 基于合法 4×4 拉丁方随机行列置换，保留 9~10 个提示数，确保目标格 `★` 所在行+列恰好出现 3 个不同数，唯一确定 | `slots` | `HundredGridSVG` | 先看空格所在的行和列已经出现哪三个数，剩下的那一个就是答案 |
| U5 | `g2_s2_u5_logic_match` | 三人/三物简单逻辑推理 | 2 | 3 人与 3 物一一对应，给出 1 条肯定线索 + 1 条否定线索，问指定人的对应物 | `choice` | `null` | 先把确定的线索连线排除，再根据否定线索推出剩下两个 |
| U6 | `g2_s2_u6_comic_two_step` | 数学连环画图文两步应用题 | 2 | 用分镜文字+数值表达连环画场景（如买票、分水果、换购），两步运算得结果 | `slots` | `null` | 按画面顺序读懂每幅图的条件变化，再分步列式 |
| U6 | `g2_s2_u6_rope_cut` | 剪绳子与爬楼梯（段数与次数） | 3 | 剪 $k \in [3,7]$ 次得 $k+1$ 段（或爬到 $n$ 楼走 $n-1$ 层），结合每段长度/每层时间求总长/总时 | `slots` | `NumberLineSVG` | 剪的段数 = 次数 + 1；从 1 楼爬到 n 楼走的层数 = n - 1 |
| U6 | `g2_s2_u6_weight_balance` | 天平等量代换（克与千克） | 2 | 如 1 个西瓜 = $k$ 个菠萝，1 个菠萝 = $m$ 个苹果，求 1 个西瓜等于几个苹果（$k \cdot m$） | `slots` | `null` | 找中间桥梁做等量代换，把大单位一步步换成小单位 |
| U6 | `g2_s2_u6_interval_trees` | 植树间隔入门（两端都种） | 3 | 总长 $L = d \cdot n$（$d \in [3,6], n \in [4,8]$），两端都种树，棵数 $= n + 1$ | `slots` | `NumberLineSVG` | 两端都种时：棵数 = 间隔数 + 1 |

### 3.3 三年级下册（`g3_s2`，8 单元，26 模板）

| 单元 | 模板 ID | 对应课时/考法 | 难度 | 反推生成约束（数学不变量） | 交互 `kind` | 视觉组件 | 「难点突破」口诀 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | `g3_s2_u1_symmetry_id` | 轴对称图形与对称轴条数 | 1 | 从标准几何/汉字/字母库随机抽取（长方形 2、正方形 4、等边三角形 3、圆无数、平行四边形 0），辨析是否轴对称或对称轴数量 | `choice` | `Geometry2DSVG` | 对折后两边完全重合就是轴对称图形，平行四边形不是轴对称图形 |
| U1 | `g3_s2_u1_translate_rotate` | 平移与旋转现象辨析 | 1 | 4 个生活情境（电梯/推拉窗/风车/时钟指针等），选出唯一属于平移或旋转的一项 | `choice` | `null` | 平移沿直线移动方向不变；旋转绕着固定点或轴转动 |
| U1 | `g3_s2_u1_paper_cut` | 剪纸展开图形推理 | 3 | 沿对称轴对折 1 次后剪出半边图案，选择展开后的完整对称图形 | `choice` | `Geometry2DSVG` | 找准折痕就是对称轴，展开后左右镜像对称 |
| U2 | `g3_s2_u2_div_digits` | 判断商是几位数（$\square$ 里填几） | 2 | 形如 `□36 ÷ d`，除数 $d \in [4,9]$；商是三位数最小填 $d$，商是两位数最大填 $d-1$ | `slots` | `null` | 比较被除数最高位和除数：大于等于除数商是三位数，小于除数商是两位数 |
| U2 | `g3_s2_u2_div_zero_mid` | 商中间或末尾有 0 的除法 | 2 | 先定除数 $d \in [3,8]$、商 $q = 100a + c$（十位 0）或 $100a + 10b$（个位 0），反算被除数 $N = dq$ | `slots` | `VerticalAlgoSVG` | 除到哪一位不够商 1，就在那一位上商 0 占位 |
| U2 | `g3_s2_u2_div_estimate` | 一位数除法估算与验算 | 1 | $N = d \cdot 10k \pm \delta$（$|\delta| \le 4$），估成整十数 $10k$ | `slots` | `null` | 把被除数看成最接近且能被除数整除的整百或几百几十数 |
| U2 | `g3_s2_u2_unitary_method` | 归一与归总两步应用题 | 3 | 归一：先定单价/单效 $u \in [12,35]$，给 $n_1$ 份总和 $u n_1$，求 $n_2$ 份；归总：先定总量 $T = a \cdot b = c \cdot x$ | `slots` | `null` | 归一先用除法求“1 份量”；归总先用乘法求“总量” |
| U3 | `g3_s2_u3_rect_perim` | 长方形和正方形周长（正反求） | 1 | 长 $a \in [8,25]$，宽 $b \in [4,a-2]$；正求 $2(a+b)$ 或已知周长与长反求宽 $P/2 - a$ | `slots` | `Geometry2DSVG` | 长方形周长 = (长+宽)×2；已知周长求宽先除以 2 再减长 |
| U3 | `g3_s2_u3_wall_fence` | 靠墙围篱笆最短问题 | 2 | 长 $a > b$，一面靠墙围长方形，问最少需要多长篱笆：长靠墙，答案 $a + 2b$ | `slots` | `Geometry2DSVG` | 要使篱笆最短，应把长边靠墙，只需算 1 条长 + 2 条宽 |
| U3 | `g3_s2_u3_cut_max_sq` | 长方形剪最大正方形（求剩余周长） | 3 | 长 $a \in [12,24]$，宽 $b \in [6,a-3]$，剪下边长 $b$ 的正方形，剩下长方形周长 $= 2(b + (a-b)) = 2a$ | `slots` | `Geometry2DSVG` | 最大正方形的边长等于原长方形的宽，画图算出剩余部分的新长和新宽 |
| U3 | `g3_s2_u3_stair_perim` | 凹凸/阶梯图形平移转化求周长 | 3 | 阶梯形或凹槽形，外框长 $a$、宽 $b$；阶梯形周长 $= 2(a+b)$，凹槽深 $h$ 周长 $= 2(a+b)+2h$ | `slots` | `Geometry2DSVG` | 用平移法把不规则线段移成完整长方形，凹进去的两条边别忘加上 |
| U4 | `g3_s2_u4_area_unit` | 面积单位换算（$\text{m}^2/\text{dm}^2/\text{cm}^2$） | 1 | 相邻进率 100，跨级 10000，如 $k\,\text{m}^2 = 100k\,\text{dm}^2$ | `slots` | `null` | 相邻常用面积单位进率是 100，大化小乘 100，小化大除以 100 |
| U4 | `g3_s2_u4_area_basic` | 长方形和正方形面积（含铺地砖） | 2 | 房间长 $A$、宽 $B$ 均为地砖边长 $s$ 的整数倍，所需块数 $= (A/s) \times (B/s)$（注意单位换算） | `slots` | `Geometry2DSVG` | 铺地砖先统一单位，再用房间总面积除以一块地砖的面积 |
| U4 | `g3_s2_u4_area_expand` | 长/宽增加求原面积（冲A） | 3 | 原长 $a$、宽 $b$，长增加 $\Delta a$ 后面积增加 $\Delta S = \Delta a \cdot b$，给 $\Delta a, \Delta S$ 和原长 $a$，先求宽 $b=\Delta S/\Delta a$ 再求原面积 $ab$ | `slots` | `Geometry2DSVG` | 画图看增加的小长方形：增加的面积 ÷ 增加的长 = 原来的宽 |
| U4 | `g3_s2_u4_area_overlap` | 两个长方形重叠阴影/总面积 | 3 | 总面积 $= S_1 + S_2 - S_{\text{重叠}}$，全部保证整数尺寸 | `slots` | `Geometry2DSVG` | 重叠部分被算了两次，总覆盖面积等于两块面积之和减去重叠面积 |
| U5 | `g3_s2_u5_double_table` | 复式统计表读数与求和/比差 | 1 | 生成 2 组（如男生/女生）× 4 项（如阅读/运动/画画/音乐）整数表，提问某行总计、某列差值或最受欢迎项目 | `slots` | `DataChartSVG` | 先横看项目、竖看分组，找准交叉格再计算 |
| U5 | `g3_s2_u5_table_missing` | 复式统计表补全缺失项 | 2 | 给出总计与其余 3 项，反推表格中标注 `?` 的缺失数据 | `slots` | `DataChartSVG` | 用该行（或该列）的总计减去已知各项即可求出空缺数 |
| U6 | `g3_s2_u6_leap_year` | 平年与闰年判定（含整百年） | 1 | 4 个年份含 1 个闰年（如 2024/2000）与 3 个平年（含整百年陷阱如 1900/2100） | `choice` | `null` | 普通年能被 4 整除是闰年；整百年必须能被 400 整除才是闰年 |
| U6 | `g3_s2_u6_24h_convert` | 12 时与 24 时计时法互化 | 1 | 下午 $h \in [1,11]$ 时 $m$ 分 $\leftrightarrow (h+12):m$ | `slots` | `ClockSVG` | 下午/晚上转 24 时计时法：去掉时间词，小时数加 12 |
| U6 | `g3_s2_u6_cross_day` | 跨午夜/跨日经过时间计算 | 3 | 如昨晚 21:30 到次日 7:15，分段算至 24:00 再加次日时间（双槽位 `小时`、`分`） | `slots` | `NumberLineSVG` | 跨天时间分两段算：先算第一天到 24 时，再加第二天的时间 |
| U6 | `g3_s2_u6_weekday_calc` | 日历推算星期几 | 3 | 已知某月 1 日是星期 $w$，问同月第 $d$ 日（$d \in [15,31]$）是星期几：$(w + d - 1) \bmod 7$ | `choice` | `null` | 经过天数 = 结束日期 - 开始日期，除以 7 看余数往后推 |
| U7 | `g3_s2_u7_dec_compare` | 一位小数大小比较（含单位） | 1 | 比较如 `2.8 ○ 3.1` 或 `0.9 米 ○ 8 分米` | `slots` | `NumberLineSVG` | 先比整数部分，整数相同再比小数部分第一位；有单位先统一 |
| U7 | `g3_s2_u7_dec_add_sub` | 一位小数竖式加减（含整数减小数） | 2 | $a, b$ 为一位小数（定点整数表示），含如 `10 - 3.6` 借位易错型 | `slots` | `VerticalAlgoSVG` | 小数点对齐就是相同数位对齐；整数减小数把整数补成 `.0` |
| U7 | `g3_s2_u7_dec_wrong_dot` | 错看小数位/错加反推原数 | 3 | 如把小数 $x$ 的小数部分看错或加数看错，用结果倒推正确和/差 | `slots` | `null` | 先用错误结果倒推出另一个没看错的数，再代回正确算式 |
| U8 | `g3_s2_u8_venn_total` | 重叠问题（容斥原理求总人数） | 2 | 集合 $A \in [12,28]$，$B \in [12,28]$，交集 $C \in [4, \min(A,B)-3]$，总数 $= A + B - C$ | `slots` | `Geometry2DSVG` | 总人数 = 参加 A 的 + 参加 B 的 - 两项都参加的 |
| U8 | `g3_s2_u8_venn_overlap` | 重叠问题反求重叠部分（木板拼接） | 3 | 两块木板长 $L_1, L_2$，钉在一起总长 $T < L_1+L_2$，重叠长度 $= L_1+L_2-T$ | `slots` | `Geometry2DSVG` | 重叠部分长度 = 两块木板原长之和 - 拼接后的总长度 |

### 3.4 四年级下册（`g4_s2`，9 单元，28 模板）

| 单元 | 模板 ID | 对应课时/考法 | 难度 | 反推生成约束（数学不变量） | 交互 `kind` | 视觉组件 | 「难点突破」口诀 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | `g4_s2_u1_brackets_order` | 含小括号与中括号的四则混合运算 | 1 | 先定各步整除关系，保证每步均为正整数，如 `a × [b - (c + d)]` | `slots` | `null` | 先算小括号，再算中括号，同级从左到右，先乘除后加减 |
| U1 | `g4_s2_u1_rent_boat` | 租船/租车最省钱方案 | 3 | 大船限乘 $c_1$ 租金 $p_1$（人均更便宜），小船限乘 $c_2$ 租金 $p_2$，总人数 $N$，程序穷举所有 $(x,y)$ 组合取合法最小总价并验证唯一最优 | `slots` | `null` | 先比人均租金多租便宜的，再尽量坐满不留空位，微调方案比总价 |
| U1 | `g4_s2_u1_merge_expr` | 分步算式合并为综合算式 | 2 | 给出 2~3 步分步算式，选出括号使用完全正确的综合算式 | `choice` | `null` | 按运算顺序决定要不要加括号，先算加减后算乘除必须添括号 |
| U2 | `g4_s2_u2_obs_views` | 观察物体（三视图匹配） | 2 | 4~6 个小正方体合法堆叠矩阵（复用 `isValidCubeGrid`），选出从前面/上面/左面看到的平面图 | `choice` | `IsometricCubesSVG` | 固定观察方向，把每一列最高看到的层数投影到平面上 |
| U2 | `g4_s2_u2_obs_same_view` | 不同摆法同视图判断 | 3 | 判断拿走/添上哪块正方体后，从左面或前面看到的图形不变 | `choice` | `IsometricCubesSVG` | 只要不改变该方向投影的最高层数，图形就保持不变 |
| U3 | `g4_s2_u3_add_sub_law` | 加减法运算律简算（凑整与连减） | 1 | 凑百/凑千型（如 $236 + 178 + 64$ 或 $542 - 127 - 73$），确保末尾互补为 100 | `slots` | `null` | 加法找好朋友凑整百；连减等于减去后两个数的和 |
| U3 | `g4_s2_u3_mul_dist` | 乘法分配律（拆数/提公因数） | 2 | 覆盖 `a×b + a×c`、`99×a + a`、`101×a`、`25×44`、`125×88` 五类经典结构 | `slots` | `null` | 看到 25 找 4，看到 125 找 8；有相同因数就提取公因数 |
| U3 | `g4_s2_u3_div_law` | 连除性质简算 | 2 | 先定 $a \in \{2,4,5,8\}, b \in \{5,25,125\}$ 使 $ab \in \{10,100,1000\}$，被除数 $N = k \cdot ab$ | `slots` | `null` | 一个数连续除以两个数，等于除以这两个数的积 |
| U3 | `g4_s2_u3_wrong_dist` | 漏乘括号内项的差值问题 | 3 | 把 `a × (□ + b)` 错算成 `a × □ + b`，结果比正确值少 $(a-1)b$（与 `□` 无关） | `slots` | `null` | 用乘法分配律展开正确算式，对比错误算式直接相减消去未知数 |
| U4 | `g4_s2_u4_dec_shift` | 小数点移动规律（乘除 10/100/1000） | 1 | 定点小数 $x$ 移动 $1..3$ 位，给出方向和倍数求结果 | `slots` | `null` | 右移扩大（乘 10/100/1000），左移缩小（除以 10/100/1000），位数不够补 0 |
| U4 | `g4_s2_u4_dec_unit` | 小数与复名数单位换算 | 2 | 长度/质量/面积/货币（进率 10/100/1000），如 `3千克50克 = ? 千克`（`3.05`） | `slots` | `null` | 高级化低级乘进率，低级化高级除以进率，注意小数点左移补 0 |
| U4 | `g4_s2_u4_approx_range` | 近似数反推原两位小数最大/最小值 | 3 | 已知两位小数四舍五入保留一位小数是 $x.y$，最大为 $x.y4$（四舍），最小为 $(x.y - 0.1) + 0.05$（五入） | `slots` | `NumberLineSVG` | “四舍”得最大，末尾补 4；“五入”得最小，前一位减 1 末尾补 5 |
| U4 | `g4_s2_u4_dec_count_unit` | 小数计数单位与性质辨析 | 1 | 如 `3.45` 里有几个 `0.01`（`345`），或在末尾添 0 大小不变但计数单位变 | `slots` | `null` | 小数末尾添 0 或去 0 大小不变，但计数单位会改变 |
| U5 | `g4_s2_u5_tri_sides` | 三角形三边关系（第三边范围） | 2 | 给定两边 $a, b$（$a > b$），第三边整数范围 $(a-b, a+b)$，问第三边最长（$a+b-1$）或最短（$a-b+1$） | `slots` | `Geometry2DSVG` | 三角形任意两边之和大于第三边，任意两边之差小于第三边 |
| U5 | `g4_s2_u5_tri_angle` | 三角形内角和与等腰三角形求角 | 2 | 锐/直/钝或等腰三角形，给定顶角求底角 $(180^\circ - \alpha)/2$ 或给定底角求顶角（保证各角 $>0^\circ$ 且整度） | `slots` | `Geometry2DSVG` | 三角形内角和 180°，直角三角形两锐角之和 90°，等腰三角形两底角相等 |
| U5 | `g4_s2_u5_tri_classify` | 遮挡三角形露一角判类型 | 2 | 露出的角是钝角→一定是钝角三角形；直角→一定是直角三角形；锐角→三种都有可能 | `choice` | `Geometry2DSVG` | 看到钝角或直角可直接定型；只看到一个锐角无法确定类型 |
| U5 | `g4_s2_u5_poly_angles` | 多边形内角和（三角形分割法） | 3 | $n \in [4,8]$ 边形，内角和 $= (n-2) \times 180^\circ$，或已知内角和反求边数 $n$ | `slots` | `Geometry2DSVG` | 从一个顶点连对角线，n 边形可分成 (n-2) 个三角形，内角和 = (n-2)×180° |
| U6 | `g4_s2_u6_dec2_calc` | 两位小数加减法（含数位不同） | 1 | 如 `12.5 - 3.78`、`6.48 + 5.7`，定点运算确保精确 | `slots` | `VerticalAlgoSVG` | 小数点对齐，小数部分位数不同时在末尾补 0 再算 |
| U6 | `g4_s2_u6_dec_shortcut` | 小数加减混合简算 | 2 | 凑整配对如 `3.27 + 4.85 + 6.73` 或 `15.6 - 2.38 - 7.62` | `slots` | `null` | 整数的加法交换律、结合律和连减性质对小数同样适用 |
| U6 | `g4_s2_u6_dec_puzzle` | 小数加减竖式谜 | 3 | 先定合法两位小数竖式，挖空 1~2 个唯一推理数位 | `slots` | `VerticalAlgoSVG` | 小数点先对齐，从最右边百分位起结合进退位倒推 |
| U7 | `g4_s2_u7_grid_move` | 格点平移格数读取 | 1 | 网格图画出图形原位置与虚线新位置，找同一对应点计算向右/向下平移了几格 | `slots` | `HundredGridSVG` | 数平移格数要紧盯同一个顶点，不能数两个图形中间的空隙 |
| U7 | `g4_s2_u7_irregular_area` | 利用平移转化求不规则阴影面积 | 3 | 网格中将凸出半圆/三角形平移补入凹陷处，拼成完整长方形 $a \times b$ | `slots` | `HundredGridSVG` | 用割补平移法把不规则图形拼成规则长方形再算面积 |
| U7 | `g4_s2_u7_axis_count` | 复杂组合图形对称轴条数 | 2 | 展示带网格的对称图案，判断对称轴数量 | `slots` | `HundredGridSVG` | 逐个方向尝试对折，看折痕两侧是否完全重合 |
| U8 | `g4_s2_u8_avg_basic` | 平均数计算（移多补少） | 1 | 生成 4~5 个整数，使其总和恰好被个数整除，求平均数 | `slots` | `DataChartSVG` | 平均数 = 总数量 ÷ 总份数，介于最大数和最小数之间 |
| U8 | `g4_s2_u8_avg_reverse` | 已知平均数反求漏掉的成绩 | 2 | 4 科平均分 $M$，已知 3 科成绩，求第 4 科 $4M - (s_1+s_2+s_3)$（保证 $\in [60,100]$） | `slots` | `null` | 先用平均数×科数算出总分，再减去已知各科分数 |
| U8 | `g4_s2_u8_bar_chart` | 复式条形统计图读数与分析 | 2 | 2 组×4 类复式条形图，问差值最大类别或某组平均值 | `slots` | `DataChartSVG` | 先看图例分清两组颜色，再读纵轴刻度做对比 |
| U9 | `g4_s2_u9_chicken_rabbit` | 鸡兔同笼（标准假设法） | 2 | 先定鸡 $c \in [4,18]$、兔 $r \in [4,18]$，反推总头 $c+r$、总脚 $2c+4r$，双槽位或单槽位求鸡/兔 | `slots` | `null` | 假设全是鸡，多出来的脚 ÷ (4-2) = 兔的只数 |
| U9 | `g4_s2_u9_score_deduct` | 鸡兔同笼变式（答对加分、答错倒扣分） | 3 | 总题数 $N$，对加 $a$ 分错扣 $b$ 分，先定错题数 $w \in [1,6]$，反推总分 $S = (N-w)a - wb$，公式 $w = (Na - S)/(a+b)$ | `slots` | `null` | 假设全对，总分差 ÷ (对加分 + 错扣分) = 答错题数，注意分母是相加！ |

### 3.5 五年级下册（`g5_s2`，8 单元，26 模板）

| 单元 | 模板 ID | 对应课时/考法 | 难度 | 反推生成约束（数学不变量） | 交互 `kind` | 视觉组件 | 「难点突破」口诀 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | `g5_s2_u1_cubes_min_max` | 由三视图反推最少/最多正方体个数 | 3 | 给定底层俯视图（标出格位）+ 主/左视图高度，按“俯视图写底、主左视图取极值”算出精确最少和最多块数 | `slots` | `IsometricCubesSVG` | 以俯视图为底座，每个位置先放 1 块，再对照主/左视图标出每列最大或最小层数 |
| U1 | `g5_s2_u1_cubes_add_ways` | 保持视图不变的添块位置数 | 2 | 4~5 块基础几何体，问再添 1 块且从前面看不变有几种摆法（前/后遮挡空位数） | `slots` | `IsometricCubesSVG` | 在已有正方体的正前方或正后方添块，不会改变前面视图 |
| U2 | `g5_s2_u2_mult_235` | 2、3、5 倍数特征（填框组数） | 2 | 如 `4□0` 同时是 2、3、5 的倍数，求 `□` 最大/最小填几；确保各位数字和满足模 3 整除 | `slots` | `null` | 同时是 2 和 5 的倍数个位必为 0；是 3 的倍数各位数字之和能被 3 整除 |
| U2 | `g5_s2_u2_prime_comp` | 质数、合数与哥德巴赫拆分 | 2 | 给定偶数 $2k \in [14,40]$ 拆成两个质数之和（选唯一或最大乘积解），或 20 以内质合奇偶辨析 | `choice` | `null` | 1 既不是质数也不是合数；2 是唯一的偶质数 |
| U2 | `g5_s2_u2_parity_rule` | 奇偶性运算推理 | 3 | 形如“奇数个奇数相加”或“偶数队分奇数人能否正好分完”，利用 `奇+奇=偶` 判定 | `choice` | `null` | 奇数±奇数=偶数，奇数±偶数=奇数，偶数×任何整数=偶数 |
| U3 | `g5_s2_u3_edge_sum` | 长方体/正方体棱长总和（铁丝改折） | 1 | 长方体 $(a,b,c)$ 满足 $a+b+c = 3s$，铁丝改折成正方体求棱长 $s$ | `slots` | `Solid3DSVG` | 长方体棱长和 = (长+宽+高)×4，改折成正方体后棱长和不变 |
| U3 | `g5_s2_u3_surface_open` | 缺面长方体表面积（鱼缸/粉刷教室） | 2 | 无盖鱼缸 $ab + 2(ah+bh)$，或通风管 $2(ah+bh)$，全整数尺寸 | `slots` | `Solid3DSVG` | 先看清少了哪几个面：无盖减 1 个底面，通风管减 2 个底面 |
| U3 | `g5_s2_u3_volume_cap` | 体积、容积与单位进率（L/mL/dm³） | 1 | 相邻体积进率 1000，$1\,\text{L}=1\,\text{dm}^3$，$1\,\text{mL}=1\,\text{cm}^3$ | `slots` | `Solid3DSVG` | 体积相邻进率是 1000，1 升等于 1 立方分米 |
| U3 | `g5_s2_u3_cut_surface` | 切割/拼接长方体表面积变化 | 3 | 截成 $k \in [2,4]$ 段，切 $k-1$ 刀增加 $2(k-1)$ 个截面面积，给截面长宽求增加表面积 | `slots` | `Solid3DSVG` | 切一刀多出 2 个截面，截成 n 段要切 (n-1) 刀，共增 2(n-1) 个面 |
| U3 | `g5_s2_u3_water_displace` | 排水法求不规则物体体积 | 3 | 水槽底面积 $S = a \cdot b$，水面上升 $\Delta h$（整数或一位小数，确保没过物体且不溢出），$V = S \cdot \Delta h$ | `slots` | `Solid3DSVG` | 浸没物体的体积 = 容器底面积 × 水面上升的高度 |
| U3 | `g5_s2_u3_paint_cube` | 大正方体涂色切割（3/2/1/0 面涂色） | 3 | 棱长 $n \in [3,6]$ 的大正方体切成 $n^3$ 块：3 面固定 8 块、2 面 $12(n-2)$、1 面 $6(n-2)^2$、0 面 $(n-2)^3$ | `slots` | `Solid3DSVG` | 3 面在顶点固定 8 块，2 面在棱上 12(n-2)，1 面在面上 6(n-2)²，0 面在内部 (n-2)³ |
| U4 | `g5_s2_u4_frac_meaning` | 分数意义（具体量 vs 分率） | 2 | 把 $L$ 米绳子平均分成 $n$ 段，每段占全长的 $\frac{1}{n}$，每段长 $\frac{L}{n}$ 米（双槽位分清带单位与不带单位） | `slots` | `FractionVisualSVG` | 问“占几分之几”用 1÷段数；问“每段长几米”用总长÷段数 |
| U4 | `g5_s2_u4_proper_improper` | 真分数、假分数与带分数互化 | 1 | $q \in [1,5], d \in [3,9], r \in [1,d-1]$，假分数 $\frac{qd+r}{d} \leftrightarrow q\frac{r}{d}$ | `slots` | `FractionVisualSVG` | 假分数化带分数：分子除以分母，商是整数，余数是新分子 |
| U4 | `g5_s2_u4_gcd_tile` | 最大公因数应用（裁最大正方形/分礼包） | 2 | 先定公因数 $g \in [4,12]$ 和互质 $(p,q)$，长 $gp$、宽 $gq$，最大正方形边长 $g$，块数 $pq$ | `slots` | `Geometry2DSVG` | 裁最大正方形无剩余，边长就是长和宽的最大公因数 |
| U4 | `g5_s2_u4_lcm_meet` | 最小公倍数应用（同时发车/铺正方形） | 2 | 选两数 $a,b \in [4,15]$ 使 $\text{lcm}(a,b) \le 90$，求下次同时相遇的分钟数 | `slots` | `null` | 求“下一次同时发生”或“拼最小正方形边长”，求最小公倍数 |
| U4 | `g5_s2_u4_reduce_frac` | 约分与分数基本性质填空 | 2 | 最简 $\frac{p}{q}$ 乘以 $k$，或“分子加上 $kp$，分母应加上 $kq$” | `slots` | `FractionVisualSVG` | 分子分母同时乘或除以相同的非零数，分数大小不变 |
| U4 | `g5_s2_u4_frac_dec` | 分数与小数互化（能化有限小数判定） | 2 | 分母质因数仅含 2 和 5（如 4/5/8/20/25）化精确小数；或 4 个最简分数中挑出不能化成有限小数的 | `choice` | `null` | 最简分数的分母只含质因数 2 和 5，就能化成有限小数 |
| U5 | `g5_s2_u5_rotate_angle` | 图形旋转三要素与钟面指针旋转 | 1 | 指针从数字 $a$ 顺时针转到 $b$，转动角度 $= ((b-a+12)\bmod 12) \times 30^\circ$ | `slots` | `ClockSVG` | 钟面一大格是 30°，描述旋转要说清“中心点、方向、角度” |
| U5 | `g5_s2_u5_grid_rotate` | 格点图形绕顶点旋转 90° 后位置 | 2 | 格点直角三角形绕直角顶点顺/逆时针转 90°，选出旋转后的正确图形 | `choice` | `HundredGridSVG` | 固定旋转中心，先把两条直角边各转 90°，再连第三边 |
| U6 | `g5_s2_u6_frac_add_sub` | 异分母分数加减（结果化最简分数） | 1 | 先选分母 $d_1, d_2 \in [2,12]$（$\text{lcm} \le 36$），分子保证结果 $>0$，分子/分母双槽位且自动校验最简 | `slots` | `FractionVisualSVG` | 先通分化成同分母分数，再把分子相加减，结果约成最简分数 |
| U6 | `g5_s2_u6_frac_shortcut` | 分数加减混合简算（同分母凑整） | 2 | 构造 `a/m + b/n + (m-a)/m` 或 `c - a/m - (m-a)/m`，结果为整或简单最简分数 | `slots` | `null` | 先把同分母的分数凑在一起相加减，化繁为简 |
| U6 | `g5_s2_u6_drink_milk` | 喝果汁/喝牛奶加水问题（经典冲A） | 3 | 一杯纯果汁，先喝 $\frac{1}{a}$ 加满水，再喝 $\frac{1}{b}$ 加满水，最后全喝完：喝纯果汁恒为 $1$ 杯，喝水 $= \frac{1}{a} + \frac{1}{b}$ 杯 | `slots` | `FractionVisualSVG` | 抓不变量：中途没加果汁，最后喝完纯果汁就是 1 杯；喝的水等于每次加进去的水之和 |
| U7 | `g5_s2_u7_line_single` | 单式折线统计图读数与增幅最大判断 | 1 | 6 个时间点整数序列，确保相邻差值最大段唯一，问哪段增长/下降最快 | `choice` | `DataChartSVG` | 折线越陡峭变化越快，越平缓变化越慢 |
| U7 | `g5_s2_u7_line_double` | 复式折线统计图双曲线对比 | 2 | 2 条曲线×6 个节点，问两者差距最大/最小的节点或某时刻差值 | `slots` | `DataChartSVG` | 先看图例区分实虚线/颜色，再比同一横坐标上两点的竖直距离 |
| U8 | `g5_s2_u8_defective_min` | 找次品（天平至少称几次保证找出） | 2 | 物品数 $N \in [4, 81]$（已知次品偏轻或偏重），由公式 $3^{k-1} < N \le 3^k$ 得出最少次数 $k$ | `slots` | `null` | 尽量平均分成 3 份：2~3 个称 1 次，4~9 个称 2 次，10~27 个称 3 次，28~81 个称 4 次 |
| U8 | `g5_s2_u8_defective_split` | 找次品最优第一次分法 | 3 | 给定 $N \in \{7,8,10,11,13,14,17,20\}$，4 个分堆方案中选出唯一符合“尽量均分 3 份（差 $\le 1$）”的最优方案 | `choice` | `null` | 分成 3 份，不能均分时使多的一份与少的一份只相差 1 |

### 3.6 六年级下册（`g6_s2`，6 单元含小学总复习，28 模板）

| 单元 | 模板 ID | 对应课时/考法 | 难度 | 反推生成约束（数学不变量） | 交互 `kind` | 视觉组件 | 「难点突破」口诀 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | `g6_s2_u1_neg_line` | 负数在数轴上的读写与温差 | 1 | 最低温 $-a^\circ\text{C}$ 与最高温 $+b^\circ\text{C}$ 求温差 $a+b$；或数轴读出负数点 | `slots` | `NumberLineSVG` | 0 既不是正数也不是负数；求正负温差把两数绝对值相加 |
| U1 | `g6_s2_u1_std_deviation` | 标准值与正负偏差记录 | 2 | 标准重 $M$（如 500g），标 `+a` / `-b`，求实际质量或两袋相差质量 | `slots` | `NumberLineSVG` | 超过标准记正，低于标准记负，实际值 = 标准值 + 偏差 |
| U1 | `g6_s2_u1_neg_compare` | 负数大小比较与数轴移动 | 2 | 起点 $x \in [-6, 4]$ 先右移 $r$ 再左移 $l$ 得终点，或比较 `-3.5 ○ -2.8` | `slots` | `NumberLineSVG` | 负数比大小：负号后面的数越大，这个负数反而越小 |
| U2 | `g6_s2_u2_discount_cheng` | 折扣与成数应用（现价/省钱/原价反推） | 1 | 原价 $P$ 为 100 整数倍或使 $P \cdot d$ 精确到元，含“打八五折省了多少钱”与“已知折后价求原价” | `slots` | `null` | 几折就是百分之几十；省的钱 = 原价 × (1 - 折扣) |
| U2 | `g6_s2_u2_tax_interest` | 税率与银行利率（利息与本息和） | 2 | 本金 $P \in \{2000,5000,10000,20000\}$，年利率 $r\%$（精确两位小数），存期 $t \in [1,3]$ 年，利息 $P \cdot r\% \cdot t$ 精确整数 | `slots` | `null` | 利息 = 本金 × 利率 × 存期，看清问题问“利息”还是“本息一共” |
| U2 | `g6_s2_u2_promo_compare` | 满减 vs 打折最优购物决策（冲A） | 3 | 商品价 $P \in [260, 680]$，A 店“每满 100 减 $m$”（$m \in \{15,20,25\}$），B 店打 $d$ 折，保证两店价差 $\ge 5$ 元无歧义 | `choice` | `null` | “每满 100 减”先看包含几个整百；分别算出两店实付金额再比较 |
| U2 | `g6_s2_u2_cheng_reverse` | 增长/减少几成反推去年产量 | 2 | 先定去年产量 $Q$，今年 $Q(1 \pm 0.1c)$，给今年反求去年 $Q$（保证整除） | `slots` | `null` | 找准单位“1”：单位“1”未知用除法，对应量 ÷ (1 ± 成数) |
| U3 | `g6_s2_u3_cyl_surface` | 圆柱侧面积与无盖表面积（$\pi=3.14$） | 2 | 半径 $r \in [2,6]$，高 $h \in [4,10]$，用定点整数算 `314 * ... / 100` 保证精确两位小数 | `slots` | `Solid3DSVG` | 侧面积 = 底面周长 × 高 = 2πrh；压路机/烟囱只算侧面积，水桶加 1 个底面 |
| U3 | `g6_s2_u3_cyl_vol` | 圆柱体积计算 | 1 | 半径 $r \in [2,5]$，高 $h \in [4,10]$，$V = 3.14 r^2 h$ | `slots` | `Solid3DSVG` | 圆柱体积 = 底面积 × 高 = πr²h |
| U3 | `g6_s2_u3_cone_vol` | 圆锥体积与等底等高转化（削木头） | 2 | 选 $h$ 为 3 的倍数使 $\frac{1}{3}\pi r^2 h$ 精确；或圆柱削成最大圆锥削去体积 $= \frac{2}{3}V_{\text{柱}}$ | `slots` | `Solid3DSVG` | 等底等高时：圆锥体积是圆柱的 1/3，削去部分是圆柱的 2/3 |
| U3 | `g6_s2_u3_bottle_invert` | 倒置瓶子求容积（经典冲A） | 3 | 正放水高 $h_1$，倒放空高 $h_2$，内底面积 $S$（或半径 $r$），总容积 $= S(h_1 + h_2)$ | `slots` | `Solid3DSVG` | 水的体积和空气体积都不变，瓶子容积 = 底面积 × (正放水高 + 倒放空高) |
| U3 | `g6_s2_u3_cyl_cut_inc` | 圆柱横切/纵切增加的表面积 | 3 | 横切 $k$ 刀增 $2k\pi r^2$；沿直径纵切 1 刀增 $2 \cdot (2rh) = 4rh$ | `slots` | `Solid3DSVG` | 横切增加的是圆形底面，沿直径纵切增加的是 2 个以直径和高为边的长方形 |
| U4 | `g6_s2_u4_solve_prop` | 解比例（整数/小数/分数） | 1 | $a:b = ak:x$ 或 $\frac{a}{x} = \frac{b}{c}$，反推 $x$ 为正整数或一位小数 | `slots` | `null` | 比例基本性质：两个外项的积等于两个内项的积 |
| U4 | `g6_s2_u4_direct_inv` | 正比例与反比例关系判定 | 1 | 4 个常见数量关系（单价一定总价与数量、路程一定速度与时间、圆面积与半径等），选出指定比例关系 | `choice` | `null` | 商一定成正比例，积一定成反比例，和差一定不成比例 |
| U4 | `g6_s2_u4_map_scale` | 比例尺（图上距离与实际距离互算） | 2 | 比例尺 `1 : 500000` / `1 : 2000000` 等整十万级，图上 $d$ 厘米 $\leftrightarrow$ 实际千米（整除） | `slots` | `NumberLineSVG` | 比例尺 = 图上距离 : 实际距离，厘米换千米去掉 5 个 0 |
| U4 | `g6_s2_u4_scale_area` | 图形按 $k:1$ 放大/缩小后面积变化 | 2 | 原面积 $S$，按 $k \in [2,4]$ 放大后面积为 $k^2 S$（防止误选 $kS$） | `slots` | `Geometry2DSVG` | 边长按 k:1 放大，周长扩大 k 倍，面积扩大 k² 倍 |
| U4 | `g6_s2_u4_prop_word` | 用正/反比例解应用题（铺地砖/行程） | 3 | 同一房间：边长 $a_1$ 需 $n_1$ 块，改边长 $a_2$ 需 $n_2 = \frac{a_1^2 n_1}{a_2^2}$ 块（保证整除） | `slots` | `null` | 总面积一定，每块砖的面积（边长²）与块数成反比例，别忘了边长要平方！ |
| U5 | `g6_s2_u5_pigeon_fwd` | 鸽巢原理正推（至少有几个放同一抽屉） | 1 | 物体 $N = k \cdot m + r$（$r \in [1, m-1]$），抽屉 $m$，答案 $k+1$ | `slots` | `null` | 物体数 ÷ 抽屉数 = 商……余数，至少数 = 商 + 1（无余数就是商） |
| U5 | `g6_s2_u5_pigeon_rev` | 摸球问题反推最少摸几个（冲A） | 3 | $m$ 种颜色球，要保证至少摸出 $k$ 个同色球，最少摸 $m(k-1) + 1$ 个 | `slots` | `null` | 考虑最不利情况：每种颜色先摸 (k-1) 个，再加 1 个必凑齐 |
| U6 | `g6_s2_u6_num_review` | 总复习·大数改写与因数倍数综合 | 1 | 改写成“万/亿”作单位并保留一位小数，或最小公倍数+余数同余题 | `slots` | `null` | 改写看分级线，求近似数看下一位四舍五入 |
| U6 | `g6_s2_u6_eq_review` | 总复习·列方程解复杂应用题（和倍/差倍/相遇） | 2 | 相遇问题：$S = (v_1 + v_2)t$，给 $S, t$ 与速度倍数关系反求 $v_1$ | `slots` | `NumberLineSVG` | 设 1 倍量为 x，找等量关系（总路程 = 速度和 × 相遇时间）列方程 |
| U6 | `g6_s2_u6_ratio_assign` | 总复习·按比分配（含周长/长方体棱长陷阱） | 2 | 长方形周长 $2(a+b)$ 按 $p:q$ 分配，先除以 2 再按比分配，求面积 | `slots` | `Geometry2DSVG` | 长方形按比分配先用周长÷2 求长宽和，长方体先用棱长和÷4 求长宽高和 |
| U6 | `g6_s2_u6_shadow_area` | 总复习·组合图形阴影面积（方中圆/圆中方/半圆减三角） | 3 | 正方形边长 $2r$ 内切圆（方中圆阴影 $= 0.86 r^2$），或半圆减最大三角形（$0.57 r^2$），$\pi=3.14$ 精确定点 | `slots` | `Geometry2DSVG` | 阴影面积 = 整体面积 - 空白面积，善用半径 r 统一表示 |
| U6 | `g6_s2_u6_stat_prob` | 总复习·扇形/折线/可能性综合 | 2 | 已知某部分数量 $n$ 与占比 $p\%$，求总数 $n / p\%$ 及另一部分数量 | `slots` | `DataChartSVG` | 总数量 = 部分量 ÷ 对应百分比 |
| U6 | `g6_s2_u6_math_pattern` | 总复习·数学思考（握手/连线段/图形找规律） | 3 | $n \in [6,12]$ 个人两两握手次数 $\frac{n(n-1)}{2}$；或摆 $n$ 个连续三角形需小棒 $2n+1$ 根 | `slots` | `Geometry2DSVG` | 从简单情形找递推规律：n 点连线总数 = 1+2+…+(n-1) = n(n-1)÷2 |
| U6 | `g6_s2_u6_lever_balance` | 综合实践·有趣的平衡（杠杆反比例） | 2 | 左边刻度 $d_1$ 挂 $w_1$ 个棋子，右边刻度 $d_2$ 挂 $w_2 = \frac{d_1 w_1}{d_2}$ 个（保证整除） | `slots` | `NumberLineSVG` | 杠杆平衡满足反比例：左边刻度 × 棋子数 = 右边刻度 × 棋子数 |
| U6 | `g6_s2_u6_green_travel` | 综合实践·绿色出行与行程耗油/碳排计算 | 2 | 每日往返距离 $2d$、工作日 $w$ 天、单位排量 $e$，求月/年减排量（注意往返 ×2） | `slots` | `null` | 看清“单程”还是“往返”，单位统一后再连乘 |
| U6 | `g6_s2_u6_trip_budget` | 综合实践·五日游/购物分段计费预算 | 3 | 阶梯水电/打车计费：起步价 $P_0$（含 $d_0$ km）+ 超出每公里 $p_1$ 元，给总里程求总费或逆求里程 | `slots` | `null` | 分段计费切开算：先算起步段，再用超出部分乘超出单价，最后相加 |

> **总计**：6 个下册学期共 **156 个参数化独立模板**，每个模板具备数十至数千种合法参数组合，可生成超过 **100,000+ 道不重复且数学严密**的提优题。

## 4. 新增通用参数化 SVG 视觉与交互组件规范

### 4.1 视觉组件分发协议

所有新增 SVG 组件放置在 `frontend/src/components/math-paper/`，统一接收 `:props-data="currentQ.visual.props"`（或解构 props），具备响应平板宽度的 `viewBox`、高对比度配色（符合儿童护眼规范，字号等效 $\ge 14\text{px}$）、零外部资源依赖。

| 组件名 | 核心 `props-data` 结构 | 支持的渲染模式 (`mode`) |
| :--- | :--- | :--- |
| `HundredGridSVG.vue` | `{ mode, rows, cols, cells, highlight, shapes, axis }` | `hundred_slice`（百数表截块挖空 `?`）、`sudoku_4x4`（4×4 宫格含 `★`）、`grid_move`（格点原图与平移虚线图）、`grid_rotate`（旋转中心+图形） |
| `VerticalAlgoSVG.vue` | `{ op, top, bottom, result, unknowns, isDecimal }` | 自动右对齐（或按小数点对齐），渲染横线与加减号；`unknowns` 数组指定哪些数位渲染为彩色图形符号（★/▲/●）或 `?` 框 |
| `Geometry2DSVG.vue` | `{ mode, params, labels, shaded }` | `brick_wall`（错缝砖墙含缺口）、`tangram`、`cube_net`（1-4-1 展开图）、`rect_dim`（长正方形周长/面积/靠墙/拼接/剪角）、`triangle`（标边长与角度）、`venn`（双圆韦恩图）、`combo_shadow`（方中圆/圆中方/半圆减三角） |
| `DataChartSVG.vue` | `{ mode, title, categories, series, unit, missingCell }` | `double_table`（HTML/SVG 复式统计表支持 `?` 挖空）、`double_bar`（复式条形图带图例与网格线）、`line_chart`（单/复式折线图带数据点标签） |
| `NumberLineSVG.vue` | `{ min, max, step, points, arrows, mode }` | `standard`（负数/小数/分数数轴标点）、`segment`（线段图/绳子分段/植树间隔）、`lever`（中心支点+左右刻度与砝码数） |
| `Solid3DSVG.vue` | `{ mode, dims, waterLevel, cutCount }` | `cuboid`（等轴测长方体/正方体标长宽高）、`cuboid_cut`（虚线切割截面高亮）、`cylinder`（圆柱标 $r/d/h$）、`cone`（圆锥标 $r/h$）、`bottle_pair`（正放+倒放双瓶水高对比） |
| `AbacusAndCoinSVG.vue` | `{ mode, coins, digits }` | `coins`（绘制圆角矩形纸币与圆形硬币，清晰标注面值 `10元`/`5角`）、`abacus`（4 档传统算盘，横梁上 1 珠下 4 珠按 `digits` 自动拨珠） |
| `FractionVisualSVG.vue` | `{ mode, num, den, totalCups, filledRatio }` | `pie`（圆形等分扇区着色）、`bar`（长条等分着色）、`cup_steps`（喝果汁分步液面示意图） |

### 4.2 交互与判分最小扩展

1. **优先采用结构化多槽位，减少符号输入错误**：
   - 有余数除法：使用 2 个 `slots` + `slotLabels: ['商', '余数']`（`keyboardType: 'digits'`），`validSets: [[String(q), String(r)]]`。
   - 分数结果：使用 2 个 `slots` + `slotLabels: ['分子', '分母']`（或在 `MathKeypad.vue` 增补 `keyboardType: 'fraction'` 含 `/` 键，单槽位输入 `3/4`）。**推荐在 `MathPaperModule.vue` 支持分数样式渲染（`slotLayout: 'fraction'` 时上下排布并中间加分数线），对 5~6 年级体验极佳**。
   - 时间结果：使用 2 个 `slots` + `slotLabels: ['时', '分']`（或 `['小时', '分钟']`），无需手打冒号。
2. **判分引擎 `gradeQuestion()` 增量扩展（`mathPaper.js:1195–1255`）**：
   - 当 `question.answer.matchMode === 'numeric'` 且提供 `tolerance` 时，按 `Math.abs(Number(a) - Number(b)) <= tolerance` 判定（兼容 `3.5` 与 `3.50`）。
   - 当 `question.answer.matchMode === 'fraction_equiv'` 时，支持化简等价比对（若 `requireReduced: true` 则强制要求 $\gcd(p,q)=1$ 才算满分）。
   - 当 `question.answer.matchMode === 'unordered_set'` 时，多槽位答案忽略先后顺序（如“填出两个质数”填 `[3, 11]` 与 `[11, 3]` 均正确）。

## 5. 分阶段开发任务清单（T1–T12，按执行顺序）

> 每个任务独立可完成、独立可验证。编程 Agent 须严格按 T1 → T12 顺序执行，每完成一个任务即运行其验证命令确认通过后再进入下一任务。

### 任务 T1：搭建参数化引擎核心层（Core + Blueprint + Validators）

- **目标**：建立 `frontend/src/utils/math-engine/` 基础设施，提供种子 PRNG、精确小数/分数运算、组卷蓝图（支持题量档位与难度配比）、同卷指纹去重及运行时不变量校验。
- **涉及文件**：
  - `[新建] frontend/src/utils/math-engine/prng.js`
  - `[新建] frontend/src/utils/math-engine/mathHelpers.js`
  - `[新建] frontend/src/utils/math-engine/validators.js`
  - `[新建] frontend/src/utils/math-engine/blueprint.js`
  - `[新建] frontend/src/utils/math-engine/index.js`
- **实现步骤**：
  1. 在 `prng.js` 实现 `createSeededRng(seed)`（Mulberry32）、`ri(min, max, rng)`、`pick(arr, rng)`、`shuffle(arr, rng)`、`pickUnique(arr, n, rng)`。
  2. 在 `mathHelpers.js` 实现 `gcd`、`lcm`、`simplifyFrac(n, d)`、`decAdd/decSub/decMul/decDiv(a, b, scale)`、`formatNum(n)`、`makeNumericDistractors(ans, { count, step, min, max, isDecimal })`（保证干扰项无重复、无 `NaN`、无越界）。
  3. 在 `validators.js` 实现 `assertValidQuestion(q)`：校验 `id/title/interaction/answer.validSets` 非空、选择题 `options` 无重复且包含正确答案、数值不含 `NaN`/`Infinity`/`undefined`。
  4. 在 `blueprint.js` 实现 `buildPaperFromTemplates({ templates, units, count, difficultyMix, rng })`：先按单元轮询覆盖，再按 `difficultyMix`（如 `{ 1: 0.4, 2: 0.4, 3: 0.2 }`）采样，维护 `usedFingerprints` 最多重试 12 次去重。
  5. 在 `index.js` 导出 `registerTermEngine(termId, config)`、`hasTermEngine(termId)`、`getEngineUnits(termId)`、`getEngineModes(termId, preset)`、`generateEnginePaper(termId, modeId, options)`。
- **验收标准**：核心模块纯 ESM 无浏览器 DOM 依赖，可在 Node 22 下直接 `import` 运行；给定相同 `seed` 生成完全一致的试卷；指纹去重在候选充足时 0 重复。
- **验证命令**：
  ```bash
  node -e "import('./frontend/src/utils/math-engine/index.js').then(m => console.log(Object.keys(m)))"
  npm run test:frontend
  ```
- **前置依赖**：无。

### 任务 T2：扩展判分器、格式化器与错题转换器（零破坏兼容）

- **目标**：升级 `mathPaper.js` 的 `gradeQuestion()`、`formatUserAnswer()`、`formatCorrectAnswer()`、`toWrongQuestionEntry()`，兼容小数尾部 0、分数等价/最简校验、无序多槽位，同时保留 100% 旧行为。
- **涉及文件**：
  - `[修改] frontend/src/utils/mathPaper.js`（约 L1195–1375）
- **实现步骤**：
  1. 在 `gradeQuestion()` 的 `slots` 分支中读取 `question.answer?.matchMode`：
     - `numeric`：先用 `Number()` 解析，比较绝对差 $\le \text{tolerance ?? 1e-6}$。
     - `fraction_equiv`：解析两槽位 `[n, d]` 或单槽位 `"n/d"`，校验 `d > 0`；若 `requireReduced` 为真则先判 `gcd(n, d) === 1`，再比对交叉乘积 `n * targetD === targetN * d`。
     - `unordered_set`：对 `actual` 与 `set` 均做 `normalizeToken` 后排序比对。
  2. 更新 `formatUserAnswer()` 与 `formatCorrectAnswer()`：若 `interaction.slotLayout === 'fraction'`，格式化为 `分子/分母`；若有 `slotLabels`（如 `['商', '余数']`），格式化为 `商 4 · 余数 3`。
  3. 更新 `toWrongQuestionEntry()`：若题目带 `steps` 或 `methodTip`，拼接到 `explanation` 末尾，方便在错题怪兽中复习思路。
- **验收标准**：所有既有单元测试全绿；新增小数（`3.5` vs `3.50`）、无序槽位、分数最简判分边界测试通过。
- **验证命令**：
  ```bash
  npm run test:frontend
  ```
- **前置依赖**：T1。

### 任务 T3：升级 `MathPaperModule.vue` 与 `MathKeypad.vue` 接入新引擎与提优体验

- **目标**：在前端无缝接入 `math-engine`、支持题量档位切换（精简 6 题 / 标准 10 题 / 冲A 15 题）、展示「难点突破」折叠锦囊与分步解析、挂载 8 个新 SVG 组件分发与分数槽位排版。
- **涉及文件**：
  - `[修改] frontend/src/components/MathPaperModule.vue`
  - `[修改] frontend/src/components/math-paper/MathKeypad.vue`
  - `[修改] frontend/src/utils/mathPaperHigher.js`（作为薄桥接层：若 `hasTermEngine(termId)` 为真则路由至 `math-engine`，否则回退旧 `HIGHER_TERM_CONFIGS`）
- **实现步骤**：
  1. 在 `MathKeypad.vue` 中增加 `keyboardType === 'fraction'`（提供 `/` 与 `-`）支持。
  2. 在 `MathPaperModule.vue` 大厅顶部增加题量档位切换胶囊（`paperSizePreset: 'quick' | 'standard' | 'challenge'`，默认 `'standard'`），仅影响单元专项（6 / 10 / 15 题），期中/期末自动取引擎配置（16 / 24 题）。
  3. 在答题卡片区：
     - 题目右上角展示难度徽章（`基础` / `变式` / `冲A`）。
     - 若 `currentQ.methodTip` 存在，提供一个默认折叠的按钮「💡 难点突破（看思路）」；点击展开 `methodTip`（纯文本插值 `{{ }}`，严禁 `v-html`）。
     - 若 `currentQ.interaction.slotLayout === 'fraction'`，用上下两格 + 中间横线渲染分数输入框。
  4. 在视觉组件区域（L196–220）使用 `componentMap` 对象 + `<component :is="visualComponentMap[currentQ.visual.component]" :props-data="currentQ.visual.props" />` 替代冗长 `v-else-if` 链（保留旧组件 props 兼容适配）。
  5. 在结果解析页：若 `d.q.steps?.length` 存在，以有序列表渲染分步解析。
  6. 在 `mathPaperHigher.js` 头部引入 Feature Flag `export const USE_PARAMETRIC_ENGINE = true`，在 `getHigherTermUnits`、`getHigherTermModes`、`generateHigherPaper` 中优先委托给 `math-engine`（当且仅当该学期已注册）。
- **验收标准**：`npm run build` 无警告/错误；切换未迁移的上册学期（如 `g2_s1`）行为与改造前完全一致；切换已注册的下册学期正常显示新题量与锦囊。
- **验证命令**：
  ```bash
  npm run build && npm run test:frontend
  ```
- **前置依赖**：T1、T2。

### 任务 T4：实现低中年级 4 个通用 SVG 组件

- **目标**：实现 `HundredGridSVG.vue`、`VerticalAlgoSVG.vue`、`AbacusAndCoinSVG.vue`、`Geometry2DSVG.vue`，并注册到 `MathPaperModule.vue`。
- **涉及文件**：
  - `[新建] frontend/src/components/math-paper/HundredGridSVG.vue`
  - `[新建] frontend/src/components/math-paper/VerticalAlgoSVG.vue`
  - `[新建] frontend/src/components/math-paper/AbacusAndCoinSVG.vue`
  - `[新建] frontend/src/components/math-paper/Geometry2DSVG.vue`
  - `[修改] frontend/src/components/MathPaperModule.vue`（注册组件映射）
- **实现步骤**：
  1. `HundredGridSVG.vue`：实现 `hundred_slice`、`sudoku_4x4`、`grid_move`、`grid_rotate` 四种模式，使用清晰网格坐标与高对比度标注。
  2. `VerticalAlgoSVG.vue`：使用等宽列网格定位每一位数字与小数点，支持 `op: '+' | '-' | '×' | '÷'`，未知数位渲染圆角高亮框或图形符号（★/▲/●）。
  3. `AbacusAndCoinSVG.vue`：实现 `coins`（按面值分色绘制纸币/硬币）与 `abacus`（4 档梁珠，拨向横梁的珠子高亮）。
  4. `Geometry2DSVG.vue`：实现 `brick_wall`、`tangram`、`cube_net`、`rect_dim`、`triangle`、`venn`、`combo_shadow`，所有尺寸数字标注带白色描边防与线条重叠。
- **验收标准**：4 个组件在 `viewBox` 宽度 320px~480px 下无文字截断、无元素溢出；`npm run build` 通过。
- **验证命令**：
  ```bash
  npm run build
  ```
- **前置依赖**：T3。

### 任务 T5：实现一年级下册（`g1_s2`）24 个参数化模板

- **目标**：严格按第 3.1 节蓝图实现 `g1_s2` 全部 6 单元 24 个模板并注册至引擎。
- **涉及文件**：
  - `[新建] frontend/src/utils/math-engine/terms/g1_s2.js`
  - `[修改] frontend/src/utils/math-engine/index.js`（导入并注册 `g1_s2`）
- **实现步骤**：
  1. 定义 6 个单元元信息（对齐人教版一年级下册最新目录）。
  2. 逐一实现 24 个 `TemplateSpec`，每个模板必须返回完整的 `title`、`ttsText`、`visual`、`interaction`、`answer`、`methodTip`、`steps`、`explanation`、`fingerprint`。
  3. 特别校验：`g1_s2_u4_vertical_puzzle` 必须保证唯一解（不能出现两个未知数同列相加有多种拆分）；`g1_s2_u6_rmb_exact_pay` 必须校验 4 件商品中有且仅有 1 对之和等于预算。
- **验收标准**：`g1_s2` 单元专项（6/10/15 题）、期中（16 题）、期末（24 题）各连续生成 200 次，100% 通过 `assertValidQuestion` 且标准答案 100% 通过 `gradeQuestion`。
- **验证命令**：
  ```bash
  node -e "import('./frontend/src/utils/math-engine/index.js').then(m => { const p = m.generateEnginePaper('g1_s2', 'g1_s2_final', { seed: 42 }); console.log(p.title, p.questions.length); })"
  ```
- **前置依赖**：T1、T2、T4。

### 任务 T6：实现二年级下册（`g2_s2`）24 个参数化模板

- **目标**：严格按第 3.2 节蓝图实现 `g2_s2` 全部 6 单元 24 个模板并注册。
- **涉及文件**：
  - `[新建] frontend/src/utils/math-engine/terms/g2_s2.js`
  - `[修改] frontend/src/utils/math-engine/index.js`
- **实现步骤**：
  1. 复用现有 `ClockSVG`（传入精确 `hour`, `minute`）和新建 `AbacusAndCoinSVG`、`HundredGridSVG`、`VerticalAlgoSVG`。
  2. 特别校验：`g2_s2_u2_div_rem_basic` 强制 $0 < r < d$；`g2_s2_u5_sudoku_4x4` 基于合法 4×4 拉丁方随机行列置换生成并断言目标格所在行+列恰好含 3 个不重复数字。
- **验收标准**：200 次随机种子生成全量模板零异常、零非法余数、数独唯一解。
- **验证命令**：
  ```bash
  node -e "import('./frontend/src/utils/math-engine/index.js').then(m => { const p = m.generateEnginePaper('g2_s2', 'g2_s2_final', { seed: 42 }); console.log(p.title, p.questions.length); })"
  ```
- **前置依赖**：T1、T2、T4。

### 任务 T7：实现 `DataChartSVG.vue` 与三年级下册（`g3_s2`）26 个参数化模板

- **目标**：新增统计表/图组件 `DataChartSVG.vue`，并按第 3.3 节蓝图实现 `g3_s2` 全部 8 单元 26 个模板。
- **涉及文件**：
  - `[新建] frontend/src/components/math-paper/DataChartSVG.vue`
  - `[新建] frontend/src/utils/math-engine/terms/g3_s2.js`
  - `[修改] frontend/src/components/MathPaperModule.vue`（注册 `DataChartSVG`）
  - `[修改] frontend/src/utils/math-engine/index.js`
- **实现步骤**：
  1. 实现 `DataChartSVG.vue` 的 `double_table`、`double_bar`、`line_chart` 三种模式，自动计算纵轴整十/整五刻度与图例。
  2. 实现 `g3_s2.js` 26 个模板，所有小数计算严格使用 `mathHelpers.js` 的定点函数；闰年题强制包含整百年平年干扰项（如 `1900`、`2100`）。
- **验收标准**：`g3_s2` 全部 26 模板 200 次模糊测试通过；`npm run build` 通过。
- **验证命令**：
  ```bash
  npm run build && node -e "import('./frontend/src/utils/math-engine/index.js').then(m => { const p = m.generateEnginePaper('g3_s2', 'g3_s2_final', { seed: 42 }); console.log(p.title, p.questions.length); })"
  ```
- **前置依赖**：T1、T2、T4。

### 任务 T8：实现高年级 3 个通用 SVG 组件

- **目标**：实现 `NumberLineSVG.vue`、`Solid3DSVG.vue`、`FractionVisualSVG.vue` 并注册到 `MathPaperModule.vue`。
- **涉及文件**：
  - `[新建] frontend/src/components/math-paper/NumberLineSVG.vue`
  - `[新建] frontend/src/components/math-paper/Solid3DSVG.vue`
  - `[新建] frontend/src/components/math-paper/FractionVisualSVG.vue`
  - `[修改] frontend/src/components/MathPaperModule.vue`
- **实现步骤**：
  1. `NumberLineSVG.vue`：支持正负刻度、小数刻度、线段区间标注与杠杆支点砝码图。
  2. `Solid3DSVG.vue`：用精确等轴测/椭圆弧路径绘制长方体（含切割面虚线）、圆柱、圆锥与正倒置双水瓶（水面填充半透明蓝色并标注高度 $h_1, h_2$）。
  3. `FractionVisualSVG.vue`：用三角函数精确计算扇形路径 `M cx cy L x1 y1 A r r 0 largeArc 1 x2 y2 Z`（特判 `num === den` 时直接画整圆），支持长条等分与喝果汁分步杯。
- **验收标准**：3 个组件在边界值（如 `num=0`、`num=den`、负刻度）下无 `NaN` SVG 路径属性；`npm run build` 通过。
- **验证命令**：
  ```bash
  npm run build
  ```
- **前置依赖**：T3。

### 任务 T9：实现四年级下册（`g4_s2`）28 个参数化模板

- **目标**：严格按第 3.4 节蓝图实现 `g4_s2` 全部 9 单元 28 个模板并注册。
- **涉及文件**：
  - `[新建] frontend/src/utils/math-engine/terms/g4_s2.js`
  - `[修改] frontend/src/utils/math-engine/index.js`
- **实现步骤**：
  1. 实现 28 个模板，重点保证：
     - `g4_s2_u1_rent_boat`：内置穷举求解器计算真实全局最低租金，并与“优先大船+微调”推导一致。
     - `g4_s2_u5_tri_sides` 与 `g4_s2_u5_tri_angle`：严格校验三角不等式与角度 $>0^\circ$。
     - `g4_s2_u9_chicken_rabbit` 与 `g4_s2_u9_score_deduct`：由答案反推总脚数/总得分。
- **验收标准**：28 个模板 200 次随机生成零不变量违例。
- **验证命令**：
  ```bash
  node -e "import('./frontend/src/utils/math-engine/index.js').then(m => { const p = m.generateEnginePaper('g4_s2', 'g4_s2_final', { seed: 42 }); console.log(p.title, p.questions.length); })"
  ```
- **前置依赖**：T4、T7、T8。

### 任务 T10：实现五年级下册（`g5_s2`）26 个参数化模板

- **目标**：严格按第 3.5 节蓝图实现 `g5_s2` 全部 8 单元 26 个模板并注册。
- **涉及文件**：
  - `[新建] frontend/src/utils/math-engine/terms/g5_s2.js`
  - `[修改] frontend/src/utils/math-engine/index.js`
- **实现步骤**：
  1. 实现 26 个模板，分数结果统一经 `simplifyFrac` 化简并采用 `slotLayout: 'fraction'` + `matchMode: 'fraction_equiv'`（`requireReduced: true`）。
  2. `g5_s2_u1_cubes_min_max` 使用 3×3 高度矩阵直接验证俯/主/左三视图一致性，确保最少块数与最多块数数学绝对精确。
- **验收标准**：26 个模板 200 次随机生成全量通过不变量校验，分数题最简判分与未约分判错行为准确。
- **验证命令**：
  ```bash
  node -e "import('./frontend/src/utils/math-engine/index.js').then(m => { const p = m.generateEnginePaper('g5_s2', 'g5_s2_final', { seed: 42 }); console.log(p.title, p.questions.length); })"
  ```
- **前置依赖**：T4、T7、T8。

### 任务 T11：实现六年级下册（`g6_s2`）28 个参数化模板（含小升初总复习）

- **目标**：严格按第 3.6 节蓝图实现 `g6_s2` 全部 6 单元 28 个模板并注册。
- **涉及文件**：
  - `[新建] frontend/src/utils/math-engine/terms/g6_s2.js`
  - `[修改] frontend/src/utils/math-engine/index.js`
- **实现步骤**：
  1. 统一在题干中显式注明 `（π 取 3.14）`，所有涉及 3.14 的面积/体积计算采用 `decMul(..., 2)` 定点运算，避免浮点尾差。
  2. `g6_s2_u2_promo_compare` 强制过滤掉两店实付差额 $< 5$ 元的样本，防止边界争议。
  3. 完整覆盖第 6 单元「整理和复习」的数与代数、图形与几何、统计与概率、数学思考及综合实践（杠杆、绿色出行、分段计费）。
- **验收标准**：28 个模板 200 次随机生成零浮点尾差（答案字符串不含 `00000000` 或 `99999999`）。
- **验证命令**：
  ```bash
  node -e "import('./frontend/src/utils/math-engine/index.js').then(m => { const p = m.generateEnginePaper('g6_s2', 'g6_s2_final', { seed: 42 }); console.log(p.title, p.questions.length); })"
  ```
- **前置依赖**：T4、T7、T8。

### 任务 T12：全量不变量模糊测试（Fuzz Test）与构建集成

- **目标**：编写自动化测试套件，对 6 册 × 156 模板 × 200 种子（31,200+ 题次）执行全量数学不变量、判分自洽性、去重率与错题本兼容性测试，并接入 `package.json`。
- **涉及文件**：
  - `[新建] scripts/test_math_engine.mjs`
  - `[修改] package.json`（在 `test:frontend` 或新增 `test:math` 脚本中接入）
- **实现步骤**：
  1. 在 `scripts/test_math_engine.mjs` 遍历全部 6 个已注册下册学期（`g1_s2`~`g6_s2`）：
     - 每个模板独立执行 200 次种子生成，校验 `assertValidQuestion(q)`、答案不含 `NaN`/`undefined`/超长小数（正则 `/\.\d{5,}/`）。
     - 将每道题的 `answer.validSets[0]` 喂回 `gradeQuestion(q, userVal)`，断言 100% 返回 `true`；同时构造明显错误答案断言返回 `false`。
     - 将每道题喂入 `toWrongQuestionEntry(q)`，断言输出的 `prompt`、`answer`、`options` 合法非空。
     - 对每册的 `midterm`（16 题）与 `final`（24 题）各生成 50 套卷，断言同卷 `fingerprint` 重复率为 0%，且覆盖全部对应单元。
  2. 运行全套 `npm test` 与 `npm run build` 验证无回归。
- **验收标准**：31,200+ 题次全量模糊测试 0 失败；既有 `npm test` 全部通过；生产构建体积增幅受控（建议单学期代码分割，见第 7 章）。
- **验证命令**：
  ```bash
  node --test scripts/test_math_engine.mjs
  npm test
  npm run build
  ```
- **前置依赖**：T1–T11。

## 6. 数学不变量与质量红线（Agent 编写模板必检清单）

编程 Agent 在编写任意一个模板函数时，必须逐条满足以下 10 条硬性红线：

1. **严禁浮点精度泄漏**：所有小数运算（含 $\pi=3.14$、折扣、利率）必须经 `decAdd/decSub/decMul` 定点计算，严禁直接拼接原始 JS 浮点数。
2. **严禁非法几何尺寸**：三角形三边必须满足 $a+b>c$、$a+c>b$、$b+c>a$；三角形内角均为正整数且和为 $180^\circ$；长方形严格满足长 $>$ 宽。
3. **严禁除零与非法余数**：除法除数 $d \ge 2$，有余数除法严格满足 $1 \le r \le d - 1$。
4. **选择题选项严格去重且有效**：4 个选项的 `value` 与 `label` 均不得重复，且标准答案必须在选项中出现且仅出现 1 次。
5. **竖式谜与数独必须唯一解**：所有填空谜题必须在生成器内部验证唯一推理链，严禁随机挖空导致多解。
6. **低年级答案非负**：1~5 年级所有运算结果必须 $\ge 0$；仅 6 年级负数单元允许出现负数答案且必须配置 `keyboardType: 'decimal'`。
7. **单位前后一致**：题干中的单位、`unitSuffix` 与 `explanation` 中的单位必须完全一致，涉及单位换算的题在 `steps` 中必须显式写出换算步骤。
8. **XSS 安全**：严禁在 `title`、`explanation`、`methodTip` 中拼接 HTML 标签（如 `<b>`、`<br>`），全部使用纯文本，前端统一以 Vue `{{ }}` 插值渲染。
9. **TTS 读题友好**：`ttsText` 中须将数学符号转为自然中文读法（如 `+` → `加`，`-` → `减`，`×` → `乘`，`÷` → `除以`，`□` → `方框`），避免朗读引擎静音或误读。
10. **去重指纹精确**：`fingerprint` 必须包含 `templateId` 与决定本题核心数值的关键参数（如 `${id}:${a}:${b}`），不可仅写 `templateId`（否则同模板无法在一套大卷中出 2 题变体），也不可包含随机 `uid`（否则去重失效）。

## 7. 风险、性能与回滚方案

### 7.1 性能与包体积控制

- **风险**：156 个模板 + 8 个 SVG 组件若全部同步打入主 chunk，预计增加约 120~180 KB 未压缩 JS（gzip 后约 35~50 KB）。
- **优化措施**：
  1. 在 `MathPaperModule.vue` 中，若 Vite 分包支持，可将 6 个 `terms/g*_s2.js` 保持独立模块，并在 `vite.config.js` 的 `manualChunks` 中将 `math-engine` 归入独立 chunk `math-engine`（与首屏主包解耦，仅进入数学试卷 Tab 时加载）。
  2. 确认 PWA Workbox 缓存策略（`frontend/vite.config.js`）会自动预缓存新生成的 JS chunk，保障离线刷题可用。

### 7.2 兼容性风险与一键回滚方案

- **一键开关回滚**：`frontend/src/utils/mathPaperHigher.js` 内置 `export const USE_PARAMETRIC_ENGINE = true`。若线上发现某学期模板异常，只需将该常量改为 `false`（或仅在 `index.js` 中注释对应学期的 `registerTermEngine` 调用），即可在 10 秒内无损回退至原有题库，不影响用户任何已保存的 `mathPaperMastery` 与错题本记录。
- **Git 原子提交建议**：建议编程 Agent 每完成一个任务（T1~T12）执行一次独立 commit，确保任意单册出现问题均可精准 `git revert`。

## 8. 待用户确认事项

在将本文档交给编程 Agent 正式开工前，以下 3 点可按需确认（若无特殊偏好，Agent 将按括号内默认值直接执行）：

1. **上册学期（`g1_s1`、`g2_s1`~`g6_s1`）处理策略**：本文档基于你上传的 6 本下册 PDF 完整覆盖 1~6 年级下册，上册暂保持走既有 `mathPaper.js` / `mathPaperHigher.js`（默认：先高质量落地 6 个下册，上册待后续提供 PDF 或按同样架构扩展）。
2. **默认题量档位**：单元专项默认 **10 题**（大厅可切换 6 题 / 10 题 / 15 题），期中默认 **16 题**，期末默认 **24 题**，是否符合孩子的单次专注时长？
3. **「难点突破」锦囊交互**：默认在答题时折叠为「💡 看思路」按钮，点击后才展开方法口诀（防止直接剧透解题套路），交卷后在解析页自动全部展开；是否需要增加“家长开关”控制是否允许答题时查看锦囊？（默认：允许孩子自主点击查看，暂不加家长锁）。
