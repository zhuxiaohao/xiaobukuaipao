# 小步成长乐园（xiaobukuaipao）代码深度审计与修复开发文档（Commit `31f42bd`）

> **文档定位**：面向本地编程 Agent 的零歧义、可直接执行的缺陷修复与加固规范。
> **代码基准**：`zhuxiaohao/xiaobukuaipao` V2.0.0（commit `31f42bd`，已上线 12 学期 319 模板参数化数学引擎、`visualRegistry`、Store 拆分、印刷工坊、`useManagedTimers` 等）。
> **本次工作范围**：纯静态与动态扫描分析（63,800+ 题次实测 + 319 模板 × 300 种子深度不变量扫描 + 跨组件渲染契约审计），未修改任何仓库源码。

## 1. 项目现状概述

与上一版本（`2dd4699`）相比，最新仓库（`31f42bd`）已完成大量基础架构升级：
- **已修复的历史高危项（经源码验证已落地）**：`AppModal.vue` 已禁用 `v-html` 防 XSS；`README.md` 与 `scripts/` 中的硬编码密码和服务器 IP 已清除；`backend/server/index.mjs` 已增加损坏题库 `.corrupt` 备份与写前快照（最多保留 10 份）；`App.vue` 护眼倒计时已持久化至 `localStorage`；`vite.config.js` 的 `xiaobu-audio-v1` 缓存上限已提至 `2000`；`frontend/src/store/` 已按领域拆分为 8 个模块。
- **本次审计聚焦的新增高危区域**：新落地的 `frontend/src/utils/math-engine/`（12 个学期共 319 个模板）、8 个新 SVG 视觉组件、`MathPaperModule.vue` / `ChallengeModule.vue` 的图形挂载与交互适配层 `engineChallengeAdapter.js`，以及打包分包与新增死代码。

## 2. 问题清单（按优先级 P0 / P1 / P2）

| 编号 | 级别 | 文件路径与精确行号 | 现状与影响 | 收益 | 改动成本 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **B1** | **P0** | `frontend/src/utils/math-engine/terms/g1_s2.js:420-452` | `g1_s2_u5_qty_relation`（`A∈[15,65], d∈[5,25]`）与 `g1_s2_u5_two_step_rel`（`A∈[14,45], d∈[5,18]`）减法未约束 `d < A`，实测算出**负数答案**（如 `-6` 个苹果、`-2` 本书），且 `digits` 键盘无法输入负号；同时 `two_step_rel` L443 丢弃数组第 3 项量词，题干写死 `书架上有 X 本小猫`、`X 本红气球`（语义错乱） | 消除一年级数学逻辑错误与卡死 | 低（15 行） |
| **B2** | **P0** | `frontend/src/utils/math-engine/terms/g5_s1.js:365-391` | `g5_s1_u6_area_trap`（梯形面积）与 `g5_s1_u6_area_combo`（组合图形面积）在 `(a+b)*h` 或 `a*h` 为奇数时结果为 `.5` 小数（如 `166.5`、`351.5`），但调用了 `intSlot`（`keyboardType: 'digits'` 无小数点键），平板端**永远无法输入正确答案** | 消除五年级必错卡死 Bug | 低（6 行） |
| **B3** | **P0** | `frontend/src/components/math-paper/Geometry2DSVG.vue:129-131`；`frontend/src/utils/math-engine/terms/g4_s2.js:354,369,381`；`g6_s2.js`（`ratio_assign` / `scale_area`） | ① `Geometry2DSVG.vue:129-131` 使用 `v-if="p.angles?.[i] !== undefined"` 未过滤 `null`，导致 `g4_s2_u5_tri_classify` 传入 `[90, null, null]` 时 SVG 直接渲染出 **`null°`**；② `g4_s2_u5_tri_sides` 传 `c: ans`、`g4_s2_u5_tri_angle` 传全部三角 `[base, base, apex]`，**图形直接剧透标准答案**；③ `g6_s2` 的 `ratio_assign` / `scale_area` 把关键中间量/答案直接标在图上 | 修复 `null°` 乱码并杜绝看图抄答案 | 低（25 行） |
| **B4** | **P0** | `frontend/src/components/ChallengeModule.vue:250-258` | 闯关乐园仅判断 `parametricVisualComponents[currentQ.visual.component]`，遗漏了 `legacyVisualComponents`（`ClockSVG`、`CounterSVG`、`NumberBondSVG`、`IsometricCubesSVG`、`BraceEquationSVG`）与 `SceneVisuals`；实测导致 **19 个模板**（覆盖 1上~5下）在闯关模式下**图形完全不显示（空白）** | 修复 19 类闯关题无图可看 | 低（20 行） |
| **B5** | **P0** | `frontend/src/utils/math-engine/terms/g2_s2.js:209`；`g1_s1.js:317`；`g1_s2.js:429,461`；`Solid3DSVG.vue:76` | ① `g2_s2_u2_cycle_pattern` 传 `{ component: 'SceneVisuals', props: { component: 'ShapeGroupSVG', ... } }`，与 `MathPaperModule.vue:231-235` 的 `<SceneVisuals :component="currentQ.visual.component">` 协议冲突，渲染空白；② `g1_s1_u4_solid3d_roll` 传顶层 `{ a: 4, b: 3, c: 2 }`，但 `Solid3DSVG.vue:76` 只读 `propsData.dims`，尺寸标注空白；③ `g1_s2_u5_qty_relation`（最高 65 个图标）与 `give_equal`（最高 48 颗星）直接传给按 1:1 画图标的 `BraceEquationSVG`，把平板竖屏撑爆 | 修复图形空白与超大 SVG 撑爆屏幕 | 中（40 行） |
| **B6** | **P0** | `frontend/src/components/MathPaperModule.vue:19` | 大厅「🔤 拼音开/关」按钮写了 `v-if="!hasTermEngine(selectedTerm)"`，但当前 12 个学期已全部注册进引擎，导致该按钮对**一年级上/下**等全部学期永久消失 | 恢复一年级识字拼音核心辅助功能 | 极低（1 行） |
| **B7** | **P1** | `frontend/src/utils/engineChallengeAdapter.js:138,164` | ① L164 写死 `if (others.length < 2) return null`，导致全部合法二选一题（如 `g2_s1_u4_len_unit_choice` 100% 失败、`g3_s2_u1_symmetry_id` 25% 失败）适配失败并触发无效重试/降级；② L138 正则 `/^[<>]=?$/` 漏掉等号 `'='`，比较题答案为 `=` 时无法生成干扰项 | 提升闯关适配成功率至 100% | 低（10 行） |
| **B8** | **P1** | `frontend/src/utils/math-engine/index.js:11-22`；`frontend/vite.config.js:118-125` | `math-engine/index.js` 同步静态导入全部 12 个学期（~392 KB 未压缩源码），且 `vite.config.js` 的 `manualChunks` 未拆出 `math-engine`，导致全部 12 册题库打入首屏主包 | 显著降低首屏 JS 体积与解析耗时 | 低（15 行） |
| **B9** | **P1** | `scripts/test_math_engine.mjs` | 现有 63,800 题测试缺少 4 项关键门禁：① 1~5 年级答案非负校验；② `slots` 答案字符与 `keyboardType` 能力匹配校验；③ 视觉组件 props/mode 契约与禁止 `null` 角度校验；④ `adaptEngineQuestion` 319 模板全量适配率校验，导致 B1~B7 全部漏网 | 形成永久自动化回归防线 | 中（80 行） |
| **B10** | **P2** | `frontend/src/components/math-paper/Solid3DSVG.vue:64-65` | `bottle_pair` 倒放水瓶模式下方标注“倒放（空）”及 `h₂`，但蓝色水矩形画在顶部 `y="78"` 高度 `waterH2` 处（把空气画成了水），与物理形态相反 | 修正六年级倒置水瓶教学图误导 | 低（10 行） |
| **B11** | **P2** | `frontend/src/api/aiTutor.js:1-99` | 全仓库零处引用该文件（死代码），且 `fetch()` 缺少超时控制（无 `AbortController` / `AbortSignal.timeout`），前端 `localStorage` 明文存储第三方 `apiKey` | 清理死代码或加固可选扩展 | 低（待确认） |

## 3. 开发任务（按执行顺序，每项独立可验收）

### 任务 T1：修复 `g1_s2` 负数答案、量词错乱与 `BraceEquationSVG` 撑爆屏幕（解决 B1、B5 部分）

- **目标**：消除一年级下册 U5 负数苹果/图书、书架上的“小猫”文案错乱，以及大数值撑爆 `BraceEquationSVG` 的问题。
- **涉及文件**：
  - `frontend/src/utils/math-engine/terms/g1_s2.js`（L420–470）
- **实现步骤**：
  1. 在 `g1_s2_u5_qty_relation`（L420–435）：
     - 先确定 `more = ctx.rng() < 0.5`。若 `more` 为 `false`，约束 `d = ctx.ri(5, Math.min(25, A - 3))`（保证 `ans = A - d >= 3` 且严格为正整数）；若 `more` 为 `true`，约束 `d = ctx.ri(5, Math.min(25, 95 - A))`（保证 `ans <= 95`）。
     - **替换视觉组件**：`A` 最大 65 不可用 1:1 图标网格 `BraceEquationSVG`，改用 `NumberLineSVG`（`mode: 'segment'`）画两段对比线段图，或在 `A <= 15 && d <= 10` 时才用 `BraceEquationSVG`，大数统一用 `NumberLineSVG` 线段图。
  2. 在 `g1_s2_u5_two_step_rel`（L437–452）：
     - 修复 `d` 的上界：当 `more === false` 时 `d = ctx.ri(4, Math.min(18, A - 3))`，确保 `B >= 3`。
     - 修复场景与量词匹配：将三元组扩展为四元组 `[place, n1, n2, unit, category]`：
       - `['草地上', '小猫', '小狗', '只', '小动物']`
       - `['教室里', '红气球', '蓝气球', '个', '气球']`
       - `['书架上', '故事书', '图画书', '本', '书']`
     - 题干改为 `` `${place}有 ${A} ${unit}${n1}，${n2}比${n1}${more ? '多' : '少'} ${d} ${unit}。① ${n2}有多少${unit}？② 两种${category}一共有多少${unit}？（依次填两问答案）` ``，并将 `unitSuffix`、解析、步骤全部同步使用 `${unit}`。
  3. 在 `g1_s2_u5_give_equal`（L454–466）：
     - 将 `visual` 从 `BraceEquationSVG`（最高画 48 颗星撑爆屏幕）改为 `NumberLineSVG`（`mode: 'segment'`，展示哥哥 `A` 张与弟弟 `B` 张的相差段）。
- **验收标准**：连续生成 `g1_s2_u5_qty_relation`、`g1_s2_u5_two_step_rel`、`g1_s2_u5_give_equal` 各 500 次，答案全部为正整数（`>= 1`），无“本小猫/本红气球”等量词错配，且不再向 `BraceEquationSVG` 传入超过 15 的计数。
- **验证命令**：
  ```bash
  node --input-type=module -e "
    import { getTermTemplates, createSeededRng } from './frontend/src/utils/math-engine/index.js';
    const ids = ['g1_s2_u5_qty_relation', 'g1_s2_u5_two_step_rel', 'g1_s2_u5_give_equal'];
    for (const tpl of getTermTemplates('g1_s2').filter(t => ids.includes(t.id))) {
      const rng = createSeededRng(1001);
      for (let i = 0; i < 500; i++) {
        const q = tpl.generate(rng);
        for (const a of q.answer.validSets[0]) if (Number(a) < 1) throw new Error(tpl.id + ' neg: ' + a);
        if (/本小猫|本红气球/.test(q.title)) throw new Error('bad wording: ' + q.title);
      }
    }
    console.log('T1 PASS');
  "
  ```
- **前置依赖**：无。

### 任务 T2：修复 `g5_s1` 梯形与组合图形面积的键盘不匹配卡死（解决 B2）

- **目标**：让 `g5_s1_u6_area_trap` 与 `g5_s1_u6_area_combo` 无论出整数还是 `.5` 小数，平板内置键盘均能正常输入。
- **涉及文件**：
  - `frontend/src/utils/math-engine/terms/g5_s1.js`（L365–395）
- **实现步骤**：
  1. 方案选择（优先推荐方案 A，更贴合五年级小数面积教学）：
     - 将 `g5_s1_u6_area_trap`（L373）与 `g5_s1_u6_area_combo`（L387）的槽位构造从 `intSlot(ans, ...)` 改为带小数键盘的 `numSlot(ans, { unitSuffix: '平方厘米', keyboardType: 'decimal', matchMode: 'numeric' })`（或直接在 `intSlot` 调用处传入 `keyboardType: Number.isInteger(ans) ? 'digits' : 'decimal'`，更稳妥的做法是统一用 `keyboardType: 'decimal'` 并确保 `formatNum(ans)` 格式化）。
  2. 同步检查 `g5_s1.js` 中其他含 `/ 2` 运算的面积模板（如三角形面积），确认若可能出现 `.5` 则同样配置 `keyboardType: 'decimal'`。
- **验收标准**：300 次随机生成中，凡答案含 `.` 的 `slots` 题，`interaction.keyboardType` 必为 `'decimal'`。
- **验证命令**：
  ```bash
  node --input-type=module -e "
    import { getTermTemplates, createSeededRng } from './frontend/src/utils/math-engine/index.js';
    for (const tpl of getTermTemplates('g5_s1')) {
      const rng = createSeededRng(2025);
      for (let i = 0; i < 300; i++) {
        const q = tpl.generate(rng);
        if (q.interaction?.kind === 'slots') {
          const kb = q.interaction.keyboardType || 'digits';
          for (const a of q.answer.validSets[0]) {
            if (String(a).includes('.') && kb !== 'decimal') throw new Error(tpl.id + ' missing decimal kb: ' + a);
          }
        }
      }
    }
    console.log('T2 PASS');
  "
  ```
- **前置依赖**：无。

### 任务 T3：修复 `Geometry2DSVG` 渲染 `null°` 及三角形/比例尺图形剧透答案（解决 B3）

- **目标**：修复三角形角度 `null°` 乱码，并将所有直接把答案印在图形上的模板改为印 `?` 或仅印已知条件。
- **涉及文件**：
  - `frontend/src/components/math-paper/Geometry2DSVG.vue`（L123–133）
  - `frontend/src/utils/math-engine/terms/g4_s2.js`（L346–405）
  - `frontend/src/utils/math-engine/terms/g6_s2.js`（`scale_area` 与 `ratio_assign` 所在行）
- **实现步骤**：
  1. 在 `Geometry2DSVG.vue:129-131`：
     - 将 3 处 `v-if="p.angles?.[i] !== undefined"` 修改为 `v-if="p.angles?.[i] !== undefined && p.angles?.[i] !== null && p.angles?.[i] !== ''"`。
     - 当 `p.angles?.[i] === '?'` 时直接渲染 `?`（不追加 `°` 符号，或渲染 `?°`）。
  2. 在 `g4_s2.js`：
     - `g4_s2_u5_tri_sides`（L354）：将 `params: { a, b, c: ans }` 改为 `params: { a: `${a}cm`, b: `${b}cm`, c: '?' }`，严禁将 `ans` 传入图上。
     - `g4_s2_u5_tri_angle`（L369, L381 及 `kind === 2` 分支）：
       - `kind === 0`（已知顶角求底角）：`params: { angles: ['?', null, apex] }`。
       - `kind === 1`（已知底角求顶角）：`params: { angles: [base, null, '?'] }`。
       - `kind === 2`（已知两角求第三角）：只传已知的两个角，待求角传 `'?'`。
  3. 在 `g6_s2.js`：
     - `g6_s2_u4_scale_area`：图上仅标注原图形尺寸或标注“原面积 S → 按 k:1 放大”，严禁把放大后的长宽（可直接心算出答案）标在图上。
     - `g6_s2_u6_ratio_assign`：图上标注 `labelA: '长 (按比)'`、`labelB: '宽'` 或标注周长与长宽比 `p : q`，严禁直接标出已解出的 `长 28`、`宽 21`。
- **验收标准**：上述 4 个模板生成的 `visual.props` JSON 字符串中不包含待求标准答案（或仅作为未知 `?` 展示）；`g4_s2_u5_tri_classify` 传入 `null` 角时不渲染 `null°`。
- **验证命令**：
  ```bash
  node --input-type=module -e "
    import { getTermTemplates, createSeededRng } from './frontend/src/utils/math-engine/index.js';
    for (const id of ['g4_s2_u5_tri_sides', 'g4_s2_u5_tri_angle']) {
      const tpl = getTermTemplates('g4_s2').find(t => t.id === id);
      const q = tpl.generate(createSeededRng(42));
      const ans = q.answer.validSets[0][0];
      const str = JSON.stringify(q.visual.props);
      if (!str.includes('?')) throw new Error(id + ' visual missing ? placeholder: ' + str);
      console.log(id, 'props:', str, 'ans:', ans);
    }
  "
  ```
- **前置依赖**：无。

### 任务 T4：修复视觉组件双层嵌套、Props 键名错位与倒置水瓶绘反（解决 B5 剩余部分、B10）

- **目标**：修复 `g2_s2_u2_cycle_pattern` 空白图、`g1_s1_u4_solid3d_roll` 缺尺寸标注，以及 `Solid3DSVG.vue` 倒置水瓶水层位置画反的问题。
- **涉及文件**：
  - `frontend/src/utils/math-engine/terms/g2_s2.js`（L209）
  - `frontend/src/components/math-paper/SceneVisuals.vue`（确认支持的 `component` 名称）
  - `frontend/src/utils/math-engine/terms/g1_s1.js`（L317）
  - `frontend/src/components/math-paper/Solid3DSVG.vue`（L60–78）
- **实现步骤**：
  1. 修复 `g2_s2.js:209`：先查阅 `SceneVisuals.vue` 中实际支持的 `component` 分支名（或改用 `NumberLineSVG` / `Geometry2DSVG` 渲染一组彩色周期彩旗序列），将 `visual` 扁平化为 `{ component: '<SceneVisuals实际支持的子组件名>', props: { ... } }`，消除 `{ component: 'SceneVisuals', props: { component: ... } }` 的双层嵌套。
  2. 修复 `g1_s1.js:317`：将 `{ component: 'Solid3DSVG', props: { mode: 'cuboid', a: 4, b: 3, c: 2 } }` 改为 `{ component: 'Solid3DSVG', props: { mode: 'cuboid', dims: { a: 4, b: 3, c: 2 } } }`；同时在 `Solid3DSVG.vue:76` 增加防御兜底 `const dims = computed(() => d.value.dims || d.value)`。
  3. 修复 `Solid3DSVG.vue:60-66`（`bottle_pair` 倒放瓶）：倒放瓶上方（`y="78"` 起高度 `waterH2`）应保持空白底色并标注 `h₂ = {{ dims.h2 }}（空）`，蓝色水层应绘制在瓶底（`y = 226 - waterH1` 处，与正放瓶水量呼应），避免把空气部分涂成蓝色水。
- **验收标准**：`g2_s2_u2_cycle_pattern` 与 `g1_s1_u4_solid3d_roll` 在浏览器/预览中清晰显示完整图形与标注；全量 319 模板中不再出现 `visual.component === 'SceneVisuals'` 的双层嵌套写法。
- **验证命令**：
  ```bash
  node --input-type=module -e "
    import { getRegisteredTerms, getTermTemplates, createSeededRng } from './frontend/src/utils/math-engine/index.js';
    for (const termId of getRegisteredTerms()) {
      for (const tpl of getTermTemplates(termId)) {
        const q = tpl.generate(createSeededRng(11));
        if (q.visual?.component === 'SceneVisuals') throw new Error('Nested SceneVisuals in ' + tpl.id);
        if (q.visual?.component === 'Solid3DSVG' && !q.visual.props?.dims) throw new Error('Missing dims in ' + tpl.id);
      }
    }
    console.log('T4 PASS');
  "
  ```
- **前置依赖**：无。

### 任务 T5：修复 `ChallengeModule.vue` 丢失 19 个模板图形与 `MathPaperModule.vue` 拼音开关消失（解决 B4、B6）

- **目标**：让闯关乐园完整渲染全部新旧 SVG 组件，并恢复一年级交互试卷大厅的拼音开关按钮。
- **涉及文件**：
  - `frontend/src/components/ChallengeModule.vue`（L250–258, L413）
  - `frontend/src/components/MathPaperModule.vue`（L18–26）
- **实现步骤**：
  1. 在 `ChallengeModule.vue`：
     - 从 `./math-paper/visualRegistry.js` 同时导入 `parametricVisualComponents` 与 `legacyVisualComponents`，并导入 `SceneVisuals`（`./math-paper/SceneVisuals.vue`）和 `SpriteDefs`（`./math-paper/SpriteDefs.vue`，若 `BraceEquationSVG` 依赖 `#mp-icon-*` sprite 定义，必须在模板顶部挂载 `<SpriteDefs />`！）。
     - 将 L250–258 扩展为与 `MathPaperModule.vue:219-236` 一致的三路分发：
       ```html
       <div v-if="currentQ.visual" class="mt-3 w-full max-w-lg">
         <component
           v-if="parametricVisualComponents[currentQ.visual.component]"
           :is="parametricVisualComponents[currentQ.visual.component]"
           :props-data="currentQ.visual.props"
         />
         <component
           v-else-if="legacyVisualComponents[currentQ.visual.component]"
           :is="legacyVisualComponents[currentQ.visual.component]"
           v-bind="currentQ.visual.props"
         />
         <SceneVisuals
           v-else
           :component="currentQ.visual.component"
           :props-data="currentQ.visual.props"
         />
       </div>
       ```
  2. 在 `MathPaperModule.vue:19`：
     - 将拼音开关的条件 `v-if="!hasTermEngine(selectedTerm)"` 修改为 `v-if="selectedTerm.startsWith('g1_') || selectedTerm.startsWith('g2_')"`（一二年级默认显示拼音开关，高年级隐藏或按需保留）。
     - 同时在 `watch(selectedTerm)` 中，当切换到三年级及以上时自动将 `showRuby.value = false`，切回一二年级时恢复 `true`（避免高年级长题干默认密密麻麻标满拼音）。
- **验收标准**：在闯关乐园进入一年级上「认识立体图形」、一年级下「100以内数」、二年级下「认识时间」、四年级下「观察物体」关卡时，时钟/计数器/积木/大括号图均正常显示；交互试卷大厅选择「一年级上/下」时可见「🔤 拼音开」按钮。
- **验证命令**：
  ```bash
  npm run build
  ```
- **前置依赖**：T4。

### 任务 T6：修复 `engineChallengeAdapter.js` 二选一题适配失败与 `=` 干扰项缺失（解决 B7）

- **目标**：支持合法的二选一判断题（2 个选项），并补齐比较符号 `'='` 的干扰项生成。
- **涉及文件**：
  - `frontend/src/utils/engineChallengeAdapter.js`（L137–170）
- **实现步骤**：
  1. 修改 L138：将 `if (/^[<>]=?$/.test(text))` 改为 `if (/^(?:[<>]=?|=)$/.test(text))`，确保答案为 `'='` 时也能生成 `['>', '<', '≥']` 干扰项。
  2. 修改 L164：对于原本就是 `q.interaction?.kind === 'choice'` 且原题提供了合法二选一选项（`candidates.length >= 2`）的题目，允许 `others.length >= 1`（生成 2 个选项按钮，由 `ChallengeModule.vue` 正常渲染 2 选 1）；仅对 `slots` 转选择题的情况要求 `others.length >= 2`。
  3. 同步增强 L161：当 `q.interaction?.kind === 'choice'` 时，若 `o.value !== o.label`，通过 `q.interaction.options.find(o => String(o.value) === correct)?.label ?? correct` 统一对齐到 `label` 空间，防止未来新增选项题出现 value/label 混排。
- **验收标准**：全部 12 册 319 个模板 × 20 种子输入 `adaptEngineQuestion`，适配成功率达到 **100%（0 失败）**。
- **验证命令**：
  ```bash
  node --input-type=module -e "
    import { getRegisteredTerms, getTermTemplates, createSeededRng } from './frontend/src/utils/math-engine/index.js';
    import { adaptEngineQuestion } from './frontend/src/utils/engineChallengeAdapter.js';
    let fails = 0;
    for (const termId of getRegisteredTerms()) {
      for (const tpl of getTermTemplates(termId)) {
        const rng = createSeededRng(777);
        for (let i = 0; i < 20; i++) {
          const q = tpl.generate(rng);
          if (!adaptEngineQuestion(q, createSeededRng(777 + i))) {
            console.error('FAIL:', tpl.id);
            fails++;
            break;
          }
        }
      }
    }
    if (fails > 0) process.exit(1);
    console.log('T6 PASS: 319/319 templates adapted 100%');
  "
  ```
- **前置依赖**：T1、T2。

### 任务 T7：优化 `vite.config.js` 分包策略隔离 392 KB 数学引擎（解决 B8）

- **目标**：将 `math-engine` 拆为独立 Vite chunk，避免首屏主包被 12 册题库拖累。
- **涉及文件**：
  - `frontend/vite.config.js`（L118–126）
- **实现步骤**：
  1. 在 `frontend/vite.config.js` 的 `manualChunks(id)` 中增加规则：
     ```js
     if (id.includes('/utils/math-engine/terms/')) return 'math-engine-terms'
     if (id.includes('/utils/math-engine/') || id.includes('/components/math-paper/')) return 'math-engine-core'
     ```
  2. 运行 `npm run build`，检查输出产物中主入口 chunk（`index-*.js`）与 `math-engine-terms-*.js` 已分离，且 Workbox `globPatterns`（`**/*.{js,css,...}`）已自动将其纳入 PWA 预缓存清单，离线仍可做题。
- **验收标准**：`npm run build` 成功，构建日志中可见独立的 `math-engine-terms` chunk，主包体积明显下降且无循环依赖警告。
- **验证命令**：
  ```bash
  npm run build
  ```
- **前置依赖**：T5。

### 任务 T8：强化 `scripts/test_math_engine.mjs` 自动化门禁（解决 B9）

- **目标**：把本次发现的所有漏洞转化为永久自动化断言，防止未来新增模板再次回归。
- **涉及文件**：
  - `scripts/test_math_engine.mjs`
- **实现步骤**：
  1. 在全量模糊测试循环中新增 5 条强制断言：
     - **1~5 年级非负断言**：`if (grade <= 5 && Number.isFinite(Number(a)) && Number(a) < 0) assert.fail(...)`。
     - **键盘能力匹配断言**：答案含 `.` → `keyboardType === 'decimal'`；答案含 `-` → `['decimal', 'math_full', 'fraction']`；答案含 `/` → `'fraction'`；答案含 `>`/`<`/`=` → `['compare', 'math_full']`。
     - **视觉契约断言**：禁止 `visual.component === 'SceneVisuals'` 双层嵌套；`Solid3DSVG` 必须有 `props.dims`；`Geometry2DSVG` 的 `triangle` 模式禁止 `angles` 全部为非空数字且与答案相同；`BraceEquationSVG` 的 `leftCount` 与 `rightCount` 均 `<= 20`。
     - **文本与量词防呆断言**：禁止 `undefined`、`NaN`、`[object`、`本小猫`、`本红气球`、`null°`。
     - **闯关适配全量通过断言**：导入 `adaptEngineQuestion`，对 319 个模板各测 10 次种子，断言 100% 返回非空且 `options.includes(answer)`。
- **验收标准**：`node --test scripts/test_math_engine.mjs` 全绿通过；故意破坏任一条不变量时测试能立刻报错拦截。
- **验证命令**：
  ```bash
  node --test scripts/test_math_engine.mjs
  npm test
  ```
- **前置依赖**：T1–T6。

### 任务 T9：处理 `frontend/src/api/aiTutor.js` 死代码与超时加固（解决 B11，按确认结果执行）

- **目标**：根据用户确认结果，要么清理未使用的 `aiTutor.js`，要么为其补充超时与安全加固后接入错题本。
- **涉及文件**：
  - `frontend/src/api/aiTutor.js`
- **实现步骤**：
  - **若确认保留并后续接入**：
    1. 为 `evaluateRetell` 与 `explainMistake` 的 `fetch()` 添加 `signal: AbortSignal.timeout(12000)`（或在旧浏览器降级 `AbortController` 12 秒超时），防止第三方接口挂起。
    2. 对传入的 `cfg.endpoint` 强制校验 `https://`（仅本地 `localhost`/`127.0.0.1` 允许 `http://`），防止明文 HTTP 泄露 `apiKey`。
  - **若确认暂不需要前端直连 AI**：直接删除 `frontend/src/api/aiTutor.js`，保持仓库零死代码。
- **验收标准**：无未引用的孤儿模块，或已具备超时与 HTTPS 校验并通过 `npm run build`。
- **验证命令**：
  ```bash
  npm run build
  ```
- **前置依赖**：待用户确认第 5 章问题 1。

## 4. 风险与回滚方案

- **回滚策略**：T1–T9 均为纯前端与测试脚本的精准局部修复，不触碰后端数据库结构、PocketBase Schema 或用户本地 `mathPaperMastery` / `wrongQuestions` 存储格式。建议按任务粒度逐个提交 Git commit，任意任务出现异常均可独立 `git revert <commit>`。
- **测试环境说明**：本沙盒环境未安装 `node_modules`（`pocketbase` / `pinyin-pro` 缺失），因此 `test_frontend_logic.mjs` 与 `test_backend.mjs` 需在已执行 `npm install` 的本地开发环境或 CI 中运行验证（`test_math_engine.mjs` 为零外部依赖，已在本地 Node 18 下实测 100% 通过）。

## 5. 需要你确认的问题

1. **`frontend/src/api/aiTutor.js`（任务 T9）去留**：当前该文件在全仓库零处被调用，且设计为由家长在浏览器 `localStorage` 填入第三方 API Key。你是打算**先删除保持代码精简**，还是**保留并加 12 秒超时 + HTTPS 校验**留待后续接入费曼讲题/错题引导？
2. **高年级试卷是否默认关闭拼音（任务 T5）**：修复大厅「拼音开/关」按钮显示条件时，是否同意**一二年级默认开启拼音并显示开关，三至六年级默认关闭拼音**（答题页顶部仍可手动切换）？
