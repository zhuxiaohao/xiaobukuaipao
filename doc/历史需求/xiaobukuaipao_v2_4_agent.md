# 小步成长乐园 V2.4 深度审计修复与下一阶段演进 Agent 开发文档

> **基线仓库**：`zhuxiaohao/xiaobukuaipao`（commit `408ec38072093cf3ab2cb832e65cb980afa05266`）  
> **前置状态确认**：`doc/待开发需求文档/` 中的 `v2_2`（`892652c`）与 `v2_3`（`23d5f7d`）均已完成落地。  
> **本轮范围**：结合对当前最新代码的全量审计，分为 **Part A（P0/P1 生产缺陷修复与 CI 门禁补全）**、**Part B（P2 下一阶段高价值产品能力演进）**、**Part C（P3 前后端巨石文件收尾治理）** 三大板块，共 9 个原子化 TASK，可直接派发给对应 Agent 执行。

---

## 一、现状深度审计发现总览（基于 `408ec380` 实测）

| 优先级 | 编号 | 问题 / 演进方向 | 精确代码定位 | 影响与收益 |
| :---: | :--- | :--- | :--- | :--- |
| **P0** | `BUG-01` | **AI 辅学在生产环境被 CSP 100% 拦截，且 API Key 明文存于平板 `localStorage`** | `frontend/src/api/aiTutor.js:27,66,100` vs `backend/server/lib/http.mjs:28-42` | `http.mjs` 强制 `CSP connect-src 'self' https://cdn.jsdelivr.net`，直接拦截前端调用外部 LLM；改为后端安全代理 + 频控彻底解决 |
| **P0** | `BUG-02` | **管理后台登录限流可被伪造 `X-Forwarded-For` 首项绕过；公开接口缺限流；同步 Brotli 阻塞事件循环** | `backend/server/middleware/auth.mjs:115-126`、`backend/server/lib/http.mjs:55-67` | 修复反代 IP 提取算法（取末项非代理 IP）、改为异步压缩并增加公开接口轻量限流与 `X-Request-ID` |
| **P1** | `GAP-03` | **CI 门禁漏跑 `typecheck` 与浏览器级 E2E（smoke / responsive / tablet）** | `.github/workflows/ci.yml:1-46` vs `package.json:28-35` | 已有 `tsc` 与 Playwright 脚本但未接入 CI，无法自动拦截类型漂移与平板布局回归 |
| **P2** | `FEAT-04` | **跨学科艾宾浩斯统一复习中心（SRS 覆盖语文听写/古诗/数学错题）** | `frontend/src/store/state.js:159-173`、`DailyHub.vue`、`VaultModule.vue` | 目前仅英语单词有 `vocabMastery` SRS，统一三科间隔复习闭环可大幅提升提分与留存 |
| **P2** | `FEAT-05` | **离线学习档案一键备份/恢复 + 家长端周报高清长图海报** | `frontend/src/store/sync.js`、`frontend/src/api/pb.js:431`、`ParentDashboard.vue` | 防止纯本地模式清缓存丢档；一键生成微信可分享的“本周成长战报” |
| **P2** | `FEAT-06` | **按学期一键预缓存离线音频包（Offline Audio Pack Manager）** | `frontend/vite.config.js:125-133`（`xiaobu-audio-v1`） | 解决平板首次断网/出行场景下未播放过的课文/单词无声音痛点 |
| **P3** | `REF-07` | **前后端巨石文件收尾治理** | 后端 `content-pipeline.mjs` (1,001)、`seasonal-explore.mjs` (990)；前端 `mathPaper.js` (1,429)、`challenge.js` (1,165)、`pb.js` (946)、`EnglishVocabBank.vue` (802)、`ExploreModule.vue` (772) | 降低维护与合并冲突成本 |

---

## 二、Part A：P0/P1 生产缺陷修复与 CI 门禁补全

### TASK-01（P0）：构建后端 AI 辅学安全代理，修复 CSP 拦截与密钥暴露

- **根因实证**：
  - `frontend/src/api/aiTutor.js:66,100` 直接从浏览器 `fetch(cfg.endpoint)`，并将 `apiKey` 存于 `localStorage`。
  - `backend/server/lib/http.mjs:32,39` 在生产环境强制执行 `Content-Security-Policy`，`connect-src` 仅放行 `'self'` 与 `https://cdn.jsdelivr.net`（及可选 `XIAOBU_PB_ORIGIN`），导致外部大模型接口被浏览器直接阻断。
- **后端改造**：
  1. 新建 `backend/server/routes/ai-routes.mjs`：
     - 读取后端环境变量：`XIAOBU_AI_ENABLED=1`、`XIAOBU_AI_ENDPOINT`（如兼容 OpenAI 的 `/v1/chat/completions`）、`XIAOBU_AI_API_KEY`、`XIAOBU_AI_MODEL`、`XIAOBU_AI_DAILY_LIMIT`（默认 `100` 次/天防刷爆账单）。
     - 启动或请求时使用现有 `backend/server/lib/ssrf.mjs` 校验 `XIAOBU_AI_ENDPOINT`，禁止指向内网/元数据 IP。
     - 暴露 3 个同源接口：
       - `GET /manage-api/ai/status`：仅返回 `{ enabled: boolean, remainingToday: number }`（绝不返回 API Key 或完整 Endpoint）。
       - `POST /manage-api/ai/evaluate-retell`：入参 `{ question, transcript }`（长度上限 600 字），按 IP 限流（10 次/分钟）+ 全局日配额限流，服务端组装儿童友好 Prompt 转发并提取纯文本点评。
       - `POST /manage-api/ai/explain-mistake`：入参 `{ question, userAnswer }`（长度上限 600 字），返回 3 步引导提示。
  2. 在 `backend/server/index.mjs` 注册 `aiRoutes.handlePublic(req, res, pathname)`。
  3. 同步更新 `.env.example`，记录新增 `XIAOBU_AI_*` 变量（默认注释关闭）。
- **前端改造（`frontend/src/api/aiTutor.js`）**：
  - 当 `window.__XIAOBU_REMOTE_API__` 为真时，默认优先探测并走同源 `/manage-api/ai/*` 接口，彻底无需在孩子平板的 `localStorage` 中存放 API Key，且 100% 满足严格 CSP。
  - 若服务端未开启 `XIAOBU_AI_ENABLED`，静默回退传统静态解析，零报错。
- **验收测试**：在 `scripts/test_backend.mjs` 新增用例，验证未配置时返回 `{ enabled: false }`、超长输入返回 `400`、超频返回 `429`、SSRF 内网地址被拒绝。

---

### TASK-02（P0）：修复 `auth.mjs` 反代 IP 伪造漏洞、异步压缩与 `X-Request-ID`

1. **修复 `backend/server/middleware/auth.mjs:115-126`**：
   - 当前 `clientIp(req)` 在 `trustProxy=true` 时直接取 `x-forwarded-for` 的**首项** (`xff.split(',')[0]`)，客户端可自行伪造请求头绕过 8 次失败锁定。
   - 改为仅当直连 `socket.remoteAddress` 属于内网/回环网段（`127.0.0.1`、`::1`、`::ffff:127.0.0.1`、`10.*`、`172.16-31.*`、`192.168.*`）且 `trustProxy=true` 时，才优先取 `x-real-ip` 或 `x-forwarded-for` **最右侧非内网 IP**；否则直接返回 `socket.remoteAddress`。
2. **修复 `backend/server/lib/http.mjs:55-67` 同步压缩阻塞**：
   - 将 `compressBuffer` 升级为异步 `compressBufferAsync(rawBuf, acceptEnc)`（使用 `util.promisify(zlib.brotliCompress)` 与 `util.promisify(zlib.gzip)`），仅对 `< 8KB` 的小响应走同步压缩，大 JSON（`>= 8KB`，如全学期题库同步与探索馆数据）走 libuv 线程池异步压缩，避免阻塞 Node 主事件循环。
3. **新增全链路 `X-Request-ID` 与公开接口轻量频控（`backend/server/index.mjs`）**：
   - 为每个请求生成或透传 `X-Request-ID`（`crypto.randomBytes(8).toString('hex')`），写入所有响应头及 `appendErrorLog` 日志行。
   - 为公开只读/同步接口增加按 IP 的轻量滑动窗口限流（例如 120 次/分钟），防止异常爬虫或死循环客户端拖垮单核服务器。

---

### TASK-03（P1）：补全 `.github/workflows/ci.yml` 类型检查与浏览器 E2E 门禁

- **目标文件**：`.github/workflows/ci.yml`
- **改动内容**：
  1. 在现有 `verify` Job 中补齐 `npm run typecheck`（执行 `tsc --noEmit -p jsconfig.json`，修复现有任何类型告警后再合入）。
  2. 新增独立并行 Job `browser-e2e`（依赖 `verify` 或使用 `npm run build`）：
     - 缓存 `~/.cache/ms-playwright` 并安装 Chromium。
     - 依次执行 `npm run test:smoke`、`npm run test:responsive`、`npm run test:tablet:v2`，失败时自动上传截图/日志 Artifact（保留 7 天）。

```yaml
  browser-e2e:
    name: Browser Smoke & Tablet Responsive E2E
    needs: verify
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build:all
      - name: Cache Playwright browsers
        uses: actions/cache@v4
        id: pw-cache
        with:
          path: ~/.cache/ms-playwright
          key: playwright-${{ runner.os }}-${{ hashFiles('package-lock.json') }}
      - run: npx playwright-core install --with-deps chromium
        if: steps.pw-cache.outputs.cache-hit != 'true'
      - run: npx playwright-core install-deps chromium
        if: steps.pw-cache.outputs.cache-hit == 'true'
      - run: npm run test:smoke
      - run: npm run test:responsive
      - run: npm run test:tablet:v2
```

---

## 三、Part B：下一阶段高价值产品功能演进（P2）

### TASK-04：跨学科艾宾浩斯统一复习引擎（SRS 复习中心）

- **现状痛点**：目前仅英语词库在 `state.js:173` 维护了 `vocabMastery` SRS 间隔复习，而数学错题（`wrongQuestions`）和语文听写错词（`wrongDictationWords`）仍为扁平列表，缺乏科学复习节律。
- **数据模型扩展（`frontend/src/store/state.js` & `pb.js` 向下兼容）**：
  - 为 `wrongQuestions` 与 `wrongDictationWords` 每条记录可选补充轻量 SRS 字段（旧数据无缝兼容）：
    ```js
    // 新增可选字段（不破坏既有结构与云端 mergeChildState）
    {
      srsStage: 0,           // 0..5 对应复习间隔 [1天, 2天, 4天, 7天, 15天, 已掌握]
      nextReviewDate: '2026-12-26', // YYYY-MM-DD
      consecutiveRight: 0,
    }
    ```
  - 新建纯函数模块 `frontend/src/utils/srsEngine.js`：
    - `computeNextReview(item, isCorrect, todayStr)`：答对升阶并按 `[1, 2, 4, 7, 15]` 天推算 `nextReviewDate`（达 5 阶标记为已征服并归档）；答错重置为 `srsStage = 0`，次日必复测。
    - `collectDueReviewQueue(profile, todayStr, limit = 15)`：跨学科汇总今日到期复习项（数学错题 + 语文听写错词 + 英语到期单词），按逾期天数降序、学科交替排布。
- **UI 挂载**：
  - 在 `DailyHub.vue` 顶部新增「今日必复习（到期 X 题）」醒目卡片（零到期时显示“今日错题已清空”鼓励徽章）。
  - 新建 `frontend/src/components/review/UnifiedReviewRunner.vue`：支持 3 分钟混合快刷（口算输入 / 语文听写发声 / 英语拼读），通关后统一发放星星与宠物经验。
- **单测**：新增 `scripts/test_srs_engine.mjs` 纳入 `npm test`。

---

### TASK-05：纯本地档案一键备份/恢复 + 家长端周报高清长图海报

#### 5A. 学习档案 JSON 一键备份与智能合并恢复
- **适用场景**：未部署 PocketBase 云端、仅在 iPad/安卓平板浏览器离线使用的家庭，防止系统自动清理缓存导致数月成长记录丢失。
- **实现位置**：`frontend/src/store/backup.js` + `frontend/src/components/ParentDashboard.vue`
- **功能规范**：
  1. **导出备份**：导出 `xiaobu-backup-{childName}-{YYYYMMDD}.json`，包含 `{ schemaVersion: 2, exportedAt, checksum, profile }`（`checksum` 为简易 SHA-256 校验防手工改坏）。
  2. **导入恢复**：校验 `schemaVersion` 与 `checksum` 后，提供两种模式——**“智能合并（推荐）”**（直接复用 `frontend/src/api/pb.js:431` 的 `mergeChildState(local, incoming)` 保留双端较高进度与全部错题/徽章）与**“覆盖还原”**（二次确认后生效）。

#### 5B. 家长端「本周成长战报」Canvas 高清长图导出
- **实现位置**：`frontend/src/utils/weeklyPoster.js` + `frontend/src/components/parent/ParentDiagnosisOverview.vue`
- **纯前端零依赖实现**：使用原生 HTML5 `<canvas>`（`750 × 1200` @2x 高清，严禁引入重型第三方截图库，严格守住 `check_bundle_budget.mjs` 体积预算）：
  - 渲染内容：孩子昵称与年级、本周学习天数与总时长、当前进化宠物立绘（读取 `/assets/pets/...png`）、数学/语文/英语三科练习量与正确率条形图、本周消灭错题怪兽数、家长自定义寄语。
  - 点击“保存周报图片”直接触发下载 PNG（移动端支持长按保存/分享至微信）。

---

### TASK-06：按学期一键预缓存离线音频包（Offline Audio Manager）

- **现状痛点**：`frontend/vite.config.js:125-133` 的 Workbox `xiaobu-audio-v1` 仅在用户首次点击播放某 MP3 后才缓存；孩子在高铁、车上或无网房间打开新单元时，未听过的课文/单词会静音或降级为机械浏览器 TTS。
- **实现方案**：
  1. 新建 `frontend/src/utils/offlineAudioPack.js`：
     - 拉取 `/audio/manifest.json`（或根据当前所选学期 `termKey` 通过 `shared/audio-keys.mjs` 计算该学期全部必需 MP3 URL 列表）。
     - 使用 `caches.open('xiaobu-audio-v1')` 检查哪些音频尚未缓存，按 4 路并发队列（支持 `AbortController` 随时暂停/取消）逐一 `fetch` 并 `cache.put()`。
     - 提供 `getAudioCacheStats()`（已缓存音频数 / 估算占用 MB）与 `clearAudioCache()`（释放空间）。
  2. 在家长设置/离线管理面板（`ParentDashboard.vue`）新增「离线语音包管理」卡片：
     - 显示当前学期音频离线就绪度（如 `已缓存 186 / 320 条`）。
     - 一键“下载本学期离线语音”按钮 + 实时进度条 + 取消按钮 + “清理缓存”按钮。
  3. 仅在浏览器支持 `caches` API 且在线时启用按钮，不支持环境优雅隐藏。

---

## 四、Part C：前后端剩余巨石文件收尾治理（P3）

### TASK-07：拆分后端 2 个千行模块

| 原文件（当前行数） | 拆分目标目录与职责 | 兼容性要求 |
| :--- | :--- | :--- |
| `backend/server/lib/content-pipeline.mjs`（1,001 行） | `backend/server/lib/pipeline/`：`index.mjs`（调度与持久化）、`daily-pack.mjs`（每日一练生成）、`weekly-topic.mjs`（每周专题生成）、`pack-validators.mjs`（数据校验） | `content-pipeline.mjs` 保留薄 re-export `createContentPipeline` |
| `backend/server/lib/seasonal-explore.mjs`（990 行） | `backend/server/lib/explore/`：`solar-terms-data.mjs`（24 节气纯数据字典）、`seasonal-matcher.mjs`（节气日期计算与推荐逻辑） | `seasonal-explore.mjs` 保留薄 re-export |

---

### TASK-08：拆分前端 3 个核心超大工具文件（`mathPaper.js` / `challenge.js` / `pb.js`）

| 原文件（当前行数） | 拆分目标 | 约束 |
| :--- | :--- | :--- |
| `frontend/src/utils/mathPaper.js`（1,429 行） & `mathPaperHigher.js`（972 行） | 统一收敛至 `frontend/src/utils/math-paper-gen/`，按年级段拆分为 `lowGrade.js`（1–2 年级）、`midGrade.js`（3–4 年级）、`highGrade.js`（5–6 年级）、`sharedHelpers.js` | 原文件保留 re-export，`scripts/test_math_engine.mjs` 与 `test_papers_api.mjs` 100% 通过 |
| `frontend/src/utils/challenge.js`（1,165 行） | 拆至 `frontend/src/utils/challenge-engine/`：`generators.js`、`scoring.js`、`bossLevels.js`、`index.js` | `scripts/test_challenge_engine.mjs` 100% 通过 |
| `frontend/src/api/pb.js`（946 行） | 拆至 `frontend/src/api/pb/`：`client.js`（连接与鉴权）、`mergeState.js`（冲突合并纯函数）、`syncQueue.js`（离线队列）、`records.js`（日常记录与奖励推送） | `pb.js` 保留原全部 23 个 named exports |

---

### TASK-09：拆分前端前 4 大 `.vue` 组件（减负至 ≤ 350 行/组件）

| 原组件（当前行数） | 拆分方案 | 验收重点 |
| :--- | :--- | :--- |
| `EnglishVocabBank.vue`（802 行） | 拆出 `VocabCardStage.vue`（闪卡/拼读区）、`VocabFilterBar.vue`（分类与进度筛选）、`VocabReviewModal.vue` | 音频切换停音与平板触控热区不退化 |
| `ExploreModule.vue`（772 行） | 拆出 `ExploreSolarTermBanner.vue`、`ExploreTopicGrid.vue`、`ExploreReaderSheet.vue` | `npm run test:explore:e2e` 通过 |
| `MathPaperRunner.vue`（717 行） | 拆出 `PaperTimerHeader.vue`、`PaperQuestionCard.vue`、`PaperResultSummary.vue` | 错题自动入库与计时器清理不退化 |
| `EnglishWordGames.vue`（702 行） | 按玩法拆出 `WordMatchGame.vue`、`WordSpellGame.vue`、`WordListenGame.vue` | `npm run check:bundle` 预算通过 |

---

## 五、全量验收与回归命令清单

Agent 完成任务后，必须依次执行以下命令并保证全部通过（退出码为 `0`）：

```bash
# 1. 类型检查 + 数据校验 + 全部单元与后端集成测试
npm run typecheck
npm run check:data
npm run test

# 2. 全量 10 项 QA 门禁
npm run qa

# 3. 学生端 + 管理后台构建 + 包体预算校验
npm run build:all
npm run check:bundle

# 4. 浏览器级冒烟 + 响应式 + 平板布局 E2E
npm run test:smoke
npm run test:responsive
npm run test:tablet:v2
```

### 最终验收标准
- [ ] AI 辅学经由同源 `/manage-api/ai/*` 代理转发，在 `XIAOBU_CSP_MODE=enforce` 下零 CSP 报错、浏览器无 API Key 落盘
- [ ] `auth.mjs` 反代 IP 仅信任内网/回环反代，伪造 `X-Forwarded-For` 无法绕过登录锁定；大 JSON 响应走异步压缩
- [ ] `.github/workflows/ci.yml` 已接入 `typecheck` 及 Playwright 浏览器级 E2E Job
- [ ] 跨学科 SRS 复习引擎覆盖数学错题、语文听写与英语词库，且通过 `test_srs_engine.mjs`
- [ ] 家长端支持学习档案 JSON 导出/智能合并恢复、Canvas 周报高清长图保存、按学期离线音频预缓存
- [ ] 拆分后的所有目标前后端模块单文件 ≤ 400 行，且 `npm run qa && npm run build:all && npm run check:bundle` 全绿
