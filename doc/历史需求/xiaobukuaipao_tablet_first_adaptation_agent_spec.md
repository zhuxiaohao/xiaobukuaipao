# 小步成长乐园（xiaobukuaipao）平板优先（Tablet-First）全页面深度适配 Agent 开发文档

## 1. 文档元信息与核心定位

| 项目 | 说明 |
| :--- | :--- |
| 目标仓库 | `zhuxiaohao/xiaobukuaipao`（小步成长乐园 V2.0.0） |
| 基线版本 | `commit 61f359da02e98d6c470bbce60c5a1b084a5fa981` |
| 核心定位 | **平板优先（Tablet-First）**：以小学儿童高频使用的 **iPad 竖屏（768×1024 / 820×1180）** 与 **iPad / 安卓平板横屏（1024×768 / 1180×820 / 1280×800）** 为第一设计基准，同时向下兼容手机竖屏（375px）与桌面宽屏（1440px） |
| 适用对象 | 自主编程 Agent（按 T1 → T7 顺序执行，附精确文件、行号、重构规则与 Playwright 平板四视口验收脚本） |

---

## 2. 为什么现在很多页面在平板上显别扭？（4 大架构根因）

通过对最新仓库全部 63 个 Vue 组件的静态断点审计，定位到平板体验不佳的 **4 个系统性根因**：

### 根因 1：平板竖屏（768×1024）的「双栏挤压陷阱」
- `App.vue:16` 与 `AppNav.vue:3` 在 `md:`（768px）立即切出左侧导航栏（`md:w-24` = **96px**），加上 `<main>` 的 `sm:p-5`（左右共 **40px**），导致 iPad 竖屏下 `<main>` 实际可用宽度仅剩 **`768 - 96 - 40 = 632px`**。
- 但全站有 **14 个页面** 同时使用了 `md:grid-cols-2`（也是 768px 触发！），直接把 `632px` 劈成两列，**每列仅剩 `308px`——比 iPhone SE（320px）还要窄**！
- 直接受害页面：`ChineseHanziWriter.vue:2`（描红画布与选字 grid 挤爆）、`ChineseDictation.vue:2`、`ChinesePinyinQuiz.vue:24`、`MathCalcPractice.vue:2`、`MathClockLab.vue:2`、`MathMarketGame.vue:46`、`EnglishModule.vue:145`、`EnglishDialogModule.vue:125`、`DailyHub.vue:4,141,258`、`ParentDashboard.vue:32,401,467`、`PhonicsLab.vue:134`、`PinyinLab.vue:178`、`VaultModule.vue:59`。

### 根因 2：平板横屏（1024×768 / 1280×800）的「纵向高度溢出」
- 平板横屏物理高度仅 `768–800px`（扣除浏览器/PWA 状态栏后仅剩 `~680–740px`）。
- 顶部 `AppHeader`（~52px）+ 学科模块大标题栏（~76px）+ 子 Tab 栏（~52px）+ 单元/词源筛选栏（~44px）合计吃掉 **224px**，答题区只剩 **~460–510px**。
- 多个核心交互页（听音选图、字母拼词、自然拼读、口算冲刺、田字格描红）采用大号 `text-7xl` 图标 + 纵向堆叠，把作答选项/键盘/提交按钮顶到首屏之外，孩子每做一题都要上下滑动。

### 根因 3：窄条居中卡片（`max-w-md / max-w-xl mx-auto`）浪费横屏一半宽度
- 以下页面在 1024–1280px 平板横屏下仍然锁死在手机宽度的居中细长条里，左右留出大片空白同时纵向溢出：
  - `EnglishModule.vue:247`（自然拼读卡片 `max-w-xl mx-auto`）与 `L398`（字母拼词 `max-w-xl mx-auto`）
  - `PhonicsQuiz.vue:31`（拼读闯关 `max-w-lg mx-auto`）
  - `MathSprintGame.vue:3`（口算冲刺 `max-w-xl mx-auto`）
  - `MathPaperModule.vue:340, 367, 399`（互动卷部分作答区 `max-w-md mx-auto`）

### 根因 4：儿童平板触控与软键盘人体工学不足
- **触控热区偏小**：`AppHeader.vue:7,77,85`（`py-0.5` 仅 ~26px）、`EnglishVocabBank.vue` 卡片操作按钮、`ChineseDictation.vue` 间隔按钮均低于平板儿童手指舒适触控下限（**44×44px**）。
- **系统软键盘遮挡**：`MathSandbox.vue:49,52,86,92` 与 `ParentDashboard.vue:369,379` 的 `<input>` 缺少 `inputmode="numeric"`，且在教具箱里直接弹半屏软键盘会完全挡住十格阵/计数器。
- **横屏安全区缺失**：`AppNav.vue` 左侧边栏未适配 `env(safe-area-inset-left)`，`<main>` 未适配 `env(safe-area-inset-right)`。

---

## 3. 任务拆解总览（T1 – T7）

| 编号 | 任务模块 | 核心产出文件 | 验收目标 | 状态 | Commit 与验证结果 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T1 | 平板优先外壳、容器查询与横屏矮视口规则 | `App.vue`、`AppNav.vue`、`AppHeader.vue`、`style.css` | `<main>` 启用 `@container` 与 `max-w-6xl`；平板横屏安全区完善；`max-height: 840px` 紧凑矮屏模式生效 | 已完成 | `6ba23c5`；1024×768 巡检确认 `header=53px`、6 个侧栏导航全部可见无裁切 |
| T2 | 消除 768px 平板竖屏「308px 双栏挤压」 | 全站 11 个重型 `md:grid-cols-2` 组件（含 `VaultModule.vue:59`） | 全部重型双栏升级为 `lg:grid-cols-2`，竖屏舒展单栏、横屏左右工作台 | 已完成 | `6ba23c5`；`git grep -n "md:grid-cols-2"` 仅保留轻量卡片 `DailyHub.vue:4,141,258` 与 `EnglishDialogModule.vue:125`；768×1024 实测 11 个页面全部单栏无溢出 |
| T3 | 数学 6 大核心页面平板横屏一屏化重构 | `MathModule.vue`、`MathCalcPractice.vue`、`MathSprintGame.vue`、`MathClockLab.vue`、`MathMarketGame.vue`、`MathSandbox.vue`、`MathPaperModule.vue`、`MathKeypad.vue`、`MatchPairsBoard.vue` | 1024×768 横屏一屏完整可见；教具箱改 `-/+` 步进器不弹软键盘；`MathModule` 顶部单行 `ScrollPillBar` | 已完成 | `6ba23c5`；1024×768 实测冲刺 `cardBottom=491`（`mainScrollExtra=0`）、教具箱 `missingInputmode=0`；1280×800 冲刺卡宽 `896px`、按钮高 `52px` |
| T4 | 语文 5 大核心页面平板触控与描红优化 | `ChineseHanziWriter.vue`、`ChineseDictation.vue`、`ChinesePinyinQuiz.vue`、`ChinesePoemVault.vue`、`ChineseFunModule.vue` | 描红画布平板放大至 260–300px；听写/拼音双栏改为 `lg:grid-cols-2`；古诗展开讲解后 `lg:` 双栏 | 已完成 | `6ba23c5`；820×1180 实测 `.tianzige=300x300`；768×1024 听写显示「下方」、1024×768 显示「右侧」 |
| T5 | 英语 6 大核心页面平板横屏工作台重构 | `EnglishModule.vue`、`EnglishVocabBank.vue`、`PhonicsLab.vue`、`PhonicsQuiz.vue` | 解除拼词/拼读 `max-w-xl` 窄条限制，改为横屏左右双栏一屏作答；词卡网格适配平板 3/4/5 列 | 已完成 | `6ba23c5`；1024×768 听音 `bottom=609`、拼词 `bottom=615`/`width=888`；820×1180 图卡 `3 列`；1280×800 图卡 `5 列`、拼词卡宽 `896px` |
| T6 | 乐园首页、课程冒险与家长端平板精修 | `DailyHub.vue`、`ChallengeModule.vue`、`ParentDashboard.vue`、`AppModal.vue`、`EyeLockModal.vue`、`EnglishVocabBank.vue` 弹窗 | 弹窗 `max-h-[92dvh] flex flex-col overflow-hidden`；数字输入补 `inputmode="numeric"`；关卡网格 `md:grid-cols-3 lg:grid-cols-4` | 已完成 | `6ba23c5`；保留 `DailyHub.vue` 7 快捷卡 `sm:grid-cols-2 lg:grid-cols-4`；跳过 `ParentDashboard.vue:369` 昵称框，仅给 `L379` 护眼时长、解锁框与 `EyeLockModal` 加 `inputmode="numeric"` |
| T7 | Playwright 平板 4 视口自动化巡检脚本 | `scripts/verify_tablet_layout.mjs`、`package.json`（`test:tablet`） | 覆盖 768×1024 / 820×1180 / 1024×768 / 1280×800 四视口，零横向溢出、零挤压、零首屏截断 | 已完成 | `6ba23c5`；`npm run test` 39/39 通过；`vite build` 2.06s 通过；`check:bundle` `index-DycbQp8v.js` `raw=174.95 kB / gzip=58.45 kB` 通过；`npm run test:tablet` 24/24 通过；`test_responsive_pills.mjs` 15/15 通过 |
| 部署 | 线上发布与健康检查 | `https://xbkp.21weixiao.com/`（容器 `xiaobu-backend`） | 执行 `python scripts/publish.py --skip-audio` 并核查健康检查/日志/接口 | 已完成 | `6ba23c5` 已上线；镜像 `sha256:09c6180314bd6f219064fb95aa901c69a7599fc321129f5a5e24e5e820e115d9`；容器 `Up 30 seconds (healthy)`；首页/后台/`/manage-api/*` 均 200；音频抽检 16/16 为 200 |

---

## 4. T1｜平板优先外壳与横屏矮视口基础层

### 4.1 `frontend/src/App.vue`（L15–32）
1. 将 `<main id="main-content">` 的容器宽度从 `max-w-5xl` 放宽至 `max-w-6xl`，并开启 Tailwind v4 容器查询上下文 `@container`：
   ```html
   <main
     id="main-content"
     class="@container flex-1 overflow-y-auto no-scrollbar p-3 sm:p-4 lg:p-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6 pr-[max(0.75rem,env(safe-area-inset-right))] max-w-6xl w-full mx-auto"
   >
   ```
2. 保留 `md:flex-row` 左侧边栏布局，但确保 `AppNav.vue` 在横屏矮屏时（`max-height: 780px`）自动压缩图标间距，6 个导航按钮全部一屏可见无需滚侧边栏。

### 4.2 `frontend/src/components/AppNav.vue`（L2–28）
- 为 `<nav>` 增加横屏左侧安全区：`md:pl-[max(0.25rem,env(safe-area-inset-left))]`。
- 平板端宽度微调为 `md:w-20 lg:w-24`（比原 `md:w-24 lg:w-28` 释放 16px 主内容宽度），每个导航按钮保持 `min-h-[52px]` 大触控区。
- 在矮屏平板（`max-height: 780px`）下通过 CSS 类自动收紧 `.nav-brand`（隐藏文字或缩为 `mb-1`）与 `.nav-btn` 的 `py-1.5`，确保 6 个 Tab 不被裁剪。

### 4.3 `frontend/src/components/AppHeader.vue`（L2–110）
- 顶部核心操作按钮（头像切换、年级切换、星星、护眼计时）在 `md:` 及以上统一 `min-h-[38px]`（平板更易点中），但整体 header 高度控制在 `<= 52px` 以把垂直空间留给做题区。
- 离线/同步状态徽章在 `md:flex` 即可展示紧凑点位，不占用多余宽度。

### 4.4 `frontend/src/style.css` 新增平板横屏矮视口与触控规范
在 `frontend/src/style.css` 底部追加平板专属媒体查询：

```css
/* 平板横屏矮视口紧凑模式（1024×768 / 1180×820 / 1280×800）：确保做题区一屏内零滚动 */
@media (min-width: 900px) and (max-height: 840px) {
  .tablet-compact-header {
    padding-top: 0.5rem !important;
    padding-bottom: 0.5rem !important;
  }
  .tablet-compact-card {
    padding: 1rem !important;
  }
  .tablet-compact-emoji {
    font-size: 3.25rem !important;
    line-height: 1 !important;
  }
  .nav-brand {
    margin-bottom: 0.25rem !important;
  }
  .nav-btn {
    padding-top: 0.375rem !important;
    padding-bottom: 0.375rem !important;
  }
}

/* 平板触屏设备强制加大主交互按钮触控热区（>= 44px） */
@media (pointer: coarse) and (min-width: 768px) {
  .tablet-touch-btn {
    min-height: 44px;
    min-width: 44px;
  }
}
```

---

## 5. T2｜系统性消除 768px 平板竖屏「双栏挤压」

**统一重构原则**：凡是内部包含「画布 / 键盘 / 4 选项网格 / 表单 / 复杂卡片」的双栏布局，**严禁在 768px（`md:`）拆两列**（因为此时 `<main>` 仅宽 632px，每列仅 308px），统一改为 **`lg:grid-cols-2`**（1024px+ 平板横屏才拆左右两列）或 **`@3xl:grid-cols-2`**（内容区宽度 `>= 768px` 才拆两列）。

逐文件精确修改清单：

| 文件路径 | 行号 | 原类名 | 修改为 | 理由 |
| :--- | :---: | :--- | :--- | :--- |
| `chinese/ChineseHanziWriter.vue` | L2 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏让描红田字格居中舒展，下方 6 列选字；横屏左描红右选字 |
| `chinese/ChineseDictation.vue` | L2 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏避免控制条被压成 308px；横屏左报词右自查（同步更新 L73 提示文案断点 `lg:hidden` / `hidden lg:inline`） |
| `chinese/ChinesePinyinQuiz.vue` | L24 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏避免 4 个汉字大按钮挤成细条；横屏左喇叭右 2×2 选字 |
| `math/MathCalcPractice.vue` | L2 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏避免数字键盘变窄误触；横屏左算式右大键盘 |
| `math/MathClockLab.vue` | L2 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏保证钟面 SVG 足够大易拖拽；横屏左表盘右答题 |
| `math/MathMarketGame.vue` | L46 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏避免货架与收银台互相挤压；横屏左货架右结账 |
| `EnglishModule.vue` | L145 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏 4 图卡更舒展；横屏左播音右 2×2 选图 |
| `PhonicsLab.vue` | L134 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏积木槽不折行；横屏左右分栏 |
| `PinyinLab.vue` | L178 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏声母/韵母矩阵不挤压 |
| `ParentDashboard.vue` | L32, L401, L467 | `grid-cols-1 md:grid-cols-2` | `grid-cols-1 lg:grid-cols-2` | 竖屏 7 天打卡日历与表单不被挤出横向滚动条 |

> 注：纯轻量卡片网格（如 `DailyHub.vue` 任务概览卡、`EnglishDialogModule.vue:125` 单句卡片、`EnglishVocabBank.vue` 词卡网格）在 632px 下 2–3 列完全舒适，保留 `md:grid-cols-2` / `md:grid-cols-3 lg:grid-cols-4`。

---

## 6. T3｜数学 6 大模块平板横屏一屏化重构

### 6.1 `MathModule.vue`（L4–35）
- 顶部信息条添加 `tablet-compact-header` 类，在平板横屏下将「今日数学打卡」与 `playTabs` / `drillTabs` 压缩为紧凑单行（高度 `<= 54px`），把垂直空间还给题面。

### 6.2 `MathSprintGame.vue`（L3）
- **解除 `max-w-xl mx-auto` 窄条限制**：外层改为 `max-w-4xl mx-auto`。
- 做题态改为 **`grid grid-cols-1 lg:grid-cols-2 gap-4 items-center`**：
  - 左侧：60 秒倒计时条 + 连击徽章 + 超大算式题干（`text-4xl lg:text-5xl`）。
  - 右侧：大号 2×2 选项按钮（或内置数字键盘，按钮 `min-h-[64px]`），右手大拇指/食指直接高速连点，1024×768 横屏下**零滚动**。

### 6.3 `MathCalcPractice.vue`、`MathClockLab.vue`、`MathMarketGame.vue`
- 横屏（`lg:`）下双栏容器加 `items-stretch` 与 `tablet-compact-card`，右侧作答区的所有数字键/钱币键/选项键统一添加 `tablet-touch-btn`（`min-h-[48px]`）。
- `MathClockLab.vue` 表盘 SVG 设置响应式尺寸 `w-56 h-56 sm:w-64 sm:h-64 lg:w-72 lg:h-72`（配合 `max-w-full`），确保在 768px 竖屏与 1024×768 横屏下都不撑破卡片。

### 6.4 `MathSandbox.vue`（L49, 52, 86, 92）
- 为 4 个 `<input>` 全部补上 `inputmode="numeric"`，并在每个输入框两侧增加 **`-` / `+` 大号步进按钮（`w-10 h-10`）**，孩子在平板上直接点加减号调节数量，不再误弹遮挡半屏的系统软键盘。

### 6.5 `MathPaperModule.vue`（L203, 241, 340, 367, 399）
- 检查做题页 `lg:grid-cols-12` 左右分栏比例（建议 `lg:col-span-7` 题面图形 + `lg:col-span-5` 触控键盘/选项），把 L340/367/399 的 `max-w-md mx-auto` 放宽为 `max-w-md lg:max-w-none w-full`，让横屏右侧作答区填满 5 列宽，按键更大更好点。
- 检查图形区 `max-h-[34dvh]`：在 `1024×768` 横屏下确保图形 + 题干 + 提示总高不超过 `540px`，零纵向溢出。

---

## 7. T4｜语文 5 大模块平板手写与阅读优化

### 7.1 `chinese/ChineseHanziWriter.vue`（L2–97）
- 双栏断点改为 `lg:grid-cols-2`。
- **田字格尺寸自适应优化（适合平板手写笔 / 手指描红）**：
  - 在 `calcBoxSize()` 中，当容器宽度足够时（平板竖屏或横屏），将 `boxSize` 上限从当前保守值提升至 **`Math.min(300, Math.max(220, width - 48))`**，并在 `1024×768` 矮横屏下封顶 `260px`（保证下方「演示笔顺 / 开始描红」按钮不出首屏）。
- 选字网格（L87）改为 `grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-2.5`，单字按钮 `min-h-[52px]`，点选不误触。

### 7.2 `chinese/ChineseDictation.vue`（L2, L117）
- 双栏断点改为 `lg:grid-cols-2`。
- 自查批改滚动区 `max-h-[340px]` 在平板横屏下改为 `max-h-[340px] lg:max-h-[calc(100dvh-260px)]`，充分利用平板高度，一次展示更多听写词方便家长核对。

### 7.3 `chinese/ChinesePoemVault.vue` & `ChineseFunModule.vue`
- 古诗正文与拼音注音在平板端（`md:`）放大至 `text-2xl lg:text-3xl leading-loose`，讲解注释卡片在 `lg:` 下支持「左古诗正文 + 右逐句赏析/名句填空」双栏并排阅读，避免边看诗边上下翻讲解。
- `ChineseFunModule.vue` 答题区在 `lg:` 下改为左右双栏（左题干与提示，右 4 个大选项卡 `min-h-[56px]`）。

---

## 8. T5｜英语 6 大模块平板横屏工作台重构

### 8.1 `EnglishModule.vue`（解除窄条限制，统一横屏双栏）
1. **🎧 听音选图（L145）**：改为 `lg:grid-cols-2 gap-4 items-stretch`；选项按钮在平板端加 `tablet-compact-card`、`py-5 lg:py-6`，确保 1024×768 横屏一屏可见。
2. **✏️ 字母拼词（L398）**：
   - 移除 `max-w-xl mx-auto`，改为 `max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 items-center`。
   - **左侧**：大图 Emoji（`tablet-compact-emoji`）+ 中文释义 + 🔊 听发音 + 模式切换（缺字母填空 / 全拼）。
   - **右侧**：拼词槽位 + 候选字母池（每颗字母 `w-13 h-13` 大方块）+ 提示/清空按钮。
3. **🔤 自然拼读卡片（L247）**：
   - 移除 `max-w-xl mx-auto`，改为 `max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 items-center`（左：Emoji + 释义 + 整词朗读/跟读录音；右：彩色字母拆解积木 + 上一个/下一个大按钮）。
4. **🎯 词义连连看**：在 `8 对` 模式下，平板横屏将左右列表项高度微调为 `py-2.5` + `grid-cols-2 gap-4`，保证 8 对词完整落在一屏内无需滚屏连线。

### 8.2 `PhonicsQuiz.vue`（L31）
- 移除 `max-w-lg mx-auto`，改为 `max-w-4xl mx-auto`，横屏下「听音选字母组合」与「押韵词家族」均采用左右双栏（左听音与词干，右大号选项/家族篮子）。

### 8.3 `EnglishVocabBank.vue`
- 词卡网格升级为 `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3`，在 1180px/1280px 平板横屏下信息密度恰到好处。
- 卡片底部「🔊 发音 / 例句」按钮加 `tablet-touch-btn`（`min-h-[40px]`）。

---

## 9. T6｜乐园首页、课程冒险、弹窗与家长端平板精修

1. **`DailyHub.vue`**：
   - L4 / L141 / L258 核查平板竖屏（768px）下的双栏内容，若含较宽图表或按钮组则升为 `lg:grid-cols-2`；顶部 4 个快捷卡在竖屏 `grid-cols-2`、横屏 `lg:grid-cols-4`。
2. **`ChallengeModule.vue`**：
   - 关卡网格（L66, L135）：手机 `grid-cols-2`、平板竖屏 `md:grid-cols-3`、平板横屏 `lg:grid-cols-4`；关卡卡片 `min-h-[84px]`，星星与锁定状态清晰。
   - 闯关答题弹窗/内页（L260）：保留 `max-h-[34dvh]` 图形上限，横屏下题干与选项并排，避免提交按钮掉出首屏。
3. **所有 Modal 弹窗**（`AppModal.vue`、`PrintWorksheetModal.vue`、`EyeLockModal.vue`、`EnglishVocabBank.vue` 小测弹窗）：
   - 统一采用 `max-h-[92dvh] flex flex-col overflow-hidden`，内部主体 `flex-1 overflow-y-auto`，确保在 `1024×768` 矮横屏下弹窗顶部关闭按钮与底部确认按钮永远不被裁切。
4. **`ParentDashboard.vue`（L369, L379）**：
   - 为数值输入框补上 `inputmode="numeric"`；护眼锁乘法题卡片保持居中且放大数字输入与解锁按钮（`min-h-[48px]`）。

---

## 10. T7｜Playwright 平板 4 视口自动化巡检脚本

新建 `scripts/verify_tablet_layout.mjs`（复用已安装的 `playwright-core`），在本地 `vite preview` 上自动巡检 **4 个核心平板视口**：

| 视口名称 | 分辨率 | 代表设备 | 重点断言 |
| :--- | :---: | :--- | :--- |
| `ipad-portrait` | `768 × 1024` | iPad 9/10 竖屏 | 零横向溢出；无 `< 360px` 挤压双栏；`ScrollPillBar` 激活项完整可见 |
| `ipad-air-portrait` | `820 × 1180` | iPad Air 竖屏 | 零横向溢出；描红画布 `>= 240px`；词卡 3 列齐整 |
| `ipad-landscape` | `1024 × 768` | iPad 横屏（最严高度） | 零横向溢出；6 个左侧导航全部可见无截断；数学冲刺/听音选图/字母拼词主作答区 `bottom <= 768`（一屏无滚） |
| `android-tablet-landscape` | `1280 × 800` | 小米/华为 11 寸平板横屏 | 零横向溢出；无 `max-w-xl` 窄条浪费；所有核心按钮 `height >= 40px` |

在 `package.json` 新增：
```json
"test:tablet": "node scripts/verify_tablet_layout.mjs"
```

### 最终验收命令
```bash
npm run test
npm run build
npm run test:tablet
```
全部通过且零控制台错误、零横向溢出、零首屏作答区截断即为验收完成。

---

## 11. 执行回填记录（2026-12-25）

- **代码提交**：`6ba23c5`（已推送至 `origin/main`，`7c5bd6b..6ba23c5`，无强推）
- **基线差异与拟判断落地**：
  1. `ParentDashboard.vue:369` 实为「孩子昵称」`type="text"`，未添加 `inputmode="numeric"`；已为 `ParentDashboard.vue:14,379`（解锁框、护眼时长）与 `EyeLockModal.vue:17,40` 补 `inputmode="numeric"`。
  2. `MathModule.vue` 顶部 8 个 Tab（6 play + 2 drill）接入 `ScrollPillBar` 单行紧凑排布，并附加 `tablet-compact-header`。
  3. `VaultModule.vue:59` 一并升为 `lg:grid-cols-2`；`MathMarketGame.vue:107` 提示文案同步改为响应式 `下方/右侧`（`lg:` 断点）。
  4. `MathPaperModule.vue` L340/367/399/426/438 与 `MathKeypad.vue:2`、`MatchPairsBoard.vue:2` 一并放宽为 `max-w-md lg:max-w-none w-full mx-auto`。
  5. `DailyHub.vue` 保留 7 个快捷卡 `sm:grid-cols-2 lg:grid-cols-4`；`EnglishVocabBank.vue` 采用 `xl:grid-cols-5`。
  6. `ChinesePoemVault.vue` 未展开讲解/复述时保持居中单栏，展开后在 `lg:` 下自动切为左正文右赏析双栏。
  7. `verify_tablet_layout.mjs` 复用仓库内置 `createAppServer()` 托管 `frontend/dist`（无残留后台进程）。
- **验证命令与结果**：
  - `git grep -n "md:grid-cols-2" frontend/src/components/`：仅保留轻量卡片 `DailyHub.vue:4,141,258` 与 `EnglishDialogModule.vue:125`。
  - `npm run test`：`test_unit.mjs` 通过，`node --test` 39/39 通过（退出码 0）。
  - `npm run build`：`vite build` 2.06s 通过（退出码 0）。
  - `npm run check:bundle`：主入口 `index-DycbQp8v.js raw=174.95 kB / gzip=58.45 kB`，5 个数据分包独立拆分（退出码 0）。
  - `npm run test:tablet`：4 平板视口 **24/24 断言通过**，0 跳过、0 控制台错误、0 pageerror。
  - `node scripts/test_responsive_pills.mjs`：**15/15 断言通过**，0 控制台错误、0 pageerror。
- **线上部署状态**：已完成（`python scripts/publish.py --skip-audio`，耗时 56s，生效地址 `https://xbkp.21weixiao.com/`）
  - 线上运行镜像：`sha256:09c6180314bd6f219064fb95aa901c69a7599fc321129f5a5e24e5e820e115d9`（与构建机一致；上一版回滚镜像 `sha256:02023f1538c968b624579cdffd89e997b796115bb8199a14021bbd7d3cb52019`）
  - 资源与同步：`assets/index-CjHCSLJM.js`（200）、`assets/index-CgId1_bQ.css`（200）、音频 1827 个 MP3（抽检 16/16 均 200）
  - 接口与容器核验：容器 `xiaobu-backend` 状态 `Up 30 seconds (healthy)`；`/`（200）、`/admin/`（200）、`/manage-api/health`（200，`{"ok":true,"service":"xiaobu-admin","revision":4,...}`）、`/manage-api/sync/manifest`（200）、`/manage-api/curriculum`（200）、`/manage-api/packs`（200）
  - 日志附加发现（既有非本次改动问题）：`[warn] 写入 packs.json 失败： EACCES: permission denied, open '/app/backend/data/packs.json.tmp'`（宿主机挂载目录权限告警，未影响本次前端上线与接口 200）
