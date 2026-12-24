# 小步成长乐园（xiaobukuaipao）第四轮深挖：护眼防绕过、部署加固与 V4 演进 Agent 开发文档

- **适用仓库**：`zhuxiaohao/xiaobukuaipao`（基线 commit `2dd4699`，V2.0.0）
- **文档定位**：聚焦前三轮未覆盖的系统盲区——**儿童护眼锁防绕过、systemd/Nginx 生产部署安全、PWA 跨日待机翻篇、自动备份运维脚本、前后端公共工具收口，以及 V4 家庭混合学习演进**。
- **编制日期**：2026-12-24（Task 1–6 已于 2026-12-24 全部实施、通过校验与构建并部署上线）

## 执行状态回填（2026-12-24）

| 任务 | 状态 | 改动文件 | 验证结果 |
| --- | --- | --- | --- |
| **Task 1：护眼倒计时与防刷新绕过** | ✅ 已完成 | `frontend/src/App.vue`、`frontend/src/components/AppHeader.vue` | 按 `childId` 持久化 `xiaobu_v2_eye_<childId>`、`Date.now()` 增量计时、禁用孩子免验证暂停、`npm run build:all` 通过 |
| **Task 2：systemd 与 Nginx 加固** | ✅ 已完成 | `deploy/xiaobu-backend.service`、`deploy/nginx/xbkp.21weixiao.com.conf`、`DEPLOY.md` | 非 root `xiaobu` 用户、`TRUST_PROXY=1`、`HOST=127.0.0.1`、沙箱限制、HSTS、`client_max_body_size 5m` 及登录限流注释模板 |
| **Task 3：PWA 待机跨日自动翻篇** | ✅ 已完成 | `frontend/src/store/sync.js`、`frontend/src/store/app.js`、`frontend/src/App.vue` | 导出 `checkDayRollover()`，在 `visibilitychange`/`focus` 自动触发重置今日任务并拉取当日包 |
| **Task 4：自动备份与轮转脚本** | ✅ 已完成 | `deploy/backup.sh`、`DEPLOY.md` | 支持 `backend/data` 打包、SQLite 热备份回退、SHA-256 与 14 天清理，已补 crontab 文档 |
| **Task 5：公共日期与随机工具收口** | ✅ 已完成 | `shared/date-rng.mjs`、`frontend/src/store/state.js`、`frontend/src/utils/game.js`、`frontend/src/utils/daily.js`、`backend/server/lib/content-pipeline.mjs`、`scripts/test_frontend_logic.mjs` | 4 处重复实现收口至 `shared/date-rng.mjs`，新增单元测试通过 |
| **Task 6：PWA 温和更新提示** | ✅ 已完成 | `frontend/vite.config.js`、`frontend/src/App.vue` | 改为 `registerType: 'prompt'` + `virtual:pwa-register` 底部非阻塞更新横幅 |
| **方向 1：混合学习印刷工坊** | ✅ 已完成 | `frontend/src/components/PrintWorksheetModal.vue`、`frontend/src/components/ParentDashboard.vue` | 支持田字格听写空白纸、到期错题重练卷（含答案页）、固定种子口算 50 题速算纸 |
| **方向 2：数学自由教具箱** | ✅ 已完成 | `frontend/src/components/math/MathSandbox.vue`、`frontend/src/components/MathModule.vue` | 复用 `ClockSVG`/`CounterSVG`/`NumberBondSVG`/`FractionBarSVG`/`AreaGridSVG`/`VerticalCalcBoard` 无计时自由演示 |
| **方向 3：周末成长信箱与诊断面板** | ⏭️ 暂不实施 | — | 按用户要求本次跳过 |

---

## 0. 本轮新核实的问题清单（精确到文件与行号）

| 优先级 | 类别 | 文件与位置 | 现状、影响与依据 | 收益 | 成本 |
| --- | --- | --- | --- | --- | --- |
| **P0** | 安全/产品核心 | `frontend/src/App.vue:85-148` | **护眼硬锁屏可一键绕过**：1) `eyeSecondsLeft` 仅存内存 `ref`，孩子点一下刷新页面或重开 PWA 即刻满血重置 15 分钟；2) 顶部护眼胶囊点击 `toggleEye()`（L100-102）无任何家长验证即可直接暂停倒计时；3) `setInterval(..., 1000)` 递减在息屏/切后台时易漂移。 | 高 | 低 |
| **P0** | 部署安全 | `deploy/xiaobu-backend.service:5-19` | 裸机 systemd 部署存在 3 项高危配置：1) 未指定 `User=`/`Group=`，默认以 **root** 运行 Node 与 Python 子进程（而 `Dockerfile:65` 已用 `USER node`）；2) 漏配 `Environment=TRUST_PROXY=1`，在 Nginx 反代下 `auth.clientIp()` 全员识别为 `127.0.0.1`，单人输错 8 次锁死全部管理员；3) 固定 `HOST=0.0.0.0` 覆盖 `.env`，在反代模式下直接把 8787 暴露到公网网卡。 | 高 | 低 |
| **P1** | Bug/稳定性 | `frontend/src/store/app.js` & `frontend/src/App.vue` | **PWA 常驻待机跨日不翻篇**：平板息屏到次日点亮（不刷新页面）时，未在 `visibilitychange` 检测 `todayStr() !== store.profile.lastDate`，导致今日打卡、每日任务、每日一练计数仍停留在前一天。 | 高 | 低 |
| **P1** | 运维可靠性 | `deploy/`（缺失） | `backend/data/` 与 `pb_data/` 承载全量题库与云端档案，但仓库无自动化定时备份与滚动清理脚本，服务器磁盘故障或误操作风险高。 | 高 | 低 |
| **P1** | 部署安全 | `deploy/nginx/xbkp.21weixiao.com.conf:32-71` | 缺少 `Strict-Transport-Security`（HSTS）响应头；缺少针对 `/manage-api/admin/login` 的 Nginx 层 `limit_req` 限流；`client_max_body_size 16m` 与后端 `http.mjs:8` 的 `4MB` 上限不一致。 | 中 | 低 |
| **P2** | 可维护性 | `store/app.js:31`、`utils/daily.js:10,26`、`utils/game.js:6`、`content-pipeline.mjs:18` | `localDateStr()` 在 4 个文件中重复实现，`mulberry32()` / `shuffle()` 在前后端重复实现，增加维护与跨端行为漂移风险。 | 中 | 低 |
| **P2** | 体验/防丢进度 | `frontend/vite.config.js:44` | Workbox 采用 `registerType: 'autoUpdate'`，新版本发布时静默激活可能导致孩子做题中途页面状态与新 chunk 不一致。 | 中 | 低 |

---

## 1. Agent 执行总规约

1. **单 Task 独立提交与验证**：每次仅执行 1 个 Task，不顺手修改无关文件。
2. **零破坏性兼容**：保持既有 `/manage-api/*` 契约、旧版 JSON 备份导入及本地多账号数据兼容。
3. **标准验证门禁**：
   ```bash
   npm run check:data && npm run test && npm run build:all
   ```

---

## 2. 详细开发任务（按执行顺序）

### Task 1：加固护眼倒计时与防刷新绕过机制（P0）
- **目标**：让护眼硬锁屏真正防儿童绕过，刷新页面或息屏后状态准确持久化。
- **涉及文件**：`frontend/src/App.vue`、`frontend/src/components/AppHeader.vue`、`frontend/src/components/EyeLockModal.vue`、`scripts/test_frontend_logic.mjs`
- **实现步骤**：
  1. 在 `localStorage` 按 `childId` 持久化护眼状态（key：`xiaobu_v2_eye_<childId>`），字段：`{ date, remainingSec, locked, lastActiveAt }`。
  2. 将 `eyeTimer` 由每秒 `--` 改为基于 `Date.now()` 增量计算（每次 `visibilitychange` 隐藏时落盘当前 `remainingSec`，回到前台或进入应用时恢复；仅前台活跃使用期间扣减，锁屏态 `locked: true` 在页面刷新后**立即重新弹出 `EyeLockModal`**）。
  3. 调整顶部护眼胶囊点击行为（`AppHeader.vue` + `App.vue:100`）：孩子点击护眼胶囊时不再直接暂停计时，改为弹出轻提示“护眼计时中，如需调整请到家长后台”，或仅允许通过家长乘法锁验证后暂停。
  4. 仅在家长于 `EyeLockModal` 输入正确乘法答案解锁后，才将 `locked` 置为 `false` 并重置 `remainingSec = eyeLimitMin * 60`。
- **验收标准**：
  - 触发护眼锁屏后按 F5 刷新页面，锁屏弹窗依然立即显示且无法操作底层页面；
  - 孩子点击顶部护眼胶囊无法直接暂停计时；
  - 家长解锁后正常续时并写入新倒计时。
- **验证命令**：`npm run test:frontend && npm run build`

### Task 2：加固裸机 systemd 服务与 Nginx 反代配置（P0 / P1）
- **目标**：修复 root 运行、反代真实 IP 失效导致的全局误锁及端口公网暴露隐患。
- **涉及文件**：`deploy/xiaobu-backend.service`、`deploy/nginx/xbkp.21weixiao.com.conf`、`DEPLOY.md`
- **实现步骤**：
  1. 修改 `deploy/xiaobu-backend.service`：
     - 新增专用非 root 用户配置（`User=xiaobu`、`Group=xiaobu`，并在 `DEPLOY.md` 补充 `useradd -r -s /sbin/nologin xiaobu` 说明）；
     - 新增 `Environment=TRUST_PROXY=1`；
     - 将默认 `Environment=HOST=127.0.0.1`（避免直接暴露 8787 到公网，若需直连可在 `.env` 覆盖）；
     - 补充 systemd 沙箱指令：`NoNewPrivileges=true`、`PrivateTmp=true`、`ProtectSystem=strict`、`ReadWritePaths=/opt/xiaobukuaipao/backend/data /opt/xiaobukuaipao/backend/audio`。
  2. 修改 `deploy/nginx/xbkp.21weixiao.com.conf`：
     - 补充 `add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`；
     - 将 `client_max_body_size` 与后端对齐为 `5m`（预留少量 multipart/JSON 余量）；
     - 补充注释示例：针对 `location = /manage-api/admin/login` 配置 `limit_req` 防爆破。
- **验收标准**：`systemd-analyze verify`（如可用）无语法报错，Nginx 配置片段逻辑清晰无冲突。
- **验证命令**：`git diff deploy/`

### Task 3：PWA 常驻待机跨日自动翻篇机制（P1）
- **目标**：平板息屏过夜后次日直接唤醒，自动重置当日任务/打卡/每日一练状态，无需手动刷新。
- **涉及文件**：`frontend/src/store/app.js`、`frontend/src/App.vue`、`scripts/test_frontend_logic.mjs`
- **实现步骤**：
  1. 在 `store/app.js` 导出 `checkDayRollover()`：对比 `todayStr()` 与 `store.profile.lastDate`，若已跨日则：
     - 重置 `dailyTasks = { math: 0, chinese: 0, english: 0 }`；
     - 重置 `dailyExtra` 与 `claimedQuests` 为当日初始态；
     - 更新 `lastDate = today` 并追加 `historyDates`；
     - 调用 `saveProfile(true)` 并触发 `refreshPacks({ silent: true })` 拉取当日最新「每日一练」包。
  2. 在 `App.vue` 的 `visibilitychange`（`document.visibilityState === 'visible'`）与 `window.focus` 事件中调用 `checkDayRollover()`。
- **验收标准**：`test_frontend_logic.mjs` 模拟 `lastDate = '2026-12-23'`、当前日期 `'2026-12-24'` 调用 `checkDayRollover()` 后，三科今日任务清零且不丢失历史 `stats` 与 `dailyRecords`。
- **验证命令**：`npm run test:frontend && npm run build`

### Task 4：生产数据自动备份与安全恢复脚本（P1）
- **目标**：为自托管家庭/学校服务器提供开箱即用的每日自动备份与 14 天轮转方案。
- **涉及文件**：新增 `deploy/backup.sh`、更新 `DEPLOY.md`
- **实现步骤**：
  1. 编写 `deploy/backup.sh`（POSIX/Bash，支持 `BACKUP_DIR` 与 `RETENTION_DAYS=14` 环境变量）：
     - 将 `backend/data/`（`curriculum.json`、`packs.json`、`audit.jsonl`）打包为 `xiaobu-data-YYYYMMDD-HHMMSS.tar.gz`；
     - 若存在 `pb_data/data.db`，优先使用 `sqlite3 pb_data/data.db ".backup ..."`（无 `sqlite3` 时回退 `cp` 并打印提示）安全热备份 PocketBase 数据库，避免直接拷贝导致 SQLite 锁或脏页；
     - 自动删除超过 `RETENTION_DAYS` 天的历史压缩包，输出备份文件大小与 SHA-256 校验值。
  2. 在 `DEPLOY.md` 增加 crontab 每日凌晨 3 点定时执行示例与单命令恢复流程。
- **验收标准**：`bash -n deploy/backup.sh` 语法检查通过；本地模拟目录运行可成功产出压缩包与校验文件。
- **验证命令**：`bash -n deploy/backup.sh`

### Task 5：前后端公共日期与随机工具收口至 `shared/`（P2）
- **目标**：消除 `localDateStr`、`mulberry32`、`shuffle` 在 4 个文件中的重复维护。
- **涉及文件**：新增 `shared/date-rng.mjs`；更新 `frontend/src/store/app.js`、`frontend/src/utils/daily.js`、`frontend/src/utils/game.js`、`backend/server/lib/content-pipeline.mjs`
- **实现步骤**：
  1. 在 `shared/date-rng.mjs` 导出纯函数：`localDateStr`、`hashSeed`、`mulberry32`、`shuffle`、`randInt`、`pickN`。
  2. 在上述 4 个文件中移除重复实现，改为从 `shared/date-rng.mjs` 导入（保持原有对外导出名不变，如 `gameDateStr` 可直接 `export { localDateStr as gameDateStr }`）。
- **验收标准**：所有既有单测与后端集成测试零改动全绿。
- **验证命令**：`npm run test && npm run build:all`

### Task 6：PWA 温和更新提示（防做题中途热重载丢进度）（P2）
- **目标**：新版本发布时在非答题间隙提示用户点击刷新，避免静默切换破坏当前做题会话。
- **涉及文件**：`frontend/vite.config.js`、`frontend/src/App.vue`、`frontend/src/components/ToastHost.vue`
- **实现步骤**：
  1. 在 `frontend/vite.config.js:44` 将 `registerType` 调整为 `'prompt'`（或保留 `autoUpdate` 但通过 `virtual:pwa-register` 监听 `onNeedRefresh`）。
  2. 在 `App.vue` 注册 `registerSW({ onNeedRefresh() { ... } })`，在页面顶部或底部显示非阻塞横幅：「✨ 发现新版本小步成长乐园，做完当前题可点此刷新升级」，点击后调用 `updateSW(true)`。
- **验收标准**：`npm run build` 成功生成 `sw.js`，无 `virtual:pwa-register` 类型或构建报错。
- **验证命令**：`npm run build`

---

## 3. V4 长期产品演进方向（高差异化自由发挥）

以下 3 个方向直击小学家庭学习的真实痛点，建议在完成 P0/P1 稳定性加固后按需推进：

### 方向 1：「少盯屏、多纸面」混合学习印刷工坊（Print Studio）
- **场景痛点**：家长非常希望孩子既能享受互动学习的趣味，又能保留纸笔书写习惯、保护视力。
- **落地方案**：新增 `frontend/src/components/PrintWorksheetModal.vue`，利用纯前端 `@media print` 专用 A4 排版样式，一键生成并打印 3 种纸质材料：
  1. **本单元田字格听写空白纸**（按当前语文单元自动排版，带拼音格可选）；
  2. **本周到期错题重练卷**（从 `wrongQuestions` 自动抽取到期错题并附答案页，家长撕下答案页批改）；
  3. **20/100 以内口算 50 题速算纸**（基于固定种子生成，右上角印种子编号方便核对答案）。

### 方向 2：电子白板「数学自由教具箱」（Math Sandbox）
- **场景痛点**：仓库里 `frontend/src/components/math-paper/` 已经沉淀了 10 个非常精良的 SVG 教具（时钟 `ClockSVG`、计数器 `CounterSVG`、数的分合 `NumberBondSVG`、立体方块 `IsometricCubesSVG` 等），目前却被锁死在固定试卷题目里。
- **落地方案**：在数学乐园新增一个无计时、无打分的「🧰 自由教具箱」子入口，让家长晚上辅导学校纸质作业时，可以直接拖出可自由拨动的钟表、可自由增减珠子的计数器、可拆分的凑十小棒，把 App 升级为家庭辅导电子教具盒。

### 方向 3：家长端「周末成长信箱」与一键诊断面板
- **成长信箱**：每周日晚自动汇总本周亮点（如“本周消灭了 8 只错题怪兽”“连续打卡 5 天”），支持家长写一句简短鼓励话存进孩子档案；周一孩子打开「今日乐园」弹出小步龙送信封动画，把冰冷的数据变成亲子情绪价值。
- **一键脱敏诊断面板**：在家长后台底部折叠区展示当前环境状态（PWA 模式、在线状态、远程题库版本、音频缓存命中/降级统计、IndexedDB 录音条数、最近 10 条错误日志），支持「一键复制诊断信息」，极大降低家庭多设备排查成本。

---

## 4. 给编程 Agent 的标准派单模板

```text
请阅读仓库中的 `xiaobukuaipao-v4-hardening-and-evolution-spec.md`。
本次请仅执行 **Task 1**（加固护眼倒计时与防刷新绕过机制）：
1. 先查看 `frontend/src/App.vue`、`AppHeader.vue`、`EyeLockModal.vue` 现有代码，列出最小改动方案；
2. 实现按 `childId` 持久化的护眼倒计时与锁屏恢复逻辑，移除孩子侧免验证暂停；
3. 在 `scripts/test_frontend_logic.mjs` 补充护眼倒计时与刷新恢复单元测试；
4. 运行 `npm run check:data && npm run test && npm run build:all` 验证全绿并输出改动摘要。
```
