# 小步成长乐园（xiaobukuaipao）全栈优化与演进 Agent 开发任务书

- **适用仓库**：`zhuxiaohao/xiaobukuaipao`（基线 commit `2dd4699`，V2.0.0）
- **文档定位**：面向 AI 编程 Agent（如 Antigravity / Cursor / Codex）及研发工程师的可直接执行工程实施手册
- **编制日期**：2026-12-24
- **阅读与执行方式**：本文档按 **Epic → Task** 组织，每个 Task 均包含明确的目标文件、技术方案、接口契约与验收命令（Definition of Done），建议按 **P0 → P1 → P2 → P3** 顺序逐个 Task 创建独立提交并跑通验收门禁。

---

## 0. Agent 执行总规约（强制遵守）

任何 AI Agent 在接手本文档中的 Task 时，必须遵守以下底线约束：

1. **零破坏性向后兼容**：
   - 旧版用户档案 JSON 备份、本地 `localStorage` 账号数据、IndexedDB 录音库（`xiaobu-retell-recordings` v2）必须 100% 无损兼容。
   - 重构 `frontend/src/store/app.js` 等核心模块时，必须保留原有导出签名，确保既有 25 个调用方零报错。
2. **离线优先原则不可妥协**：
   - 任何新增能力（如 AI 辅学钩子、远程同步、高年级题库包）都必须在断网或纯静态托管环境下优雅降级，绝不阻塞学生端核心学习流程。
3. **零外部重依赖原则**：
   - Node 后端（`backend/server/`）继续保持零第三方 Web 框架依赖（仅用 Node 22+ 原生模块及现有 `pinyin-pro`）。
4. **单 Task 闭环验证门禁**：
   - 每个 Task 完成后，必须依次执行以下检查并确保全绿后才可进入下一 Task：
     ```bash
     npm run check:data
     npm run test
     npm run build:all
     ```
   - 涉及前端核心页面或路由变更时，必须追加端到端冒烟测试：
     ```bash
     npm run preview -- --port 4173 --strictPort &
     npm run test:smoke
     ```

---

## 1. 代码库深度体检与优化全景图

基于对前端（82 文件 / 49,283 行）、管理后台（15 文件 / 2,839 行）、Node 后端（10 文件 / 2,883 行）与打包部署配置的全面审计，梳理出以下 14 项高价值优化与演进任务：

| 优先级 | Epic | Task 编号 | 优化主题 | 当前核心痛点 | 预期收益 |
| --- | --- | --- | --- | --- | --- |
| **P0** | Epic 1 | T1.1 | 安全清理与文档对齐 | `README.md` 含线上管理后台明文密码；文档滞后于代码 | 消除凭证泄露风险，文档与代码一致 |
| **P0** | Epic 1 | T1.2 | 后端安全响应头与 Gzip 压缩 | `backend/server/` 缺少安全头及 `zlib` 响应压缩 | 抵御点击劫持/MIME 嗅探，题库 JSON 传输体积降 70%+ |
| **P0** | Epic 1 | T1.3 | 题库发布快照与一键回滚 | 仅支持恢复到初始 `seed.json`，误改无法回退上一版 | 保留最近 10 版发布快照，运营零误操作焦虑 |
| **P0** | Epic 1 | T1.4 | GitHub Actions CI 自动门禁 | 测试脚本已完备但无 `.github/workflows/ci.yml` | 每次 Push/PR 自动执行单测、数据校验与构建 |
| **P1** | Epic 2 | T2.1 | `store/app.js` 领域拆分 | 1,415 行巨石文件，25 个组件强耦合 | 拆为 7 个无环领域模块 + Barrel 兼容层 |
| **P1** | Epic 2 | T2.2 | 数学/语文大组件拆解与画布复用 | `MathModule`(1,194L)、`ChineseModule`(1,163L) 内联过多子玩法 | 拆出 8 个异步子组件 + 通用 `useCanvasScratchpad` |
| **P1** | Epic 2 | T2.3 | 题库与 `poemNotes.js` 按需分包 | `curriculum.js` 同步打包全学期；`poemNotes.js` 单文件 144.5 KB | 首屏 JS 瘦身，支撑扩展至 6 年级不膨胀 |
| **P1** | Epic 2 | T2.4 | PWA 离线音频容量升级与一键预缓存 | 音频缓存上限 600 < 现有 775 条，出门无网易缺音 | 扩容至 2,000 条 + 当前学段离线资源一键预拉取 |
| **P1** | Epic 2 | T2.5 | 渐进式 JSDoc + `types.d.ts` 类型校验 | 纯 JS 跨端修改 `profile`/`term` 易引发静默回归 | 零迁移成本引入 `tsc --noEmit` 静态契约保护 |
| **P2** | Epic 3 | T3.1 | 统一知识点掌握度引擎与雷达图 | 掌握度分散在互动卷/错题/闯关三处 | 统一 `masteryMap` 驱动每日一练自适应加权与家长雷达图 |
| **P2** | Epic 3 | T3.2 | 平板触控防误触与暖纸护眼模式 | 手写板/描红在平板上易手掌误触；缺夜间护眼配色 | 支持 `pointerType === 'pen'` 防误触 + 低蓝光暖纸主题 |
| **P2** | Epic 3 | T3.3 | 费曼讲题 2.0 与可选 AI 辅学钩子 | 讲题录音仅单向存储播放，缺亲子反馈与智能点评 | 增加波形回放、家长表扬贴纸及可插拔 `aiTutor.js` 接口 |
| **P2** | Epic 3 | T3.4 | 多孩协同家庭目标与周报导出 | 已有基础多孩档案，缺亲子合力目标与周报分享 | 新增家庭共学挑战目标 + 7 天周报长图/打印导出 |
| **P3** | Epic 4 | T4.1 | 管理后台批量导入向导与沙盒预览 | 扩充 3–6 年级词库时逐条编辑效率低 | 支持 CSV/Markdown 批量导入校验 + 学生端实时预览 |
| **P3** | Epic 4 | T4.2 | 高年级（G2_S2–G6_S2）数学交互教具库 | 现有 SVG 教具集中于 1–2 年级 | 新增竖式计算板、分数条、面积网格等高阶互动教具 |
| **P3** | Epic 4 | T4.3 | Capacitor Android 平板原生交付 | 仅预留 `capacitor.config.json`，未打通权限与构建 | 补齐录音权限、全屏安全区与原生 APK 打包脚本 |

---

## 2. Epic 1（P0）：安全加固、传输优化与 CI 门禁

### Task 1.1：清理明文密码与对齐项目文档
- **涉及文件**：`README.md`、`.env.example`
- **实施要求**：
  1. 移除 `README.md` 中的线上明文密码（`c39054e28f4c1b21`），改为环境变量占位说明，并补充安全提示。
  2. 更新 `README.md` 功能清单与目录结构，补全 `StudyHub`、`ExploreModule`、`GrowthCenter`、`MathPaperModule`、`MathInteractive`、`MathBrainModule`、`PinyinLab`、`PhonicsLab`、`ChineseFunModule`、`EnglishDialogModule`、`EnglishVocabBank` 及全年级 116 首古诗。
- **验收标准**：`git grep "c39054e28f4c1b21"` 返回空。

### Task 1.2：后端安全响应头与原生 Gzip/Brotli 响应压缩
- **涉及文件**：`backend/server/lib/http.mjs`、`backend/server/index.mjs`、`scripts/test_backend.mjs`
- **实施要求**：
  1. 在 `backend/server/lib/http.mjs` 统一注入安全响应头：
     - `X-Content-Type-Options: nosniff`
     - `X-Frame-Options: SAMEORIGIN`
     - `Referrer-Policy: strict-origin-when-cross-origin`
     - `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`（允许同源录音）
  2. 引入 Node 原生 `node:zlib`（`gzipSync` / `brotliCompressSync` 或流式压缩），对 `Content-Type` 为 `application/json`、`text/html`、`application/javascript`、`text/css` 且体积 > 1 KB 的响应，按请求头 `Accept-Encoding` 自动返回 `br` 或 `gzip` 并附加 `Vary: Accept-Encoding`（注意与现有 `ETag` / `304` 逻辑兼容：先判 ETag 命中直接返回 304，未命中再压缩）。
  3. 生产环境强校验：当 `NODE_ENV === 'production'` 且 `XIAOBU_ADMIN_PASSWORD === 'admin123'` 时，在启动日志打印醒目安全告警或支持通过 `ALLOW_DEFAULT_ADMIN_PASSWORD=0` 阻断启动。
- **验收标准**：在 `scripts/test_backend.mjs` 新增断言，验证 `/manage-api/curriculum` 带 `Accept-Encoding: gzip` 时返回 `Content-Encoding: gzip` 且包含上述安全响应头。

### Task 1.3：题库发布历史快照与一键回滚
- **涉及文件**：`backend/server/index.mjs`、`frontend/admin/src/components/DataPanel.vue`、`frontend/admin/src/api.js`
- **实施要求**：
  1. 每次写入 `backend/data/curriculum.json` 前，将旧版自动快照归档至 `backend/data/snapshots/rev_<revision>_<timestamp>.json`，自动清理仅保留最近 10 个快照文件。
  2. 新增后端管理接口：
     - `GET /manage-api/admin/snapshots`：返回历史快照列表（`filename`、`revision`、`savedAt`、`sizeBytes`）。
     - `POST /manage-api/admin/snapshots/restore`（body: `{ filename }`）：校验文件名防路径穿越（仅允许 `^rev_\d+_\d+\.json$`），经 `validate.mjs` 校验后原子覆盖 `curriculum.json`、递增 `revision` 并记入 `audit.jsonl`。
  3. 在管理后台 `DataPanel.vue` 新增「历史版本快照」卡片，支持一键回滚任意历史发布版本。
- **验收标准**：`scripts/test_backend.mjs` 新增修改题库 → 查询快照 → 回滚快照并校验内容恢复的完整集成测试。

### Task 1.4：建立 GitHub Actions CI 流水线
- **涉及文件**：新增 `.github/workflows/ci.yml`
- **实施要求**：
  1. 在 `push`（main/master/perf/*）与 `pull_request` 触发。
  2. 使用 `node:22`，依次执行 `npm ci`、`npm run check:data`、`npm run test`、`npm run build:all`。
  3. 增加构建产物校验（确认 `frontend/dist/index.html`、`frontend/dist/sw.js`、`frontend/admin-dist/index.html` 均成功产出）。
- **验收标准**：YAML 语法校验通过，本地完整模拟执行全部步骤退出码为 0。

---

## 3. Epic 2（P1）：架构解耦、性能瘦身与类型安全

### Task 2.1：`frontend/src/store/app.js`（1,415 行）领域拆分
- **涉及文件**：`frontend/src/store/`（新建 7 个子模块，保留 `app.js` 作为 Facade Barrel）
- **依赖图（严格 DAG，禁止环依赖）**：
  ```text
  profileUtils.js / utils/*
    └── store/state.js        (日期工具、createEmptyProfile、store 单例、学段/题库 computed)
          └── store/sync.js   (本地账号存储、saveProfile、云端防抖队列、内容同步)
                └── store/ledger.js        (rewardStars、starLedger、幂等键、商城兑换审批)
                      └── store/gamification.js  (宠物经验/进化/抚摸/喂食、徽章、每日任务、排行榜)
                            ├── store/learning.js (recordStat、闯关结算、探索馆、数学卷、错题录入)
                            ├── store/auth.js     (登录/注册/游客/多孩切换/引导/initStore)
                            └── store/parent.js   (家长设置、自定义词库 Overlay、备份与恢复)
                                  └── store/app.js (纯 Barrel 转发全部既有导出，25 个调用方零改动)
  ```
- **验收标准**：全项目 25 个 `store/app.js` 导入方无需改动，`npm run test` 与 `npm run build` 零告警通过。

### Task 2.2：`MathModule.vue` 与 `ChineseModule.vue` 子模块拆解
- **涉及文件**：
  - 新建 `frontend/src/composables/useCanvasScratchpad.js`（抽离手写草稿板指针坐标、绘制、清空与高清 DPR 缩放逻辑，供数学草稿板与语文离线描红共享）
  - 新建 `frontend/src/components/math/`：`MathCalcPractice.vue`、`MathClockLab.vue`、`MathMarketGame.vue`、`MathSprintGame.vue`
  - 新建 `frontend/src/components/chinese/`：`ChineseDictation.vue`、`ChineseHanziWriter.vue`、`ChinesePinyinQuiz.vue`、`ChinesePoemVault.vue`
  - 瘦身 `MathModule.vue`（≤120 行）与 `ChineseModule.vue`（≤100 行）
- **生命周期防回归硬性要求**：
  - 两个父组件均使用 `defineAsyncComponent` + `<KeepAlive>` 调度子模块，通过 `:key="activeTerm + ':' + subTab"` 在学期切换时自动重置，移除原 `resetAll()` 强耦合。
  - `MathSprintGame.vue` 必须在 `onDeactivated` 和 `onBeforeUnmount` 清理倒计时定时器。
  - `ChineseDictation.vue` 必须在 `onDeactivated` 调用 `stopDictationPlay()` 与 `stopSpeaking()`。
  - `ChineseHanziWriter.vue` 必须在切页/切换生字时销毁旧 `HanziWriter` 实例并清空容器，防止重复挂载。
- **验收标准**：`npm run build` 产出的子模块均独立拆包，冒烟测试 `npm run test:smoke` 全流程零控制台报错。

### Task 2.3：学段题库按需动态加载与 `poemNotes.js` 切片分包
- **涉及文件**：`frontend/src/data/curriculum.js`、`frontend/src/data/poemNotes.js`、`scripts/import_poem_notes.mjs`、`frontend/src/components/chinese/ChinesePoemVault.vue`
- **实施要求**：
  1. **学段题库懒加载**：将 `curriculum.js` 中的静态导入（`g1_s1.js`、`g1_s2.js`、`g2_s1.js`）改为异步加载器 `loadBuiltinTerm(termId)`（基于 `import(\`./terms/${termId}.js\`)`），并保留内存缓存 Map。这样后续扩展至 `g6_s2`（12 学期）时，首屏仅加载当前学段 1 个 chunk（~25 KB），彻底避免主包膨胀。
  2. **`poemNotes.js`（144.5 KB）按学段切片**：改造 `scripts/import_poem_notes.mjs`，按古诗所属学段生成 `frontend/src/data/poem-notes/g1_s1.json` ~ `g6_s2.json`（另建 `other.json` 放兜底），学生点击「📖 看讲解」时仅按当前古诗所在学段动态加载 ~12 KB 切片。
- **验收标准**：`npm run build` 检查 `dist/assets/`，主入口 bundle 体积显著下降，不再出现 >100 KB 的单一大文本数据 chunk。

### Task 2.4：PWA 音频缓存扩容与“当前学段离线包一键预缓存”
- **涉及文件**：`frontend/vite.config.js`、`frontend/src/utils/audio.js`、`frontend/src/components/ParentDashboard.vue`
- **实施要求**：
  1. 将 `vite.config.js` 中 Workbox `xiaobu-audio-v1` 的 `maxEntries` 从 `600` 提升至 `2000`，`xiaobu-hanzi-data-v1` 提升至 `1500`，防止 775+ 条朗读音频及后续高年级扩充时发生高频词条被 LRU 淘汰。
  2. 在 `audio.js` 新增 `precacheTermAudio(termData, onProgress)` 方法：推导当前学段所有音频 URL 列表（生字、听写、古诗、英语、拼读），使用并发池（并发度 4）静默 `fetch` 触发 Service Worker `CacheFirst` 预缓存，并实时回调进度（如 `已缓存 120 / 260 条`）。
  3. 在家长后台或今日乐园同步卡片增加「📥 预下载本学期离线语音」按钮，方便出行前一键缓存离线资源。
- **验收标准**：离线模式（DevTools Offline）下，预缓存完成的学段所有生字、古诗、英语点击发声均命中 SW 缓存返回 200，不降级 TTS。

### Task 2.5：渐进式类型安全保护（JSDoc + `types.d.ts`）
- **涉及文件**：新建 `jsconfig.json`、`shared/types.d.ts`，更新 `package.json`
- **实施要求**：
  1. 在 `shared/types.d.ts` 定义核心数据契约：`Profile`、`PetState`、`WrongQuestion`、`StarLedgerEntry`、`TermData`、`CurriculumPayload`、`ContentPack`。
  2. 在 `store/`、`utils/`、`backend/server/lib/` 核心文件顶部添加 `// @ts-check` 与 JSDoc `@param` / `@returns` 注解。
  3. 在 `package.json` 增加 `"typecheck": "tsc --noEmit -p jsconfig.json"` 并纳入 CI。
- **验收标准**：`npm run typecheck` 退出码为 0，零类型错误。

---

## 4. Epic 3（P2）：教学体验深化与平板多端打磨

### Task 3.1：统一知识点掌握度引擎（Mastery Engine）与家长端能力雷达图
- **涉及文件**：新建 `frontend/src/utils/masteryEngine.js`、更新 `store/state.js` / `store/learning.js`、`utils/daily.js`、`ParentDashboard.vue`
- **实施要求**：
  1. 在 `profile` 新增可选字段 `masteryMap: Record<string, { right: number, wrong: number, streak: number, lastAt: string, score: number }>`（key 格式如 `math:make10`、`chinese:unit_1`、`english:unit_2`、`poem:静夜思`）。
  2. 每次答对/答错自动更新对应知识点熟练度（0–100 分，引入时间衰减系数）。
  3. 升级 `utils/daily.js` 的 `buildDailyQuestionsLocal()`：优先抽取 `score < 60` 的薄弱知识点题目（占每日一练 40% 权重），实现千人千面的自适应出题。
  4. 在 `ParentDashboard.vue` 使用轻量纯 SVG 绘制「五维学习雷达图」（口算算理、识字听写、古诗阅读、英语拼读、专注习惯），直观展示孩子强弱项。
- **验收标准**：`scripts/test_frontend_logic.mjs` 新增单元测试，验证薄弱知识点在每日一练中的抽题权重显著高于已掌握知识点。

### Task 3.2：平板触控防误触（Palm Rejection）与护眼暖纸模式
- **涉及文件**：`frontend/src/composables/useCanvasScratchpad.js`、`frontend/src/style.css`、`frontend/src/store/ui.js`、`frontend/src/components/AppHeader.vue`
- **实施要求**：
  1. **防手掌误触**：在 `useCanvasScratchpad.js` 中增加「仅手写笔模式」开关（自动检测一旦收到 `e.pointerType === 'pen'` 事件即自动启用防误触，忽略大面积接触 `e.width > 28` 或伴随的 `touch` 事件；同时保留手动切换回手指绘制按钮）。
  2. **护眼视觉主题**：在 `style.css` 通过 CSS 变量新增三套护眼配色——默认米白纸（`#FAF6ED`）、淡绿护眼纸（`#EEF5EC`）、夜间暖暗纸（`#1E1B18` 低蓝光高对比），在顶部栏或家长后台一键切换并持久化至 `localStorage`。
- **验收标准**：三种主题下文字对比度均满足 WCAG AA（≥4.5:1），手写板在模拟 `pen` + `touch` 并发事件时仅响应笔迹。

### Task 3.3：费曼讲题 2.0（波形回放 + 家长表扬贴纸 + 可选 AI 辅学钩子）
- **涉及文件**：`frontend/src/components/VaultModule.vue`、`frontend/src/components/ParentDashboard.vue`、新建 `frontend/src/api/aiTutor.js`
- **实施要求**：
  1. **录音可视化与亲子反馈**：录音时使用 `AnalyserNode` 绘制实时声波条；家长后台回放孩子讲题录音时，可点击发送预设鼓励贴纸（如「👍 思路清晰」「🌟 声音洪亮」「💡 进步很大」并可附加 +2⭐ 家长奖励），孩子在宝库可见家长徽章反馈。
  2. **可选 AI 辅学适配层（`api/aiTutor.js`）**：设计标准接口 `evaluateRetell({ question, transcript, audioBlob })` 与 `explainMistake({ question, userAnswer })`。默认处于关闭状态（零外部请求）；仅当家长在后台主动填入兼容 OpenAI/Gemini 格式的自定义 API Endpoint 与 Key 时激活，提供儿童友好语气的错题分步引导，失败自动静默回退传统解析。
- **验收标准**：未配置 AI 端点时无任何网络请求与 UI 报错；家长贴纸奖励正确写入 `starLedger` 并触发幂等校验。

### Task 3.4：多孩协同家庭目标与 7 天周报导出
- **涉及文件**：`frontend/src/components/AppHeader.vue`、`frontend/src/components/DailyHub.vue`、`frontend/src/components/ParentDashboard.vue`
- **实施要求**：
  1. **家庭共学合力目标**：支持家长设定一个家庭共同目标（例如“本周全家共攒 60 颗星 → 周末去科技馆”），在 `DailyHub.vue` 的「家庭共学足迹」展示所有孩子档案的合力进度条，强化手足合作而非恶性竞争。
  2. **7 天学情周报打印/图片导出**：在 `ParentDashboard.vue` 的「本周学习报告」增加「导出周报图片 / 打印」按钮（使用纯 Canvas 绘制或 `@media print` 专用排版样式），方便家长存档或发给家人群鼓励孩子。
- **验收标准**：单孩与双孩家庭均可正常计算合力进度，打印预览排版无导航栏遮挡或断页错位。

---

## 5. Epic 4（P3）：后台运营提效、高年级扩展与原生交付

### Task 4.1：管理后台批量导入向导与学生端预览
- **涉及文件**：`frontend/admin/src/components/`（新建 `BatchImportModal.vue`）、`backend/server/lib/validate.mjs`
- **实施要求**：
  1. 支持运营人员直接粘贴或上传标准 CSV / Markdown 表格（参考 `scripts/templates/textbook_template.md` 格式），前端即时解析并高亮展示新增/重复/非法条目，确认后一键写入指定学段。
  2. 在 `TermEditor.vue` 顶部增加「👀 学生端预览」按钮，通过 `iframe` 或新标签携带 `?previewTerm=<id>` 参数实时预览该学段在学生端的关卡地图与听写效果。
- **验收标准**：上传含重复字与非法英文的测试 CSV 时，前端准确标红拦截，修正后导入并成功递增 `revision`。

### Task 4.2：二下至六年级（G2_S2–G6_S2）高阶数学交互教具扩展
- **涉及文件**：`frontend/src/components/math-paper/`、`frontend/src/utils/mathPaperHigher.js`、`shared/term-meta.mjs`
- **实施要求**：
  1. 按 `shared/term-meta.mjs` 已预置的 `div_table`、`mixed_ops`、`within_10000` 能力项，新增 3 个高年级核心 SVG 交互教具：
     - `VerticalCalcBoard.vue`：交互式多位数加减/乘除竖式草稿板（支持进位/退位小红点标记）。
     - `FractionBarSVG.vue`：分数墙与等值分数可视化对比教具（适配 3–5 年级分数初步认识与通分）。
     - `AreaGridSVG.vue`：单位方格拖拽拼图（适配 3–5 年级周长、面积与平行四边形/三角形推导）。
  2. 同步补充 `g2_s2`（二年级下册）教材目录至 `shared/textbookToc.js` 与 `frontend/src/data/terms/g2_s2.js`，跑通“从二上平滑升入二下”全链路。
- **验收标准**：切换到 `g2_s2` 后闯关地图、口算、互动卷均无占位项且可完整通关结算。

### Task 4.3：Capacitor Android 平板原生打包清单
- **涉及文件**：`capacitor.config.json`、`DEPLOY.md`、新增 `scripts/build_android.mjs`
- **实施要求**：
  1. 完善 `capacitor.config.json` 配置（开启 `androidScheme: 'https'` 避免 WebView `MediaRecorder` 与 `crypto.subtle` 受非安全上下文限制）。
  2. 输出标准化 Android 权限与 WebView 桥接代码模板（`AndroidManifest.xml` 声明 `RECORD_AUDIO`、`INTERNET`；`MainActivity` 放行 `WebChromeClient.onPermissionRequest` 录音权限与沉浸式横屏配置）。
  3. 编写一键构建同步脚本 `scripts/build_android.mjs`（自动执行 `npm run build` → 校验无本地调试地址 → `npx cap sync android`）。
- **验收标准**：在 Android 模拟器或真机 WebView 中验证离线启动、MP3 播放、错题讲思路录音回放及横屏双栏布局全部正常。

---

## 6. 给 AI Coding Agent 的标准派单提示词模板

当你把本文件交给本地 Agent（如 Antigravity / Cursor）逐项开发时，可直接复制以下指令，只需替换 `Task X.X`：

```text
请阅读仓库根目录的 `xiaobukuaipao-agent-dev-guide.md`，严格遵守「0. Agent 执行总规约」。
本次请仅执行 **Task 1.2**（后端安全响应头与原生 Gzip 压缩）：
1. 先查看涉及文件的现有代码，列出精确改动计划；
2. 编写实现代码并补充对应的自动化测试用例；
3. 运行 `npm run check:data && npm run test && npm run build:all` 验证全部通过；
4. 输出本次改动的 git diff 摘要与测试结果，不要顺手改动本 Task 之外的无关文件。
```
