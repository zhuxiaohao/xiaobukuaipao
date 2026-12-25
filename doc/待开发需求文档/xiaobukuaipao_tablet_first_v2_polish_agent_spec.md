# 小步成长乐园（xiaobukuaipao）平板优先深度精修 V2 Agent 开发文档

> **基线提交**：`6e52a5222abaa06ac9de48856bb6ab56ce00cbd3`（已合入 V1 平板适配：`@container`、`tablet-compact-*`、`tablet-touch-btn`、`ScrollPillBar.vue` 与核心做题区 `lg:grid-cols-2`）  
> **目标设备矩阵**：iPad 竖屏 `768×1024`、iPad Air 竖屏 `820×1180`、iPad 横屏 `1024×768`、iPad Air 横屏 `1180×820`、Android 平板横屏 `1280×800`  
> **适用范围**：学生端剩余页面与组件（`frontend/src/`）+ 管理后台（`frontend/admin/src/`）+ 自动化 Playwright 回归验证  
> **执行原则**：不破坏手机端（`< 768px`）与桌面端（`>= 1280px`）体验；严禁引入横向溢出（`scrollWidth > clientWidth`）；触屏主操作热区统一 `>= 44×44px`。

---

## 0. 现状审计结论（基于 `commit 6e52a522` 全量 76 个 Vue 文件核查）

经对最新代码库（63 个学生端 `.vue` + 13 个管理后台 `.vue`）逐行核查，V1 适配已完成数学/语文/英语核心做题区的 `lg:grid-cols-2` 左右分栏与 11 个 `math-paper/*SVG.vue` 的 `w-full max-w-[420..480px]` 安全限宽，但仍有 **4 类明确的平板遗留问题**未闭环：

| 编号 | 问题域 | 核心症状 | 影响视口 | 涉及文件数 | 状态 | Commit 与验证结果 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **T1** | 管理后台平板竖屏挤压 | `App.vue` 在 `md:`（768px）即展开 224px 常驻侧边栏，主内容区仅剩 `544px`，内部 `md:grid-cols-3` / `md:grid-cols-2` 卡片严重挤压 | `768×1024`、`820×1180` | 4 个文件 | 已完成 | `3b514f9`；768/820 实测 `asideVisible=false`、`mainW=768px/820px`、抽屉 `opened=true/closed=true`；1024/1280 常驻侧栏 `240px/256px` |
| **T2** | 学生端 768px 竖屏残留拥挤与骨架跳动 | 单词图卡骨架 `md:grid-cols-4` 与正式网格错位导致 CLS；成就勋章 `md:grid-cols-6` 仅 ~95px/格；闯关卡片/日常打卡/情景句型仍停留在 `md:` 多列 | `768×1024`、`820×1180` | 5 个文件 | 已完成 | `3b514f9`；四视口骨架 vs 正式列数严格一致（`3/3/4/5`）；勋章 `768/820` 为 4 列、`1024/1280` 为 6 列；零溢出 |
| **T3** | 学生端横屏矮视口未分栏 / 纵向堆叠 | `FocusModule` 单列竖排导致复盘区滚出首屏；`OnboardingView` / `AuthView` 锁死 `max-w-md`；`StudyHub` 未接入紧凑头部 | `1024×768`、`1180×820`、`1280×800` | 6 个文件 | 已完成 | `3b514f9`；`FocusModule` `1024` `dx=527px`、`1280` `dx=658px`、`hasSelect=0`；`Onboarding`/`Auth`/`StudyHub` 零溢出零回归 |
| **T4** | 全站 24 处小按钮触控热区不足 | 学生端 13 处 + 管理后台 11 处 `<button>` 使用 `py-0.5` / `py-1` / `py-1.5` 且未挂载触控热区类 | 全平板触屏（`pointer: coarse`） | 17 个文件 | 已完成 | `3b514f9`；`test:tablet:v2` 开启 `setTouchEmulationEnabled` 遍历全部可见 `.tablet-touch-btn` / `.admin-touch-btn`，68/68 通过（零 `<44px`） |
| **T5** | 自动化平板回归覆盖不全 | 现有验收未覆盖管理后台竖屏、专注时刻、成长勋章、单词图卡骨架态及全站 `< 44px` 按钮巡检 | 4 组标准平板视口 | 1 个测试脚本 | 已完成 | `3b514f9`；新增 `scripts/verify_tablet_v2.mjs`（`npm run test:tablet:v2`），`npm run test` 39/39、`build:all`、`check:bundle`、`test:tablet` 24/24、`test:tablet:v2` 68/68 全通过 |
| **部署** | 线上发布与健康检查 | `https://xbkp.21weixiao.com/`（容器 `xiaobu-backend`） | 线上环境 | — | 已完成 | `3b514f9` 已上线；镜像 `sha256:e1c9beebe1bd8449f0e330422c32b1a07481dfe23c817c5f87d95503b4c44205`；容器 `Up 31 seconds (healthy)`；双端资源与 `/manage-api/*` 均 200；音频抽检 16/16 为 200 |

---

## T1. 管理后台平板竖屏布局重构（`frontend/admin/src/`）

### T1.1 根因定位

1. `frontend/admin/src/App.vue:14`：侧边栏使用 `class="hidden md:flex md:flex-col md:w-56 lg:w-64 shrink-0 ..."`。在 `768×1024` 平板竖屏下，224px 侧边栏常驻，`<main>` 可用宽度仅剩 `768 - 224 = 544px`，扣除 `px-4 sm:px-6`（48px）后内容净宽仅 **`496px`**。
2. `frontend/admin/src/App.vue:107`：移动端顶栏使用 `class="md:hidden ..."`，在 `768px` 被隐藏，导致竖屏平板无法通过顶栏切换页面。
3. `frontend/admin/src/components/AudioPanel.vue:24`：加载骨架态使用 `md:grid-cols-3`，在 `496px` 净宽内单列仅 `~154px`。
4. `frontend/admin/src/components/PipelinePanel.vue:20, 53`：概览卡片 `md:grid-cols-3` 与设置表单 `md:grid-cols-2` 均在 `md:` 断点触发，在平板竖屏下文字折行严重、输入框过窄。

### T1.2 改造方案

#### 1. `frontend/admin/src/App.vue`
- **侧边栏断点上移至 `lg:`（1024px）**：
  - 将 `L14` 的 `<aside class="hidden md:flex md:flex-col md:w-56 lg:w-64 ...">` 修改为：
    ```html
    <aside class="hidden lg:flex lg:flex-col lg:w-60 xl:w-64 shrink-0 bg-[#2C241D] text-[#F5EFE3]">
    ```
  - 将 `L107` 的 `<header class="md:hidden ...">` 修改为 `lg:hidden`，并为平板竖屏补齐更好的触控高度（`min-h-[52px]`）与抽屉菜单按钮（可选保留 `<select>` 或增加滑出式侧边栏抽屉 `drawerOpen`）：
    - **推荐做法（抽屉 + 快捷下拉双兼容）**：在 `L107` 顶栏左侧增加一个 `44×44px` 汉堡按钮（`☰`）展开 `<aside>` 抽屉（含版本信息、默认密码提醒、学生端入口与退出登录），同时保留中间页面 `<select>` 方便单手快速切换，确保 `768px–1023px` 竖屏平板拥有完整的 **`768px` 全宽主工作区**。
  - 给 `<main>`（`L125`）外层增加 `@container`（Tailwind v4 容器查询），便于子面板按实际容器宽而非窗口宽响应。

#### 2. `frontend/admin/src/components/AudioPanel.vue`
- `L24`：`class="grid gap-4 md:grid-cols-3"` 改为 `class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"`，与下方 `L30` 的 `lg:grid-cols-[1.35fr_1fr]` 断点保持一致。

#### 3. `frontend/admin/src/components/PipelinePanel.vue`
- `L20`：`class="grid gap-4 grid-cols-1 md:grid-cols-3"` 改为 `class="grid gap-4 grid-cols-1 sm:grid-cols-3"`（在 `768px` 全宽主区下 3 列单卡约 `224px`，宽敞清晰；手机端仍为单列）。
- `L53`：`class="grid gap-3 md:grid-cols-2"` 改为 `class="grid gap-3 lg:grid-cols-2"`，避免远程内容源 URL 输入框在竖屏下被截断。

#### 4. `frontend/admin/src/style.css`（或全局样式入口）
- 新增与学生端一致的平板触控样式类 `.admin-touch-btn`，确保管理后台所有按钮在平板触屏（`@media (pointer: coarse) and (min-width: 768px)`）下具备 `min-height: 44px; min-width: 44px;`。

### T1.3 验收标准
- `768×1024` 与 `820×1180` 下，管理后台无常驻左侧栏挤压，主内容区宽度 `>= 720px`。
- `1024×768` 与 `1280×800` 横屏下，左侧栏自动展开（`240px–256px`），顶栏自动隐藏。
- `OverviewPanel`、`TermEditor`、`PipelinePanel`、`AudioPanel`、`DataPanel` 在 4 组平板视口下均无横向溢出。

---

## T2. 学生端 768px 竖屏残留挤压与骨架错位修复（`frontend/src/components/`）

> 背景：学生端在 `>= 768px` 时左侧常驻 `w-[88px]`（`md:w-[88px]`）导航栏，因此在 `768×1024` 竖屏下，`<main>` 内部可用宽度为 `768 - 88 - 32(padding) = 648px`。凡是在 `md:` 断点切成 4~6 列或双列复杂卡片的组件都会明显偏挤。

### T2.1 逐文件精准改造清单

| 文件与行号 | 当前代码 | 问题诊断 | 目标改造 |
| :--- | :--- | :--- | :--- |
| `frontend/src/components/EnglishVocabBank.vue:160` | `grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3` | 加载骨架在 768px 渲染 4 列（每卡 ~152px），而 `L176` 正式单词网格是 `sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5`（768px 为 3 列），加载完成瞬间发生列数跳变（CLS） | 统一改为 `grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3`，并将骨架数量 `v-for="n in 8"` 改为 `v-for="n in 9"`（3 列与 4 列均更均衡） |
| `frontend/src/components/GrowthCenter.vue:91` | `grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2` | 768px 竖屏净宽 648px 塞入 6 列勋章，单卡仅 ~95px，4~6 字中文勋章名折行成 2~3 行 | 改为 `grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5`，768px 竖屏保持 4 列（~152px/卡），1024px+ 横屏再切 6 列 |
| `frontend/src/components/EnglishDialogModule.vue:127` | `grid grid-cols-1 md:grid-cols-2 gap-3` | 768px 竖屏下双列每卡仅 ~316px，较长的英语日常对话句子（8~12 词）配中文翻译与播放/跟读按钮容易挤压折行 | 改为 `grid grid-cols-1 lg:grid-cols-2 gap-3`，768px 竖屏单列舒展阅读，1024px+ 横屏双列并排 |
| `frontend/src/components/DailyHub.vue:4, 141, 258` | `grid grid-cols-1 md:grid-cols-2 gap-3` | 顶部连续打卡+宠物卡片（L4）尚可，但中下部较复杂的今日任务/错题复盘双列卡片（L141、L258）在 648px 净宽内单列 316px 略窄 | 核查 L141、L258 内部文本密度：含多按钮或进度条的卡片行上移至 `lg:grid-cols-2`；纯摘要双卡（L4）保留 `md:grid-cols-2` 并统一 `gap-3.5` |
| `frontend/src/components/ChallengeModule.vue:66`（及同类关卡网格 `L135`） | `grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2` | 768px 竖屏净宽 648px 排 3 列，单卡宽 ~208px，带“已通关/星星/课文长标题”时偏紧凑 | 改为 `grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5`，并给关卡卡片标题增加 `line-clamp-2` 与 `min-h-[92px]`，确保同行卡片高度严格对齐 |

### T2.2 验收标准
- `EnglishVocabBank` 从 loading 态切换到数据渲染态时，768px / 820px / 1024px / 1280px 四个视口列数完全一致，无横向跳动。
- `GrowthCenter` 勋章区在 `768×1024` 下为 4 列，单行标题不出现 3 行折行。
- `EnglishDialogModule` 在 `768×1024` 下每句英文与操作按钮不重叠、不挤压换行。

---

## T3. 学生端平板横屏（`1024×768` / `1180×820` / `1280×800`）空间利用与紧凑头部优化

### T3.1 `FocusModule.vue`（专注时刻）双栏重构

**现状**（`frontend/src/components/FocusModule.vue:1-105`）：
- 全页单列竖排：顶部 `text-7xl` 倒计时大卡片 + 下方复盘面板 + 最底端最近专注记录。
- 在 `1024×768` 横屏下，倒计时卡片横向大量留白，而“最近专注记录”与“结束复盘”被推至首屏以下。
- 时长选择使用原生 `<select>`（`L46-52`），在 iPadOS Safari / Android WebView 上弹出系统滚轮，儿童操作不够直观。

**改造方案**：
1. 外层 `<section>` 改为响应式双栏网格：
   ```html
   <section class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
     <!-- 左栏：专注计时主卡（7 列） -->
     <div class="lg:col-span-7 tablet-compact-card bg-white border-4 border-teal-200 rounded-3xl p-5 sm:p-7 text-center shadow-sm">
       ...
     </div>

     <!-- 右栏：结束复盘 + 最近专注记录（5 列） -->
     <div class="lg:col-span-5 space-y-4">
       <!-- 结束复盘卡片 + 最近专注记录卡片 -->
     </div>
   </section>
   ```
2. 将 `L44-54` 的原生 `<select>` 替换为 **5 枚大触控胶囊按钮**（`5 / 10 / 15 / 20 / 30 分钟`），每枚均带 `tablet-touch-btn` 与选中高亮态（`bg-teal-500 text-white`），点击即切换时长并重置计时（计时进行中可加 `disabled` 或二次确认防误触）。
3. 计时数字在横屏矮视口下增加紧凑字号控制（`text-5xl sm:text-6xl xl:text-7xl`），确保左栏计时器+控制按钮+时长选择在 `1024×768` 一屏完整可见。

### T3.2 `OnboardingView.vue` 与 `AuthView.vue` 告别“手机竖条套壳”

1. **`frontend/src/components/OnboardingView.vue:3, 21`**：
   - `L3` 容器宽度由 `max-w-md` 升级为 `max-w-md sm:max-w-xl lg:max-w-2xl`。
   - `L21` 年级学期选择列表由 `grid grid-cols-1 gap-2.5` 升级为 `grid grid-cols-1 sm:grid-cols-2 gap-2.5`。
   - 效果：12 个学期选项（1上–6下）在平板横屏下排为 2 列×6 行，无需长距离滚动即可一屏总览并点选。
2. **`frontend/src/components/AuthView.vue:3`**：
   - 外框卡片在 `lg:` 断点升级为 `max-w-md lg:max-w-3xl lg:grid lg:grid-cols-12 lg:gap-6 lg:items-center`：
     - 左侧（`lg:col-span-5`）：品牌吉祥物 🦁、产品名、3 条核心亮点标签（全科同步 / 离线可用 / 护眼锁屏），在 `< lg` 保持现有顶部居中样式。
     - 右侧（`lg:col-span-7`）：登录/注册表单与服务器配置折叠区。
   - 效果：平板横屏首屏登录不再出现左右大片空旷米色背景。

### T3.3 `StudyHub.vue` 顶部学科切换条接入紧凑模式

**现状**（`frontend/src/components/StudyHub.vue:4-28`）：
- 顶部学科条（`← 冒险 | 数学 | 语文 | 英语`）使用 `py-2.5`，未挂载 `tablet-compact-header`。在 `1024×768` 横屏下，AppHeader + 学科切换条 + 学科二级 Tab 三层叠加，占去约 180px 垂直高度。

**改造方案**：
- 给 `L4` 容器加上 `tablet-compact-header` 类，并在 `frontend/src/style.css` 的 `@media (min-width: 900px) and (max-height: 840px)` 区块中补充：
  ```css
  .tablet-compact-header {
    padding-top: 0.35rem !important;
    padding-bottom: 0.35rem !important;
  }
  .tablet-compact-header button {
    padding-top: 0.45rem !important;
    padding-bottom: 0.45rem !important;
  }
  ```
- 同时确保 `← 冒险` 与三大学科按钮在 `tablet-touch-btn` 下仍保持 `>= 44px` 点击高度（可通过 `min-h-[44px]` 兜底，压缩的是外层容器 `padding` 与 `space-y-4` → `lg:space-y-3` 间距）。

### T3.4 数学纸面图示限宽微调

- `frontend/src/components/math-paper/SceneVisuals.vue:3, 20` 与 `frontend/src/components/math-paper/FractionBarSVG.vue:2`：
  - `CompareRowSVG`（L3）与 `FractionBarSVG`（L2）的 `max-w-md` 调整为 `max-w-md lg:max-w-lg`。
  - `PositionGridSVG`（L20）的 `max-w-sm` 调整为 `max-w-sm lg:max-w-md`，提升平板大屏下 3×3 储物柜图标与标签的辨识度。
  - 注：其余 11 个 `math-paper/*SVG.vue` 已验证采用 `w-full max-w-[420..480px]`，保持现状即可。

---

## T4. 全站 24 处小按钮触控热区治理（Student 13 处 + Admin 11 处）

> **统一规范**：Apple HIG 与 Android Material 3 均要求触屏最小点击目标为 **`44×44px`**（儿童应用推荐主按钮 `>= 48px`）。以下 24 处按钮均在 `commit 6e52a522` 中实测存在 `py-0.5` / `py-1` / `py-1.5` 且缺失 `tablet-touch-btn`。

### T4.1 学生端 13 处清单（均追加 `tablet-touch-btn` 并提升基础内边距）

| # | 文件与行号 | 当前关键样式 | 改造要求 |
| :--- | :--- | :--- | :--- |
| 1 | `frontend/src/App.vue:41` | `px-3 py-1 rounded-xl`（PWA 更新按钮） | 改为 `tablet-touch-btn px-4 py-2 rounded-xl` |
| 2 | `frontend/src/components/AppHeader.vue:60` | `py-1 text-xs`（新增孩子确定） | 改为 `tablet-touch-btn py-2 text-xs` |
| 3 | `frontend/src/components/AppHeader.vue:61` | `px-2 py-1 text-xs`（新增孩子取消） | 改为 `tablet-touch-btn px-3 py-2 text-xs` |
| 4 | `frontend/src/components/AuthView.vue:76` | `py-1 text-xs`（展开服务器配置） | 改为 `tablet-touch-btn py-2.5 text-xs` |
| 5 | `frontend/src/components/EnglishModule.vue:329` | `px-3 py-1.5 rounded-xl`（子游戏辅助按钮） | 改为 `tablet-touch-btn px-3.5 py-2 rounded-xl` |
| 6 | `frontend/src/components/EyeLockModal.vue:49` | `px-3 py-1.5 rounded-xl`（家长解锁确认） | 改为 `tablet-touch-btn px-4 py-2.5 rounded-xl` |
| 7 | `frontend/src/components/EyeLockModal.vue:52` | `px-2.5 py-1.5 rounded-xl`（家长解锁取消） | 改为 `tablet-touch-btn px-3.5 py-2.5 rounded-xl` |
| 8 | `frontend/src/components/MathInteractive.vue:50` | `px-2 py-0.5 rounded-full`（读题语音按钮） | 改为 `tablet-touch-btn px-3 py-1.5 rounded-full text-xs` |
| 9 | `frontend/src/components/ParentDashboard.vue:27` | `px-3 py-1.5 rounded-lg`（重新锁定） | 改为 `tablet-touch-btn px-3.5 py-2 rounded-xl` |
| 10 | `frontend/src/components/ParentDashboard.vue:219` | `px-2.5 py-1 rounded-...`（薄弱点打印/跳转 1） | 改为 `tablet-touch-btn px-3.5 py-2 rounded-xl` |
| 11 | `frontend/src/components/ParentDashboard.vue:222` | `px-2.5 py-1 rounded-...`（薄弱点打印/跳转 2） | 改为 `tablet-touch-btn px-3.5 py-2 rounded-xl` |
| 12 | `frontend/src/components/PrintWorksheetModal.vue:11, 60, 88, 100, 162` | `py-1` / `py-1.5`（打印、换一批、切换词源等 5 处按钮） | 统一追加 `tablet-touch-btn` 并提升为 `py-2 px-3.5` |
| 13 | `frontend/src/components/math/MathCalcPractice.vue:64` | `px-2.5 py-1 rounded-lg`（提示/切换按钮） | 改为 `tablet-touch-btn px-3.5 py-2 rounded-xl` |

> 注：`frontend/src/components/EnglishModule.vue:409` 已带有 `tablet-touch-btn`，仅需将 `py-1` 微调为 `py-1.5` 保持桌面端视觉协调。

### T4.2 管理后台 11 处清单（统一追加 `admin-touch-btn`）

| # | 文件与行号 | 当前关键样式 | 改造要求 |
| :--- | :--- | :--- | :--- |
| 1 | `frontend/admin/src/components/AudioPanel.vue:132` | `btn-danger !py-1.5 !text-xs` | 去掉 `!py-1.5`，追加 `admin-touch-btn !py-2` |
| 2 | `frontend/admin/src/components/BatchImportModal.vue:58` | `btn-ghost !py-1.5 !text-xs` | 追加 `admin-touch-btn !py-2` |
| 3 | `frontend/admin/src/components/ConfirmDialog.vue:7` | `btn-ghost !py-1.5 !text-xs` | 追加 `admin-touch-btn !py-2` |
| 4–8 | `frontend/admin/src/components/DataPanel.vue:71, 75, 89, 135, 152` | `btn-* !py-1.5 !text-xs`（导入确认/取消、刷新快照、重置、刷新审计） | 统一追加 `admin-touch-btn !py-2` |
| 9 | `frontend/admin/src/components/EnglishPanel.vue:95` | `mini-btn !px-3 !py-1.5`（添加单词） | 追加 `admin-touch-btn !px-3.5 !py-2` |
| 10–11 | `frontend/admin/src/components/OverviewPanel.vue:68, 81` | `btn-secondary/btn-primary !py-1.5`（新建学期开关与提交） | 统一追加 `admin-touch-btn !py-2` |

### T4.3 全局样式规则校验
确认 `frontend/src/style.css:226-231` 与 `frontend/admin/src/style.css` 均包含：
```css
@media (pointer: coarse) and (min-width: 768px) {
  .tablet-touch-btn,
  .admin-touch-btn {
    min-height: 44px;
    min-width: 44px;
  }
}
```

---

## T5. 自动化平板 4 视口 Playwright 验收脚本

在 `frontend/scripts/verify-tablet-v2.mjs`（或现有 E2E 目录）新增独立验收脚本，针对学生端与管理后台同时执行 4 组平板视口检查：

### T5.1 视口矩阵
1. `ipad-portrait`: `{ width: 768, height: 1024, hasTouch: true }`
2. `ipad-air-portrait`: `{ width: 820, height: 1180, hasTouch: true }`
3. `ipad-landscape`: `{ width: 1024, height: 768, hasTouch: true }`
4. `android-tablet-landscape`: `{ width: 1280, height: 800, hasTouch: true }`

### T5.2 断言清单（逐项必须 100% 通过）
1. **零横向溢出断言**：在每个页面/Tab 切换后执行：
   ```js
   const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
   expect(overflow).toBeLessThanOrEqual(1)
   ```
2. **管理后台竖屏侧栏收起断言**：
   - 在 `768×1024` 与 `820×1180` 下，`<aside>` 不可见（`isVisible() === false`），`<main>` 宽度 `>= 720px`。
   - 在 `1024×768` 与 `1280×800` 下，`<aside>` 可见且宽度在 `236px–260px` 之间。
3. **专注时刻横屏双栏断言**：
   - 在 `1024×768` 下，`FocusModule` 计时卡片与右侧最近专注记录卡片的 `boundingBox().x` 差值 `> 200px`（确认左右并排），且不存在 `<select>` 元素。
4. **单词图卡骨架与正式网格列数一致断言**：
   - 拦截词库请求制造 loading 态，读取骨架容器 `getComputedStyle(el).gridTemplateColumns.split(' ').length`，放行请求后读取正式网格列数，断言两者在 4 组视口下完全相等。
5. **触控热区巡检断言（`hasTouch: true`）**：
   - 遍历当前视口内所有可见且未禁用的主操作按钮（带 `.tablet-touch-btn` 或 `.admin-touch-btn`），断言 `rect.height >= 44 && rect.width >= 44`。

---

## 推荐执行顺序与风险控制

1. **阶段一（低风险布局修复，预计 30 分钟）**：执行 **T1（管理后台竖屏）** + **T2（学生端 5 处竖屏残留）**，构建 `npm run build`（学生端 + 管理后台）确认 Tailwind v4 类名全部生效。
2. **阶段二（横屏交互重构，预计 40 分钟）**：执行 **T3（FocusModule 双栏 + Onboarding/Auth 宽屏适配 + StudyHub 紧凑头部 + 数学图示限宽）**，人工验证 `FocusModule` 切换时长重置倒计时的状态同步逻辑未回归。
3. **阶段三（触控热区与回归，预计 30 分钟）**：执行 **T4（24 处小按钮补齐）** + **T5（Playwright 4 视口脚本）**，输出 4 视口截图与断言报告归档。
4. **回滚与兼容注意**：
   - 修改 `FocusModule.vue` 时保留 `store.profile.focusMinutes` 持久化读写逻辑与 `onDurationChange` 重置逻辑，不要破坏 `KeepAlive` 的 `onActivated`/`onDeactivated` 生命周期。
   - 修改 `frontend/admin/src/App.vue` 侧边栏为 `lg:flex` 时，务必同步将移动端顶栏从 `md:hidden` 改为 `lg:hidden`，避免 `768px–1023px` 出现“既无侧边栏又无顶栏”的导航真空。

---

## 执行回填记录（2026-12-25）

- **代码提交**：`3b514f9`（已推送至 `origin/main`，`6e52a52..3b514f9`，无强推）
- **差异核对与拟判断落地**：
  1. `frontend/admin/src/App.vue` 采用「44×44px 汉堡抽屉 + 保留 `<select>` 快速切页」双兼容方案，抽屉关闭时使用 `hidden lg:flex` 确保竖屏 `aside.isVisible() === false`。
  2. `frontend/src/style.css` 的 `.tablet-compact-header` 仅收紧外层 `padding`（`0.35rem`），不全局覆盖 `.tablet-compact-header button` 以免波及 `MathModule.vue` 的 Tab 高度；`StudyHub.vue` 单独设置 `py-2 min-h-[44px]`。
  3. T4.1 按真实代码位置补齐：`ParentDashboard.vue:220,223`（`印刷工坊`/`打印周报`）、`MathCalcPractice.vue:64`（`清空草稿`）、`EnglishModule.vue:329`（`换一组`），以及 `EnglishModule.vue:409` 微调为 `py-1.5`。
  4. T4.2 严格按清单治理 11 处管理后台按钮，未顺手改动清单外按钮。
  5. T5 巡检脚本按仓库惯例置于根目录 `scripts/verify_tablet_v2.mjs`，复用 `createAppServer()` 同时托管学生端与管理后台，并在 `package.json` 新增 `"test:tablet:v2"`。
- **验证命令与结果**：
  - `npm run test`：`test_unit.mjs` 通过，`node --test` **39/39 通过**（退出码 0）。
  - `npm run build:all`：学生端与管理后台双端构建通过（退出码 0）。
  - `npm run check:bundle`：通过（退出码 0）。
  - `npm run test:tablet`：V1 4 视口 **24/24 通过**（退出码 0）。
  - `npm run test:tablet:v2`：V2 4 视口 × 学生端/管理后台 **68/68 通过**，0 控制台错误、0 pageerror、0 横向溢出、0 `<44px` 触控按钮。
- **线上部署状态**：已完成（`python scripts/publish.py --skip-audio`，耗时 56s，生效地址 `https://xbkp.21weixiao.com/`）
  - 线上运行镜像：`sha256:e1c9beebe1bd8449f0e330422c32b1a07481dfe23c817c5f87d95503b4c44205`（与构建机一致；上一版回滚镜像 `sha256:9ef63eb7f19e45801991eb1c61a0e32f56282dea50c14c53888b2832286e91e2`）
  - 资源与同步：学生端 `assets/index-D0UTTYmp.js` / `assets/index-DzbK-6h-.css`（200），管理后台 `assets/index-C8EWpYfj.js` / `assets/index-CbCfSLRD.css`（200），音频 1827 个 MP3（抽检 16/16 为 200）
  - 接口与容器核验：容器 `xiaobu-backend` 状态 `Up 31 seconds (healthy)`；`/`（200）、`/admin/`（200）、`/manage-api/health`（200，`{"ok":true,"service":"xiaobu-admin","revision":4,...}`）、`/manage-api/sync/manifest`（200）、`/manage-api/curriculum`（200）、`/manage-api/packs`（200）
  - 日志附加发现（既有非本次改动问题）：`[warn] 写入 packs.json 失败： EACCES: permission denied, open '/app/backend/data/packs.json.tmp'`（宿主机挂载目录权限告警，未影响本次前端上线与接口 200）
