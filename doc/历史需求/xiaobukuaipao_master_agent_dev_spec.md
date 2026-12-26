# 小步成长乐园（xiaobukuaipao）深度优化与全栈演进 Agent 开发总纲

- **适用仓库**：`zhuxiaohao/xiaobukuaipao`（基线 commit `2dd4699`，V2.0.0）
- **文档定位**：可直接交付给 AI 编程 Agent（Antigravity / Cursor / Codex）或研发团队逐项执行的全栈工程实施总纲。
- **编制原则**：本文档整合了全仓两轮深度源码实读审计发现 + 架构级性能/稳定性加固 + 面向 1–6 年级扩展的产品演进方向。所有既有问题均标注精确文件路径与行号；本次仅输出文档，未修改任何代码。

---

## 0. Agent 执行总规约（强制遵守）

1. **零破坏性兼容**：
   - 必须 100% 兼容旧版用户档案 JSON 备份导入、现有 `localStorage` 账号数据与 IndexedDB（`xiaobu-retell-recordings` v2、`xiaobu-kv-cache` v1）。
   - 重构 `store/app.js` 时保留全部原有导出签名，确保全项目 25 个调用方零改动。
2. **离线优先不可妥协**：
   - 新增的远程能力、预缓存工具、AI 辅学钩子、高年级题库动态切片在断网或纯静态托管下必须优雅降级，不阻塞核心学习链路。
3. **保持后端零重依赖**：
   - `backend/server/` 继续仅使用 Node 22+ 原生模块与现有 `pinyin-pro`，不引入 Express/Fastify 等重型框架。
4. **单 Task 独立提交与验证门禁**：
   - 每次仅执行一个 Task，不要顺手重构无关文件。
   - 每个 Task 完成后必须通过以下门禁：
     ```bash
     npm run check:data && npm run test && npm run build:all
     ```
   - 涉及前端交互/路由/生命周期变更时追加冒烟测试：
     ```bash
     npm run preview -- --port 4173 --strictPort &
     npm run test:smoke
     ```

---

## 1. 全景优化路线图（5 大 Epic / 19 个 Task）

| 优先级 | Epic | 编号 | 任务主题 | 核心依据/收益 | 改动范围 |
| --- | --- | --- | --- | --- | --- |
| **P0** | E1 稳定性与安全底座 | T1.1 | 清理 `README.md` 明文密码 | `README.md:19` 暴露线上管理密码 | 文档 |
| **P0** | E1 稳定性与安全底座 | T1.2 | `<KeepAlive>` 全局生命周期与定时器/麦克风泄漏治理 | `MathModule`/`ChineseModule`/`EnglishModule`/`ChallengeModule`/`FocusModule`/`VaultModule`/`useVoiceRecorder` 缺 `onDeactivated` | 前端 7 文件 + 新 composable |
| **P0** | E1 稳定性与安全底座 | T1.3 | 修复损坏 `curriculum.json` 被静默覆盖 | `backend/server/index.mjs:105-113` 直接覆写丢失数据 | 后端 + 单测 |
| **P0** | E1 稳定性与安全底座 | T1.4 | 消除 `localStorage` 双份档案冗余与静默配额丢失 | `store/app.js:408-412,466-468` 双拷贝吞 `QuotaExceededError` | 前端 Store + 单测 |
| **P0** | E1 稳定性与安全底座 | T1.5 | 音频子进程超时保护与手动取消接口 | `backend/server/services/audio-jobs.mjs:111-195` 挂死会永久锁死任务队列 | 后端 + 管理后台 |
| **P1** | E2 同步、传输与工程门禁 | T2.1 | 修复冲突合并后 `stateVersion` 二次自增与错误吞没 | `store/app.js:454,502` + `api/pb.js:417` | 前端 Store/API |
| **P1** | E2 同步、传输与工程门禁 | T2.2 | 修复 `fetchFeedTheme` 定时器泄漏与响应体上限 | `content-pipeline.mjs:393-397` 未用 `finally` 且无限体积 | 后端 + 单测 |
| **P1** | E2 同步、传输与工程门禁 | T2.3 | 后端异步 Gzip + 静态资源压缩 + `ParentDashboard` ObjectURL 泄漏修复 | `http.mjs:36,136-201` + `ParentDashboard.vue:472-475` | 后端 + 前端 |
| **P1** | E2 同步、传输与工程门禁 | T2.4 | PWA 离线音频缓存扩容（600→2000）+ 一键预下载本学期语音 | `vite.config.js:98` 小于实际 775 条 MP3 | 构建配置 + 前端 |
| **P1** | E2 同步、传输与工程门禁 | T2.5 | `shared/term-meta.mjs` 去重 + GitHub Actions CI 自动门禁 | `curriculum.js:159-196` 重复代码；缺 `.github/workflows/ci.yml` | 共享模块 + CI |
| **P2** | E3 架构解耦与数据分包 | T3.1 | `store/app.js`（1,415L）无环 DAG 领域拆分 | 拆为 7 个单一职责模块 + Barrel 兼容层 | `frontend/src/store/` |
| **P2** | E3 架构解耦与数据分包 | T3.2 | `MathModule` / `ChineseModule` 子组件拆解与 `useCanvasScratchpad` 复用 | 拆出 8 个异步子组件，彻底消除硬编码 `resetAll()` | 前端学科模块 |
| **P2** | E3 架构解耦与数据分包 | T3.3 | 学段题库懒加载 + `poemNotes.js`（144.5KB）按学段切片 | 支撑扩展至 12 学期不膨胀首屏 JS | 数据层 + 构建脚本 |
| **P2** | E3 架构解耦与数据分包 | T3.4 | 发布快照历史（最近 10 版）与一键回滚 | `persistState()` 覆写前自动归档，防误操作 | 后端 + `DataPanel.vue` |
| **P2** | E3 架构解耦与数据分包 | T3.5 | 渐进式类型契约（`jsconfig.json` + `shared/types.d.ts`） | 零迁移成本引入 `tsc --noEmit` 静态保护 | 工程配置 + 核心模块 |
| **P3** | E4 教学深化与多端体验 | T4.1 | 统一知识点掌握度引擎（`masteryMap`）+ 五维能力雷达图 | 打通每日一练自适应加权与家长学情看板 | 前端算法 + 家长端 |
| **P3** | E4 教学深化与多端体验 | T4.2 | 平板手写防误触（Palm Rejection）+ 三套护眼纸质主题 | 针对儿童平板高频场景提升书写与护眼体验 | CSS + 画布 Hook |
| **P3** | E4 教学深化与多端体验 | T4.3 | 费曼讲题 2.0（波形 + 家长贴纸 + 可插拔 AI 辅学适配器） | 激活讲题录音闭环，默认零外网请求可选接入 | 宝库/家长端 + `api/aiTutor.js` |
| **P3** | E4 教学深化与多端体验 | T4.4 | 运营批量导入向导 + 高年级数学 SVG 教具 + Android 原生打包 | 支撑 `g2_s2`–`g6_s2` 内容扩展与平板 APK 交付 | 管理后台 + 教具 + Capacitor |

---

## 2. Epic 1（P0）：稳定性与安全底座

### Task 1.1：清理 `README.md` 明文密码
- **涉及文件**：`README.md:19`
- **步骤**：移除明文密码 `c39054e28f4c1b21`，改为提示从服务器 `.env` 的 `XIAOBU_ADMIN_PASSWORD` 获取，并注明建议轮换线上密码。
- **验收**：`git grep "c39054e28f4c1b21"` 返回空。

### Task 1.2：全局 `<KeepAlive>` 生命周期泄漏治理（高价值系统性修复）
- **背景依据**：`App.vue` 使用 `<KeepAlive :max="4">`，`StudyHub.vue` 对数学/语文/英语使用 `<KeepAlive>`。实测以下 7 处仅注册 `onBeforeUnmount` 而**缺失 `onDeactivated`**，导致切页后后台定时器继续运行、语音继续播报或麦克风持续占用：
  1. `MathModule.vue:869,1050,1138,1190-1193`（冲刺倒计时后台跑完并触发结算，漏清 `clockNextTimer` / `marketNextTimer`）
  2. `ChineseModule.vue:646,1011,1028,1159-1162`（听写自动播报后台不停，L1028 解锁定时器未存句柄）
  3. `EnglishModule.vue:385,402,513,525,594,645-648`（L402/L525 匿名定时器未保存，`onDeactivated` 缺失）
  4. `ChallengeModule.vue:779,849,868,992-994`（`onDeactivated` 缺失，切页后仍触发自动朗读或跳题）
  5. `FocusModule.vue:152,161,244-246`（专注倒计时在切页时缺少明确暂停/后台策略或清理）
  6. `VaultModule.vue:323,408-412`（讲思路录音时切页未在 `onDeactivated` 释放麦克风流）
  7. `composables/useVoiceRecorder.js:74-77`（古诗/拼读录音中切页未在 `onDeactivated` 调用 `stop()` 释放麦克风）
- **实现方案**：
  1. 新增 `frontend/src/composables/useManagedTimers.js`：封装 `setTimeoutSafe(fn, ms)`、`setIntervalSafe(fn, ms)`、`clearAll()`，内部在 `onBeforeUnmount` 和 `onDeactivated` 自动清理全部已登记句柄。
  2. 在 `useVoiceRecorder.js` 增加 `onDeactivated(() => stop())`。
  3. 在 `VaultModule.vue` 增加 `onDeactivated`，录音中切页自动停止并释放 `MediaStream` 轨道。
  4. 在 `MathModule`、`ChineseModule`、`EnglishModule`、`ChallengeModule` 接入 `useManagedTimers` 并在 `onDeactivated` 调用 `stopSpeaking()`（`ChineseModule` 额外调用 `stopDictationPlay()`）。
  5. `FocusModule.vue`：保持切页后继续计时的设计意图（基于 `endsAt - Date.now()`），但切出时在 `onDeactivated` 仅停 UI 刷新 `clearTimer()`，切回 `onActivated` 时立即重新 `tick()` 并恢复 250ms 定时器，既不丢专注进度又不后台空转。
- **验收**：所有模块反复切换 Tab 无后台幽灵语音、无异常跳题/结算 Toast、浏览器麦克风图标在切页后立即熄灭。
- **验证命令**：`npm run test && npm run build && npm run test:smoke`

### Task 1.3：保护损坏的 `curriculum.json` 与随机临时文件名
- **涉及文件**：`backend/server/index.mjs:105-113,178-183`、`scripts/test_backend.mjs`
- **步骤**：
  1. `loadCurriculum()` 解析失败回退前，先将原损坏文件保留为 `${DATA_FILE}.corrupt.${Date.now()}`（独立 `try/catch` 包裹并打印路径告警）。
  2. `persistState()` 将固定 `.tmp` 改为 `${DATA_FILE}.${process.pid}.${Date.now()}.tmp` 后再 `renameSync`。
  3. 在 `scripts/test_backend.mjs` 新增“损坏 JSON 启动后自动备份并成功回退”的集成测试。
- **验证命令**：`npm run test:backend`

### Task 1.4：消除 `localStorage` 双份深拷贝与配额错误静默丢失
- **涉及文件**：`frontend/src/store/app.js:408-412,466-468`、`scripts/test_frontend_logic.mjs`
- **步骤**：
  1. `saveProfile()` 中不再同时写入 `acc.children[cid]` 和全量 `acc.profile`；仅保留 `acc.children[cid]`（`ensureAccountChildren()` 保留对旧版 `acc.profile` 的兼容迁移）。
  2. `saveLocalAccounts(acc)` 捕获异常并返回 `{ ok, error }`；若捕获 `QuotaExceededError`，通过 `showToast` 明确警告用户导出备份并清理历史数据。
- **验收**：单账号存储体积降低约 50%；旧版备份可正常迁移；配额超限时有用户可见提示。
- **验证命令**：`npm run test:frontend && npm run build`

### Task 1.5：音频生成子进程超时保护与手动取消 API
- **涉及文件**：`backend/server/services/audio-jobs.mjs:111-205`、`backend/server/index.mjs`、`frontend/admin/src/components/AudioPanel.vue`
- **现状依据**：当前 `audio-jobs.mjs` 启动 Python `edge-tts` 子进程后**无超时限制、无取消接口**。若服务器网络波动导致 `edge-tts` 挂死，`audioJob.status` 将永久停留在 `running`，导致后台再也无法启动新任务（L112 返回 `conflict: true`）。
- **步骤**：
  1. 在 `startJob()` 增加默认 15 分钟超时看门狗（支持通过 `XIAOBU_AUDIO_JOB_TIMEOUT_MS` 覆盖），超时后先 `SIGTERM`、5 秒未退出则 `SIGKILL`，状态标记 `failed` 并记录日志。
  2. 新增 `cancelJob()` 方法与路由 `POST /manage-api/admin/audio/cancel`（需 Bearer 鉴权），并写入 `audit.jsonl`。
  3. 在 `readManifest()`（L18-24）改用 `fs.stat`/`fs.readFile` 异步读取，与 `buildStatus()` 的异步目录扫描保持一致。
  4. 在管理后台 `AudioPanel.vue` 运行态增加「停止当前任务」按钮。
- **验证命令**：`npm run test:backend && npm run build:admin`

---

## 3. Epic 2（P1）：同步一致性、传输性能与 CI 门禁

### Task 2.1：修复云端冲突合并后 `stateVersion` 二次自增与错误吞没
- **涉及文件**：`frontend/src/store/app.js:451-455,496-503`、`frontend/src/api/pb.js:404-417`
- **步骤**：
  1. `saveProfile(markPending = true, { bumpVersion = true } = {})`：当 `syncNow()` 回写 `mergedState` 时传 `bumpVersion: false`，保证 `store.profile.stateVersion === pb.getLastSyncedVersion(childId)`。
  2. `pb.js:417` 仅在无记录（404）时回退创建，网络超时/401/403 等真实错误向上抛出。
- **验证命令**：`npm run test:frontend && npm run build`

### Task 2.2：`fetchFeedTheme` 定时器清理与 1MB 响应上限
- **涉及文件**：`backend/server/lib/content-pipeline.mjs:387-406`
- **步骤**：将 `clearTimeout(timer)` 移入 `finally`；读取前检查 `content-length`，读取文本后校验字节数 ≤ 1 MB 再 `JSON.parse`。
- **验证命令**：`npm run test:backend`

### Task 2.3：异步 Gzip、静态资源压缩与 `ParentDashboard` ObjectURL 泄漏修复
- **涉及文件**：`backend/server/lib/http.mjs:36,136-201`、`frontend/src/components/ParentDashboard.vue:472-475`
- **步骤**：
  1. `http.mjs` 中 `sendJson` 改用异步 `promisify(zlib.gzip)` 避免大题库阻塞事件循环；`serveStaticFile` 对非 Range 的 `.js/.css/.html/.svg` 请求支持 gzip 压缩并返回 `Vary: Accept-Encoding`（兼容裸机或直连 `:8787` 部署）。
  2. `ParentDashboard.vue:472-475` 回放录音时同时绑定 `audio.onended`、`audio.onerror` 及 `play().catch(...)` 释放 `URL.revokeObjectURL(url)`，避免播放失败时内存泄漏。
- **验证命令**：`npm run test:backend && npm run build`

### Task 2.4：PWA 离线音频缓存扩容与一键预缓存
- **涉及文件**：`frontend/vite.config.js:98`、`frontend/src/utils/audio.js`、`frontend/src/components/ParentDashboard.vue`
- **步骤**：
  1. 将 Workbox `xiaobu-audio-v1` 的 `maxEntries` 从 `600` 扩至 `2000`（覆盖当前 775 条音频及后续高年级扩充），`xiaobu-hanzi-data-v1` 扩至 `1500`。
  2. 在 `audio.js` 新增 `precacheTermAudio(termData, onProgress)`（并发上限 4，静默 `fetch` 触发 SW `CacheFirst` 缓存）。
  3. 在家长后台或今日乐园同步卡片增加「📥 预下载本学期离线语音」按钮与进度条。
- **验证命令**：`npm run build` 后检查 `frontend/dist/sw.js` 缓存上限配置。

### Task 2.5：消除 `term-meta` 重复代码与接入 GitHub Actions CI
- **涉及文件**：`frontend/src/data/curriculum.js:159-196`、新增 `.github/workflows/ci.yml`
- **步骤**：
  1. `curriculum.js` 删除重复的 `GRADE_CN`、`parseTermId`、`defaultCapabilitiesForTerm`，改为直接从 `../../../shared/term-meta.mjs` 导入并 re-export。
  2. 新增 `.github/workflows/ci.yml`：Node 22 环境下依次执行 `npm ci`、`npm run check:data`、`npm run test`、`npm run build:all`，并校验双端构建入口文件存在。
- **验证命令**：`npm run check:data && npm run test && npm run build:all`

---

## 4. Epic 3（P2）：架构解耦、数据分包与可恢复性

### Task 3.1：`frontend/src/store/app.js`（1,415 行）领域拆分
- **目标结构（严格 DAG，无环依赖）**：
  - `store/state.js` → `store/sync.js` → `store/ledger.js` → `store/gamification.js` → `store/learning.js` / `store/auth.js` / `store/parent.js` → `store/app.js`（纯 Barrel 转发层，25 个调用方零改动）。
- **验证命令**：`npm run test && npm run build`

### Task 3.2：`MathModule.vue` 与 `ChineseModule.vue` 子组件拆解
- 抽离通用 `composables/useCanvasScratchpad.js`（支持 DPR 高清缩放、指针绘制、清空）。
- 新建 `components/math/`：`MathCalcPractice.vue`、`MathClockLab.vue`、`MathMarketGame.vue`、`MathSprintGame.vue`；瘦身 `MathModule.vue` ≤120 行。
- 新建 `components/chinese/`：`ChineseDictation.vue`、`ChineseHanziWriter.vue`、`ChinesePinyinQuiz.vue`、`ChinesePoemVault.vue`；瘦身 `ChineseModule.vue` ≤100 行。
- 统一通过 `defineAsyncComponent` + `<KeepAlive>` + `:key="activeTerm + ':' + subTab"` 调度，彻底移除硬耦合 `resetAll()`。
- **验证命令**：`npm run build && npm run test:smoke`

### Task 3.3：学段题库动态加载与 `poemNotes.js`（144.5 KB）按学段切片
- **涉及文件**：`frontend/src/data/curriculum.js`、`scripts/import_poem_notes.mjs`、`ChinesePoemVault.vue`
- **步骤**：
  1. 新增 `loadBuiltinTerm(termId)` 动态 `import(\`./terms/${termId}.js\`)` + 内存缓存 Map，避免未来扩展至 12 学期时主包暴增。
  2. 改造 `scripts/import_poem_notes.mjs`，将 144.5 KB 的 `poemNotes.js` 按学段切分为 `poem-notes/g1_s1.json` ~ `g6_s2.json`，仅在点击「📖 看讲解」时按当前古诗学段加载 ~12 KB 切片。
- **验收**：`frontend/dist/assets/` 中无 >100 KB 的静态题库/注释大 chunk。

### Task 3.4：发布历史快照（最近 10 版）与一键回滚
- **涉及文件**：`backend/server/index.mjs`、`frontend/admin/src/components/DataPanel.vue`
- **步骤**：每次 `persistState()` 覆写前将旧版归档到 `backend/data/snapshots/rev_<rev>_<ts>.json`（保留最近 10 版）；新增 `GET /manage-api/admin/snapshots` 与 `POST /manage-api/admin/snapshots/restore`（严格正则 `^rev_\d+_\d+\.json$` + `isInside()` 防路径穿越）；管理后台 `DataPanel.vue` 增加「历史版本快照」列表与恢复按钮。
- **验证命令**：`npm run test:backend && npm run build:admin`

### Task 3.5：渐进式类型契约保护（JSDoc + `types.d.ts`）
- **涉及文件**：新建 `jsconfig.json`、`shared/types.d.ts`，更新 `package.json`
- **步骤**：定义 `Profile`、`PetState`、`WrongQuestion`、`StarLedgerEntry`、`TermData`、`CurriculumPayload`、`ContentPack` 接口；在核心 store/utils/backend lib 添加 `// @ts-check`；添加 `"typecheck": "tsc --noEmit -p jsconfig.json"` 并纳入 CI。

---

## 5. Epic 4（P3）：教学体验深化与高年级扩展（自由演进方向）

### Task 4.1：统一知识点掌握度引擎（`masteryMap`）与五维能力雷达图
- 新增 `frontend/src/utils/masteryEngine.js`，在 `profile` 记录各知识点熟练度（0–100 分 + 时间衰减）；
- 升级 `utils/daily.js` 的 `buildDailyQuestionsLocal()`，优先抽取 `score < 60` 的薄弱知识点（占 40% 权重）；
- 在 `ParentDashboard.vue` 使用纯 SVG 绘制五维能力雷达图（口算算理、识字听写、古诗阅读、英语拼读、专注习惯）。

### Task 4.2：平板防误触（Palm Rejection）与三套护眼纸质主题
- 在 `useCanvasScratchpad.js` 检测到 `e.pointerType === 'pen'` 时自动开启仅手写笔模式，过滤 `touch` 与大面积接触（`e.width > 28`），保留手动切换按钮；
- 在 `style.css` 新增 CSS 变量护眼主题：默认米白纸（`#FAF6ED`）、淡绿护眼纸（`#EEF5EC`）、夜间暖暗纸（`#1E1B18` 低蓝光高对比），满足 WCAG AA（≥4.5:1）。

### Task 4.3：费曼讲题 2.0 与可插拔 AI 辅学适配器
- 录音时用 `AnalyserNode` 绘制实时声波；家长后台回放时可发送鼓励贴纸（「👍 思路清晰」「🌟 声音洪亮」「💡 进步很大」并可附带 +2⭐ 幂等奖励）；
- 新增 `frontend/src/api/aiTutor.js` 标准适配器（默认关闭、零外网请求），仅当家长主动填入兼容 OpenAI/Gemini 格式端点与 Key 时启用儿童友好错题分步引导，失败自动静默回退传统解析。

### Task 4.4：管理后台批量导入向导、高年级数学教具与 Android 原生打包
- **后台批量导入**：新增 `BatchImportModal.vue` 支持粘贴/上传 CSV 或 Markdown 表格，实时标红重复/非法条目，并在 `TermEditor.vue` 增加 `?previewTerm=<id>` 学生端预览按钮。
- **高阶数学教具**：按 `shared/term-meta.mjs` 已预置的能力项，新增 `VerticalCalcBoard.vue`（多位数竖式进退位板）、`FractionBarSVG.vue`（分数墙）、`AreaGridSVG.vue`（方格面积推导），并补齐 `g2_s2` 目录与题库跑通“二上→二下”无缝衔接。
- **Android 平板原生交付**：`capacitor.config.json` 启用 `androidScheme: 'https'`，输出 `RECORD_AUDIO` 权限与 `WebChromeClient.onPermissionRequest` 模板及 `scripts/build_android.mjs` 一键同步脚本。

---

## 6. 风险与回滚策略

- **定时/麦克风清理（T1.2）**：仅清理后台计时与流轨道，不清空用户当前题号、单元筛选与草稿；回滚直接 `git revert`。
- **去除双份 `acc.profile`（T1.4）**：保留读取旧存档兼容迁移；如强行回滚到老代码前请先在家长后台导出备份 JSON。
- **快照回滚（T3.4）**：严格校验文件名正则 + `isInside()` 目录越界防护，恢复前自动再做一次当前版本快照，保证可双向撤销。
- **部署端口（待确认）**：`docker-compose.yml:37` 默认绑定 `${XIAOBU_BIND:-0.0.0.0}:8787:8787`，若生产流量已全部走 Caddy/Nginx HTTPS，建议在 `.env` 将 `XIAOBU_BIND` 改为 `127.0.0.1`。

---

## 7. 给编程 Agent 的标准派单提示词模板

```text
请阅读仓库中的 `xiaobukuaipao-master-agent-dev-spec.md`，严格遵守「0. Agent 执行总规约」。
本次仅执行 **Task X.X**（填入任务名称）：
1. 先阅读对应源文件确认当前行号与上下文，列出精确修改计划；
2. 编写最小必要实现代码，并补充对应的自动化测试；
3. 运行 `npm run check:data && npm run test && npm run build:all`（如涉及前端核心流程则补充 `npm run test:smoke`）；
4. 输出改动文件清单、核心 diff 摘要与测试结果，不要修改无关文件。
```
