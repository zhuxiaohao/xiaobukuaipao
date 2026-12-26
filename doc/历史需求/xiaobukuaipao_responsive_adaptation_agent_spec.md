# 小步成长乐园（xiaobukuaipao）全端多屏幕响应式适配完整开发文档（Commit `4455565`）

> **文档定位**：可直接移交编程 Agent 独立执行的全端（学生端 61 个 `.vue` + 管理后台 13 个 `.vue`）多屏响应式改造与验收规范。
> **代码基准**：`zhuxiaohao/xiaobukuaipao` V2.0.0（commit `4455565`），本次仅输出开发文档，未修改仓库源码。
> **适配目标**：覆盖 7 大真实屏幕形态——超小屏手机（`320×568`）、主流竖屏手机（`375×667` / `390×844`）、大屏手机（`430×932`）、**横屏矮视口手机**（`844×390`）、竖屏平板（`768×1024`）、横屏平板（`1024×768` / `1180×820`）、桌面大屏（`1440×900` / `1920×1080`），以及 iOS/Android 刘海屏、灵动岛、底部 Home Indicator 与软键盘弹起场景。

## 1. 统一响应式设计规范与断点矩阵

### 1.1 断点定义（对齐 `frontend/src/style.css:3-6` Tailwind CSS v4）

| 断点代号 | 视口范围 | 典型设备 | 导航与容器形态 | 最小触控热区 |
| :--- | :--- | :--- | :--- | :--- |
| `base` | `< 420px` | iPhone SE (375px)、小屏安卓 (320~360px) | 底部固定导航（安全区适配），单列为主，顶栏精简 | `>= 40×40px` |
| `xs` | `420px ~ 639px` | iPhone Pro Max (430px)、大屏手机 | 底部固定导航，部分卡片 2 列，顶栏可显示打卡气泡 | `>= 44×44px` |
| `sm` | `640px ~ 767px` | 折叠屏展开内屏、小尺寸竖屏平板 | 底部导航，2~3 列网格，弹窗居中留白 | `>= 44×44px` |
| `md` | `768px ~ 1023px` | iPad 竖屏 (768×1024)、**横屏手机 (844×390)** | 左侧固定侧边栏（必须可纵向滚动防矮屏裁切），2 列主体 | `>= 44×44px` |
| `lg` / `xl` | `>= 1024px` | iPad 横屏 (1024×768+)、笔记本与桌面大屏 | 左侧宽侧边栏，主内容区 `max-w-5xl`（后台 `max-w-6xl`）居中，3~4 列网格 | `>= 40×40px` |
| `landscape-short` | `max-height: 500px` 且横屏 | 横屏手机、车载/小横屏 | 自动压缩头部/边距，允许侧边栏与弹窗内部滚动，避免按钮出屏 | `>= 36×36px` |

### 1.2 全站 6 条硬性布局红线（Agent 改造自检标准）

1. **零 `100vh` 裁切**：所有全屏容器与弹窗最大高度严禁使用 `h-screen` / `min-h-screen` / `max-h-[90vh]`，统一替换为动态视口单位 `h-dvh` / `min-h-dvh` / `max-h-[90dvh]`（Tailwind v4 原生支持），横向宽度用 `w-full` 替代 `w-screen`（防止 Windows 桌面滚动条引发横向溢出）。
2. **零横向溢出**：任意 7 个标准视口下，`document.documentElement.scrollWidth <= window.innerWidth` 恒成立。
3. **弹窗必可滚**：所有 `fixed inset-0` 弹窗卡片必须包含 `max-h-[90dvh] overflow-y-auto`（或 `flex flex-col max-h-[90dvh]` + 中间内容区 `overflow-y-auto`），外层叠加 `p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]`。
4. **Flex 子项防撑爆**：所有 `flex` 行内包含长文本、输入框或标题的子容器，必须加 `min-w-0`，并在手机端允许 `flex-wrap` 或改 `flex-col sm:flex-row`。
5. **Canvas 物理像素同步**：所有交互式 `<canvas>`（草稿纸、离线描红板）必须按实际渲染尺寸 × `window.devicePixelRatio` 同步内部分辨率，避免不同屏幕下画笔坐标偏移或笔迹拉伸变形。
6. **PWA 安全区闭环**：顶部固定/吸顶栏增加 `pt-[env(safe-area-inset-top)]`，底部固定栏/悬浮条增加 `env(safe-area-inset-bottom)`。

## 2. 逐页面、逐组件精细审计清单（学生端 + 管理后台）

### 2.1 全局基础设施与壳层（学生端）

| 文件路径与行号 | 级别 | 当前问题与触发屏幕 | 精确改造方案 |
| :--- | :--- | :--- | :--- |
| `frontend/index.html:5` | P1 | `maximum-scale=1.0, user-scalable=no` 禁止双指缩放，违反无障碍规范 | 改为 `width=device-width, initial-scale=1.0, viewport-fit=cover`，依靠 `style.css` 的 `touch-action: manipulation` 防止双击误放大 |
| `frontend/src/App.vue:15` | **P0** | `<div class="app-root h-screen w-screen overflow-hidden ...">` 用了 `100vh` 与 `100vw`，覆盖了 `style.css:12` 的 `100dvh`，导致 iOS Safari 地址栏展开时底部导航被顶出视口 | 改为 `class="app-root h-dvh w-full overflow-hidden flex flex-col bg-[#FAF6ED]"` |
| `frontend/src/App.vue:35` | **P0** | PWA 升级提示条 `fixed bottom-20 ... left-1/2 -translate-x-1/2` 无最大宽度与换行限制，在 320px~375px 手机上撑出屏幕左右边缘 | 增加 `w-[calc(100%-1.5rem)] max-w-md flex-wrap justify-between`，底部距离改为 `bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5` |
| `frontend/src/style.css:154-166` | P1 | 缺少顶部安全区工具类 `.safe-top-header` 与横屏矮屏适配规则；`body` 缺 `touch-action: manipulation` | 新增 `.safe-top-header { padding-top: calc(0.5rem + env(safe-area-inset-top, 0px)); }` 与 `@media (max-height: 500px) and (orientation: landscape)` 紧凑变量 |
| `frontend/src/components/AppHeader.vue:2-164` | **P0** | **320px~390px 手机顶栏严重溢出**：左侧 4 个 `shrink-0` 胶囊（头像昵称、年级、⭐、🔥）+ 右侧 4 个控件（主题、静音、👀倒计时、⚙️设置）总宽 > 420px，小屏直接挤爆或裁切右侧设置按钮；孩子切换浮层 `w-56` 无视口宽度兜底 | ① 顶栏加 `safe-top-header min-w-0`；② `< 420px`（非 `xs:`）将连续打卡 🔥 胶囊设为 `hidden xs:flex`，孩子昵称 `max-w-[3.2rem] xs:max-w-[4.5rem]`，星星与倒计时在 `< 420px` 下收紧为 `px-2 py-0.5 text-[11px]`，护眼主题与静音按钮在 `< 420px` 缩为 `w-7 h-7 text-xs`（或将主题切换收入右上角家长菜单/更多）；③ 下拉菜单加 `max-w-[calc(100vw-1rem)] max-h-[70dvh] overflow-y-auto` |
| `frontend/src/components/AppNav.vue:2-24` | **P0** | ① **横屏矮屏手机（844×390）触发 `md:` 左侧栏时，6 个导航项 + Logo 总高 > 450px 且无 `md:overflow-y-auto`，底部「成长」「宝库」被直接裁切不可点**；② 320px 手机上 6 个按钮各 53px 宽，错题红点写死 `right-4` 飘偏 | ① 给 `<nav>` 增加 `md:overflow-y-auto no-scrollbar` 并在横屏矮屏隐藏 Logo 副标题、收紧 `md:gap-1.5 lg:gap-3`；② 将错题红点移入图标包裹层 `<span class="relative inline-flex"><span class="text-xl xs:text-2xl leading-none">{{ t.icon }}</span><span v-if="..." class="absolute -top-0.5 -right-1.5 ..."></span></span>`，任何屏宽都精准贴合图标右上角 |

### 2.2 学生端入口页与全屏/通用弹窗（全部 10 个 Modal/全屏视图）

| 文件路径与行号 | 级别 | 当前问题与触发屏幕 | 精确改造方案 |
| :--- | :--- | :--- | :--- |
| `frontend/src/components/AuthView.vue:2-3` | P1 | `fixed inset-0 ... flex items-center justify-center` 在 320px/375px 手机弹起软键盘或矮屏时，居中对齐会挤压顶部内容难以滚到最上方 | 外层改 `min-h-dvh flex flex-col items-center justify-safe-center`（或去掉 `items-center` 仅依赖内层 `my-auto py-4`），内层卡片手机端 padding 改为 `p-4 xs:p-6 sm:p-8` |
| `frontend/src/components/OnboardingView.vue:2-3` | P1 | 同 `AuthView.vue`，小屏软键盘弹起时上下留白不足 | 同上改造，确保提交按钮在 568px 高度内可平滑滚达 |
| `frontend/src/components/AppModal.vue:4-7` | **P0** | 弹窗主体无 `max-h-[90dvh] overflow-y-auto`，长文案/多段落弹窗在 375px 竖屏或 390px 横屏上底部按钮被截断 | 外层 `p-3 sm:p-4`，内层卡片加 `max-h-[90dvh] overflow-y-auto p-5 sm:p-6` |
| `frontend/src/components/EyeLockModal.vue:4-6` | **P0** | 护眼硬锁屏弹窗无 `max-h-[92dvh] overflow-y-auto`，在横屏手机（高 390px）上家长解锁输入框与按钮被裁出屏幕导致**无法解锁** | 内层卡片加 `max-h-[92dvh] overflow-y-auto p-5 sm:p-6`，图标在矮屏缩为 `text-4xl sm:text-6xl` |
| `frontend/src/components/VaultModule.vue:192-195, 244-247` | **P0** | 费曼讲题弹窗（L195）与消灭错题怪兽弹窗（L247）均缺少 `max-h-[90dvh] overflow-y-auto`，长数学题干+4 个选项在 375×667 手机上溢出屏幕底部 | 两处弹窗卡片均加 `max-h-[90dvh] overflow-y-auto p-4 sm:p-6` |
| `frontend/src/components/EnglishVocabBank.vue:106-109` | **P0** | 单词测验弹窗（L109）缺 `max-h-[90dvh] overflow-y-auto`，4 选项在矮屏被截断 | 内层卡片加 `max-h-[90dvh] overflow-y-auto p-4 sm:p-6` |
| `frontend/src/components/pet/EvolutionCelebrationModal.vue:4-6` | P1 | 宠物进化庆典弹窗缺 `max-h-[90dvh] overflow-y-auto`，横屏手机无法点底部「太棒了」按钮 | 内层卡片加 `max-h-[90dvh] overflow-y-auto p-5 sm:p-6` |
| `frontend/src/components/pet/EvolutionGalleryModal.vue:7` | P1 | 使用旧 `max-h-[88vh]`，iOS Safari 下可能超出一屏 | 改为 `max-h-[88dvh]`，头部标题与关闭按钮加 `min-w-0` 防挤换行 |
| `frontend/src/components/DailyHub.vue:302-303` | P1 | 每日一练/错题变式练弹窗使用旧 `max-h-[90vh]` | 改为 `max-h-[90dvh] p-4 sm:p-6` |
| `frontend/src/components/PrintWorksheetModal.vue:3, 73, 127` | **P0** | ① L3 用 `max-h-[92vh]`；② L73 田字格写死 `grid-cols-6 sm:grid-cols-8` 且每格 `w-14 h-14`（56px），6 列需 `6×56 + 5×12 = 396px`，在 375px 手机上直接横向撑爆；③ L127 50 题口算答案 `grid-cols-5` 在 320px 手机极度拥挤 | ① L3 改 `max-h-[92dvh]`；② L73 改 `grid-cols-4 xs:grid-cols-5 sm:grid-cols-6 md:grid-cols-8 print:grid-cols-8 gap-2 sm:gap-3`，格子改为 `w-12 h-12 sm:w-14 sm:h-14`；③ L127 改 `grid-cols-2 xs:grid-cols-3 sm:grid-cols-5 md:grid-cols-10 print:grid-cols-10` |

### 2.3 学生端主业务页面与学科子模块（逐页确认）

| 页面 / 组件 | 精确行号 | 级别 | 现状与多屏问题 | 精确改造方案 |
| :--- | :--- | :--- | :--- | :--- |
| **DailyHub.vue**（乐园首页） | L4–124 | P2 | 整体栅格（`md:grid-cols-2`、`sm:grid-cols-2 lg:grid-cols-4`）良好，但 L124 进度条 `max-w-[180px]` 在 320px 下挤压右侧数值，顶部连签字号 `text-4xl` / `text-5xl` 略占高 | L9 改 `text-3xl sm:text-4xl`，L14 改 `text-4xl sm:text-5xl`；L124 进度条外层加 `min-w-0`，进度条改 `flex-1 min-w-[60px] max-w-[180px]` |
| **ChallengeModule.vue**（闯关冒险） | L64, L114, L251, L732–734 | P1 | ① L251 视觉图区无最大高度约束，横屏手机/竖屏小手机上大图会把下方 4 个选项推到首屏外；② L734 短选项固定 `grid-cols-2`，在 320px 手机上若选项含 8~10 字会挤成 3 行 | ① L251 图形容器加 `max-h-[34dvh] sm:max-h-[42dvh] flex items-center justify-center [&>svg]:max-h-full [&>svg]:w-auto`；② L734 改为 `grid grid-cols-1 xs:grid-cols-2 gap-2 sm:gap-2.5 mt-3 sm:mt-4` |
| **StudyHub.vue**（学科入口） | 全文件 (66L) | P2 | 检查 3 学科大卡在小屏与平板的卡片高度和内边距，确保 320px 下单列、640px+ 3 列对称 | 统一 `grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4` |
| **ExploreModule.vue**（探索百科） | L87, L133, L149 | P2 | L149 选项区 `grid-cols-2` 在 320px 下长文案偏挤；L87 图标 `w-16 h-16` 在 320px 占宽略大 | L87 改 `w-12 h-12 sm:w-16 sm:h-16 text-3xl sm:text-4xl`；L149 改 `grid-cols-1 xs:grid-cols-2 gap-2.5` |
| **GrowthCenter.vue** + `PetStatusCard.vue` | L37, L91 | P1 | L37 统计三列 `grid-cols-3` 在 320px 下每格仅 ~90px，数字+长标签易折行；L91 徽章墙 `grid-cols-3` 在 320px 较挤；宠物卡操作按钮行在小屏易挤成窄条 | L37 保持 `grid-cols-3` 但字号改为 `text-lg sm:text-2xl`、内边距 `p-2 sm:p-3`；L91 改 `grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-6`；`PetStatusCard.vue` 顶部宠物信息与按钮行加 `flex-wrap` |
| **FocusModule.vue**（专注番茄钟） | L9 | P2 | L9 倒计时 `text-6xl sm:text-7xl`（60px）在 320px 宽手机上 `25:00` 接近容器极限 | 改为 `text-5xl xs:text-6xl sm:text-7xl`，时长选择按钮行加 `flex-wrap justify-center` |
| **VaultModule.vue**（宝库/错题/商城） | L3–26, L89 | P1 | L3–26 顶部 4 个 Tab 均设 `min-w-[74px]`，4×74+24=320px 刚好触边；错题卡按钮在 320px 易挤压 | Tab 改为 `min-w-[68px] xs:min-w-[78px] px-2`；错题操作按钮组加 `flex-wrap justify-end gap-1.5` |
| **ParentDashboard.vue**（家长后台） | L36, L85–145 | **P1** | L36 近 7 天学习柱状图 `grid-cols-7 gap-1.5` 在 320px 手机上每列仅 ~34px，底部日期/星期与上方数值易重叠；头部工具按钮与导出/重置按钮在 375px 手机易挤 | L36 改 `gap-1 sm:gap-2`，文字改为 `text-[10px] sm:text-xs`，外层加 `overflow-x-auto`；所有卡片顶部操作区加 `flex-wrap gap-2` |
| **MathPaperModule.vue**（交互试卷） | L31, L178, L219–285 | **P0** | ① **平板横屏（1024×768）一屏体验优化**：当前题目+SVG+槽位+大键盘全竖排，在 768px 高度平板上需要频繁上下滚动才能看到题图与键盘；② 320px 手机下答题槽位 `min-w-[60px] h-14` 多槽位时易折行混乱；③ 题号条按钮 `min-w-[44px] h-11` 可优化小屏密度 | ① 在 `lg:`（`>= 1024px`）且当前题为 `slots` 交互且存在 `visual` 时，采用 **左右分栏布局**（`lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start`：左 7 列展示题干+SVG 图形，右 5 列展示答案槽位+`MathKeypad`），实现平板横屏**零滚动一屏做题**！② 手机端图形区加 `max-h-[34dvh] sm:max-h-none flex justify-center [&>svg]:max-h-full [&>svg]:w-auto`；③ 槽位在 `< 420px` 缩为 `min-w-[48px] xs:min-w-[60px] h-12 xs:h-14 text-xl xs:text-2xl` |
| **MathKeypad.vue**（数学软键盘） | L80 | P1 | 5 列数字键 `grid-cols-5 gap-2` 在 320px 手机上内边距叠加后按钮较窄，高度 `h-14`（56px）在矮屏占去半屏 | 改为 `gap-1.5 sm:gap-2`，按键高度改为 `h-11 xs:h-12 sm:h-14 text-lg sm:text-xl`，外层 `p-2 sm:p-3` |
| **MatchPairsBoard.vue**（连线题板） | L4, L10, L24, L36 | **P0** | L4 `gap-12`（48px）在 320px 手机上让左右两列卡片各仅剩 ~108px，`text-2xl` 算式必然溢出；且 L36 中间 SVG 连线写死 `x1="44" x2="56"`，改 gap 后连线会悬空或刺穿卡片 | ① L4 改为 `gap-6 xs:gap-8 sm:gap-12`；② 卡片高度与字号改 `h-16 sm:h-20 text-base xs:text-xl sm:text-2xl px-1.5 sm:px-2`；③ 动态计算卡片真实中心/边缘坐标或用 `calc` 对应 `x1`/`x2`（`gap-6` 时 `x1=46, x2=54`），确保所有屏幕下连线精准贴合卡片内边缘 |
| **MathCalcPractice.vue**（口算+草稿纸） | L66–74 | **P0** | `<canvas width="480" height="180" class="w-full h-40">` 固定逻辑分辨率 480×180，但在 320px 手机（显示宽 270px）与 1024px 平板（显示宽 760px）上 CSS 宽高比与 480:180 严重不一致，导致手写笔迹被横向拉扁或触控坐标漂移 | 在 `useCanvasScratchpad.js` 或组件 `onMounted` 中引入 `ResizeObserver`：当容器尺寸变化时同步 `canvas.width = Math.round(rect.width * dpr)`、`canvas.height = Math.round(rect.height * dpr)` 并 `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`（保留原画布内容或安全重绘） |
| **MathInteractive.vue**（算理互动） | L96, L235, L483 | P1 | 5 列数字键（L96/L235）与 3 列天平（L483）在 320px 手机按钮间距和文字略挤 | L96/L235 改 `gap-1 sm:gap-1.5`，按钮字号 `text-sm sm:text-base`；L483 改 `grid-cols-3 gap-1.5 sm:gap-3` |
| **MathClockLab.vue / MathMarketGame.vue / MathSprintGame.vue / MathSandbox.vue / MathBrainModule.vue** | 各组件主网格 | P2 | `MathClockLab.vue:20` 钟表 `w-56 h-56` 在 320px 手机正常，但在 390px 横屏略高；`MathSprintGame.vue:32` `text-4xl` 长算式在 320px 易折行；`MathSandbox.vue` `AreaGridSVG` 8×5 格宽 `8×36=288px` 在 320px 容器内略贴边 | `MathClockLab` 钟表改 `w-44 h-44 xs:w-52 xs:h-52 sm:w-64 sm:h-64`；`MathSprintGame:32` 改 `text-3xl xs:text-4xl sm:text-5xl`；`MathSandbox` 内 `AreaGridSVG` 外层加 `max-w-full overflow-x-auto` 并给 SVG 加 `w-full max-w-[320px] h-auto` |
| **ChineseHanziWriter.vue**（田字格描红） | L5, L13–16, L77, L220 | **P0** | ① L5 田字格写死 `w-[240px] h-[240px]`、L220 JS 写死 `HanziWriter.create(..., { width: 232, height: 232 })`，在 320px 手机上卡片 padding 叠加后极窄，在 iPad 上又偏小；② 离线 Canvas 兜底 `width="232" height="232"` 同样写死；③ L77 生字选字表固定 `grid-cols-4` | ① 计算响应式尺寸 `boxSize = computed(() => Math.min(260, Math.max(196, containerWidth - 32)))`（使用 `ResizeObserver` 监听外层卡片宽度，重建或缩放 `HanziWriter` 与兜底 Canvas）；② L77 改 `grid-cols-4 xs:grid-cols-5 sm:grid-cols-6 md:grid-cols-4 lg:grid-cols-5 gap-2` |
| **ChineseDictation.vue**（听写） | L76 | P1 | L76 `grid-cols-4` 在 320px 手机偏窄、在桌面端每格过宽 | 改为 `grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-4 lg:grid-cols-5 gap-2` |
| **PinyinLab.vue**（拼音工坊） | L103, L128–138 | **P1** | L128–138 声母(`56px`) + `+` + 韵母(`64px`) + `=` + 音节(`88px`) 单行总宽 > 300px，320px 手机容易横向挤压；L103 `grid-cols-4` 按钮文字在 320px 略挤 | 拼读公式容器加 `flex-wrap justify-center gap-1.5 sm:gap-2.5`，三块改为 `min-w-[48px] xs:min-w-[56px] h-12 xs:h-16`、`min-w-[56px] xs:min-w-[64px]`、`min-w-[76px] xs:min-w-[88px]`；L103 改 `grid-cols-2 xs:grid-cols-4 gap-2` |
| **ChineseModule.vue / ChineseFunModule.vue / ChinesePoemVault.vue / ChinesePinyinQuiz.vue** | 各子 Tab 与选项网格 | P2 | `ChineseFunModule.vue:55`、`ChinesePinyinQuiz.vue:36` 的 `grid-cols-2` 在 320px 下长选项易挤成多行 | 长选项统一改 `grid-cols-1 xs:grid-cols-2 gap-2.5`；`ChinesePoemVault` 古诗大字正文改 `text-lg xs:text-xl sm:text-2xl leading-loose` |
| **EnglishModule.vue / PhonicsLab.vue / EnglishDialogModule.vue / EnglishVocabBank.vue** | `EnglishModule.vue:3-40`、`PhonicsLab.vue:89-97` | P1 | ① `EnglishModule.vue:3-40` 6 个子 Tab 合计最小宽 > 600px，手机端虽有 `overflow-x-auto` 但 `no-scrollbar` 隐藏了滚动条导致用户不知道右侧还有「情景对话」「词汇表」；② `PhonicsLab.vue:89-97` 拼读卡片在 320px 易挤 | ① 所有横向滚动 Tab 栏（含 `EnglishModule`、`MathPaperModule`、`ChallengeModule`、`ExploreModule`）外层增加右侧渐变遮罩提示（或 `scroll-snap-x` + 紧凑 `min-w-[76px] sm:min-w-[92px]`）；② `PhonicsLab.vue:89-97` 外层加 `flex-wrap justify-center`，宽度改 `min-w-[60px] xs:min-w-[72px]` 与 `min-w-[88px] xs:min-w-[104px]` |

### 2.4 管理后台全部页面与弹窗（`frontend/admin/` 13 个文件）

| 文件路径与行号 | 级别 | 现状与多屏问题 | 精确改造方案 |
| :--- | :--- | :--- | :--- |
| `frontend/admin/index.html:5` | P1 | 缺少 `viewport-fit=cover` | 改为 `width=device-width, initial-scale=1.0, viewport-fit=cover` |
| `frontend/admin/src/App.vue:3,12,15,108,164` | **P0** | ① L3/L12/L164 使用 `h-screen w-screen` / `min-h-screen`；② L15 桌面侧边栏 `w-64` 在 768px 竖屏平板占去 1/3 宽，压缩右侧编辑器；③ L108 移动端顶栏缺顶部安全区，且未显示版本/默认密码风险提示；④ Toast（L151）在 320px 手机 `right-4 max-w-xs` 可能贴边 | ① 全部改为 `h-dvh w-full` / `min-h-dvh`；② 侧边栏改 `md:w-56 lg:w-64`；③ 移动端顶栏加 `pt-[calc(0.625rem+env(safe-area-inset-top))]`；④ Toast 改 `left-3 right-3 sm:left-auto sm:right-4 sm:max-w-xs` |
| `frontend/admin/src/components/LoginView.vue:2` | P1 | 使用 `min-h-screen` | 改为 `min-h-dvh py-6 sm:py-10` |
| `frontend/admin/src/components/ChinesePanel.vue:39,59` | **P0** | 单元标题框 `min-w-[200px]`（L39）与课文标题框 `min-w-[160px]`（L59）和同行 `whitespace-nowrap` 字数统计、操作按钮并排，**在 320px~375px 手机上直接横向溢出** | 父级工具条加 `flex-wrap gap-2`，输入框改为 `w-full sm:w-auto sm:flex-1 sm:min-w-[180px] min-w-0` |
| `frontend/admin/src/components/EnglishPanel.vue:34` | **P0** | 单元标题框 `min-w-[200px]` 与同行 `whitespace-nowrap` 词数统计/按钮并排，320px~375px 手机横向溢出（注：单词列表 L55 已做了 `grid-cols-1 sm:grid-cols-[...]` 响应式，很棒，仅需修头部） | 头部父容器加 `flex-wrap gap-2`，输入框改 `w-full sm:w-auto sm:flex-1 sm:min-w-[180px] min-w-0` |
| `frontend/admin/src/components/AudioPanel.vue:41,67,187` | P1 | ① L67 状态统计 `grid-cols-2` 在 320px 下数值卡片较紧；② 顶部状态徽章（L41 `whitespace-nowrap`）与标题同行在小屏易挤压；③ 音频列表单项按钮在 375px 易挤 | 标题行加 `flex-wrap gap-2`；L67 改 `grid-cols-1 xs:grid-cols-2 gap-2.5 sm:gap-3`；音频条目外层加 `flex-wrap gap-2`，L187 改 `flex-1 min-w-0 truncate` |
| `frontend/admin/src/components/OverviewPanel.vue:50,85,108` | P1 | L50 统计卡 `grid-cols-2 lg:grid-cols-4` 在 320px 下略紧；L85 学期卡片 `md:grid-cols-3` 在 768px 竖屏平板减去 224px 侧边栏后仅剩 544px，3 列每张仅 165px，导致 L108 内部 3 列数字挤爆！ | L85 改为 `grid-cols-1 sm:grid-cols-2 xl:grid-cols-3`（在 768px~1279px 保持 2 列，宽屏再 3 列！）；L50 改为 `grid-cols-1 xs:grid-cols-2 lg:grid-cols-4` |
| `frontend/admin/src/components/TermEditor.vue` / `PoemPanel.vue` / `PhonicsPanel.vue` / `PipelinePanel.vue` / `DataPanel.vue` | 各顶部操作栏 | P1 | `TermEditor` 顶部保存/放弃/Tab 栏、`DataPanel` L53/L84/L147 卡片头与快照/日志操作行、`PipelinePanel` L20 `sm:grid-cols-3` 在 640px 较窄 | 所有卡片头部 `flex items-center justify-between` 统一补 `flex-wrap gap-2`；`PipelinePanel:20` 改 `grid-cols-1 md:grid-cols-3`；`PoemPanel:13` 改 `grid-cols-1 lg:grid-cols-2`（768px 平板扣除侧边栏后单列更易编辑多行诗文） |
| `frontend/admin/src/components/BatchImportModal.vue:3` & `ConfirmDialog.vue:3` | P1 | `BatchImportModal` 用 `max-h-[85vh]`；`ConfirmDialog` 缺 `max-h-[90dvh] overflow-y-auto` | 分别改为 `max-h-[88dvh]` 与 `max-h-[90dvh] overflow-y-auto` |

## 3. 分阶段开发任务清单（T1–T8，按执行顺序）

> 每个任务独立可完成、独立可验证。编程 Agent 须严格按 T1 → T8 顺序推进，并在 T8 运行 Playwright 7 视口自动化零溢出验证。

### 任务 T1：全局视口、安全区与动态视口高度（`dvh`）基础改造

- **目标**：消除全站 `100vh`/`100vw` 引起的 iOS/Android 地址栏裁切与横向滚动条溢出，补齐安全区与横屏矮屏基础 CSS。
- **涉及文件**：
  - `frontend/index.html`
  - `frontend/admin/index.html`
  - `frontend/src/style.css`
  - `frontend/src/App.vue`
  - `frontend/admin/src/App.vue`
  - `frontend/admin/src/components/LoginView.vue`
- **实现步骤**：
  1. 更新两个 `index.html` 的 `<meta name="viewport">`，均启用 `viewport-fit=cover` 且移除学生端 `maximum-scale=1.0, user-scalable=no`。
  2. 在 `frontend/src/style.css` 的 `body` 增加 `touch-action: manipulation`，新增 `.safe-top-header` 与 `@media (max-height: 500px) and (orientation: landscape)` 紧凑规则。
  3. 将 `frontend/src/App.vue:15` 与 `frontend/admin/src/App.vue:3,12,164`、`LoginView.vue:2` 中的 `h-screen w-screen` / `min-h-screen` 替换为 `h-dvh w-full` / `min-h-dvh`。
  4. 修复 `frontend/src/App.vue:35` PWA 更新条宽度与底部安全区定位。
- **验收标准**：`npm run build:all` 通过；全仓库 `grep -rn "h-screen\|w-screen" frontend/src/ frontend/admin/src/` 返回空。
- **验证命令**：
  ```bash
  grep -rn "h-screen\|w-screen" frontend/src/ frontend/admin/src/ || echo "CLEAN"
  npm run build:all
  ```
- **前置依赖**：无。

### 任务 T2：学生端顶栏 `AppHeader.vue` 与侧边/底部导航 `AppNav.vue` 多屏重构

- **目标**：彻底解决 320px~390px 手机顶栏横向挤压、320px 底部导航红点飘偏、以及 844×390 横屏矮屏手机左侧导航被裁切的问题。
- **涉及文件**：
  - `frontend/src/components/AppHeader.vue`
  - `frontend/src/components/AppNav.vue`
- **实现步骤**：
  1. 改造 `AppHeader.vue`：
     - `<header>` 添加 `safe-top-header min-w-0`，左右两组容器均加 `min-w-0`。
     - `< 420px` 隐藏连续打卡胶囊（`hidden xs:flex`），收紧头像/年级/星星/倒计时内边距与字号，确保 320px 屏宽下最右侧 `⚙️` 设置按钮完全可见且无横向滚动。
     - 孩子切换下拉浮层加 `max-w-[calc(100vw-1rem)] max-h-[70dvh] overflow-y-auto`。
  2. 改造 `AppNav.vue`：
     - 添加 `md:overflow-y-auto no-scrollbar`，并在横屏矮屏时压缩纵向间距，确保 844×390 横屏下 6 个导航按钮全部可滚达点击。
     - 将错题红点改为相对于图标 `span` 绝对定位（`-top-0.5 -right-1.5`），兼容 320px 至 1920px 任意宽度。
- **验收标准**：在 320×568、375×667、844×390、768×1024 四个视口下，顶栏与导航栏零溢出、无按钮被裁切、红点紧贴宝库图标右上角。
- **验证命令**：
  ```bash
  npm run build
  ```
- **前置依赖**：T1。

### 任务 T3：全站 12 个弹窗与入口页统一 `dvh` 滚动与安全区加固

- **目标**：确保所有模态框（特别是护眼硬锁屏、错题打怪兽、印刷工坊、管理后台弹窗）在 320px 小手机、软键盘弹起、390px 横屏下均可顺畅滚动点击到底部确认/解锁按钮。
- **涉及文件**：
  - `frontend/src/components/AppModal.vue`
  - `frontend/src/components/EyeLockModal.vue`
  - `frontend/src/components/VaultModule.vue`（L192, L244）
  - `frontend/src/components/EnglishVocabBank.vue`（L106）
  - `frontend/src/components/pet/EvolutionCelebrationModal.vue`
  - `frontend/src/components/pet/EvolutionGalleryModal.vue`
  - `frontend/src/components/DailyHub.vue`（L302）
  - `frontend/src/components/PrintWorksheetModal.vue`（L2, L73, L127）
  - `frontend/src/components/AuthView.vue`
  - `frontend/src/components/OnboardingView.vue`
  - `frontend/admin/src/components/BatchImportModal.vue`
  - `frontend/admin/src/components/ConfirmDialog.vue`
- **实现步骤**：
  1. 按第 2.2 节与第 2.4 节逐文件为弹窗主体补齐 `max-h-[90dvh] overflow-y-auto`（替换旧 `vh`），外层叠加底部安全区留白。
  2. 修复 `PrintWorksheetModal.vue:73` 田字格预览（`grid-cols-4 xs:grid-cols-5 sm:grid-cols-6 md:grid-cols-8 print:grid-cols-8`）与 L127 答案列（`grid-cols-2 xs:grid-cols-3 sm:grid-cols-5 md:grid-cols-10 print:grid-cols-10`），保证手机预览不横向溢出且 A4 打印排版不变。
  3. 调整 `AuthView.vue` 与 `OnboardingView.vue` 的居中方式为 `my-auto` 驱动，避免矮屏顶部被裁。
- **验收标准**：在 320×568 与 844×390 下打开所有弹窗，底部主按钮均在滚动后完全可点，印刷工坊在 375px 下零横向滚动。
- **验证命令**：
  ```bash
  npm run build:all
  ```
- **前置依赖**：T1。

### 任务 T4：数学核心交互页（试卷、连线板、键盘、草稿纸、算理/沙盒）多屏精调

- **目标**：实现平板横屏交互试卷一屏左右分栏做题、修复 320px 连线题溢出与连线漂移、修复手写草稿纸 Canvas 跨屏坐标偏移。
- **涉及文件**：
  - `frontend/src/components/MathPaperModule.vue`
  - `frontend/src/components/math-paper/MathKeypad.vue`
  - `frontend/src/components/math-paper/MatchPairsBoard.vue`
  - `frontend/src/components/math/MathCalcPractice.vue`
  - `frontend/src/composables/useCanvasScratchpad.js`
  - `frontend/src/components/MathInteractive.vue`
  - `frontend/src/components/math/MathClockLab.vue`
  - `frontend/src/components/math/MathSprintGame.vue`
  - `frontend/src/components/math/MathSandbox.vue`
- **实现步骤**：
  1. `MathPaperModule.vue`：答题区在 `lg:` 且 `currentQ.visual && currentQ.interaction.kind === 'slots'` 时启用 `lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start` 左右分栏（左 7 列题干+SVG，右 5 列填空槽位+`MathKeypad`）；手机端视觉容器限高 `max-h-[34dvh] sm:max-h-none`；槽位按钮按 `xs:` 阶梯缩放。
  2. `MathKeypad.vue`：收紧 `< 420px` 间距（`gap-1.5 sm:gap-2`）与按键高度（`h-11 xs:h-12 sm:h-14`）。
  3. `MatchPairsBoard.vue`：改 `gap-6 xs:gap-8 sm:gap-12`，卡片改为 `h-16 sm:h-20 text-base xs:text-xl sm:text-2xl`，并用 `ResizeObserver` 或基于容器实际宽度的百分比计算 SVG 连线 `x1`/`x2`，确保任意屏幕下连线精准贴合左右卡片内边缘。
  4. `MathCalcPractice.vue` + `useCanvasScratchpad.js`：通过 `ResizeObserver` 按 `rect.width * dpr` 与 `rect.height * dpr` 同步 `<canvas>` 物理分辨率，消除跨屏画笔偏移。
  5. 同步按第 2.3 节微调 `MathInteractive.vue`、`MathClockLab.vue`、`MathSprintGame.vue`、`MathSandbox.vue`。
- **验收标准**：320px 手机连线题无溢出且连线精准；1024×768 平板做带图填空试卷时题图与键盘同屏可见；草稿纸在 375px 与 1024px 下落笔与笔迹 1:1 对齐。
- **验证命令**：
  ```bash
  npm run build && npm run test:math
  ```
- **前置依赖**：T1、T2。

### 任务 T5：语文与英语模块（描红板、听写、拼音/自然拼读、词库）多屏精调

- **目标**：消除 `ChineseHanziWriter.vue` 固定 240px 尺寸限制，修复 320px 下拼音/自然拼读公式溢出，并优化横向滚动 Tab 栏可发现性。
- **涉及文件**：
  - `frontend/src/components/chinese/ChineseHanziWriter.vue`
  - `frontend/src/components/chinese/ChineseDictation.vue`
  - `frontend/src/components/PinyinLab.vue`
  - `frontend/src/components/ChineseFunModule.vue`
  - `frontend/src/components/chinese/ChinesePinyinQuiz.vue`
  - `frontend/src/components/chinese/ChinesePoemVault.vue`
  - `frontend/src/components/EnglishModule.vue`
  - `frontend/src/components/PhonicsLab.vue`
- **实现步骤**：
  1. `ChineseHanziWriter.vue`：用 `ResizeObserver` 计算田字格边长 `clamp(196px, 容器宽 - 32px, 260px)`，同步传入 `HanziWriter.create` 的 `width/height` 与离线兜底 Canvas；生字网格改为 `grid-cols-4 xs:grid-cols-5 sm:grid-cols-6 md:grid-cols-4 lg:grid-cols-5`。
  2. `ChineseDictation.vue:76` 改为 `grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-4 lg:grid-cols-5`。
  3. `PinyinLab.vue:103,128-138` 与 `PhonicsLab.vue:89-97`：公式区加 `flex-wrap justify-center` 与阶梯 `min-w`，声调网格改 `grid-cols-2 xs:grid-cols-4`。
  4. `EnglishModule.vue:3-40`：子 Tab 栏加 `snap-x snap-mandatory` 与紧凑 `min-w-[76px] sm:min-w-[92px]`，外层加右侧淡出渐变提示可横向滑动。
  5. `ChineseFunModule.vue:55`、`ChinesePinyinQuiz.vue:36` 选项网格改 `grid-cols-1 xs:grid-cols-2`。
- **验收标准**：320px 手机下描红田字格完整居中不贴边、拼音/拼读公式不撑破容器；iPad 下描红板自动放大至 260px 提升手写体验。
- **验证命令**：
  ```bash
  npm run build
  ```
- **前置依赖**：T1、T2。

### 任务 T6：学生端其余主页面（乐园、闯关、探索、成长、专注、宝库、家长后台）细节适配

- **目标**：补齐 `DailyHub`、`ChallengeModule`、`StudyHub`、`ExploreModule`、`GrowthCenter`、`PetStatusCard`、`FocusModule`、`VaultModule`、`ParentDashboard` 在 320px~1920px 下的全部细节短板。
- **涉及文件**：
  - `frontend/src/components/DailyHub.vue`
  - `frontend/src/components/ChallengeModule.vue`
  - `frontend/src/components/StudyHub.vue`
  - `frontend/src/components/ExploreModule.vue`
  - `frontend/src/components/GrowthCenter.vue`
  - `frontend/src/components/pet/PetStatusCard.vue`
  - `frontend/src/components/FocusModule.vue`
  - `frontend/src/components/VaultModule.vue`
  - `frontend/src/components/ParentDashboard.vue`
- **实现步骤**：
  1. 严格按第 2.3 节逐文件修改 `ChallengeModule.vue`（视觉区限高与选项 `grid-cols-1 xs:grid-cols-2`）、`ParentDashboard.vue`（L36 近 7 天柱状图小屏紧凑字号与操作栏 `flex-wrap`）、`GrowthCenter.vue`（徽章墙阶梯列数）、`FocusModule.vue`（`text-5xl xs:text-6xl sm:text-7xl`）及 `VaultModule.vue` / `DailyHub.vue` / `ExploreModule.vue` / `StudyHub.vue`。
- **验收标准**：6 大主 Tab + 家长后台在 320px 手机与 768px/1024px 平板下无任何文字重叠、无横向溢出、卡片视觉均衡。
- **验证命令**：
  ```bash
  npm run build
  ```
- **前置依赖**：T2、T3。

### 任务 T7：管理后台（`frontend/admin/`）全量多屏适配

- **目标**：让家长/管理员在手机（375px）、竖屏平板（768px）和桌面（1440px）上均能顺畅浏览总览、编辑语数英题库、触发流水线与管理音频。
- **涉及文件**：
  - `frontend/admin/src/App.vue`
  - `frontend/admin/src/components/OverviewPanel.vue`
  - `frontend/admin/src/components/ChinesePanel.vue`
  - `frontend/admin/src/components/EnglishPanel.vue`
  - `frontend/admin/src/components/PoemPanel.vue`
  - `frontend/admin/src/components/PhonicsPanel.vue`
  - `frontend/admin/src/components/TermEditor.vue`
  - `frontend/admin/src/components/AudioPanel.vue`
  - `frontend/admin/src/components/PipelinePanel.vue`
  - `frontend/admin/src/components/DataPanel.vue`
- **实现步骤**：
  1. `admin/src/App.vue`：侧边栏改为 `md:w-56 lg:w-64`，移动端顶栏增加 `pt-[calc(0.625rem+env(safe-area-inset-top))]`，Toast 适配窄屏宽度。
  2. `ChinesePanel.vue:39,59` & `EnglishPanel.vue:34`：将 `min-w-[200px]` / `min-w-[160px]` 改为 `w-full sm:w-auto sm:flex-1 sm:min-w-[180px] min-w-0`，父容器加 `flex-wrap gap-2`。
  3. `OverviewPanel.vue:50,85`：统计卡改为 `grid-cols-1 xs:grid-cols-2 lg:grid-cols-4`，学期卡改为 `grid-cols-1 sm:grid-cols-2 xl:grid-cols-3`（修复 768px 竖屏平板 3 列挤爆）。
  4. `AudioPanel.vue`、`PipelinePanel.vue`、`DataPanel.vue`、`TermEditor.vue`、`PoemPanel.vue`、`PhonicsPanel.vue`：按第 2.4 节统一补齐头部 `flex-wrap gap-2` 与中等屏网格降级。
- **验收标准**：`npm run build:admin` 成功；管理后台全部 7 个视图在 375px 手机与 768px 平板下零横向溢出。
- **验证命令**：
  ```bash
  npm run build:admin
  ```
- **前置依赖**：T1、T3。

### 任务 T8：编写 Playwright 7 视口全自动响应式回归测试

- **目标**：利用仓库已安装的 `playwright-core`（`package.json` `devDependencies`），建立多视口自动化验收脚本，对学生端与管理后台所有核心页面做零横向溢出与关键按钮可见性断言。
- **涉及文件**：
  - `[新建] scripts/test_responsive.mjs`
  - `[修改] package.json`（新增 `"test:responsive": "node scripts/test_responsive.mjs"`）
- **实现步骤**：
  1. 在 `scripts/test_responsive.mjs` 定义 7 个标准视口：
     - `{ name: 'mobile-xs', width: 320, height: 568 }`
     - `{ name: 'mobile-se', width: 375, height: 667 }`
     - `{ name: 'mobile-pro', width: 430, height: 932 }`
     - `{ name: 'mobile-landscape', width: 844, height: 390 }`
     - `{ name: 'tablet-portrait', width: 768, height: 1024 }`
     - `{ name: 'tablet-landscape', width: 1024, height: 768 }`
     - `{ name: 'desktop', width: 1440, height: 900 }`
  2. 脚本启动本地 preview 或连接 `BASE_URL`（默认 `http://127.0.0.1:4173`），依次在每个视口下遍历学生端全部主 Tab（`today`, `challenge`, `study`, `math`→交互试卷/口算/算理, `chinese`→描红/听写/拼音, `english`, `explore`, `growth`, `vault`, `parent`）及 `EyeLockModal`、`PrintWorksheetModal`。
  3. 对每个视口×页面执行 3 条核心断言：
     - `document.documentElement.scrollWidth <= window.innerWidth + 1`（零横向溢出）；
     - 顶栏 `header` 最右侧按钮 `getBoundingClientRect().right <= window.innerWidth`；
     - 导航栏 `nav` 所有可见按钮均位于视口内或可滚动到达，无 `opacity: 0` 以外的意外裁切。
  4. 失败时自动保存截图至 `tmp/responsive-failures/<viewport>-<page>.png` 方便定位。
- **验收标准**：7 视口 × 全部核心页面 100% 通过，零横向溢出与裁切告警；全套 `npm test && npm run build:all` 通过。
- **验证命令**：
  ```bash
  npm run build:all
  npm run test:responsive
  npm test
  ```
- **前置依赖**：T1–T7。

## 4. 风险与回滚方案

- **布局回归风险**：`MathPaperModule.vue` 的 `lg:` 左右分栏与 `MatchPairsBoard.vue` 的连线坐标调整可能影响特定题型（如超长应用题或 4 对连线题）的视觉对齐。须在 T4 完成后重点抽检 `g1_s1` 连线题、`g4_s2` 几何题、`g6_s2` 折线图题。
- **Canvas 清空风险**：`MathCalcPractice.vue` 与 `ChineseHanziWriter.vue` 引入 `ResizeObserver` 时，需对仅高度微小抖动（如移动端滚动隐藏地址栏触发的 `resize`）做宽度防抖判断（`if (Math.abs(newW - oldW) < 4) return`），避免孩子写到一半屏幕轻微抖动把笔迹清空！
- **回滚方案**：T1–T7 均为纯视图模板与样式调整，不改变任何数据结构、API 或业务逻辑；每个任务独立 commit，任意页面出现异常均可单独 `git revert`。

## 5. 需要你确认的问题

1. **小屏手机（`< 420px`）顶栏 `AppHeader.vue` 精简取舍**：为了保证 320px~375px 手机顶栏绝不挤爆，本文档方案是“在 `< 420px` 时隐藏连续打卡 🔥 徽章（乐园首页已有大号连签卡），保留头像、年级、星星、主题、静音、护眼倒计时、家长设置”。是否同意？或者更希望把「主题/静音」也收进二级菜单以换取更宽松的顶栏间距？
2. **平板横屏（`>= 1024px`）交互试卷左右分栏**：文档 T4 规划在平板横屏做带图填空题时自动切为「左图右键盘」一屏做题，是否符合你家孩子在平板上的握持与书写习惯？（默认：启用左图右键盘分栏，无图题保持居中单列。）
