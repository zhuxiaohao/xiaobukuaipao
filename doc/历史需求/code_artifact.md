# 一年级数学（人教版上册）平板交互试卷生成系统开发规范（详细版）

## 1. 项目定位与核心铁律

本规范用于指导开发一个**纯前端运行、零后端依赖、专为平板电脑（iPad / Android Tablet）触控优化**的小学一年级数学（人教版上册）交互式试卷生成与做题系统。

### 1.1 核心开发铁律（红线不可违背）
1. **100% 参数化图形渲染**：严禁使用外部图片链接或 AI 文生图。所有图形（钟表、计数器、大括号看图列式、3D 积木、分与合、位置网格、连线卡片）必须由 **内联 SVG + 确定性数学公式** 渲染，确保视觉呈现与标准答案绝对一致。
2. **禁止弹出系统软键盘**：所有数字与符号输入均通过应用内置的**大按键自定义键盘**完成，避免系统输入法遮挡题干与图形。
3. **平板触控人机工程**：
   - 适配平板横屏（`1024px ~ 1366px`）与竖屏（`768px ~ 1024px`）。
   - 所有可点击热区（按钮、选项、槽位、连线点）最小尺寸 $\ge 48\text{px} \times 48\text{px}$，间距 $\ge 12\text{px}$。
   - 禁用浏览器双击缩放与长按选中文本（`user-select: none; touch-action: manipulation;`）。
4. **低龄儿童无障碍支持**：
   - 题干核心汉字必须使用 `<ruby>` 标签注音。
   - 集成浏览器原生 `window.speechSynthesis`（中文 `zh-CN`，语速 `rate: 0.85`），每道题左上角提供“小喇叭”点击朗读按钮；若设备不支持语音合成，静默降级不报错。
5. **严格考纲校验**：所有随机生成的题目必须经过 `Validator` 校验，确保不出现负数、不超 20、不出现除数/小数、减法必满足被减数 $\ge$ 减数。

---

## 2. 推荐项目架构与目录划分

推荐采用 **React + TypeScript + Tailwind CSS**（或单文件 HTML/ES6 模块化实现），逻辑与视图严格解耦：

```text
src/
├── types/
│   └── question.ts          # 统一题目、交互、视觉组件、作答记录的 TS 类型定义
├── assets/
│   └── IconDefs.tsx         # 全局 SVG <defs><symbol> 矢量图标库
├── engine/
│   ├── generator.ts         # 试卷组装器（按单元/期中/期末/错题重做生成题目列表）
│   ├── validator.ts         # 数学合法性校验器（防负数、防超纲、防重复选项）
│   ├── grader.ts            # 自动判分引擎（支持加法交换律等多等价答案）
│   └── generators/          # 8 个单元的独立题型生成器
│       ├── u1_prepare.ts    # 数一数、比多少
│       ├── u2_position.ts   # 上下前后左右、排队
│       ├── u3_num1to5.ts    # 1~5认识、比大小、第几、分与合、5以内加减
│       ├── u4_shapes.ts     # 立体图形分类、3D等轴测积木计数
│       ├── u5_num6to10.ts   # 6~10加减、大括号看图列式、连加连减、夺旗接力
│       ├── u6_num11to20.ts  # 计数器、数的组成、10加几、排队之间问题
│       ├── u7_clock.ts      # 认识整时、快几时、几时刚过、过1小时
│       └── u8_add20.ts      # 20以内进位加法、凑十法、图文应用题
├── components/
│   ├── visuals/             # 6 大参数化 SVG 渲染组件
│   │   ├── ClockSVG.tsx
│   │   ├── BraceEquationSVG.tsx
│   │   ├── CounterSVG.tsx
│   │   ├── NumberBondSVG.tsx
│   │   ├── IsometricCubesSVG.tsx
│   │   └── PositionGridSVG.tsx
│   ├── interactions/        # 交互答题组件
│   │   ├── SlotInput.tsx    # 方框/圆圈填空槽位
│   │   ├── MathKeyboard.tsx # 自定义平板大键盘
│   │   ├── ChoiceCards.tsx  # 单选/判断卡片
│   │   ├── MatchBoard.tsx   # 点击式 SVG 连线板
│   │   └── DrawCanvas.tsx   # 画一画（增减图形）/ 涂一涂（点击高亮）
│   └── layout/
│       ├── HeaderBar.tsx    # 进度条、题号导航、语音按钮、交卷按钮
│       └── ResultModal.tsx  # 评分、星级、错题解析视图
└── utils/
    ├── tts.ts               # Web Speech API 朗读封装
    └── storage.ts           # localStorage 历史成绩与错题本持久化
```

---

## 3. 考纲映射与核心出题算法规范

### 3.1 各单元数值边界与生成规则

| 单元 | 核心生成器 | 精确数学约束与出题算法 |
| :--- | :--- | :--- |
| **U1 准备课** | `CountMatchGenerator`<br>`CompareQtyGenerator` | 数量 $n \in [1, 10]$。比多少题生成两组数量 $a, b \in [2, 9]$（$a \neq b$ 或 $a = b$），渲染时上下严格左对齐（一一对应）。 |
| **U2 位置** | `PositionGridGenerator`<br>`QueueOrderGenerator` | 2D 网格（如 $3 \times 3$ 储物柜）随机填入 9 个不重复图标；随机选定基准物体 `(r, c)` 与方向 `up/down/left/right`，由坐标直接推导出唯一答案。**左右统一以屏幕观察者视角为准**。 |
| **U3 1\~5加减** | `CompareNumGenerator`<br>`OrdinalGenerator`<br>`NumberBondGenerator` | 操作数与结果 $\in [0, 5]$。几和第几题：生成 $5 \sim 8$ 个不重复小动物排成一排，随机提问“从左/右数第 $k$ 个是谁”或“把左/右边 $k$ 个圈起来”。 |
| **U4 认识图形** | `ShapeClassifyGenerator`<br>`IsometricCubesGenerator` | 识别长方体、正方体、圆柱、球。3D 积木计数生成 $2 \times 2 \times 2$ 或 $3 \times 3 \times 2$ 矩阵，总块数控制在 $4 \sim 9$ 块，且**必须包含至少 1 块被上层压住的底层积木**以考察空间想象力。 |
| **U5 6\~10加减** | `BraceEquationGenerator`<br>`ChainCalcGenerator` | 运算全过程及结果 $\in [0, 10]$。连加连减/加减混合 `a op1 b op2 c` 必须保证中间结果 $t = a \text{ op1 } b \in [0, 10]$ 且最终结果 $\in [0, 10]$。 |
| **U6 11\~20认识** | `CounterGenerator`<br>`PlaceValueGenerator`<br>`BetweenQueueGenerator` | 数值 $\in [11, 20]$。排队之间问题：随机生成 $a \in [2, 10]$，$b \in [a+2, 19]$，标准答案严格为 $b - a - 1$，并生成 `○` 队列示意图用于解析。 |
| **U7 认识钟表** | `ClockReadGenerator`<br>`ClockCalcGenerator` | - **整时**：$h \in [1, 12], m = 0$<br>- **快几时了**：目标小时 $h$，实际渲染为 $(h - 1 \text{ 或 } 12)$ 点 $55$ 分<br>- **几时刚过**：目标小时 $h$，实际渲染为 $h$ 点 $05$ 分<br>- **过1小时**：注意 $12 + 1 \to 1$ 的循环处理（$(h \bmod 12) + 1$）。 |
| **U8 20以内进位** | `MakeTenGenerator`<br>`WordProblemGenerator` | 进位加法 $a + b$，约束 $a \in [5, 9], b \in [2, 9]$ 且 $a + b \in [11, 18]$。凑十法默认采用“拆小数、凑大数”：若 $a \ge b$，令 $c_1 = 10 - a$，$c_2 = b - c_1$，展示 $a + c_1 = 10$，$10 + c_2 = a + b$。 |

---

## 4. 六大参数化 SVG 组件精确绘制规范

下游 Agent 实现图形组件时，必须严格遵循以下几何公式与视觉规范。

### 4.1 全局矢量图标库 (`IconDefs`)
在根组件挂载 `<svg style={{ display: 'none' }}><defs>...</defs></svg>`，每个 `<symbol>` 统一使用 `viewBox="0 0 64 64"`，采用粗描边（`strokeWidth="3"`）、圆角端点（`strokeLinecap="round"`）与明快填充色：
- 水果类：`#icon-apple`、`#icon-peach`、`#icon-pear`、`#icon-banana`
- 动物类：`#icon-duck`、`#icon-rabbit`、`#icon-cat`、`#icon-dog`、`#icon-bird`、`#icon-panda`
- 文具与几何：`#icon-pencil`、`#icon-book`、`#icon-star`、`#icon-circle`、`#icon-triangle`、`#icon-square`
- 立体图形：`#icon-cube`（正方体）、`#icon-cuboid`（长方体）、`#icon-cylinder`（圆柱）、`#icon-sphere`（球）

### 4.2 钟表组件 (`ClockSVG`)
- **画布**：`viewBox="0 0 200 200"`，圆心 $(c_x, c_y) = (100, 100)$，表盘半径 $R = 90$。
- **刻度与数字**：
  - 60 个刻度：角度 $\alpha_i = i \times 6^\circ - 90^\circ$（$i \in [0, 59]$），整点刻度（$i \bmod 5 = 0$）长 $10\text{px}$、粗 $3\text{px}$；其余长 $5\text{px}$、粗 $1.5\text{px}$。
  - 1\~12 数字：半径 $r_{\text{num}} = 68$，对于数字 $k \in [1, 12]$，弧度 $\phi_k = (k \times 30 - 90) \times \frac{\pi}{180}$，坐标：
    $$x_k = 100 + 68 \cos(\phi_k), \quad y_k = 100 + 68 \sin(\phi_k)$$
- **指针角度与尺寸**：
  - 分针角度：$\theta_m = m \times 6^\circ$，长度 $62\text{px}$，线宽 $4\text{px}$，颜色 `#2563EB`（深蓝）。
  - 时针角度：$\theta_h = (h \bmod 12) \times 30^\circ + m \times 0.5^\circ$，长度 $42\text{px}$，线宽 $7\text{px}$，颜色 `#1E293B`（深黑）。
  - 使用 `transform="rotate(angle, 100, 100)"` 从 12 点方向 `(100, 100) -> (100, 100 - length)` 旋转。

### 4.3 大括号看图列式组件 (`BraceEquationSVG`)
- **画布**：`viewBox="0 0 400 200"`，分为左区（$x \in [20, 180]$）与右区（$x \in [220, 380]$）。
- **图标排布**：每个图标渲染为 `32px × 32px`，每行最多排 5 个，自动居中换行，绝不重叠。
- **大括号 SVG Path**（以底部大括号为例，横跨 $x_1 = 20$ 到 $x_2 = 380$，基线 $y = 140$，尖端 $y = 155$）：
  ```svg
  <path d="M 20 140 Q 20 148 30 148 L 190 148 Q 200 148 200 156 Q 200 148 210 148 L 370 148 Q 380 148 380 140" fill="none" stroke="#334155" stroke-width="2.5" />
  ```
- **模式变体**：
  - `add_total`：左右各画对应数量图标，底部大括号正下方标注 `?个`。
  - `sub_part`：左侧画一个带虚线边框的“篮子/盒子”容器，内部写 `?个`；右侧画可见图标；底部大括号标注总数（如 `9个`）。
  - `sub_cross`：画出一组总数图标，对最右侧的 `rightCount` 个图标叠加红色斜线 `<line stroke="#EF4444" stroke-width="3" />` 或虚线框表示减掉。

### 4.4 计数器组件 (`CounterSVG`)
- **画布**：`viewBox="0 0 220 180"`。
- **结构**：底部圆角矩形底座（`y=145, height=24`），两根竖杆分别位于 `x=65`（标“十位”）和 `x=155`（标“个位”）。
- **算珠**：每颗算珠为宽 `34px`、高 `12px` 的圆角椭圆，从底座上方 `y=132` 开始，每增加一颗 `y` 递减 `13px`（最多堆叠 9 颗）。
- **交互模式**：当 `interactive: true` 时，在十位/个位上方提供 `+` 按钮、下方提供 `-` 按钮，方便平板点击拨珠。

### 4.5 分与合 / 凑十法组件 (`NumberBondSVG`)
- **基础分与合**：顶部节点 `(100, 30)`，左下节点 `(50, 110)`，右下节点 `(150, 110)`，用线段连接。
- **凑十法五节点图**（以 `a + b` 拆 `b` 为例）：
  - 顶行展示算式：`[a] + [b] = [空位]`
  - `b` 下方分叉出两个空位：`[c1]`（左）和 `[c2]`（右）
  - 绘制一条折线将 `a` 与 `c1` 连接起来，下方汇聚到圆框 `[10]`。
  - 所有标记为 `isBlank: true` 的节点均渲染为可点击的槽位，联动底部数学键盘。

### 4.6 3D 等轴测积木计数组件 (`IsometricCubesSVG`)
- **数据结构**：三维数组 `grid[z][y][x]`（$x, y \in [0, 2], z \in [0, 1]$），值 `1` 表示有积木，`0` 表示无。
- **重力合法性校验**：
  $$\forall z > 0, \quad \text{grid}[z][y][x] = 1 \implies \text{grid}[z-1][y][x] = 1$$
- **等轴测 2D 投影公式**（设单块积木半宽 $w = 24$，半高 $h = 14$，垂直高度 $d = 26$，画布原点 $(x_0, y_0) = (150, 140)$）：
  $$X(x, y, z) = x_0 + (x - y) \cdot w$$
  $$Y(x, y, z) = y_0 + (x + y) \cdot h - z \cdot d$$
- **三面多边形顶点**：
  - 顶面（亮色 `#FDE68A`）：$(X, Y-d), (X+w, Y+h-d), (X, Y+2h-d), (X-w, Y+h-d)$
  - 左面（中色 `#F59E0B`）：$(X-w, Y+h-d), (X, Y+2h-d), (X, Y+2h), (X-w, Y+h)$
  - 右面（暗色 `#D97706`）：$(X+w, Y+h-d), (X, Y+2h-d), (X, Y+2h), (X+w, Y+h)$
- **绘制顺序（画家算法）**：外层 `z` 从 `0` 到 `maxZ`，中层 `y` 从 `0` 到 `maxY`，内层 `x` 从 `0` 到 `maxX`，依次绘制，即可完美处理遮挡关系。标准答案直接为 $\sum \text{grid}[z][y][x]$。

---

## 5. 全题型统一 JSON 数据契约

前端渲染器与判分引擎只消费以下标准 JSON 结构：

```typescript
export type InteractionKind =
  | 'slots'        // 填空、口算、比大小、看图列式、凑十法
  | 'choice'       // 单选题、判断题
  | 'matching'     // 点击连线题（算式找朋友、认钟表连线）
  | 'draw_count'   // 画一画（增减图形数量）
  | 'tap_select'   // 涂一涂/圈一圈（点击队列中的第几个或前几个）
  | 'counter';     // 计数器拨珠

export interface Question {
  id: string;
  unit: number;               // 1 ~ 8
  score: number;              // 本题分值
  title: string;              // 纯文本题干
  titleRuby: string;          // 带 <ruby> 拼音标注的 HTML 字符串
  ttsText: string;            // 语音朗读专用自然口语文本
  visual?: {
    component: 'ClockSVG' | 'BraceEquationSVG' | 'CounterSVG' | 'NumberBondSVG' | 'IsometricCubesSVG' | 'PositionGridSVG' | 'IconRow';
    props: Record<string, any>;
  };
  interaction: {
    kind: InteractionKind;
    // 1. slots 模式配置
    keyboardType?: 'number_only' | 'compare_only' | 'math_full';
    slots?: Array<{
      id: string;
      slotType: 'number' | 'operator' | 'compare' | 'fixed';
      fixedValue?: string;
    }>;
    unitSuffix?: string;      // 如 "个"、"只"、"时"
    // 2. choice 模式配置
    options?: Array<{ id: string; label: string; visual?: Question['visual'] }>;
    // 3. matching 模式配置
    leftItems?: Array<{ id: string; label?: string; visual?: Question['visual'] }>;
    rightItems?: Array<{ id: string; label?: string; visual?: Question['visual'] }>;
    // 4. draw_count 模式配置
    drawConfig?: { asset: string; maxCount: number; initialCount?: number };
    // 5. tap_select 模式配置
    tapConfig?: { items: string[]; multiSelect: boolean };
  };
  answer: {
    // slots 使用二维数组支持等价答案，如 [["4","+","3","=","7"], ["3","+","4","=","7"]]
    validSets?: string[][];
    // choice 使用选项 id
    optionId?: string;
    // matching 使用配对映射 { leftId: rightId }
    pairs?: Record<string, string>;
    // draw_count 使用目标数量或区间 { exact?: number, min?: number, max?: number }
    targetCount?: { exact?: number; min?: number; max?: number };
    // tap_select 使用目标索引数组，如 [2] 表示第3个，[0,1,2] 表示前3个
    targetIndices?: number[];
    // counter 使用 { tens: number, ones: number }
    counterValue?: { tens: number; ones: number };
  };
  explanation: string;        // 一年级易懂的图文/步骤解析
}
```

---

## 6. 平板端 UI 布局与交互细节

### 6.1 页面流转状态机
1. **首页（模式选择页）**：
   - 8 个单元卡片（显示各单元历史最高分与星级）。
   - 3 个快捷入口：**期中综合测试（U1\~U5）**、**期末冲刺测试（U1\~U8）**、**我的错题本**。
2. **做题页（单题聚焦卡片流）**：
   - **顶部栏（64px）**：返回按钮、进度条（如 `第 3 / 15 题`）、可横向滚动的题号胶囊（已答蓝底、未答灰底）、“交卷”按钮。
   - **主画布区**：上方为带拼音题干 + 小喇叭朗读按钮；中间为居中放大的 SVG 图形组件；下方为交互作答区（槽位 / 选项卡片 / 连线板）。
   - **底部区**：上一题 / 下一题大按钮；当题型为 `slots` 时，底部平滑滑出**自定义数学键盘**。
3. **批改与解析页**：
   - 展示总分（百分制）、鼓励语（如 `90+` 3颗星“太棒啦，数学小天才！”、`75~89` 2颗星“做得不错，再细心一点哦！”）。
   - 支持切换“只看错题”，每道错题直接展示**学生作答 vs 正确答案**与可视化解析，底部提供“错题再练一次”与“重新生成一套”。

### 6.2 自定义平板数学键盘规范 (`MathKeyboard`)
根据 `keyboardType` 动态切换按键，按钮高度统一 `56px`，圆角 `12px`，带点击缩放反馈：
- **`number_only`**：`0 1 2 3 4 5 6 7 8 9` + `退格(⌫)` + `清空` + `下一空(→)`
- **`compare_only`**：超大三键 `>`、`=`、`<` + `退格(⌫)`
- **`math_full`**：上方一行符号键 `+`、`-`、`=`，下方两行数字键 `0~9` + `退格(⌫)`
- **智能焦点跳转**：学生点击一个数字后，若当前槽位为运算符或个位数（且非两位数答案），自动将高亮焦点移至下一个空槽位；学生也可随时点击任意槽位手动修改。

### 6.3 点击式连线交互 (`MatchBoard`)
一年级学生在平板上拖拽容易断触，**必须采用“点击配对”**：
1. 左侧与右侧各排列 4 张卡片，每张卡片内侧带一个圆点锚点。
2. 点击左侧卡片 A $\to$ A 高亮；再点击右侧卡片 B $\to$ 通过覆盖层 `<svg>` 在 A、B 锚点间绘制一条圆润的彩色贝塞尔曲线或直线。
3. 再次点击已连线的卡片，解除该条连线，支持自由修改。

---

## 7. 本地存储与判分规则

### 7.1 `localStorage` 数据结构 (`g1_math_tablet_v1`)
```json
{
  "unitStats": {
    "1": { "bestScore": 100, "attempts": 2, "stars": 3 }
  },
  "mistakes": [
    {
      "questionSnapshot": { "...完整 Question 对象..." },
      "wrongCount": 1,
      "lastWrongAt": "2026-12-22T08:00:00Z"
    }
  ]
}
```
* 错题本中某道题连续答对 1 次后，自动从 `mistakes` 中移出。

### 7.2 判分引擎 (`grader.ts`) 要点
- **多等价答案**：`slots` 题型将学生填好的数组与 `answer.validSets` 逐一比对，命中任意一组即满分（兼容加法交换律与开放题）。
- **开放范围题**：`draw_count` 题型（如“画 `○`，比 `△` 少”），若 `targetCount` 定义了 `min/max`，只要数量落入合法闭区间即判对。

---

## 8. 下游 Agent 交付验收清单（Acceptance Checklist）

在输出最终代码前，开发 Agent 必须逐项验证以下内容：
- [ ] **零外部资源依赖**：离线打开 HTML/App 后，所有图标、钟表、3D 积木、大括号均正常清晰渲染，无破图。
- [ ] **数学防超纲验证**：连续随机生成 5 套期末卷，所有算式无负数、无超 20、凑十法拆分数字与和完全吻合。
- [ ] **3D 积木无悬空**：所有生成的积木堆叠均满足重力约束，且标准答案严格等于总块数（含被遮挡底层）。
- [ ] **钟表指针精确**：整时分针必指 12；“快几时”分针指 11、时针接近目标整点；“几时刚过”分针指 1、时针刚过目标整点。
- [ ] **平板纯触控闭环**：全程做完一整套卷子不弹出一次系统软键盘；点击连线、点击拨珠、点击画图均响应灵敏无误触。
- [ ] **拼音与朗读正常**：题干带 `<ruby>` 注音，点击小喇叭能正常朗读中文题干。