# 小步成长乐园 V2.8 错题配图紧急修复、零白屏/后台无障碍收口与平板核心体验升级 Agent 开发文档

> **审计基准**：`zhuxiaohao/xiaobukuaipao` @ `commit eb2ef1e80e7533d2a8695a7f1a1ab9467094f55a`
>
> **前序验证**：V2.7 的 5 项深层学年联动与周报海报导出（`weeklyPoster.js`）已全部落地，`qa` 紧凑按钮保持 `0 处`。
>
> **本轮目标**：优先紧急修复 **T0（错题怪兽弹窗缺失题目配图导致盲猜 Bug）**，同步完成全站最后 3 处技术债收口（**T1–T3**），再落地 **4 项高差异化平板学习核心功能**（**T4–T7**）。

## 一、审计发现与 V2.8 开发排期总览

| 优先级 | 任务编号 | 类别 | 具体定位 / 核心交付 | 
| ----- | ----- | ----- | ----- | 
| **P0 紧急** | **T0** | 线上体验 Bug · 错题配图丢失 | `VaultModule.vue:396` 战斗弹窗仅显示纯文本 `fighting.prompt`，看图题（如数积木 `IsometricCubesSVG`、钟表、分数、几何）完全无图导致孩子盲猜。补齐写入端持久化 `visual` / `audioKey`、弹窗复用 `SceneVisuals` 渲染、以及历史无图旧错题降级自查解析兜底。 | 
| **P0** | **T1** | 技术收口 · 零白屏最后一公里 | 清理全站最后 **9 处裸 `defineAsyncComponent`**（`EnglishModule.vue:165-167`、`MathPaperModule.vue:72`、`ParentDashboard.vue:57-60`、`VaultModule.vue:457`），统一替换为 `defineResilientAsyncTab` 并写入 QA 静态门禁。 | 
| **P1** | **T2** | 技术收口 · 管理后台 A11y | 管理后台 **6 处弹窗**（`App.vue`、`BatchImportModal.vue`、`ConfirmDialog.vue`、`ExploreImportModal.vue`、`ExplorePanel.vue`、`PaperImportModal.vue`）全部缺少 `role="dialog"` 与 `Escape` 关闭，统一补齐。 | 
| **P1** | **T3** | 架构收口 · 单体拆分 | `PrintWorksheetModal.vue`（844 行 / 41.7 KB）已成为当前唯一超过 40 KB 的 Vue 组件，按纸型模板拆分为 `components/print/` 子模块，主弹窗瘦身至 < 280 行。 | 
| **P1** | **T4** | 核心闭环 · 听写自动节拍器 | 为 `ChineseDictation.vue` 与英语单词模块新增「✍️ 纸笔自动听写节拍器」（4s/6s/10s 自动换词、每词播 2–3 遍、暂停/重读、播完自批一键收错词），彻底解放家长双手。 | 
| **P1** | **T5** | 核心闭环 · 诊断一键靶向组卷 | 打通 `ParentDiagnosisOverview.vue` 薄弱项 → 一键预填 `CustomPaperBuilderModal.vue` 生成 100 分薄弱点靶向巩固卷（支持在线考或 A4 打印）。 | 
| **P2** | **T6** | 平板体验质变 · 数学演草纸 | 新增半透明可涂鸦 `MathScratchpadDrawer.vue` 演草板（支持手指 / Apple Pencil、三色笔、橡皮、竖式网格线），接入互动卷、口算、思维拓展答题页。 | 
| **P2** | **T7** | 英语口语 · 本地录音跟读对比 | 基于纯浏览器 `MediaRecorder`（零后端上传、纯内存 Blob 隐私安全）在 PEP 核心句型与分级绘本增加「🎙️ 录音跟读 → ▶️ 回放自听」。 | 

## 实施状态回填（2026-12-26 · Commit `3dd11ed`）

| 任务 | 状态 | 核心改动与验证结果 | 备注 / 遗留 |
| :--- | :--- | :--- | :--- |
| **T0（P0 紧急）错题配图/音频丢失全链路修复** | **已完成（`3dd11ed`）** | 写入端补齐 `visual`/`visualSource`/`audioKey`/`audioText`/`audioLang` 持久化（`lowGrade.js`、`MathBrainModule.vue`、`SubjectPaperRunner.vue`、`ChallengeModule.vue`、`WordListenGame.vue`、`useVocabQuiz.js`、`ChinesePinyinQuiz.vue`、`PinyinLab.vue`）；`learning.js` 重复命中补写缺失字段；`mergeState.js` 合并保留字段；新建 `wrongQuestionUtils.js` 与 `WrongVisualPreview.vue`（支持全部参数化 SVG、`SceneVisuals` 及思维图示）；`VaultModule.vue` 弹窗放宽 `max-w-md`、接入图示与「再听一遍」并支持无图旧看图题自动降级自查解析。验证：单测覆盖 `isMissingRequiredVisual`、`toWrongQuestionEntry`、`mergeChildState` 全通过。 | 未在真实浏览器中手动重现并点击查看 3D 积木错题弹窗。 |
| **T1（P0）清零最后 9 处裸 `defineAsyncComponent`** | **已完成（`3dd11ed`）** | `EnglishModule.vue`（3）、`MathPaperModule.vue`（1）、`ParentDashboard.vue`（4）、`VaultModule.vue`（1）全部切换为 `defineResilientAsyncTab`；`scripts/qa-check-all.mjs` `[7/7]` 新增静态门禁禁止裸 `defineAsyncComponent(`。验证：`npm run qa` **10/10** 通过。 | 额外收益：`ChallengeModule` chunk 130.57 kB → **76.44 kB**。 |
| **T2（P1）管理后台 6 处全屏弹窗 A11y** | **已完成（`3dd11ed`）** | 新建 `frontend/admin/src/composables/useAdminDialog.js`（`Escape` 关闭 + 焦点恢复）；为 `App.vue`、`BatchImportModal.vue`、`ConfirmDialog.vue`、`ExploreImportModal.vue`、`ExplorePanel.vue`、`PaperImportModal.vue` 全部补齐 `role="dialog" aria-modal="true"`、`Escape` 关闭与关闭钮 `aria-label="关闭"`。验证：`build:admin` 通过。 | — |
| **T3（P1）`PrintWorksheetModal.vue` 拆分** | **未完成（下一阶段）** | — | 待按第 10 节阶段 1 续做。 |
| **T4（P1）纸笔听写语音节拍器** | **未完成（下一阶段）** | — | 待按第 10 节阶段 2 续做。 |
| **T5（P1）诊断 → 一键靶向巩固卷** | **未完成（下一阶段）** | — | 待按第 10 节阶段 2 续做。 |
| **T6（P2）数学手写演草纸浮层** | **未完成（下一阶段）** | — | 待按第 10 节阶段 3 续做。 |
| **T7（P2）英语本地录音跟读对比** | **未完成（下一阶段）** | — | 待按第 10 节阶段 3 续做。 |

### 发布与线上核验摘要
- **代码提交**：`3dd11ed`（已推送 `origin/main`，25 个文件，`+279 / -37`）
- **验证结果**：`check:data`（12 学期 + 627/627 音频）、`npm run test` **63/63**、`npm run qa` **10/10**（`剩余未扩展: 0 处` + 0 裸 `defineAsyncComponent`）、`build:all`（`precache 155 entries`、`admin-dist` 1.27s）、`check:bundle`（主入口 `index-BzIOcAA6.js raw=89.47 kB / gzip=27.65 kB`）全绿。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` → `120.27.157.65` 容器 `xiaobu-backend` 已重建启动（441 个源码文件）
- **线上镜像**：`sha256:4b7ba9beb687309515192cb67922b27c2cc70dee52977a5a4f8eff9ce4f42c3a`
- **健康检查**：`{"ok":true,"service":"xiaobu-admin","revision":6,"time":"2026-12-26T00:50:57.386Z"}`
- **公网入口**：`assets/index-CQ_893Yd.js`（`200`）、`assets/index-tKS6ugAA.css`（`200`），16 个抽检音频均为 `200`
- **未验证项**：未在真实浏览器/平板上人工验收 3D 积木错题弹窗及管理后台 `Escape` 关闭交互。

## 二、T0（P0 紧急）：错题怪兽弹窗配图 / 音频丢失全链路修复

### 2.1 问题定位（逐行实证）

* **线上表现**：进入「错题怪兽」点击「仔细观察积木，别忘了下面被挡住的小正方体，一共有几个？」，弹窗只显示文字和 `8 / 6 / 7 / 5` 四个选项，**积木图完全空白**，孩子只能盲猜。

* **三层根因**：

  1. **展示端缺渲染（`frontend/src/components/VaultModule.vue:393-419`）**：战斗弹窗只渲染了 `{{ fighting.prompt }}`，没有挂载数学图示组件（`SceneVisuals.vue`，含 `IsometricCubesSVG`、`ClockSVG`、`FractionBarSVG`、`Geometry2DSVG`、`AreaGridSVG`、`NumberLineSVG`、`Solid3DSVG`、`VerticalAlgoSVG` 等）与思维拓展图示，也没有播放音频按钮。

  2. **写入端丢字段**：检查全部 12 处 `addWrongQuestion()` 调用点，其中带图/带音入口：

     * `frontend/src/components/math-paper/MathPaperRunner.vue:282`（`toWrongQuestionEntry(q)`）

     * `frontend/src/components/MathBrainModule.vue:317`

     * `frontend/src/components/papers/SubjectPaperRunner.vue:410`

     * `frontend/src/components/ChallengeModule.vue:217`

     * `frontend/src/components/english/WordListenGame.vue:121`、`useVocabQuiz.js:126`、`ChinesePinyinQuiz.vue:182`、`PinyinLab.vue:419`
       需确保将可序列化的 `visual`（纯 JSON 对象，不含函数或 DOM 引用）、`visualSource`（`'paper'` / `'brain'`）以及 `audioText` / `audioLang` / `audioKey` 一并保存，并在 `addWrongQuestion()`（`frontend/src/store/learning.js:176-183`）命中已有错题时也补写缺失的 `visual` / `audioKey`。

  3. **历史无图旧错题缺兜底（`VaultModule.vue:399`）**：对于旧存档里已经丢失 `visual` 的看图错题，弹窗仍按四选一展示，导致孩子必须盲猜。

### 2.2 改造方案

1. **写入端完整持久化图示与音频字段**：

   * 核查并补全以下 6 处 `addWrongQuestion(...)` 调用：

     * `MathPaperRunner.vue`（`toWrongQuestionEntry(q)`）：保留 `visual: q.visual ? JSON.parse(JSON.stringify(q.visual)) : undefined`、`visualSource: q.visual ? 'paper' : undefined`；

     * `MathBrainModule.vue:317`：保留 `visual: q.visual ? JSON.parse(JSON.stringify(q.visual)) : undefined`、`visualSource: q.visual ? 'brain' : undefined`；

     * `SubjectPaperRunner.vue:410` & `ChallengeModule.vue:217`：若题目含 `visual` 同样深拷贝保存；

     * `WordListenGame.vue:121`、`useVocabQuiz.js:126`、`ChinesePinyinQuiz.vue:182`、`PinyinLab.vue:419`：保存 `audioText`、`audioLang`、`audioKey`。

   * `frontend/src/store/learning.js:176-183`（`addWrongQuestion` 重复命中分支）：若旧记录缺少 `visual` 或 `audioKey` 而本次 `item` 带有，则补写到 `existing`。

   * 同步确认 `frontend/src/api/pb.js:312-332`（`mergeChildState` 错题合并）保留 `visual`、`visualSource`、`audioKey` 字段不丢失。

2. **展示端复用 SVG 图示与语音重播（`frontend/src/components/VaultModule.vue:393-425`）**：

   * 将弹窗最大宽度由 `max-w-sm` 放宽至 `max-w-md`，确保积木/几何图清晰不挤压；

   * 按需懒加载 `SceneVisuals`（`defineResilientAsyncTab(() => import('./math-paper/SceneVisuals.vue'))`）与思维拓展图示渲染器：

     * 当 `fighting.visual` 存在时，在 `{{ fighting.prompt }}` 下方直接渲染对应 SVG 图示（带柔和圆角浅色画框 `bg-amber-50/50 border border-amber-100 rounded-2xl p-3`）；

     * 当 `fighting.audioKey || fighting.audioText` 存在时，渲染 `min-h-[44px]` 按钮「🔊 再听一遍」，点击调用 `speak(fighting.audioText, fighting.audioLang || 'zh-CN', 0.85, fighting.audioKey)`（关闭弹窗或答完时调用 `stopSpeaking()`）。

3. **历史无图看图错题自动降级自查解析（防盲猜兜底）**：

   * 新增辅助判定 `isMissingRequiredVisual(item)`：

     ```
     const VISUAL_PROMPT_RE = /(仔细观察|观察积木|看图|如图|下图|图中|钟面|指针|涂色|阴影|数一数.*正方体|拼成|竖式)/
     function isMissingRequiredVisual(item) {
       if (!item || item.visual) return false
       return VISUAL_PROMPT_RE.test(String(item.prompt || ''))
     }
     
     ```

   * 在 `VaultModule.vue:399` 将自查兜底条件扩展为：
     `v-if="fighting.reviewMode === 'self_check' || isMissingRequiredVisual(fighting) || !fighting.options || fighting.options.length < 2"`

   * 当命中 `isMissingRequiredVisual(fighting)` 时，在解析卡片顶部给出友好提示：`🖼️ 这道历史错题的原配图未保存，查看解析确认学会即可直接消灭怪兽！`，彻底杜绝盲猜。

### 2.3 验收标准

* 在数学互动卷 / 思维拓展故意答错一道「数小正方体积木」题，进入「错题怪兽」点开战斗弹窗，**完整清晰显示 3D 积木 SVG 图**；

* 手动构造一条不含 `visual` 的旧「仔细观察积木」错题，点开弹窗自动进入带解析的「我学会啦」兜底模式，不再出现无图四选一；

* 在 `scripts/test_frontend_logic.mjs` 新增 `isMissingRequiredVisual` 与 `toWrongQuestionEntry` 保留 `visual` 的单元测试。

## 三、T1（P0）：清零全站最后 9 处裸 `defineAsyncComponent`

### 3.1 问题定位（逐行实证）

以下 4 个组件仍使用裸 `defineAsyncComponent(() => import(...))`，在弱网或发版后旧 Chunk 哈希失效时会产生未捕获的 `ChunkLoadError`：

1. `frontend/src/components/EnglishModule.vue:165-167`：`EnglishWordGames`、`EnglishReaderModule`、`SubjectPaperHall`

2. `frontend/src/components/MathPaperModule.vue:72`：`MathPaperRunner`

3. `frontend/src/components/ParentDashboard.vue:57-60`：`ParentDiagnosisOverview`、`ParentCustomCurriculum`、`ParentBackupPanel`、`ParentAccountSettings`

4. `frontend/src/components/VaultModule.vue:457`：`FocusModule`

### 3.2 改造方案

1. 将上述 4 文件中的 `defineAsyncComponent` 全部替换为 `defineResilientAsyncTab`（从 `../utils/asyncTab.js` 导入）。

2. 在 `scripts/qa-check-all.mjs` 第 7 项静态扫描中追加断言：扫描 `frontend/src/**/*.{vue,js}`（排除 `utils/asyncTab.js`），禁止出现裸 `defineAsyncComponent(` 调用，防止未来新代码回退。

## 四、T2（P1）：管理后台 6 处全屏弹窗无障碍与 `Escape` 键盘规范化

### 4.1 问题定位

静态扫描确认管理后台全部 6 个 `fixed inset-0` 弹窗均未配置 `role="dialog"`、`aria-modal="true"` 及 `Escape` 关闭：

* `frontend/admin/src/App.vue`

* `frontend/admin/src/components/BatchImportModal.vue`

* `frontend/admin/src/components/ConfirmDialog.vue`

* `frontend/admin/src/components/ExploreImportModal.vue`

* `frontend/admin/src/components/ExplorePanel.vue`

* `frontend/admin/src/components/PaperImportModal.vue`

### 4.2 改造方案

1. 在 `frontend/admin/src/composables/useAdminDialog.js` 复用轻量 `Escape` 监听与焦点恢复逻辑（或在管理端直接引用 `frontend/src/composables/useDialogA11y.js`）。

2. 为上述 6 个弹窗补齐 `role="dialog" aria-modal="true"`、`Escape` 关闭，以及纯图标关闭按钮的 `aria-label="关闭"`。

## 五、T3（P1）：`PrintWorksheetModal.vue`（844 行 / 41.7 KB）纸型组件拆分

### 5.1 问题定位

`frontend/src/components/PrintWorksheetModal.vue` 在 V2.7 新增语文园地背诵纸、PEP 核心句型默写纸与二类字切换后，已增长至 844 行 / 41.7 KB，成为全前端唯一超过 40 KB 的 Vue 文件。

### 5.2 改造方案

新建 `frontend/src/components/print/` 目录，按打印纸型拆分纯展示子组件：

* `PrintHanziSheet.vue`（田字格描红 / 二类识字认读纸）

* `PrintDictationSheet.vue`（语文词语听写 / 英语单词默写 / 语文园地与古诗背诵 / PEP 核心句型默写）

* `PrintMathAndPaperSheet.vue`（口算题卡 / 错题巩固卷 / 自定义 100 分套卷）

* `PrintWorksheetModal.vue` 仅保留弹窗框架、顶部控制栏、`activeTerm` 越界重置与 `window.print()` 调用（瘦身至 < 280 行）。

## 六、T4（P1）：纸笔听写「无人值守语音节拍器」（家长最高频刚需）

### 6.1 技术设计

1. **新建通用组件 `frontend/src/components/common/DictationMetronome.vue`**（语文/英语复用）：

   * **Props**：`items: Array<{ text, subText?, audioKey?, lang }>`、`title`、`subject ('chinese' | 'english')`

   * **配置项（大按钮一键选）**：

     * 听写词数：`10 词` / `15 词` / `20 词`

     * 每词播报次数：`读 2 遍` / `读 3 遍`

     * 书写间隔：`4 秒` / `6 秒` / `10 秒`

   * **播报状态机**：

     * 状态：`idle → playing → paused → checking → done`

     * 自动循环：播报当前词（优先走自托管 MP3 `audioKey`，复用 `speak()`）→ 1.2s 停顿 → 重读第 2/3 遍 → 进入倒计时进度环（清晰大号数字 `还剩 6s`）→ 自动切下一词；

     * 底部 3 个 `min-h-[52px]` 大触控按钮：`🔁 重读当前词`、`⏸️ 暂停 / ▶️ 继续`、`⏭️ 写好了下一个`；

     * **屏幕防休眠优化**：支持 `navigator.wakeLock?.request('screen')` 播报期间防息屏，暂停/结束/卸载时立即 `release()`；

     * **生命周期清理**：`onDeactivated` 与 `onBeforeUnmount` 必须 `clearInterval` / `clearTimeout` + `stopSpeaking()` + 释放 WakeLock。

   * **末尾一键自批**：全部播完后以大字网格展示本次听写全部词条（含拼音/中文释义），轻点写错的词标红，「完成核对」一键收入 `wrongDictationWords` / 英语生词本并发放星星。

2. **接入入口**：

   * `frontend/src/components/chinese/ChineseDictation.vue`（顶部模式切换增加「✍️ 纸笔自动听写」）

   * `frontend/src/components/EnglishVocabBank.vue`（增加「✍️ 纸笔自动默写」入口）

## 七、T5（P1）：学情诊断 → 一键生成「薄弱点靶向巩固卷」闭环

1. **在 `frontend/src/store/ui.js` 新增一次性组卷预填载体**：
   `ui.paperBuilderPreset = null`（结构：`{ subject, termId, title, unitIds, weakTags, includeWrongCount, autoBuild }`）。

2. **升级 `frontend/src/components/parent/ParentDiagnosisOverview.vue`**：

   * 在学科薄弱诊断卡片及顶部总览区新增 `min-h-[44px]` 按钮「🎯 一键生成靶向巩固卷」，点击后组装预设并跳转至对应学科套卷大厅拉起 `CustomPaperBuilderModal`。

3. **升级 `frontend/src/components/papers/CustomPaperBuilderModal.vue`**：

   * 弹窗打开时自动读取并消费 `ui.paperBuilderPreset`，预勾选薄弱单元与错题配比、填充卷名，1 秒产出专属 100 分靶向卷（支持在线考或直接 A4 打印）。

## 八、T6（P2）：平板数学「手写演草纸 / 竖式草稿板」浮层（`MathScratchpadDrawer.vue`）

1. **新建 `frontend/src/components/math/MathScratchpadDrawer.vue`**：

   * 答题页右上角 `min-h-[44px]` 按钮 `✏️ 草稿纸`，呼出半透明叠层（支持「半透明叠题目」与「白色实体纸」一键切换）；

   * Pointer Events + `touch-action: none` + `devicePixelRatio` 高清缩放，完美兼容手指与 Apple Pencil；

   * 全 44px+ 工具栏：黑/蓝/红三色笔、橡皮擦、撤销一步（最近 20 步）、底纹切换（空白 / 田字格 / 竖式对齐网格）、清空、收起（支持 `Escape`）。

2. **接入入口**：`MathPaperRunner.vue`、`MathBrainModule.vue`、`SubjectPaperRunner.vue`（数学卷）。

## 九、T7（P2）：英语口语「本地录音跟读对比」（零后端、隐私安全）

1. **儿童隐私原则**：100% 浏览器内存 `MediaRecorder` + `URL.createObjectURL(blob)`，单次上限 15 秒自动停止，切句/切页/卸载立即 `revokeObjectURL` + `track.stop()`，**绝不上传服务器、绝不落盘**；无权限或非 HTTPS 时优雅隐藏/提示。

2. **新建 `frontend/src/composables/useLocalRecorder.js` 与 `frontend/src/components/english/ShadowingRecorderBar.vue`**：

   * 3 个 `min-h-[44px]` 按钮：`🔊 听原声` → `🎙️ 按下跟读 / ⏹️ 停止` → `▶️ 听自己读`（录音前自动 `stopSpeaking()` 防回音）。

3. **接入入口**：`EnglishDialogModule.vue`（PEP 核心句型卡片）与 `EnglishReaderModule.vue`（分级绘本当前高亮句）。

## 十、分阶段执行建议与最终回归命令

1. **阶段 0（立即修复 P0 线上 Bug）**：优先落地 **T0（错题怪兽配图/音频全链路修复 + 无图旧错题兜底）**。

2. **阶段 1（P0+P1 技术收口）**：**T1（9 处防白屏 + QA 门禁）→ T2（管理后台 6 弹窗 A11y）→ T3（`PrintWorksheetModal` 拆分）**。

3. **阶段 2（P1 家长刚需闭环）**：**T4（纸笔听写语音节拍器）→ T5（诊断一键靶向巩固卷）**。

4. **阶段 3（P2 平板体验质变）**：**T6（数学手写演草纸）→ T7（英语本地录音跟读对比）**。

最终全量回归命令（要求全部退出码为 `0`）：

```
npm run check:data
npm run test
npm run qa
npm run build:all
npm run check:bundle

```