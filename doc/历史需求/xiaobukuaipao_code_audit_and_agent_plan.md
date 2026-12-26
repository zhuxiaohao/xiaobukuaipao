# 小步成长乐园（xiaobukuaipao）代码审查与 Agent 开发执行文档

> **文档说明**：本文档基于仓库 `zhuxiaohao/xiaobukuaipao`（基线 commit `2dd4699`，V2.0.0）源码实读分析生成。所有结论均标注精确文件路径与行号，未修改任何代码；存在环境依赖或需业务拍板的事项均明确标注为「待确认」。

---

## 1. 项目现状概述

### 1.1 用途、技术栈与运行环境
- **用途与使用者**：小学全科互动学习与轻游戏化成长应用（1–2 年级为核心，古诗已覆盖 1–6 年级 12 学期），服务学生、家长和内容管理员三类角色。
- **技术栈**：
  - **学生端**（`frontend/src/`，82 文件 / 49,283 行）：Vue 3.5 + Vite 8 + Tailwind CSS v4 + `vite-plugin-pwa` + `hanzi-writer` + `pinyin-pro` + `pocketbase` SDK。
  - **管理后台**（`frontend/admin/src/`，15 文件 / 2,839 行）：独立 Vue 3 + Tailwind 应用，构建产物为 `frontend/admin-dist/`。
  - **后端服务**（`backend/server/`，10 文件 / 2,883 行）：Node.js 22+ 原生 HTTP 服务（零第三方 Web 框架，仅运行时依赖 `pinyin-pro`），负责静态托管、`/audio/*`、`/manage-api/*`、内容流水线与 Python `edge-tts` 音频生成子进程。
  - **共享模块**（`shared/`，2 文件 / 531 行）：`term-meta.mjs`、`textbookToc.js`。
  - **可选云端同步**：PocketBase（`backend/pb_schema.json`，集合 `users` / `children` / `lessons` / `records` / `rewards`）。
  - **部署方式**：Docker Compose（`backend` + `caddy` + 可选 `pocketbase`），另含 CentOS 一键脚本与 Nginx/systemd 配置。
- **现有验证基建**：已具备 `scripts/check_data.mjs`、`scripts/test_unit.mjs`、`scripts/test_frontend_logic.mjs`、`scripts/test_backend.mjs` 与 Playwright 冒烟脚本 `scripts/smoke_test.mjs`，但尚未配置 CI 工作流。

### 1.2 核心数据流与关键约束
1. **题库优先级**：家长自定义增量 Overlay（`profile.customCurriculum`） > 管理后台发布题库（`backend/data/curriculum.json`） > 前端内置题库（`frontend/src/data/curriculum.js`）。
2. **学习数据流**：本地模式写入 `localStorage`（`xiaobu_v2_accounts`）；云端模式额外入队 `xiaobu_v2_sync_queue`，经 1.5s 防抖调用 `pb.flushQueue()` 同步至 PocketBase `children` / `records` / `rewards` 集合；讲题录音 Blob 分表存于 IndexedDB（`xiaobu-retell-recordings` v2）。
3. **默认保持不变的契约（待确认是否允许变更）**：
   - `/manage-api/*` 对外接口路径与响应格式；
   - `profile` 核心字段兼容旧版 JSON 备份导入；
   - PocketBase 现有 5 个集合结构（`backend/pb_schema.json`）。

---

## 2. 问题清单（按优先级：Bug 与稳定性 > 安全 > 性能 > 可维护性 > 体验）

> 收益/成本说明：低 = 半天内且局部改动；中 = 1–2 天或跨多文件；高 = 影响面广需完整回归。

### P0（Bug、数据丢失风险与高危安全）

| 编号 | 类别 | 文件与位置 | 现状、影响与依据 | 收益 | 成本 |
| --- | --- | --- | --- | --- | --- |
| **P0-1** | 安全 | `README.md:19` | 文档明文记录了线上管理后台登录密码（`c39054e28f4c1b21`）及服务器 `.env` 路径。若仓库对外公开或多人协作，后台面临直接接管风险。 | 高 | 低 |
| **P0-2** | Bug/稳定性 | `frontend/src/components/MathModule.vue:869,1050,1138,1190-1193` | `App.vue` 与 `StudyHub.vue` 均使用 `<KeepAlive>` 缓存组件，但 `MathModule.vue` **仅注册 `onBeforeUnmount`，未注册 `onDeactivated`**；且 `onBeforeUnmount` 中漏清理 `clockNextTimer`（L869）和 `marketNextTimer`（L1050）。孩子在 60 秒冲刺倒计时中途切去语文或乐园时，`sprintTimer` 仍在后台每秒扣减并在归零时触发 `finishSprint()`（音效/奖励/Toast）。 | 高 | 低 |
| **P0-3** | Bug/稳定性 | `frontend/src/components/ChineseModule.vue:646,1011,1028,1159-1162` | 同上，`ChineseModule.vue` **缺少 `onDeactivated` 生命周期钩子**，且 `pinyinLocked` 的 `setTimeout`（L1028）未保存句柄清理。孩子在自动报听写播放中途切换 Tab 时，`dictationTimer` 会继续在后台触发并调用 `speak()` 播报。 | 高 | 低 |
| **P0-4** | Bug/数据丢失 | `backend/server/index.mjs:105-113` | `loadCurriculum()` 读取 `curriculum.json` 发生 `JSON.parse` 异常时，直接执行 `writeFileSync(DATA_FILE, readFileSync(SEED_FILE, 'utf8'), 'utf8')` **原地覆盖损坏文件且未保留备份**。若因磁盘/人工误编辑导致临时语法错误，已发布的全部题库修改将被永久销毁。 | 高 | 低 |
| **P0-5** | Bug/数据丢失 | `frontend/src/store/app.js:408-412,466-468` | `saveProfile()` 每次写盘都执行**双份全量深拷贝写入**（同时写 `acc.children[cid]` 和 `acc.profile`），且 `saveLocalAccounts()` 的 `catch {}` **静默吞掉 `QuotaExceededError`**。随错题、流水、进度增长接近 `localStorage` 5MB 上限时，学习记录会无提示丢失。 | 高 | 中 |

### P1（同步一致性、部署安全与性能瓶颈）

| 编号 | 类别 | 文件与位置 | 现状、影响与依据 | 收益 | 成本 |
| --- | --- | --- | --- | --- | --- |
| **P1-1** | Bug/一致性 | `frontend/src/store/app.js:454,496-503` 与 `frontend/src/api/pb.js:385-398` | 云端并发冲突合并后，`pb.setLastSyncedVersion(childId, syncedVersion)` 将基准对齐为 `syncedVersion`；紧接着 `app.js:502` 调用 `saveProfile(false)`，而 `saveProfile` 在 L454 **无条件自增 `p.stateVersion`**，导致刚合并完本地版本就比 `lastSyncedVersion` 大 1。此外 `pb.js:417` 的 `catch {}` 静默吞掉了 `loadChildState()` 的网络/权限错误。 | 中 | 低 |
| **P1-2** | Bug/一致性 | `frontend/src/api/pb.js:551-574` | `pushRewards()` 以 `rec.title`（`item.name`）作为唯一键匹配云端 `rewards` 记录，且未处理已删除商品。家长在后台重命名或删除奖励时，PocketBase 中会残留孤儿记录，且 `redeemHistory` 中历史兑换条目按名称过滤可能脱钩。 | 中 | 中 |
| **P1-3** | 稳定性 | `backend/server/lib/content-pipeline.mjs:393-397` | `fetchFeedTheme()` 中 `clearTimeout(timer)` 未放入 `finally`，若 `fetch()` 抛错或中止将残留 4s 定时器句柄；且 `await res.json()` 未限制响应体最大字节数，异常/超大远程 feed JSON 可能导致内存尖峰。 | 中 | 低 |
| **P1-4** | 安全 | `docker-compose.yml:25,37` | `backend` 默认将端口绑定到 `${XIAOBU_BIND:-0.0.0.0}:8787:8787`，即使已通过 Caddy 反代提供 HTTPS，8787 仍直接暴露在公网/宿主机全网卡（且 `XIAOBU_ADMIN_PASSWORD` 模板默认回退 `admin123`）。**待确认**：当前线上是否依赖直连 `:8787` 访问。 | 中 | 低 |
| **P1-5** | 性能 | `backend/server/lib/http.mjs:36,136-201` | `sendJson()` 使用同步 `zlib.gzipSync()`，题库 JSON 较大时会短暂阻塞事件循环；`serveStaticFile()` 对 `.js/.css/.html` 未启用 gzip 压缩（仅在 Caddy/Nginx 后由反代压缩，直连 `:8787` 或裸机模式时传输未压缩大包），且每次请求都调用同步 `statSync()`。 | 中 | 中 |
| **P1-6** | 性能/离线 | `frontend/vite.config.js:98` | Workbox `xiaobu-audio-v1` 缓存上限为 `maxEntries: 600`，而 `README.md` 记载已预生成 **775 条** MP3 音频，离线使用时会触发 LRU 淘汰导致部分已听过的词条无网失效。 | 中 | 低 |

### P2（可维护性、工程门禁与架构演进）

| 编号 | 类别 | 文件与位置 | 现状、影响与依据 | 收益 | 成本 |
| --- | --- | --- | --- | --- | --- |
| **P2-1** | 可维护性 | `frontend/src/data/curriculum.js:159-196` 与 `shared/term-meta.mjs:19-58` | `GRADE_CN`、`parseTermId`、`defaultCapabilitiesForTerm` 在两个文件中重复定义，新增年级能力规则时易改漏一处导致前后端推导不一致。 | 中 | 低 |
| **P2-2** | 工程门禁 | 仓库根目录（无 `.github/workflows/`） | 已有完备的单元测试与后端集成测试脚本，但缺少 CI 自动检查，合并代码无法自动拦截回归。 | 中 | 低 |
| **P2-3** | 稳定性/可恢复 | `backend/server/index.mjs:178-183` | `persistState()` 临时文件名固定为 `${DATA_FILE}.tmp`，且仅能通过 `resetFromSeed` 回到初始快照，缺少最近发布版本滚动快照，误操作无法一键回滚上一版。 | 中 | 中 |
| **P2-4** | 可维护性 | `frontend/src/store/app.js`（1,415L）、`MathModule.vue`（1,194L）、`ChineseModule.vue`（1,163L） | 3 个核心文件体量过大、职责混杂（如 `app.js` 被 25 个组件直接引用），修改单点容易引入跨模块回归。 | 高 | 高 |

### 单独补充的重要方向（超出基础排错）
- **题库数据按需分包**：`frontend/src/data/curriculum.js` 当前静态同步导入了 `g1_s1.js`、`g1_s2.js`、`g2_s1.js`，`poemNotes.js` 单文件达 **144.5 KB**。后续若继续扩充 `g2_s2` 至 `g6_s2`，建议提前改为动态 `import()` 按学段切片加载，避免首屏 JS 随年级线性膨胀。

---

## 3. 开发任务（按建议执行顺序）

每个任务均独立可验证，未看过历史对话的 Agent 可直接按步骤执行。

### T1：清理 README 明文密码并核查安全提示（对应 P0-1）
- **前置依赖**：无
- **目标**：移除仓库文档中的明文生产密码，防止凭证继续随代码扩散。
- **涉及文件**：`README.md`
- **实现步骤**：
  1. 编辑 `README.md` 第 19 行，删除明文密码 `c39054e28f4c1b21`，改为“（请通过服务器 `.env` 中的 `XIAOBU_ADMIN_PASSWORD` 查看，切勿提交明文密码到仓库）”。
  2. 在文档中保留提醒：提醒运维人员在方便时轮换该线上密码并重启 `backend` 容器。
- **验收标准**：仓库全文检索不再出现 `c39054e28f4c1b21`；`README.md` 结构完整无排版破坏。
- **验证命令**：
  ```bash
  git grep "c39054e28f4c1b21" || echo "OK: no plaintext password found"
  ```

### T2：修复 `<KeepAlive>` 切页后定时器与语音后台泄漏（对应 P0-2、P0-3）
- **前置依赖**：无
- **目标**：确保学生在数学/语文子模块切换 Tab 或离开学科页时，所有倒计时、自动出题定时器、自动报听写播放立即停止。
- **涉及文件**：
  - `frontend/src/components/MathModule.vue`
  - `frontend/src/components/ChineseModule.vue`
- **实现步骤**：
  1. 在 `MathModule.vue` 中导入 `onDeactivated`，抽取统一清理函数 `clearAllTimers()` 清理 `mathNextTimer`、`clockNextTimer`、`marketNextTimer` 和 `sprintTimer`（若冲刺正在进行则终止并置为非运行态或暂停，避免后台结算），在 `onDeactivated` 与 `onBeforeUnmount` 中同时调用。
  2. 在 `ChineseModule.vue` 中导入 `onDeactivated`：
     - 将 L1028 的匿名 `setTimeout(() => { pinyinLocked.value = false }, 1500)` 保存到变量 `pinyinUnlockTimer`；
     - 抽取 `cleanupSideEffects()` 调用 `stopDictationPlay()`、`stopSpeaking()`、`clearTimeout(pinyinNextTimer)`、`clearTimeout(pinyinUnlockTimer)`；
     - 在 `onDeactivated` 与 `onBeforeUnmount` 中同时调用。
- **验收标准**：
  - 60 秒冲刺进行中切到「乐园」或「语文」停留 5 秒以上，无后台音效、无异常结算 Toast；
  - 语文自动报听写播放中切到「描红」或「数学」，语音播报立即停止。
- **验证命令**：
  ```bash
  npm run test && npm run build
  ```

### T3：保护损坏的 `curriculum.json` 防止静默覆盖（对应 P0-4）
- **前置依赖**：无
- **目标**：启动时若 `curriculum.json` 解析失败，先留存带时间戳的损坏副本，禁止直接覆盖丢失数据。
- **涉及文件**：
  - `backend/server/index.mjs`
  - `scripts/test_backend.mjs`
- **实现步骤**：
  1. 在 `backend/server/index.mjs` `loadCurriculum()` 的 `catch (err)` 分支（L105–113）中，回退写入 `seed.json` 前，先将损坏文件复制/重命名为 `${DATA_FILE}.corrupt.${Date.now()}` 并输出明确的 `console.error` 告警路径。
  2. 在 `persistState()`（L178–183）中将固定临时文件名 `${DATA_FILE}.tmp` 改为 `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`，写入后再 `renameSync` 原子替换。
  3. 在 `scripts/test_backend.mjs` 增加测试用例：在临时 `dataDir` 写入损坏 JSON 后调用 `createAppServer()`，断言原损坏内容被保存至 `curriculum.json.corrupt.*` 且服务成功回退启动。
- **验收标准**：损坏文件不再静默消失，新增后端测试通过。
- **验证命令**：
  ```bash
  npm run test:backend
  ```

### T4：消除 `localStorage` 双份档案冗余并告警配额错误（对应 P0-5）
- **前置依赖**：无
- **目标**：将本地账号存储体积减半，并在 `QuotaExceededError` 时给出明确提示而非静默丢数据。
- **涉及文件**：
  - `frontend/src/store/app.js`
  - `scripts/test_frontend_logic.mjs`
- **实现步骤**：
  1. 在 `saveProfile()`（L466–468）中，确保 `acc.children[cid]` 已存完整档案后，不再向 `acc.profile` 重复写入第二份完整深拷贝（读取旧版存档时保留向后兼容逻辑 `ensureAccountChildren()`）。
  2. 改造 `saveLocalAccounts(acc)`（L408–412）：捕获异常后返回 `{ ok: false, error }`；若是 `QuotaExceededError`，通过 `showToast` 提示用户“本地存储空间已满，请先导出备份或清理历史记录”。
- **验收标准**：
  - 新保存的 `xiaobu_v2_accounts` 中不再重复写入与 `acc.children[activeChildId]` 相同的全量 `acc.profile`；
  - 兼容读取包含 `acc.profile` 的旧版 `localStorage` 数据；
  - 模拟 `setItem` 抛出 `QuotaExceededError` 时触发用户提示且不崩溃。
- **验证命令**：
  ```bash
  npm run test:frontend && npm run build
  ```

### T5：修复云端冲突合并后 `stateVersion` 二次自增与错误吞没（对应 P1-1）
- **前置依赖**：T4
- **目标**：确保多端冲突合并后本地与云端 `stateVersion` 对齐，且 `loadChildState` 真实异常不再被吞没。
- **涉及文件**：
  - `frontend/src/store/app.js`
  - `frontend/src/api/pb.js`
- **实现步骤**：
  1. 在 `store/app.js` 的 `saveProfile(markPending = true, { bumpVersion = true } = {})` 增加可选参数 `bumpVersion`。在 `syncNow()`（L502）写入冲突合并结果时传 `saveProfile(false, { bumpVersion: false })`，确保本地 `stateVersion` 与 `syncedVersion` 严格相等。
  2. 在 `api/pb.js`（L417）保留 404/空集合回退创建逻辑，但对网络异常、401/403 权限错误向上抛出而非 `catch {}` 静默吞没。
- **验收标准**：模拟一次云端冲突合并后，`store.profile.stateVersion === pb.getLastSyncedVersion(childId)`。
- **验证命令**：
  ```bash
  npm run test:frontend && npm run build
  ```

### T6：加固 `fetchFeedTheme` 定时器与响应体体积上限（对应 P1-3）
- **前置依赖**：无
- **目标**：防止远程内容源异常或超大响应导致定时器泄漏与内存尖峰。
- **涉及文件**：`backend/server/lib/content-pipeline.mjs`
- **实现步骤**：
  1. 将 `clearTimeout(timer)` 移入 `try ... finally`。
  2. 在读取响应 JSON 前检查 `content-length`（若存在且 > 1 MB 则拒绝），或先 `await res.text()` 并校验字节长度 ≤ 1 MB 后再 `JSON.parse`。
- **验收标准**：远程 feed 超时或返回 > 1 MB 文本时正常回退内置主题，无未清理句柄或进程 OOM。
- **验证命令**：
  ```bash
  npm run test:backend
  ```

### T7：PWA 离线音频缓存扩容与 `shared/term-meta.mjs` 去重（对应 P1-6、P2-1）
- **前置依赖**：无
- **目标**：防止 775 条音频被 Workbox LRU 淘汰，并消除学段能力推导重复代码。
- **涉及文件**：
  - `frontend/vite.config.js`
  - `frontend/src/data/curriculum.js`
- **实现步骤**：
  1. 在 `frontend/vite.config.js:98` 将 `xiaobu-audio-v1` 的 `expiration.maxEntries` 由 `600` 调整为 `2000`（`maxAgeSeconds` 保持 60 天）。
  2. 在 `frontend/src/data/curriculum.js` 删除重复定义的 `GRADE_CN`、`parseTermId`、`defaultCapabilitiesForTerm`（L159–179），改为直接从 `../../../shared/term-meta.mjs` 导入并 re-export。
- **验收标准**：构建产物 `sw.js` 中音频缓存上限为 2000；`curriculum.js` 导出签名不变。
- **验证命令**：
  ```bash
  npm run check:data && npm run test && npm run build:all
  ```

### T8：添加 GitHub Actions CI 自动门禁（对应 P2-2）
- **前置依赖**：T3、T4、T7
- **目标**：确保后续每次提交自动验证数据完整性、单测、后端集成测试及双端构建。
- **涉及文件**：新增 `.github/workflows/ci.yml`
- **实现步骤**：
  1. 在 `push` 和 `pull_request` 触发，运行环境 `ubuntu-latest` + Node 22。
  2. 依次执行：`npm ci` → `npm run check:data` → `npm run test` → `npm run build:all`。
  3. 校验 `frontend/dist/index.html` 与 `frontend/admin-dist/index.html` 均已生成。
- **验收标准**：YAML 语法合法，CI 步骤顺序与本地脚本完全一致。
- **验证命令**：
  ```bash
  npm run check:data && npm run test && npm run build:all
  ```

### T9（可选，按需排期）：后端静态压缩优化与发布快照回滚（对应 P1-5、P2-3）
- **前置依赖**：T3
- **目标**：为裸机/直连 `:8787` 部署提供静态文件 Gzip，并为 `curriculum.json` 增加最近 10 版滚动快照与一键回滚。
- **涉及文件**：`backend/server/lib/http.mjs`、`backend/server/index.mjs`、`frontend/admin/src/components/DataPanel.vue`
- **实现步骤**：
  1. `http.mjs` 中 `sendJson` 改为异步 `zlib.gzip`（promisify），`serveStaticFile` 对 `.js/.css/.html`（非 Range 请求）支持 gzip。
  2. `persistState()` 在覆盖前将旧版归档至 `backend/data/snapshots/rev_<rev>_<ts>.json`（保留最近 10 份），新增 `GET /manage-api/admin/snapshots` 与 `POST /manage-api/admin/snapshots/restore`（严格正则校验文件名防路径穿越）。
  3. `DataPanel.vue` 增加「历史版本快照」列表与恢复按钮。
- **验收标准**：带 `Accept-Encoding: gzip` 请求静态 JS 返回 gzip；可从快照成功回滚并触发 `audit.jsonl` 记录。
- **验证命令**：
  ```bash
  npm run test:backend && npm run build:admin
  ```

### T10（后续专项，建议单独开分支）：大文件模块拆分与 `rewards` ID 化（对应 P1-2、P2-4）
- **前置依赖**：T2、T4、T5、T7、T8
- **说明**：
  - `store/app.js`、`MathModule.vue`、`ChineseModule.vue` 的具体行号级拆分方案可独立推进（拆分 `state/sync/ledger/gamification/learning/auth/parent` 与 `math/`、`chinese/` 子组件）。
  - `rewards` 集合由按 `title` 匹配改为稳定 `id` 匹配涉及前后端数据结构与历史数据迁移，需先与项目负责人确认兼容策略后再动手。

---

## 4. 风险与回滚方案

| 任务 | 潜在风险 | 缓解措施 | 回滚方式 |
| --- | --- | --- | --- |
| **T2（`onDeactivated` 清理）** | 切回 `MathModule` / `ChineseModule` 时原正在做的题或状态可能被重置 | 仅停止定时器与音频播放，不清空已选单元、页码和已完成记录 | `git revert <commit>`，重新执行 `npm run build` |
| **T3（损坏文件备份）** | 磁盘空间极小时复制备份可能失败 | 备份逻辑包在独立 `try/catch` 内，失败不影响回退启动 | `git revert <commit>` |
| **T4（去除双份 `acc.profile`）** | 极老版本代码若回滚到旧版且只读 `acc.profile` 会看到旧快照 | 升级时保留一次读取迁移（`ensureAccountChildren`）；若需回滚代码，回滚前可通过「家长后台 → 导出备份 JSON」保留完整数据 | 恢复备份 JSON 或 `git revert <commit>` |
| **T5（`bumpVersion` 控制）** | 若遗漏其他调用方可能造成版本号不递增 | `bumpVersion` 默认值保持 `true`，仅在冲突合并回写处显式传 `false` | `git revert <commit>` |
| **T9（快照回滚接口）** | 文件名校验不严会导致路径穿越风险 | 严格限制正则 `^rev_\d+_\d+\.json$` 并使用 `isInside(SNAPSHOT_DIR, target)` 二次校验 | 关闭/回滚对应路由提交 |

---

## 5. 需要你确认的问题

在让 Agent 执行 **T1、T9、T10** 或调整部署配置前，请先确认以下 4 点：

1. **线上端口暴露（P1-4）**：当前生产环境是否依赖直接通过 `http://<服务器IP>:8787` 访问？如果全部流量已走 Caddy/Nginx 域名 HTTPS，建议将 `docker-compose.yml` 默认绑定改为 `127.0.0.1:8787:8787`。
2. **线上管理密码轮换（P0-1）**：`README.md` 中的密码（`c39054e28f4c1b21`）是否仍在生产环境生效？确认后请在服务器 `.env` 中更换新密码并重启容器。
3. **PocketBase `rewards` 集合兼容策略（P1-2）**：是否允许在 `rewards` 集合中新增 `client_id` 字段（或保留 `title` 同时按稳定 ID 同步），以彻底解决奖励改名/删除后的孤儿记录问题？
4. **近期迭代优先级**：T1–T8 均为低风险高确定性修复，建议优先批量合并；请确认 T10（大型文件拆分重构）是否需要紧接着作为下一阶段单独排期执行。
