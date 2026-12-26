# 小步成长乐园 V2.9 Agent 开发文档：互动卷白屏热修、玩算理 12 学期精确联动与 4 大高段新实验室

> **适用仓库**：`zhuxiaohao/xiaobukuaipao`（基线提交：`74e64950d6f195597624c21091aa86de04762bbb`）  
> **开发目标**：  
> 1. **P0 紧急热修（T0）**：彻底根治数学「互动卷」切换学期/子页签后偶发静默白屏（`MathModule.vue` / `ChineseModule.vue` 三层嵌套 `<KeepAlive>` + `defineAsyncComponent` + 动态 `:key="`${activeTerm}:...`"` 冲突），并统一 `MathPaperModule.vue` 读取 `activeTerm`。  
> 2. **玩算理 12 学期精细联动与高段扩容（T1–T5）**：解决「玩算理」只按年级不按学期联动、高年级题目难度存在“假分支”天花板过低、4–6 年级核心可视化算理实验室严重偏少的问题，实现全 12 学期（`g1_s1` ~ `g6_s2`）精确适配与小学高段深度交互体验。  
> **技术约束**：Vue 3 `<script setup>` + Tailwind CSS v4 + 纯原生 SVG 交互（零第三方图表/3D 依赖、零 `v-html`、零动态 Tailwind 类名拼接、全站按钮满足 `tablet-touch-btn` + `min-h-[44px]`、全站新子组件使用 `defineResilientAsyncTab` 异步分包）。

---

## 1. 现状诊断与核心问题清单

基于基线提交实测，当前存在 **1 处 P0 静默白屏缺陷**与 **3 类玩算理高优缺陷**：

| 编号 | 缺陷类别 | 精确代码定位 | 现网表现与根因 |
| :--- | :--- | :--- | :--- |
| **D0** | **互动卷切学期/切页静默白屏（P0）** | `MathModule.vue:75-77`、`ChineseModule.vue:32-40`、`asyncTab.js:17-23`、`MathPaperModule.vue:91` | `App.vue` → `StudyHub.vue` → `MathModule.vue` 三层嵌套 `<KeepAlive>`，且最内层 `<KeepAlive :max="4">` 内使用 `<component :is="activeSubComponent" :key="`${activeTerm}:${ui.sub.math}`" />` 缓存 `defineAsyncComponent`（带 `delay: 180` 空注释占位）。切学期或切回「互动卷」时命中空注释/失活包装节点，既不触发 `onErrorCaptured` 也不显示 `TabLoadState`，整页纯白（实测 `buildTermPaperCatalog('g1_s2')` 实际有 16 套卷）。 |
| D1 | 玩算理缺失学期级联动 | `MathInteractive.vue:142,253`、`topicsConfig.js:11-65` | 仅读取 `parseGradeNum(activeTerm.value)`，忽略 `s1`/`s2`。切换同年级上下册不触发刷新；一上出现未学的「破十法」「小棒捆十」，二上出现未学的「分饼干除法」。 |
| D2 | 玩算理高年级难度“假分支” | `labGenerators.js:194,218,126-190` | `generateGeometryCutQuestion` 与 `generateEquationQuestion` 的高年级三元分支前后完全相同；切到六年级仍在解 `x + 2 = 7`、`底 4~9` 小整数面积、分母 `<= 8` 的极简分数。 |
| D3 | 高段实验室供给不足 | `topicsConfig.js:11-23` | 11 个玩法中 8 个属于 1–3 年级，5–6 年级仅 3 个（其中 1 个是 3 年级起步的切披萨），缺失小数点搬家、分数乘除面积模型、立体展开与体积、百分数与比例尺。 |

---

## 2. 任务总览与优先级

| 任务编号 | 优先级 | 模块 | 核心交付 |
| :--- | :--- | :--- | :--- |
| **T0** | **P0 紧急** | `MathModule.vue` + `ChineseModule.vue` + `MathPaperModule.vue` | 解除最内层 `<KeepAlive>` 与异步组件动态学期 `:key` 冲突，彻底消除互动卷静默白屏；统一 `MathPaperModule.vue` 学期数据源为 `activeTerm` |
| **T1** | P0 | `topicsConfig.js` + `MathInteractive.vue` | 15 个实验室按 12 学期（`minTerm`/`maxTerm`）精确排序、过滤与监听刷新，保留旧 API 兼容 |
| **T2** | P0 | `labGenerators.js` + 3 个现有高段实验室 | 清除两处假分支，升级「图形割补」「神秘礼盒方程」「切披萨分数」为按学期阶梯难度（4–6 年级覆盖小数/括号/组合图形/圆/百分数互化） |
| **T3** | P0 | 4 个新建高段实验室 `.vue` + 生成器 | 新增「小数点搬家」「分数乘除网格」「立体展开与体积」「百分数与比例尺」4 大纯 SVG 交互实验室，独立异步分包 |
| **T4** | P1 | `MathInteractive.vue` 难度标识与学情打通 | 展示当前学期与难度档位徽章，统一 `knowledgeKey` 与星级/错题统计上报 |
| **T5** | P0 | `scripts/qa-check-all.mjs` + `scripts/test_frontend_logic.mjs` | 新增 T0 白屏防回归静态门禁 + 升级 Gate 8（15 玩法 + 12 学期排序断言 + 11 类生成器 × 200 题 = 2200 题压测）与单测、包体预算校验 |

---

## 3. T0（P0 紧急热修）：根治互动卷静默白屏

### 3.1 `MathModule.vue` 与 `ChineseModule.vue` 拆除第三层冲突 `<KeepAlive>`

1. **改造 `frontend/src/components/MathModule.vue:74-77`**：
   - 外层 `App.vue` 与 `StudyHub.vue` 已有两层 `<KeepAlive>`，数学内部 8 个子页签均为异步懒加载组件（且通过 `activeTerm` 切换需要干净重置状态）。
   - **直接移除最内层 `<KeepAlive :max="4">`**，改为直接挂载：
     ```vue
     <!-- 8 子模块按需懒加载（移除内层 KeepAlive，避免与 defineAsyncComponent + 动态学期 key 冲突白屏） -->
     <component :is="activeSubComponent" :key="`${activeTerm}:${ui.sub.math}`" />
     ```
2. **同步改造 `frontend/src/components/ChineseModule.vue:31-40`**：
   - 存在完全一致的 `<KeepAlive :max="4">` + `defineResilientAsyncTab` + `:key="`${activeTerm}:${ui.sub.chinese}`"` 组合，同步移除内层 `<KeepAlive>`，保留：
     ```vue
     <component
       :is="activeSubComponent"
       :key="`${activeTerm}:${ui.sub.chinese}`"
       :subject="ui.sub.chinese === 'paper' ? 'chinese' : undefined"
       :pinyin-view="pinyinView"
       @update:view="(v) => (pinyinView = v)"
     />
     ```
3. **验证 `StudyHub.vue:30-32` 与 `App.vue:62-64`**：
   - `App.vue` 保留 `<KeepAlive :key="store.profile?.childId || 'default'" :max="4">`（且 `:key="ui.tab"` 与 `activeTabComponent` 一一对应，不跨学期多 key 复用同一 `AsyncComponentWrapper`）。
   - `StudyHub.vue` 的 `:key="activeSubject"` 同样与 3 个独立组件一一对应，无需改动。

### 3.2 `frontend/src/components/MathPaperModule.vue` 统一读取 `activeTerm`

1. 第 69 行改为导入 `activeTerm`：
   ```js
   import { store, activeTerm } from '../store/app.js'
   ```
2. 第 91 行初始学期改为读取 `activeTerm.value`（与顶部学期切换器 100% 同步）：
   ```js
   const initialTerm = ALL_PAPER_TERMS.some((t) => t.id === activeTerm.value) ? activeTerm.value : 'g1_s1'
   ```
3. 第 104–111 行 `watch` 目标由 `() => store.profile?.gradeTerm` 改为 `activeTerm`，确保切学期时无论是否重建组件，大厅试卷目录都立即同步刷新。

---

## 4. T1（P0）：玩算理 12 学期精细联动架构升级

### 4.1 `frontend/src/components/math-interactive/topicsConfig.js` 改造

1. **统一复用 `shared/term-meta.mjs`**：
   - 导入 `TERM_ORDER`、`TERM_SHORT_LABELS`、`TERM_LABELS`、`parseTermId`。
   - 新增辅助函数 `resolveTermId(termOrGrade)`：
     - 若传入 `'g1_s1'` ~ `'g6_s2'`，原样归一化小写返回。
     - 若传入数字 `1..6`（兼容旧测试或外部调用），默认映射为 `g${g}_s2`（包含该年级上下册核心玩法）。
   - 新增 `termIndex(termOrGrade)`：返回 `TERM_ORDER.indexOf(resolveTermId(termOrGrade))`（范围 `0..11`，兜底 `0`）。
   - 新增 `formatTermRange(minTerm, maxTerm)`：使用 `TERM_SHORT_LABELS` 生成简洁学段角标（如 `一上`、`一下–二上`、`五下–六下`），替代原 `MathInteractive.vue:32` 的粗粒度 `minGrade–maxGrade`。

2. **全站 15 个实验室 × 12 学期精确配置表**：

每个对象必须保留 `minGrade` / `maxGrade`（由 `parseTermId(minTerm).grade` 与 `parseTermId(maxTerm).grade` 同步维护）以保证外部引用不断裂，并新增 `minTerm`、`maxTerm`、`coreTerms`（本学期最贴合教材单元的置顶加权学期数组）与 `knowledgeKey`：

| ID | 名称 | 图标 | `minTerm` | `maxTerm` | `coreTerms`（优先置顶） | `isNew` | 适用教学要点 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `bond` | 彩珠分合机 | 🍬 | `g1_s1` | `g1_s1` | `['g1_s1']` | `true` | 5–10 以内分与合 |
| `make10` | 凑十法 | 🍎 | `g1_s1` | `g2_s1` | `['g1_s1', 'g1_s2']` | `false` | 20 以内进位加 |
| `frog_line` | 青蛙跳数轴 | 🐸 | `g1_s1` | `g2_s2` | `['g1_s1', 'g2_s1']` | `true` | 0–20 / 0–100 数轴跳步 |
| `balance` | 天平比大小 | ⚖️ | `g1_s1` | `g3_s1` | `['g1_s1', 'g1_s2']` | `false` | 直观比较大小与等量关系 |
| `break10` | 破十法 | 🎈 | `g1_s2` | `g2_s1` | `['g1_s2']` | `false` | 20 以内退位减（一下核心） |
| `sticks` | 小棒捆十 | 🥢 | `g1_s2` | `g2_s2` | `['g1_s2', 'g2_s1']` | `true` | 100 以内满十进一/退一当十 |
| `mul` | 乘法积木 | 🧱 | `g2_s1` | `g3_s2` | `['g2_s1', 'g3_s1']` | `false` | 乘法的含义与矩形阵列 |
| `cookie_div` | 分饼干除法 | 🍪 | `g2_s2` | `g3_s2` | `['g2_s2', 'g3_s2']` | `true` | 平均分与有余数除法（二下起学） |
| `pizza_frac` | 切披萨分数 | 🍕 | `g3_s1` | `g6_s1` | `['g3_s1', 'g3_s2', 'g5_s2']` | `true` | 等值/比大小/通分加减/分小百互化 |
| `geo_cut` | 图形割补 | ✂️ | `g4_s1` | `g6_s1` | `['g4_s2', 'g5_s1', 'g6_s1']` | `true` | 多边形/组合图形/圆与圆环面积 |
| `decimal_shift` | 小数点搬家 | 🎯 | `g4_s1` | `g5_s2` | `['g4_s2', 'g5_s1']` | `true` | 数位表 ×10/÷10 移位与小数乘法 |
| `eq_balance` | 神秘礼盒方程 | 📦 | `g5_s1` | `g6_s2` | `['g5_s1', 'g5_s2', 'g6_s1']` | `true` | 等式性质、括号/小数/双边/比例方程 |
| `frac_area` | 分数乘除网格 | 🧩 | `g5_s2` | `g6_s2` | `['g6_s1', 'g6_s2']` | `true` | 双向涂色面积模型与包含除 |
| `solid_vol` | 立体展开与体积 | 🧊 | `g5_s2` | `g6_s2` | `['g5_s2', 'g6_s2']` | `true` | 长方体/圆柱展开图表面积与填块体积 |
| `percent_ratio` | 百分数与比例尺 | 📊 | `g6_s1` | `g6_s2` | `['g6_s1', 'g6_s2']` | `true` | 100 格折扣与地图比例尺换算 |

3. **各学期默认推荐数量校验（保障不空不挤）**：
   - `g1_s1`：**4 个**（`bond`, `make10`, `frog_line`, `balance` — 不含未学的 `break10`/`sticks`）
   - `g1_s2`：**5 个**（`break10`, `sticks`, `make10`, `frog_line`, `balance`）
   - `g2_s1`：**6 个**（`mul`, `sticks`, `frog_line`, `make10`, `break10`, `balance` — 不含未学的 `cookie_div`）
   - `g2_s2`：**5 个**（`cookie_div`, `mul`, `sticks`, `frog_line`, `balance`）
   - `g3_s1`：**4 个**（`pizza_frac`, `mul`, `cookie_div`, `balance`）
   - `g3_s2`：**3 个**（`pizza_frac`, `cookie_div`, `mul`）
   - `g4_s1` / `g4_s2`：**3 个**（`decimal_shift`, `geo_cut`, `pizza_frac`）
   - `g5_s1`：**4 个**（`eq_balance`, `geo_cut`, `decimal_shift`, `pizza_frac`）
   - `g5_s2`：**6 个**（`solid_vol`, `eq_balance`, `frac_area`, `decimal_shift`, `geo_cut`, `pizza_frac`）
   - `g6_s1`：**6 个**（`percent_ratio`, `frac_area`, `eq_balance`, `geo_cut`, `solid_vol`, `pizza_frac`）
   - `g6_s2`：**4 个**（`percent_ratio`, `solid_vol`, `eq_balance`, `frac_area`）

4. **排序与过滤函数实现规范**：
   - `termDistance(topic, termOrGrade)`：若 `idx` 在 `[minIdx, maxIdx]` 之间返回 `0`，否则返回最近端点距离。
   - `sortTopicsForTerm(termOrGrade = 'g1_s1')`：
     - 主键 1：`_dist` 升序（命中本学期的 `recommended: true` 置顶）。
     - 主键 2（同为 `recommended` 时）：是否命中 `coreTerms.includes(termId)`（命中优先，权值 `0` vs `1`）。
     - 主键 3（同权值时）：`Math.abs(termIndex(topic.minTerm) - idx)` 升序（优先贴合本学期新起学的算理）。
     - 主键 4：原数组下标 `_idx` 升序。
   - `filterTopicsForTerm(termOrGrade = 'g1_s1', showAll = false)`：`showAll=true` 返回全部 15 个有序项；`false` 返回 `recommended`（若不足 3 个自动补足最近项至 3 个）。
   - 保留 `gradeDistance`、`sortTopicsForGrade`、`filterTopicsForGrade` 导出（内部委托给 `Term` 版本），确保旧代码与第三方脚本零破坏。

### 4.2 `frontend/src/components/MathInteractive.vue` 改造

1. **监听完整 `activeTerm`**：
   - 将 `sortedTopics`、`recommendedTopics`、`visibleTopics` 全部改为依赖 `activeTerm.value`（调用 `sortTopicsForTerm` / `filterTopicsForTerm`）。
   - `ScrollPillBar` 的 `:active-key` 改为 `` `${activeTerm}:${topic}` ``。
   - 将第 253 行 `watch(currentGradeNum, ...)` 替换为 `watch(activeTerm, () => syncTopicForTerm())`，确保同一学年切换上/下册（如 `g1_s1` ↔ `g1_s2`、`g5_s1` ↔ `g5_s2`、`g6_s1` ↔ `g6_s2`）时立即重算推荐列表、自动切到本学期首位推荐实验室并刷新题目。
2. **动态组件表扩容（11 个新实验室全部通过 `defineResilientAsyncTab` 注册）**：
   - 在 `NEW_LAB_COMPONENTS` 中新增 4 个映射：
     - `decimal_shift`: `() => import('./math-interactive/DecimalShiftLab.vue')`
     - `frac_area`: `() => import('./math-interactive/FractionAreaLab.vue')`
     - `solid_vol`: `() => import('./math-interactive/SolidVolumeLab.vue')`
     - `percent_ratio`: `() => import('./math-interactive/PercentRatioLab.vue')`
   - 向 `<component :is="activeNewLabComponent" />` 同时透传 `:term="activeTerm"` 和 `:grade-num="currentGradeNum"`。
3. **文案精细化**：
   - 顶部状态栏文案由 `当前 ${currentGradeNum} 年级精选...` 升级为 `当前 ${activeTermLabel} 精选 ${visibleTopics.length} 个推荐玩法`（`activeTermLabel` 来自 `TERM_LABELS[activeTerm.value]`）。
   - 非推荐角标改为 `{{ formatTermRange(t.minTerm, t.maxTerm) }}`。

---

## 5. T2（P0）：修复 `labGenerators.js` 假分支并建立 4–6 年级阶梯难度

在 `frontend/src/components/math-interactive/labGenerators.js` 顶部新增统一工具函数：

```js
import { TERM_ORDER, parseTermId } from '../../../../shared/term-meta.mjs'

export function parseTermContext(gradeOrTerm = 'g1_s1') {
  if (typeof gradeOrTerm === 'string' && /^g[1-6]_s[12]$/i.test(gradeOrTerm)) {
    const termId = gradeOrTerm.toLowerCase()
    const { grade, semester } = parseTermId(termId)
    return { termId, grade, semester, termIdx: TERM_ORDER.indexOf(termId) }
  }
  const grade = Math.max(1, Math.min(6, Number(gradeOrTerm) || 1))
  const semester = 2
  const termId = `g${grade}_s${semester}`
  return { termId, grade, semester, termIdx: TERM_ORDER.indexOf(termId) }
}

export function roundDec(n, digits = 2) {
  const f = 10 ** digits
  return Math.round((Number(n) + Number.EPSILON) * f) / f
}
```

新增 `makeDecimalChoiceOptions(ans, count = 4, step = 0.5, minVal = 0.5, rnd = Math.random)` 用于小数答案选项生成，严格调用 `roundDec` 消除 IEEE-754 浮点尾数（如 `0.30000000000000004`）并确保 4 个选项互异且必含 `ans`。

### 5.1 图形割补升级（`generateGeometryCutQuestion` + `GeometryCutLab.vue`）

彻底删除第 194 行假三元，按学期分层出题：

| 学期档位 | `tierLabel` | 题型集合 (`shape`) | 数值与算理要求 |
| :--- | :--- | :--- | :--- |
| `g4_s1` ~ `g4_s2` | `四年级 · 基础割补` | `parallelogram`, `triangle`, `trapezoid` | 整数边长（`base: 6..14`, `height: 4..10`），确保面积为正整数 |
| `g5_s1` ~ `g5_s2` | `五年级 · 小数与组合` | `parallelogram`, `triangle`, `trapezoid`, `composite` | 50% 概率启用 0.5 步进小数边长（如 `base=6.5, height=4`）；新增 `composite`（L 形组合图形，由大长方形 `W×H` 挖去右上角小长方形 `w×h`，演示“补全相减法”，`formula: 'S = W×H - w×h'`） |
| `g6_s1` ~ `g6_s2` | `六年级 · 圆与圆环` | `circle`, `ring`, `composite` | `circle`：`r ∈ {2, 3, 4, 5, 6, 8, 10}`，取 `π = 3.14`，`area = roundDec(3.14 * r * r, 2)`，`formula: 'S = πr² (π≈3.14)'`；`ring`：外半径 `R ∈ {4..8}`、内半径 `r ∈ {2..R-2}`，`area = roundDec(3.14 * (R*R - r*r), 2)`，`formula: 'S = π(R² - r²)'` |

**`GeometryCutLab.vue` 视觉交互同步升级**：
- 接收 `term` prop，监听 `[() => props.term, () => props.gradeNum, () => props.replayKey]` 重置题目。
- 为 `composite` 绘制带虚线补全角的 L 形 SVG，点击「补全大长方形」高亮补角区域并展示减法公式。
- 为 `circle` 绘制 16 等分红蓝交替圆盘，点击「沿半径切开」后展开成上下咬合的 16 个扇形近似长方形，标注“长 ≈ πr，宽 = r”。
- 为 `ring` 绘制外圆与可点击“挖出内圆”的同心圆环动画。

### 5.2 神秘礼盒方程升级（`generateEquationQuestion` + `EquationBalanceLab.vue`）

彻底删除第 218 行假三元，按学期分层出题（统一返回字段 `type`, `equation`, `x`, `options`, `checkText`, `tierLabel`, `stepsHint` 以及对应系数，**保持 `k, b, c` 兼容字段**供旧校验读取）：

| 学期档位 | `tierLabel` | 题型集合 (`type`) | 方程形态与约束 |
| :--- | :--- | :--- | :--- |
| `g5_s1` | `五上 · 一步方程` | `add`, `sub`, `mul` | `x + b = c`、`x - b = c`、`kx = c`（正整数解 `x ∈ [3, 18]`） |
| `g5_s2` | `五下 · 两步方程` | `two_step_add`, `two_step_sub` | `kx + b = c`、`kx - b = c`（`k ∈ [2, 6], x ∈ [2, 12], b ∈ [2, 15]`） |
| `g6_s1` | `六上 · 括号与小数` | `paren`, `decimal_two_step` | `paren`: `a(x + b) = c`（`a ∈ [2, 5], b ∈ [2, 8], x ∈ [2, 10]`）；`decimal_two_step`: `kx + b = c` 其中 `k ∈ {0.5, 1.5, 2.5}`、`b` 为 0.5 步进小数、`x` 为正整数或 `.5` 小数 |
| `g6_s2` | `六下 · 双边与比例` | `both_sides`, `proportion` | `both_sides`: `ax + b = cx + d`（`a > c >= 1`, `d > b >= 2`, `(d - b) % (a - c) === 0`，保证正整数解）；`proportion`: `x : a = b : c`（`a*b % c === 0`，转化为 `cx = ab` 求解） |

**`EquationBalanceLab.vue` 视觉交互同步升级**：
- 托盘支持两侧同时显示 `leftBoxes`/`rightBoxes`（礼盒）与 `leftWeights`/`rightWeights`（正负砝码，负常数用虚线“欠重气球”表示，点击「两边同时加 `|b|`」抵消）。
- 针对 `paren`（`a(x+b)=c`）：先提供「➗ 两边同时除以 `a` 拆开大箱子」按钮，拆箱后变成 `x + b = c/a`，再减 `b`。
- 针对 `both_sides`（`ax+b=cx+d`）：先提供「📦 两边同时拿走 `c` 个礼盒」按钮，转化为单边方程。
- 针对 `proportion`（`x : a = b : c`）：先展示比例交叉相乘卡片，点击「🔀 内项积 = 外项积」转化为天平方程 `cx = ab`，再除 `c`。

### 5.3 切披萨分数升级（`generatePizzaFractionQuestion` + `PizzaFractionLab.vue`）

| 学期档位 | `tierLabel` | 题型集合 (`mode`) | 进阶算理与数值 |
| :--- | :--- | :--- | :--- |
| `g3_s1` ~ `g3_s2` | `三年级 · 分数初识` | `equiv`, `compare` | 保留原分母 `[2, 4, 6, 8]`，直观切分与比大小 |
| `g4_s1` ~ `g4_s2` | `四年级 · 通分加减` | `equiv`, `compare`, `add` | 扩展等值分母到 `[2, 3, 4, 6, 8, 12]`，异分母加法和 `<= 1` |
| `g5_s1` ~ `g5_s2` | `五年级 · 异分母与约分` | `add`, `sub`, `reduce` | 新增 `sub`（异分母减法，公分母 `<= 12`）与 `reduce`（最简分数约分挑战，如把 `6/8`、`9/12`、`8/12` 合并成最简块数 `3/4`、`2/3`） |
| `g6_s1` ~ `g6_s2` | `六年级 · 分小百互化` | `sub`, `reduce`, `convert` | 新增 `convert`（给定常见真分数 `1/2, 1/4, 3/4, 1/5, 2/5, 3/5, 4/5, 1/8, 3/8, 5/8, 7/8`，联动 100 格百分比条选择对应小数或百分数） |

---

## 6. T3（P0）：新增 4 个四～六年级高段可视化算理实验室

所有新实验室放在 `frontend/src/components/math-interactive/` 下，生成器函数统一导出自 `labGenerators.js`（保持零 Vue 依赖，便于 Node QA 脚本直接导入压测）。

### 统一组件契约

```js
const props = defineProps({
  term: { type: String, default: 'g5_s1' },
  gradeNum: { type: Number, default: 5 },
  autoVoice: { type: Boolean, default: true },
  replayKey: { type: Number, default: 0 },
})
const emit = defineEmits(['update-teacher', 'complete', 'wrong'])
```

- 统一布局：桌面/平板横屏 `grid-cols-1 lg:grid-cols-12 gap-4 items-start`（左操作舞台 `lg:col-span-7`，右互动问答区 `lg:col-span-5`），与现有 7 个实验室视觉 100% 一致。
- 统一触控与无障碍：所有可交互 `<button>` 必须带 `btn-bounce tablet-touch-btn min-h-[44px]`（主按钮 `min-h-[48px]`），禁止 `v-html`，禁止动态拼接 Tailwind 类名。

### 6.1 Lab A：`DecimalShiftLab.vue`（小数点搬家，`id: 'decimal_shift'`）

- **适用学期**：`g4_s1` ~ `g5_s2`；`knowledgeKey: 'math_decimal_shift'`。
- **生成器 `generateDecimalShiftQuestion(gradeOrTerm, rnd)`**：
  - `g4_s1` ~ `g4_s2`：`mode: 'shift'`，随机基数（如 `3.6`, `0.45`, `12.8`, `7.05`）与操作 `×10 / ×100 / ×1000 / ÷10 / ÷100`（保证结果在 `[0.001, 9999]` 且最多 3 位小数）。
  - `g5_s1` ~ `g5_s2`：额外增加 `mode: 'mul_decimal'`（如 `0.4 × 0.3`、`1.2 × 0.5`、`2.5 × 0.4`），引导孩子先将两因数各扩大 10 倍算出整数积，再把积的小数点向左移 2 位。
  - 返回：`{ mode, base, opLabel, shiftSteps, answer, answerStr, options, formula, tierLabel }`（`shiftSteps > 0` 向右移，`< 0` 向左移）。
- **SVG 交互舞台**：
  - 7 格十进制数位表（千、百、十、个、十分、百分、千分位），数字卡片固定在格子中，底部醒目红色圆形**小数点**支持平滑 `transform: translateX(...)` 跳跃动画。
  - 孩子先点击「向右键 ×10」或「向左键 ÷10」逐步把小数点移到目标位（空位自动补出浅蓝色虚线 `0`），移位到位后解锁右侧 4 选 1 确认结果，通关奖励 3 星。

### 6.2 Lab B：`FractionAreaLab.vue`（分数乘除网格，`id: 'frac_area'`）

- **适用学期**：`g5_s2` ~ `g6_s2`；`knowledgeKey: 'math_frac_area'`。
- **生成器 `generateFractionAreaQuestion(gradeOrTerm, rnd)`**：
  - `g5_s2` ~ `g6_s1`：主推 `mode: 'mul'`（真分数 × 真分数，分母取 `{2, 3, 4, 5, 6}`，保证乘积约分后分子分母清晰，如 `2/3 × 3/4 = 6/12 = 1/2`）。
  - `g6_s1` ~ `g6_s2`：额外解锁 `mode: 'div_int'`（分数 ÷ 整数，如 `4/5 ÷ 2 = 2/5`、`2/3 ÷ 2 = 1/3`）与 `mode: 'div_frac'`（包含除，如 `3/4 ÷ 1/4 = 3`、`2/3 ÷ 1/6 = 4`，保证商为正整数便于网格直观圈选）。
  - 返回：`{ mode, a: { n, d }, b, ansStr, rawStr, options, formula, tierLabel }`（`options` 为 4 个不重复的最简分数或整数字符串，必含 `ansStr`）。
- **SVG 交互舞台**：
  - `mul` 模式：正方形单位“1”SVG（`viewBox="0 0 260 260"`）。第 1 步点击「横向切 `a.d` 份并涂 `a.n` 份（黄色）」；第 2 步点击「纵向切 `b.d` 份并涂 `b.n` 份（蓝色）」，重叠格子自动渲染为翠绿色并标注“重叠 `a.n × b.n` 格 / 总共 `a.d × b.d` 格”，随后选择约分后的最简结果。
  - `div_int` / `div_frac` 模式：动态高亮每一组等分块，孩子点击分组按钮直观数出每份大小或包含份数。

### 6.3 Lab C：`SolidVolumeLab.vue`（立体展开与体积，`id: 'solid_vol'`）

- **适用学期**：`g5_s2` ~ `g6_s2`；`knowledgeKey: 'math_solid_vol'`。
- **生成器 `generateSolidVolumeQuestion(gradeOrTerm, rnd)`**：
  - `g5_s2` ~ `g6_s1`：长方体/正方体（`shape: 'cuboid' | 'cube'`），随机 `mode: 'surface' | 'volume'`，`l ∈ [3, 8], w ∈ [2, 6], h ∈ [2, 5]`（`cube` 时 `l = w = h ∈ [2, 6]`）。
  - `g6_s2`：额外解锁圆柱体（`shape: 'cylinder'`，`mode: 'surface' | 'volume'`，`r ∈ {2, 3, 4, 5}`, `h ∈ {3, 4, 5, 6, 8}`，取 `π = 3.14`，结果严格 `roundDec(..., 2)`）。
  - 返回：`{ shape, mode, dims, answer, unit, formula, options, tierLabel }`（面积单位 `cm²`，体积单位 `cm³`）。
- **SVG 交互舞台**：
  - **展开图模式（`surface`）**：左侧渲染 2.5D 等轴测立体图，点击「📦 展开立体表面」后平滑切换为标准展开图（长方体 6 个面按上/下绿、前/后蓝、左/右橙三组配对标注尺寸；圆柱展开为上下两个圆 + 中间长方形侧面并标出“长 = 2πr，宽 = h”）。
  - **填块模式（`volume`）**：第 1 步点击「🧱 铺满底层（`l×w` 块 / 底面积 `πr²`）」；第 2 步点击「⬆️ 逐层叠高到 `h` 层」，SVG 逐层堆叠高亮，直观理解 `V = S_底 × h`。

### 6.4 Lab D：`PercentRatioLab.vue`（百分数与比例尺，`id: 'percent_ratio'`）

- **适用学期**：`g6_s1` ~ `g6_s2`；`knowledgeKey: 'math_percent_ratio'`。
- **生成器 `generatePercentRatioQuestion(gradeOrTerm, rnd)`**：
  - `g6_s1`：主推 `mode: 'discount'`（已知原价与折扣求现价/节省金额，如原价 200 元打八五折）与 `mode: 'reverse_percent'`（已知现价与折扣求原价，保证原价与现价均为正整数）。
  - `g6_s2`：主推 `mode: 'scale_map'`（常见比例尺 `1:50000`、`1:100000`、`1:200000`、`1:500000`，给定图上距离 `mapCm ∈ [2, 8]` 求实际距离 `km`，或给定实际距离求图上距离 `cm`），保留 `discount` 混出。
  - 返回：`{ mode, scenarioTitle, given, answer, unit, options, formula, tierLabel }`。
- **SVG 交互舞台**：
  - **百分数模式**：10×10 共 100 格可视化百分比方阵 + 快捷折扣按钮（如 `50% / 75% / 80% / 85% / 90%`），孩子点击对应折扣按钮点亮对应格数（高亮实付格数与浅灰立省格数）后解锁右侧选项。
  - **比例尺模式**：SVG 简约校园/城市路径地图，含起点 A、终点 B 与可点击的「📏 放置直尺测量」动画，测量出 `mapCm` 后展示 `× 比例尺分母 → ÷ 100000 换算千米` 的分步阶梯卡片。

---

## 7. T4（P1）：难度徽章与学情闭环

1. **难度档位微徽章**：
   - 在各实验室顶部标题右侧展示当前生成器返回的 `q.tierLabel`（如 `六年级上册 · 括号与小数`、`五年级下册 · 立体体积`），帮助孩子和家长直观感知切换学期后算理和难度的真实变化。
2. **统一 `knowledgeKey` 与错题/诊断映射**：
   - 各新实验室 `complete` / `wrong` 事件均携带唯一 `knowledgeKey`（`math_decimal_shift`、`math_frac_area`、`math_solid_vol`、`math_percent_ratio`），复用 `MathInteractive.vue:201-211` 现有 `recordStat('math', ok, knowledgeKey)` 与 `rewardStars(stars, 'math')`，零额外存储结构变更。

---

## 8. T5（P0）：自动化 QA 门禁与单测验收标准

### 8.1 `scripts/qa-check-all.mjs` Gate 7 新增 T0 防回归静态校验

在 Gate 7（`scripts/qa-check-all.mjs:230-242`）追加白屏防回归检查：
- 扫描 `MathModule.vue` 与 `ChineseModule.vue`，断言**不存在** `<KeepAlive` 直接包裹带 `activeTerm` 动态 `:key` 的 `<component :is="activeSubComponent"`，防止未来误改重新引入 Vue 3 异步组件白屏。
- 扫描 `MathPaperModule.vue`，断言已导入并使用 `activeTerm`。

### 8.2 `scripts/qa-check-all.mjs` Gate 8 升级

将原 Gate 8（`scripts/qa-check-all.mjs:245-276`）升级为以下硬门禁：

1. **玩法总数与 12 学期精确排序断言**：
   - `assert.equal(MATH_INTERACTIVE_TOPICS.length, 15)`
   - `g1_s1` 推荐列表首位为 `bond`，且**不包含** `break10`、`sticks`
   - `g1_s2` 推荐列表**包含** `break10`、`sticks`
   - `g2_s1` 推荐列表首位为 `mul`，且**不包含** `cookie_div`
   - `g2_s2` 推荐列表首位为 `cookie_div`
   - `g4_s2` 推荐列表包含 `decimal_shift`、`geo_cut`
   - `g5_s2` 推荐列表包含 `solid_vol`、`eq_balance`、`frac_area`
   - `g6_s1` 推荐列表数量 `>= 5`，包含 `percent_ratio`、`frac_area`、`eq_balance`、`geo_cut`
   - `g6_s2` 推荐列表数量 `>= 4`，包含 `percent_ratio`、`solid_vol`、`eq_balance`、`frac_area`
   - 保留向后兼容断言：`sortTopicsForGrade(1)[0].id === 'bond'`、`sortTopicsForGrade(6).slice(0, 4).some((t) => t.id === 'eq_balance')`

2. **11 个纯题目生成器全 12 学期压力测试（11 × 200 = 2200 题）**：
   - 遍历 `ALL_12_TERMS` 对 7 个原有生成器 + 4 个新生成器各生成 200 题，断言：
     - 选项数量为 4（比大小模式为 3）、无重复选项、答案必在选项内、字符串中无 `NaN` / `undefined` / 长浮点尾数（正则 `/\.\d{4,}/` 不匹配）。
     - **高年级真分化校验**：
       - `generateGeometryCutQuestion('g6_s1')` 200 题中必须出现 `circle` 和 `ring`；
       - `generateEquationQuestion('g6_s1')` 200 题中必须出现 `paren` 和 `decimal_two_step`；
       - `generateEquationQuestion('g6_s2')` 200 题中必须出现 `both_sides` 和 `proportion`；
       - `generatePizzaFractionQuestion('g6_s1')` 200 题中必须出现 `convert`。
     - **新实验室数学恒等校验**：
       - `DecimalShiftLab`：`shift` 模式下 `roundDec(base * 10 ** shiftSteps, 4) === answer`；
       - `FractionAreaLab`：约分结果与原式数值误差 `< 1e-9`；
       - `SolidVolumeLab`：体积/表面积按对应公式验算误差 `< 1e-6`；
       - `PercentRatioLab`：折扣现价与比例尺单位换算验算误差 `< 1e-6`。

### 8.3 `scripts/test_frontend_logic.mjs` 单测更新

- 在约第 1032–1080 行既有 `filterTopicsForGrade` 测试块中，补充 `filterTopicsForTerm` 对 12 学期（尤其是 `g1_s1` vs `g1_s2`、`g2_s1` vs `g2_s2`、`g6_s1` vs `g6_s2`）的专项断言，确认同年级上下册切换结果存在真实差异且符合教材进度。

### 8.4 最终验收命令清单（全部通过方可交付）

```bash
# 1. 全量 QA 门禁（含 T0 白屏防回归 + Gate 8 2200 题压测与静态安全/触控扫描）
npm run qa

# 2. 前端逻辑单元测试
node --test scripts/test_frontend_logic.mjs

# 3. 生产构建 + 首屏包体预算门禁（确认 4 个新实验室独立拆包未撑爆主包）
npm run build && node scripts/check_bundle_budget.mjs
```

### 8.5 人工端到端走查清单

1. **互动卷白屏回归（必测）**：在数学模块依次执行 `一年级·上册 互动卷` → `玩算理` → 顶栏切 `一年级·下册` → 点回 `互动卷` → 再切 `六年级·上册 互动卷`，连续切 5 次以上均秒出 16+ 套标准卷与 6 个单元卡片，零白屏、零 `<!---->` 空节点。语文模块「卷」页签同样切学期验证零白屏。
2. **玩算理低段学期联动**：切 `一年级·上册` → `一年级·下册` 确认「破十法」「小棒捆十」仅在一下出现；切 `二年级·上册` → `二年级·下册` 确认「分饼干除法」仅在二下起推荐并置顶。
3. **玩算理中高段深度体验**：
   - `四年级·下册`：「小数点搬家」移位动画与自动补 `0` 正常；
   - `五年级·下册`：「立体展开与体积」展开/填块动画流畅，「图形割补」出现小数边长与 L 形组合图形；
   - `六年级·上/下册`：默认展示 4–6 个高段玩法，「神秘礼盒方程」出现括号/小数/双边/比例方程，「分数乘除网格」黄蓝重叠变绿清晰，「百分数与比例尺」折扣与地图测距交互完整。
4. 平板端（768px / 1024px）与手机端（390px）检查：SVG 舞台无横向溢出，所有操作按钮触控高度 `>= 44px`，无控制台报错。

---

## 9. 执行回填（2026-12-26）

- **本次增量提交（T0 + Gate 7 防回归）**：`28d5d46`（`fix(v2.9-t0): 根治互动卷切学期/切页静默白屏并统一MathPaperModule读取activeTerm`），已推送 `origin/main`（4 个文件，`+25 / -17`）。
- **前序已合入提交（T1–T4 + Gate 8 + 单测）**：`3674585`（`feat(v2.9): 玩算理12学期精确联动、高年级阶梯难度与4大高段新实验室`），已推送 `origin/main`（12 个文件，`+2245 / -417`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:8d76ee826e1068c7d27df23ddd9d73d221cf274e3e46bb53f0357ee33c93400a`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口资源 `/assets/index-CZJft9uS.css` 与 `/assets/index-z3Hcmox9.js` 均为 `200`；16 项音频抽检全 `200`。

| 任务 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T0** 拆除内层 `<KeepAlive>` 并统一 `MathPaperModule` 读取 `activeTerm` | 已完成 | `28d5d46` | `npm run qa` Gate 7/7 新增防回归扫描通过；`vite build` 通过 |
| **T1** 12 学期精确排序、过滤与监听刷新 | 已完成 | `3674585` | `npm run qa` Gate 8/8 与 `test_frontend_logic.mjs` #22 通过 |
| **T2** 清除假分支并升级 3 个高段实验室 | 已完成 | `3674585` | Gate 8/8 高段真分化校验通过 |
| **T3** 新建 4 大高段 SVG 互动实验室与生成器 | 已完成 | `3674585` | Gate 8/8 数学恒等式验算与 `vite build` 独立拆包通过 |
| **T4** 难度档位徽章与 `knowledgeKey`/学情打通 | 已完成 | `3674585` | 已接入 `formatTermRange`、`tierLabel`、`defineResilientAsyncTab` |
| **T5** Gate 7 白屏防回归 + Gate 8 2200 题压测 + 单测 + 包体预算 | 已完成 | `3674585` / `28d5d46` | `npm run qa` 10/10 通过；`node --test scripts/test_frontend_logic.mjs` 25/25 通过；`check_bundle_budget.mjs` 通过（主入口 `raw=89.53 kB / gzip=27.68 kB`） |

- **未验证项**：§8.5 人工端到端走查（数学/语文「互动卷」连续切学期回归及平板/手机真机交互检查）未执行。