# 小步成长乐园（xiaobukuaipao）全站横向胶囊统一防截断与三页移动端精修 Agent 开发文档

## 1. 文档元信息与执行目标

| 项目 | 说明 |
| :--- | :--- |
| 目标仓库 | `zhuxiaohao/xiaobukuaipao`（小步成长乐园 V2.0.0） |
| 基线版本 | `commit 24213999611f3e4222e5eb06b8416696146c6004` |
| 核心目标 | 1) 新建通用组件 `ScrollPillBar.vue`，统一解决全站 16 处横向滚动胶囊的「选中项被裁断」「右侧静态遮罩盖字」「用户不知道可左右滑动」三大通病；2) 精准修复实测截图暴露的 3 个高频页面（语文听写、英语日常句型、课程冒险）的移动端布局、文案与层级缺陷；3) 补充 Playwright 375px 移动端自动化验收用例 |
| 适用对象 | 自主编程 Agent（按 T1 → T6 顺序执行） |

---

## 2. 实测截图问题与全站排查清单

### 2.1 三张手机竖屏实测截图暴露的具体缺陷

1. **语文听写（`frontend/src/components/chinese/ChineseDictation.vue`）**：
   - **L5**：单元胶囊栏选中「第五单元」后被右边缘截断成 `第五`，未自动滚入可视区。
   - **L39–49**：`3秒 / 5秒 / 8秒` 报词间隔按钮在手机端单独换行且缺少「间隔：」前缀标签，语义不明。
   - **L73（脚本内 `dictationHint`）**：文案写死「孩子在纸上写完后在**右侧**自查」，但手机端为 `grid-cols-1` 上下布局，自查区实际在**下方**。
   - **L76**：播放控制条写成了 `grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-4 lg:grid-cols-5`，但内部 3 个按钮总占 `1 + 2 + 1 = 4` 列，导致极窄屏（`grid-cols-3`）时「下词」被迫折行、宽屏（`sm:grid-cols-5`）右侧多出 20% 空白，应统一为 `grid-cols-4`。
2. **英语日常句型（`EnglishModule.vue` + `EnglishDialogModule.vue`）**：
   - **`EnglishModule.vue:4, 48`**：顶部 6 个子 Tab 使用了静态右渐变遮罩（`w-8`），且未在激活「💬 日常句型」时自动滚到末尾，导致选中项被遮罩直接盖成 `💬 日常`。
   - **`EnglishDialogModule.vue:20`**：12 场景胶囊栏无滑动边缘提示，`🌈 数字与颜色` 右侧被硬裁断。
   - **`EnglishDialogModule.vue:35–56`**：扩容到每场景 7 组情景对话后，手机端首屏被对话卡片占满，下面的 12 条单句跟读卡片被顶到 3 屏以下。
3. **课程冒险（`frontend/src/components/ChallengeModule.vue`）**：
   - **L11–15 vs L30–46**：顶部的「🧮 数学乐园 / 📖 语文城堡 / 🔤 英语岛」（跳学科页）与下方的「语文 / 数学 / 英语 / 古诗」（切冒险地图）均为同卡片内彩色胶囊，视觉层级冲突易误点。
   - **L30–46**：4 个学科 Tab 用 `flex flex-wrap gap-2`，手机端形成 `3 + 1` 不对称换行（「古诗 0/6」孤零零掉到第二行）。

### 2.2 全站 16 处横向滚动胶囊盘点（精确行号）

经 `grep -rn "overflow-x-auto" frontend/src/components/` 全量扫描，共定位 **16 处胶囊栏**（排除 `ParentDashboard.vue:34` 日历容器与 `math/MathSandbox.vue:78` 教具画布）：

| 序号 | 文件路径 | 行号 | 胶囊用途 | 绑定激活态字段 |
| :---: | :--- | :---: | :--- | :--- |
| 1 | `EnglishModule.vue` | L4 | 英语 6 大子 Tab | `ui.sub.english` |
| 2 | `EnglishModule.vue` | L56 | 英语单元筛选 | `selectedEngUnitId` |
| 3 | `EnglishDialogModule.vue` | L20 | 12 场景筛选 | `activeScene` |
| 4 | `EnglishVocabBank.vue` | L95 | 掌握状态/复习筛选 | `activeStatus` |
| 5 | `EnglishVocabBank.vue` | L120 | 20 主题筛选 | `activeCat` |
| 6 | `ChineseModule.vue` | L4 | 认读写作拼练拓 6 步 | `activeStepKey` |
| 7 | `chinese/ChineseDictation.vue` | L5 | 听写单元筛选 | `selectedUnitId` |
| 8 | `chinese/ChineseHanziWriter.vue` | L70 | 写字单元筛选 | `selectedUnitId` |
| 9 | `chinese/ChinesePoemVault.vue` | L4 | 古诗筛选/列表 | `activePoemKey` |
| 10 | `ChineseFunModule.vue` | L23 | 语文趣味 7 类题型 | `activeCat` |
| 11 | `ChallengeModule.vue` | L114 | 冒险内页胶囊栏 | 对应激活态 |
| 12 | `ExploreModule.vue` | L17 | 探索百科分类 | `activeCat` |
| 13 | `MathBrainModule.vue` | L30 | 思维拓展分类 | `activeCat` |
| 14 | `MathPaperModule.vue` | L31 | 12 学期切换胶囊 | `selectedTermId` |
| 15 | `MathPaperModule.vue` | L173 | 数学单元试卷胶囊 | `selectedUnitId` |
| 16 | `VaultModule.vue` | L3 | 宝库子 Tab | `ui.sub.vault` |

---

## 3. 任务拆解总览（T1 – T6）

| 编号 | 任务模块 | 核心产出文件 | 验收标准 | 状态 | Commit 与验证结果 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T1 | 通用横向滚动胶囊容器 `ScrollPillBar.vue` | `frontend/src/components/common/ScrollPillBar.vue` | 动态左右渐隐遮罩（滚到头自动消失不盖字）+ 激活项自动居中 `scrollTo` + `ResizeObserver` 监听 | 已完成 | `d6d7a52`；零外部依赖，兼容 `<KeepAlive>` `onActivated` 与渐变底色 `fadeLeftClass`/`fadeRightClass`，经 Playwright 验证滚至末尾右侧遮罩 `opacity=0`、`Δy=0.0` |
| T2 | 精修语文听写页 `ChineseDictation.vue` | `frontend/src/components/chinese/ChineseDictation.vue` | 接入 `ScrollPillBar`；修复「右侧/下方」响应式文案；补「间隔」标签；修复操作条 `grid-cols-4` 错列 | 已完成 | `d6d7a52`；用 `dictationHintMode` + 响应式 `<span>` 替代字符串内写死文案；375px 验证「第八单元」完整可见、`间隔` 标签可见、显示「下方」、三按钮单行对齐；1024px 验证显示「右侧」 |
| T3 | 精修英语子 Tab 与日常句型页 | `EnglishModule.vue`、`EnglishDialogModule.vue` | 移除静态遮罩，接入 `ScrollPillBar`；情景对话默认展示 2 组 +「展开全部 N 组」折叠开关 | 已完成 | `d6d7a52`；实际迁入 4 处（含 `bc771e6` 新增的 3 模式切换栏，单元栏位于 L95 白底卡）；375px 验证「日常句型」`scrollLeft=159`、`rightFade=0`，场景栏 `›` 提示与末尾居中，默认折叠 2 组、展开 7 组 |
| T4 | 精修课程冒险页 `ChallengeModule.vue` | `frontend/src/components/ChallengeModule.vue` | 学科切换改为手机端 `grid-cols-2 sm:flex` 整齐排版；弱化顶部快捷跳转为次级文字链，消除层级混淆 | 已完成 | `d6d7a52`；375px 验证 4 个学科按钮呈整齐 2×2 网格（`tops=[207,207,259,259]`），「自由练习入口：」文字链清晰；内页 `extraPoemTerm` 胶囊已迁移 |
| T5 | 全站剩余横向胶囊统一迁移 | 见第 2.2 节清单中其余 9 个组件（含 `EnglishVocabBank.vue`、`MathPaperModule.vue` 双栏等共 11 处） | 全部横向胶囊（实际共 17 处，保留 `ParentDashboard.vue:34`、`math/MathSandbox.vue:78`）统一具备动态左右渐隐与选中自动居中 | 已完成 | `d6d7a52`；`git grep -n "overflow-x-auto" frontend/src/components/` 仅剩 `ScrollPillBar.vue:5`、`ParentDashboard.vue:34`、`math/MathSandbox.vue:78` |
| T6 | 构建与 375px 移动端自动化验证 | `scripts/test_responsive_pills.mjs` | 375px 视口下选中最右侧胶囊完整可见（无裁断/无遮罩覆盖），`npm run test` & `npm run build` 全绿 | 已完成 | `d6d7a52`；`npm run test` 39/39 通过；`vite build` 1.69s 通过；`check:bundle` 主包 raw=174.31 kB / gzip=58.30 kB 通过；`node scripts/test_responsive_pills.mjs` 15/15 断言通过（0 控制台错误、0 pageerror） |
| 部署 | 线上发布与健康检查 | `https://xbkp.21weixiao.com/`（容器 `xiaobu-backend`） | 执行 `python scripts/publish.py --skip-audio` 并核查健康检查/日志/接口 | 已完成 | `d6d7a52` 已上线；镜像 `sha256:02023f1538c968b624579cdffd89e997b796115bb8199a14021bbd7d3cb52019`；容器 `Up 52 seconds (healthy)`；首页/后台/`/manage-api/*` 均 200；音频抽检 16/16 为 200 |

---

## 4. T1｜通用组件 `ScrollPillBar.vue` 技术设计

新建 `frontend/src/components/common/ScrollPillBar.vue`（零外部依赖，轻量纯 Vue 3）：

### 4.1 Props 与 Slot 设计

```js
const props = defineProps({
  /** 当前激活项的标识；变化时自动查找内部 [data-pill-active="true"] 并平滑滚动居中 */
  activeKey: { type: [String, Number], default: '' },
  /** 渐隐遮罩底色（需与父容器背景一致，默认 white，支持传入 Tailwind 渐变起色类如 'from-violet-100'） */
  fadeFromClass: { type: String, default: 'from-white' },
  /** 滚动容器额外 class（如 'bg-violet-100/80 p-1.5 rounded-2xl gap-1'） */
  trackClass: { type: String, default: 'flex items-center gap-1.5 pb-1' },
  /** 是否在右边缘显示极轻量的可滑动提示小箭头（仅在可右滑时显示） */
  showChevronHint: { type: Boolean, default: false },
})
```

### 4.2 动态左右渐隐遮罩（彻底杜绝遮罩盖住选中字）
- 维护两个响应式状态：`canScrollLeft = ref(false)`、`canScrollRight = ref(false)`。
- `updateScrollState()` 计算：
  ```js
  const el = trackRef.value
  if (!el) return
  canScrollLeft.value = el.scrollLeft > 4
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
  ```
- **关键体验**：
  - 当滑动到最右侧（例如选中了「💬 日常句型」或「第八单元」），`canScrollRight` 自动变为 `false`，右侧渐变遮罩立刻 `opacity-0` 消失，**绝不再遮挡最后一个按钮的文字**！
  - 仅在 `canScrollLeft` 为 `true` 时显示左侧 `w-6` 渐隐（`pointer-events-none`）；仅在 `canScrollRight` 为 `true` 时显示右侧 `w-7` 渐隐（`pointer-events-none`）。
- 监听 `trackRef` 的 `@scroll.passive="updateScrollState"`，并在 `onMounted` 中挂载 `ResizeObserver`（`onBeforeUnmount` 断开），确保旋转屏幕或异步加载完词数徽章后立刻重算。

### 4.3 激活胶囊自动居中滚动（`centerActivePill`）
- 约定调用方在激活按钮上标注 `:data-pill-active="isActive ? 'true' : undefined"`（或自动兼容 `[aria-selected="true"]` / `[aria-pressed="true"]`）。
- 当 `activeKey` 变化或组件 `onMounted` / `onActivated`（兼容 `<KeepAlive>`！）时，在 `nextTick()` 中执行：
  ```js
  function centerActivePill(smooth = true) {
    const el = trackRef.value
    if (!el) return
    const active = el.querySelector('[data-pill-active="true"], [aria-selected="true"]')
    if (!active) {
      updateScrollState()
      return
    }
    const targetLeft = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth)
    const clamped = Math.max(0, Math.min(maxScroll, targetLeft))
    el.scrollTo({ left: clamped, behavior: smooth ? 'smooth' : 'auto' })
    requestAnimationFrame(updateScrollState)
  }
  ```
  > 注意：使用 `el.scrollTo` 计算精确居中偏移，而不是原生 `active.scrollIntoView()`，**避免在嵌套滚动容器中意外触发整个页面垂直跳动**！

---

## 5. T2｜精修语文听写页（`ChineseDictation.vue`）

修改 `frontend/src/components/chinese/ChineseDictation.vue`：

1. **L5 单元栏接入 `ScrollPillBar`**：
   - 使用 `<ScrollPillBar :active-key="selectedUnitId" fade-from-class="from-white" track-class="flex gap-1.5 pb-1">`，在每个单元按钮上添加 `:data-pill-active="selectedUnitId === u.id ? 'true' : undefined"`。
2. **L39–49 报词间隔加清晰前缀**：
   - 在 `3秒 / 5秒 / 8秒` 按钮组左侧加上 `<span class="text-[11px] font-bold text-stone-400 mr-0.5">间隔</span>`，并用 `bg-stone-50 border border-stone-200 rounded-xl px-2 py-1` 包裹成紧凑一体控件，避免视觉散落。
3. **L73 修复手机端「右侧自查」文案错位**：
   - 将原 `dictationHint` 中的「点击“开始报”，孩子在纸上写完后在右侧自查」改为通用且准确的表达：
     - 方案 A（推荐，纯 CSS 响应式无 JS 判断）：
       `点击“开始报”，纸上写完后在<span class="md:hidden">下方</span><span class="hidden md:inline">右侧</span>自查批改`
4. **L76 修复播放控制条 3 按钮错列**：
   - 将 `grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-4 lg:grid-cols-5` 统一改为 `grid-cols-4`（`上词` 占 1 列、`开始报/暂停` 占 `col-span-2`、`下词` 占 1 列，全断点严丝合缝）。
5. **移动端紧凑度优化**：
   - 外层卡片 padding 从 `p-5` 改为 `p-3.5 sm:p-5`，中间耳机图标在手机端 `text-5xl sm:text-6xl my-2 sm:my-3`，让手机首屏就能看到「纸面自查批改」的标题与「显示答案」按钮。

---

## 6. T3｜精修英语子 Tab 与日常句型页

### 6.1 `frontend/src/components/EnglishModule.vue`
- 移除 L3–49 手写的 `<div class="relative">` 与静态右侧渐变遮罩 `pr-8 sm:pr-1.5`。
- 替换为 `<ScrollPillBar :active-key="ui.sub.english" fade-from-class="from-violet-100" track-class="flex bg-violet-100/80 p-1.5 rounded-2xl gap-1">`，并在 6 个子 Tab 按钮上加 `:data-pill-active="ui.sub.english === '...' ? 'true' : undefined"`。
- 同步将 L56 的单元选择胶囊栏也替换为 `<ScrollPillBar :active-key="selectedEngUnitId" fade-from-class="from-[#FAF6ED]">`。

### 6.2 `frontend/src/components/EnglishDialogModule.vue`
1. **L20 12 场景胶囊栏**：替换为 `<ScrollPillBar :active-key="activeScene" fade-from-class="from-white" :show-chevron-hint="true">`，每个场景按钮加 `:data-pill-active="activeScene === s.id ? 'true' : undefined"`。
2. **L35–56 情景小对话移动端折叠优化**：
   - 新增 `showAllPairs = ref(false)`（切换 `activeScene` 时自动重置为 `false`）。
   - 计算属性 `visiblePairs = computed(() => (showAllPairs.value ? currentPairs.value : currentPairs.value.slice(0, 2)))`。
   - 当 `currentPairs.value.length > 2` 时，在对话列表底部渲染一条清晰按钮：
     `{{ showAllPairs ? '收起部分对话 ▲' : `展开全部 ${currentPairs.value.length} 组情景对话 ▼` }}`
   - 这样手机端一屏即可同时看到情景对话 + 下方的核心句型跟读卡片，不再需要长距离滑动。

---

## 7. T4｜精修课程冒险页（`ChallengeModule.vue`）

修改 `frontend/src/components/ChallengeModule.vue`（L6–47）：

1. **解决 4 个学科 Tab 掉单不对称（L30–46）**：
   - 将 `class="flex flex-wrap gap-2 mt-4"` 改为：
     `class="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 mt-4"`
   - 按钮内部改为 `justify-center sm:justify-start px-3 py-2.5`，手机端呈现整齐对称的 **2 × 2 网格**（语文 / 数学 一行，英语 / 古诗 一行），平板与桌面保持紧凑横向排布。
2. **解决快捷跳转与学科 Tab 视觉混淆（L11–15）**：
   - 将「数学乐园 / 语文城堡 / 英语岛」从彩色填充胶囊降级为底部的轻量文字快捷栏（`text-[11px] text-stone-500 border-t border-stone-100 pt-2.5 mt-3 flex items-center gap-3 flex-wrap`），带前置小标签 `自由练习入口：`，并用纯文字链接样式 `text-violet-600 hover:underline font-bold`，与主学科切换胶囊形成明确主次层级。
3. **卡片视觉微调（L69–85）**：
   - 将 `☆☆☆` 字体从 `text-xs` 提升至 `text-sm text-amber-400`，确保未通关星星与已通关金星在手机屏上清晰可辨；确保左右两列卡片高度在 `grid-cols-2` 下自然等高。

---

## 8. T5｜全站剩余 12 处横向胶囊统一迁移

按第 2.2 节清单，将以下 10 个组件中的所有 `overflow-x-auto no-scrollbar` 胶囊栏全部替换为 `<ScrollPillBar>`，并正确传入 `activeKey`、匹配底色的 `fadeFromClass`（白卡用 `from-white`，淡紫卡用 `from-violet-50`，淡橙卡用 `from-orange-50`，页面米黄背景用 `from-[#FAF6ED]`）以及按钮上的 `:data-pill-active`：

1. `EnglishVocabBank.vue`（L95 状态胶囊 + L120 主题胶囊）
2. `ChineseModule.vue`（L4 认读写拼练拓 6 步导航）
3. `chinese/ChineseHanziWriter.vue`（L70 单元胶囊）
4. `chinese/ChinesePoemVault.vue`（L4 古诗筛选胶囊）
5. `ChineseFunModule.vue`（L23 7 类题型胶囊）
6. `ChallengeModule.vue`（L114 内页胶囊）
7. `ExploreModule.vue`（L17 探索分类胶囊）
8. `MathBrainModule.vue`（L30 思维拓展分类胶囊）
9. `MathPaperModule.vue`（L31 12 学期胶囊 + L173 单元胶囊）
10. `VaultModule.vue`（L3 宝库子 Tab）

> **注意**：`ParentDashboard.vue:34`（7 天打卡日历）与 `math/MathSandbox.vue:78`（十格阵/计数器教具画布）不是胶囊栏，保持原样不迁移。

---

## 9. T6｜验收清单与 375px 移动端检查标准

1. **构建与单测验收**：
   ```bash
   npm run test
   npm run build
   ```
2. **375×812（iPhone 竖屏）逐项实测验收**：
   - **语文 → 5 练（听写）**：点击最右侧「第五单元」或「第八单元」，该按钮自动平滑滚入可视区且文字完整不被裁断；报词间隔前显示「间隔」标签；提示文案显示「在下方自查批改」（切到 1024px 宽屏后自动变为「在右侧自查批改」）；「上词 / 开始报 / 下词」三按钮严格单行对齐无换行。
   - **英语 → 日常句型**：顶部「💬 日常句型」激活后自动滚到最右侧，右侧渐隐遮罩自动消失，四个字完整清晰；场景栏右侧可滑动时显示渐隐提示，选到最后一个场景自动居中；情景小对话默认只显示 2 组，一屏可见下方核心句型卡。
   - **课程冒险**：4 个学科切换按钮呈整齐 2×2 网格，无「3+1 掉单」；「自由练习入口」文字链与主学科 Tab 视觉区分清晰。
   - **全站抽检**：数学互动卷（切到六年级下）、英语图卡（切到最后一个主题）、语文趣味（切到形近字），激活胶囊均自动居中且页面不发生垂直跳动。

---

## 10. 执行回填记录（2026-12-25）

- **代码提交**：`d6d7a52`（已推送至 `origin/main`，无强推）
- **基线差异核对（相对文档基线 `2421399`，实际基于 `bc771e6`）**：
  1. `EnglishDialogModule.vue` 在 `bc771e6` 中新增 3 模式切换栏，实际全站共迁入 **17 处**横向胶囊栏（保留 `ParentDashboard.vue:34`、`math/MathSandbox.vue:78`）。
  2. `EnglishModule.vue` 单元筛选胶囊实际位于白底卡片 L95（采用 `fade-from-class="from-white"`）。
  3. `ChineseDictation.vue` `dictationHint` 同时在报完状态复写，改为 `dictationHintMode`（`'idle' | 'playing' | 'done'`）在模板渲染响应式 `下方/右侧` `<span>`，避免在字符串 `ref` 中拼 HTML。
  4. 其余组件按实际绑定字段接入（`activeStepKey`、`hanziUnitId`、`poemTermFilter`、`category`、`extraPoemTerm`、`activeCategory`、`selectedTerm`、`currentIndex`、`activeStatus`/`activeLevel` 组合键）。
- **验证命令与结果**：
  - `git grep -n "overflow-x-auto" frontend/src/components/`：仅命中 `common/ScrollPillBar.vue:5`、`ParentDashboard.vue:34`、`math/MathSandbox.vue:78`。
  - `npm run test`：`test_unit.mjs` 通过，`node --test` 39/39 通过（退出码 0）。
  - `npm run build`：`vite build` 1.69s 通过（退出码 0）。
  - `npm run check:bundle`：`index-Ut8oAXwU.js raw=174.31 kB / gzip=58.30 kB`，5 个数据分包独立拆分，通过（退出码 0）。
  - `node scripts/test_responsive_pills.mjs`：`375×812`（14 项）+ `1024×768`（1 项）共 15/15 断言通过，`console.error=0`、`pageerror=0`，所有横向居中滚动测试 `Δy=0.0`。
- **线上部署状态**：已完成（`python scripts/publish.py --skip-audio`，耗时 44s，生效地址 `https://xbkp.21weixiao.com/`）
  - 线上运行镜像：`sha256:02023f1538c968b624579cdffd89e997b796115bb8199a14021bbd7d3cb52019`（与构建机一致；上一版回滚镜像 `sha256:a1043cc544f20a8dbcaada041a714ad6c83ecf862a5ef0fc99bf6362ecf082ac`）
  - 资源与同步：`assets/index-DeB7NQ3D.js`（200）、`assets/index-aZdpWJTD.css`（200）、音频 1827 个 MP3（抽检 16/16 均 200）
  - 接口与容器核验：容器 `xiaobu-backend` 状态 `Up 52 seconds (healthy)`；`/`（200）、`/admin/`（200）、`/manage-api/health`（200，`{"ok":true,"service":"xiaobu-admin","revision":4,...}`）、`/manage-api/sync/manifest`（200）、`/manage-api/curriculum`（200）、`/manage-api/packs`（200）
  - 日志附加发现（既有非本次改动问题）：`[warn] 写入 packs.json 失败： EACCES: permission denied, open '/app/backend/data/packs.json.tmp'`（宿主机挂载目录权限告警，未影响本次前端上线与接口 200，建议后续单独修正目录属主）
