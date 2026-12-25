# 小步成长乐园 V2.2 生产级加固、QA 10/10 全绿修复与架构轻量化 Agent 开发文档

> **基线提交**：`4092966702cd284dea1e47fd46bd7d3bbe86f610`  
> **实测体检结果**：`node scripts/qa-check-all.mjs` 当前 **8 / 10 通过**（2 项失败：`lion_stage_5.png` 缺失、`check_explore_data.mjs` 强耦合 `vue` 依赖）；同时发现 6 处音频停音遗漏、PWA 漏缓存 `/manage-api/papers`、111 处存量紧凑按钮、以及后端 `index.mjs`（1,044 行）安全响应头与异常兜底缺口。  
> **核心目标**：将全站推向**可长期稳定公网运行的生产级 V2.2 状态**，确保 `qa-check-all.mjs` 在纯 Node 环境 **10/10 全绿**，补齐离线 PWA 与后端安全防线，并完成巨型文件模块化瘦身。

---

## P0. 立即修复 2 项 QA 阻断失败（达成 10/10 全绿）

### P0.1 补齐阳光狮 5 阶立绘（修复 `qa [2/10]` 失败）
- **现状**：`frontend/public/assets/pets/` 下共有 19 张分阶图，唯独缺失 **`lion_stage_5.png`**（及 `evolution_chart_lion.jpg`）。
- **操作**：
  1. 将已生成的阳光狮 5 阶（荣耀黄金狮王）透明底 PNG 经 `scripts/process_pet_assets.py` 居中裁切至 `512×512px`（体积 `<= 80KB`、四角 `alpha === 0`），落盘为 `frontend/public/assets/pets/lion_stage_5.png`。
  2. 运行拼图脚本生成 `frontend/public/assets/pets/evolution_chart_lion.jpg` 并确认已清理旧版无用的 `evolution_chart.jpg`。
- **验收**：`qa [2/10]` 绿灯通过，20 张立绘齐全。

### P0.2 解耦 `explore/index.js` 的 `vue` 依赖（修复 `qa [4/10]` 失败）
- **根因**：`scripts/check_explore_data.mjs:7` 从 `../frontend/src/data/explore/index.js` 导入常量 `EXPLORE_CATEGORY_IDS`，而 `explore/index.js:4` 顶部 `import { ref } from 'vue'`，导致在未安装或未定位 `frontend/node_modules` 的纯 Node 环境下直接报错 `ERR_MODULE_NOT_FOUND: Cannot find package 'vue'`。
- **改造**：
  1. 参考 `frontend/src/data/englishBank/categories.js` 的写法，新建纯 JS 无框架依赖文件 **`frontend/src/data/explore/categories.js`**，导出 `EXPLORE_CATEGORIES`、`EXPLORE_CATEGORY_IDS`、`EXPLORE_TOTAL_BUILTIN`。
  2. `frontend/src/data/explore/index.js` 改为从 `./categories.js` 重导出上述常量。
  3. `scripts/check_explore_data.mjs:7` 改为 `import { EXPLORE_CATEGORY_IDS } from '../frontend/src/data/explore/categories.js'`。
- **验收**：在仓库根目录直接运行 `node scripts/qa-check-all.mjs`，`[4/10]` 与全部 10 项门禁 **10/10 绿灯通过**。

---

## P1. 音频停音闭环与 PWA 离线缓存补齐

### P1.1 补齐剩余 6 个高频发声组件的切页停音
以下 6 个组件调用了 `speak()` 但尚未接入 `stopSpeaking()` 自清理，需统一引入 `onDeactivated, onBeforeUnmount` 并在失活/卸载时调用 `stopSpeaking()`（同时清理组件内部连播队列或定时器）：
1. `frontend/src/components/EnglishVocabBank.vue`
2. `frontend/src/components/chinese/ChineseDictation.vue`（同时暂停自动报词 `setTimeout`）
3. `frontend/src/components/chinese/ChineseHanziWriter.vue`
4. `frontend/src/components/chinese/ChinesePinyinQuiz.vue`
5. `frontend/src/components/math/MathClockLab.vue`
6. `frontend/src/components/math/MathMarketGame.vue`

### P1.2 补齐 `frontend/vite.config.js` 的 Workbox 离线缓存规则
- **现状**：`vite.config.js` 已配置 `/manage-api/explore` 缓存，但**漏掉了新上线的 `/manage-api/papers`**，且未显式配置 `maximumFileSizeToCacheInBytes` 与 `/assets/pets/*.png` 的长期缓存策略。
- **修改（`frontend/vite.config.js` `workbox` 区块）**：
  1. 增加 `maximumFileSizeToCacheInBytes: 3 * 1024 * 1024`（防止后续词库/音频索引增长触发 Workbox 默认 2MB 打包中断）。
  2. 在 `runtimeCaching` 中新增：
     - **`/manage-api/papers`**：`NetworkFirst`（`networkTimeoutSeconds: 3`，`cacheName: 'xiaobu-papers-v1'`，`maxEntries: 60`，`maxAgeSeconds: 7 * 86400`），保障断网平板仍可打开近期同步过的真题卷。
     - **`/assets/pets/*.png`**：`CacheFirst`（`cacheName: 'xiaobu-pets-v1'`，`maxEntries: 30`，`maxAgeSeconds: 30 * 86400`），20 张宠物图二次打开 0ms 秒出。

---

## P2. 后端生产级安全加固与 `index.mjs` 路由模块化

### P2.1 安全响应头、缓存控制与默认密码强约束（`backend/server/lib/http.mjs` & `index.mjs`）
1. **安全头补齐（`lib/http.mjs` 公共响应头函数）**：
   - 保留现有 `X-Content-Type-Options: nosniff`、`X-Frame-Options: SAMEORIGIN`。
   - 新增 `Referrer-Policy: strict-origin-when-cross-origin` 与 `Permissions-Policy: camera=(), geolocation=()`（保留 `microphone=(self)` 以兼容英语跟读录音）。
   - 对所有 `/manage-api/admin/*` 响应强制附带 **`Cache-Control: no-store`**，防止反向代理或浏览器缓存管理员接口敏感数据。
2. **全局未捕获异常防静默崩溃（`backend/server/index.mjs`）**：
   - 在服务启动初始化处注册 `process.on('uncaughtException', ...)` 与 `process.on('unhandledRejection', ...)`，记录带时间戳的错误堆栈到 stderr（必要时写入 `backend/data/error.log` 轮转文件），避免单次异常导致进程静默挂死无迹可查。
3. **生产默认密码保护开关**：
   - 新增环境变量 `REQUIRE_STRONG_ADMIN_PASSWORD=1`：当开启且 `ADMIN_PASSWORD` 仍为 `admin123` 时，后端拒绝启动并输出明确整改提示（本地开发不设该变量则保持现有兼容）。

### P2.2 拆分 1,044 行的 `backend/server/index.mjs` 为按域路由模块
当前 `index.mjs` 已达 1,044 行（43KB），建议拆分为轻量入口 + 5 个领域路由模块（**保持所有 URL、状态码与响应体 100% 字节级一致**）：
```text
backend/server/
├── index.mjs                  # 仅保留配置加载、静态资源托管、全局鉴权与路由分发（< 280 行）
└── routes/
    ├── curriculum-routes.mjs  # /manage-api/curriculum, /sync/*, /admin/terms*, /export, /import, /reset, /snapshots
    ├── explore-routes.mjs     # /manage-api/explore*, /admin/explore*
    ├── papers-routes.mjs      # /manage-api/papers*, /admin/papers*
    ├── pipeline-routes.mjs    # /manage-api/packs, /admin/pipeline*
    └── audio-routes.mjs       # /manage-api/admin/audio/*
```
- **验收**：拆完后运行 `node scripts/test_backend.mjs`、`node scripts/test_explore_api.mjs`、`node scripts/test_papers_api.mjs`、`node scripts/test_migrate_terms.mjs` 全部 100% 通过。

---

## P3. 存量 111 处紧凑按钮分级触控治理（Tablet Polish）

`qa-check-all.mjs` `[7/10]` 已识别出全站仍有 **111 处** 存量紧凑按钮（未挂载 `tablet-touch-btn` / `admin-touch-btn`）。按影响面分两级清理，不搞一刀切破坏布局：
1. **核心学习高频交互按钮（优先清理，约 45 处）**：
   - 范围：做题选项、音频播放/重听、翻页、提交/下一题、弹窗确认/取消、筛选胶囊。
   - 动作：统一追加 `tablet-touch-btn`（学生端）或 `admin-touch-btn`（管理后台），保证 `@media (pointer: coarse) and (min-width: 768px)` 下 `>= 44×44px`。
2. **极低频辅助小标签（如“收起/展开”“清空”等，约 66 处）**：
   - 若视觉上不便拉高按钮外框，采用 **CSS 伪元素透明热区扩展类 `.touch-hit-expand`**（`position: relative` + `::after { content: ''; position: absolute; inset: -6px; }`），既保持小巧外观，又让触控点击面积达到 `>= 44px`。
3. **升级 `qa [7/10]` 门禁**：清理完成后，将 `qa-check-all.mjs` 中存量按钮的警告阈值收紧为 `<= 10`（带显式白名单注释的微按钮除外）。

---

## P4. 前端 4 个超 45KB 巨型组件模块化减负（可选维护优化）

以下 4 个组件超过 44KB，按“零行为变化”原则分步拆出纯展示子组件并用 `defineAsyncComponent` 延迟加载非首屏标签页，降低内存与维护复杂度：
1. `ParentDashboard.vue` (52KB) → 拆出 `ParentDiagnosisOverview.vue`、`ParentCustomCurriculum.vue`、`ParentAccountSettings.vue`。
2. `MathPaperModule.vue` (51KB) → 拆出 `MathPaperHall.vue`（卷库大厅）与 `MathPaperRunner.vue`（答题与批改），与 `SubjectPaperHall/Runner` 保持对称结构。
3. `EnglishModule.vue` (47KB) → 将「听音选图 / 词义连连看 / 字母拼词」3 个小游戏拆至 `components/english/EnglishWordGames.vue`。
4. `MathInteractive.vue` (44KB) → 将早期内置的 4 个老玩法（凑十/破十/天平/乘法积木）按需迁移到 `components/math-interactive/LegacyLabs.vue`，使 `MathInteractive.vue` 外壳瘦身至 `< 220` 行。

---

## 推荐执行顺序与总验收命令

1. **第一批（必须先做，预计 20 分钟）**：执行 **P0（补 `lion_stage_5.png` + 拆 `explore/categories.js`）** + **P1（6 处停音 + `vite.config.js` 离线缓存）**。
2. **第二批（生产稳健，预计 40 分钟）**：执行 **P2（后端安全头/异常日志/路由拆分）** + **P3（紧凑按钮 `.touch-hit-expand` 收口）**。
3. **第三批（架构保洁，按需执行）**：执行 **P4（4 个巨型组件轻量化拆分）**。

**最终全绿验收命令**：
```bash
node scripts/qa-check-all.mjs
node scripts/test_backend.mjs && node scripts/test_explore_api.mjs && node scripts/test_papers_api.mjs && node scripts/test_migrate_terms.mjs
cd frontend && npm run build
cd ../admin && npm run build
```

---

## 实施状态回填（2026-12-25 · Commit `892652c`）

| 任务编号 | 状态 | 核心改动与验证结果 | 备注 / 遗留 |
| :--- | :--- | :--- | :--- |
| **P0.1 补齐阳光狮 5 阶立绘** | **已完成** | 生成「荣耀黄金狮王」立绘经 `scripts/process_pet_assets.py` 处理为 `frontend/public/assets/pets/lion_stage_5.png`（`512×512`、`alpha=[0,0,0,0]`、`44.6 KB`）并重建 `evolution_chart_lion.jpg`（`53.3 KB`）。验证：20/20 宠物立绘通过门禁，`qa [2/7]` 绿灯；线上 `/assets/pets/lion_stage_5.png` 与 `evolution_chart_lion.jpg` 均返回 `200`。 | — |
| **P0.2 解耦 `explore/index.js` 的 `vue` 依赖** | **已完成** | 新增纯 ESM 常量文件 `frontend/src/data/explore/categories.js`，`explore/index.js` 重导出，`scripts/check_explore_data.mjs` 改从 `./categories.js` 导入。验证：纯 Node 执行 `node scripts/check_explore_data.mjs` 通过（160 篇 + 30 篇时令卡），`qa [4/7]` 绿灯。 | — |
| **P1.1 补齐 6 个高频发声组件停音** | **已完成** | `EnglishVocabBank.vue`、`ChineseDictation.vue`（整合在 `stopDictationPlay` 中）、`ChineseHanziWriter.vue`、`ChinesePinyinQuiz.vue`、`MathClockLab.vue`、`MathMarketGame.vue` 均在失活/卸载时调用 `stopSpeaking()` 并清理定时器。验证：`npm run build:all` 与 `test:tablet` 24/24 通过。 | 未在真实 iPad Safari/WebView 实测播放中断手感。 |
| **P1.2 Workbox 离线缓存补齐** | **已完成** | `frontend/vite.config.js` 增加 `maximumFileSizeToCacheInBytes: 3 * 1024 * 1024`，在通用 `/manage-api/` `NetworkOnly` 之前新增 `/manage-api/papers` `NetworkFirst`（`xiaobu-papers-v1`）与 `/assets/pets/*.png` `CacheFirst`（`xiaobu-pets-v1`）。验证：构建后 `frontend/dist/sw.js` 含两条缓存策略名，`precache 140 entries`。 | 说明：原文档提及“已缓存 `/manage-api/explore`”，实际源码此前对 `/manage-api/` 均为 `NetworkOnly`；探索馆离线缓存由 `localStorage` 承担。 |
| **P2.1 后端安全加固** | **已完成** | `backend/server/lib/http.mjs` 强制 `/manage-api/admin/*` 使用 `Cache-Control: no-store`（基础安全头 `Referrer-Policy` / `Permissions-Policy` 与 CSP 已于 V2.3 `23d5f7d` 落盘）；`backend/server/index.mjs` 新增 `REQUIRE_STRONG_ADMIN_PASSWORD=1` 强密码检查，并在服务启动入口注册 `uncaughtException` / `unhandledRejection` 日志轮转（`backend/data/error.log`，>2MB 轮转 `.1`）。验证：`REQUIRE_STRONG_ADMIN_PASSWORD=1` 拒绝 `admin123` 单测断言通过；线上 `/manage-api/admin/papers` 返回 `401` 且 `Cache-Control: no-store`。 | — |
| **P2.2 拆分 `backend/server/index.mjs`** | **已完成** | 拆分为 261 行轻量入口 + 5 个领域路由模块（`backend/server/routes/{curriculum,explore,papers,pipeline,audio}-routes.mjs`）。验证：`test_backend.mjs`、`test_explore_api.mjs`、`test_papers_api.mjs`、`test_migrate_terms.mjs` 共 15 项（以及全量测试 47/47）全部通过。 | — |
| **P3 存量 111 处紧凑按钮触控治理** | **已完成** | 在 `frontend/src/style.css` 与 `frontend/admin/src/style.css` 新增 `.touch-hit-expand`（纵向扩展 `top/bottom: -8px`，`left/right: 0`，避免胶囊按钮横向溢出与相邻遮挡，`:not(.absolute):not(.fixed)` 保护绝对定位按钮）；覆盖 34 个 `.vue` 文件共 111 处紧凑按钮；`qa-check-all.mjs` `[7/7]` 识别 `touch-hit-expand` 并收紧阈值为 `<= 10`。验证：`qa [7/7]` 通过（剩余未扩展 **0 处**）；首次 `test:tablet` 检出 `inset: -6px` 致胶囊 `scrollW` 溢出 6px，已改为纯纵向扩展并复测 **24/24 全部通过**。 | — |
| **P4 4 个超 45KB 组件模块化拆分（可选）** | **已完成（`534d4b6`）** | 按“零行为变化”原则拆出 7 个子组件并按需异步懒加载：`MathInteractive.vue`（982→219 行，拆出 `LegacyLabs.vue`）、`EnglishModule.vue`（1,182→286 行，拆出 `EnglishWordGames.vue`）、`MathPaperModule.vue`（1,214→224 行，拆出 `MathPaperHall.vue` 与 `MathPaperRunner.vue`）、`ParentDashboard.vue`（1,216→137 行，拆出 `ParentDiagnosisOverview.vue` / `ParentCustomCurriculum.vue` / `ParentAccountSettings.vue`）。验证：`npm run qa` **10/10**、全量测试 **47/47**、`build:all`（`precache 147 entries`）、`check:bundle`（`index-BdCDJAwH.js gzip=75.50 kB`，`EnglishModule` 95.57→72.70 kB）、`test:tablet` **24/24**、Playwright P4 四大模块冒烟 **0 报错**；线上镜像 `sha256:f204f0d2a9b4730912fd70df0bc453ed9d41ea5b1a6ae3f1c873a308c562a28a` 已生效。 | — |

### 发布与全绿验收摘要
- **代码提交**：`892652c`（已推送 `origin/main`，50 个文件）
- **QA 门禁**：`npm run qa` **10 / 10 项全部通过**（含 `2/7` 20/20 宠物 PNG、`4/7` 探索馆解耦、`7/7` 剩余未扩展紧凑按钮 0 处）
- **测试与构建**：`npm run check:data`、`test_unit.mjs`、`node --test --test-concurrency=1 ...` **47/47 通过**、`npm run build:all`、`npm run check:bundle`（`index-xEOK3Zjp.js raw=228.98 kB / gzip=75.47 kB`）、`npm run test:tablet` **24/24 通过**
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` → `120.27.157.65` 容器 `xiaobu-backend` 已更新，镜像 `sha256:2aa17b9d70d392fe064c7d9296cca8602606855dd909360c0b8aa643cf78d2a3`（回滚镜像：`sha256:b369698df5cd18448ce1c89fc55e6bb086fa5973aef9e256fbe844b7e60fed35`）
- **线上验证**：`lion_stage_5.png` (`200`, `45,674 B`)、`evolution_chart_lion.jpg` (`200`, `54,630 B`)、`/manage-api/health` (`200`, `no-store`)、`/manage-api/curriculum` (`200`)、`/manage-api/papers` (`200`)、`/manage-api/explore` (`200`)、`/manage-api/admin/papers` (`401`, `no-store`)。
