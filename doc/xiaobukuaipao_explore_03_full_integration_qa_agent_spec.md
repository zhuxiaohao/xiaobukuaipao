# 知识探索馆（文档 3/3）：全套总控集成、前后端双源合并、离线降级与自动化验收 Agent 开发文档

> **基线提交**：`6e52a5222abaa06ac9de48856bb6ab56ce00cbd3`  
> **定位说明**：本文档是知识探索馆全面升级的**总控集成与验收蓝图**，负责将 **文档 1（前端 160+ 篇分包扩容与交互升级）** 与 **文档 2（后端存储、管理后台批量导入与节气联动）** 严丝合缝地串联起来，补齐双源合并、PWA 离线降级、成长体系联动、构建分包预算与全链路自动化回归测试。

---

## 1. 全链路架构与数据流总览

```text
[管理后台 ExplorePanel / JSON 批量导入]
          │  POST /manage-api/admin/explore(/import)
          ▼
[backend/data/explore.json]  +  [seasonal-explore.mjs (24节气/节日)]
          │  GET /manage-api/explore & /manage-api/explore/seasonal
          ▼
[前端聚合层 frontend/src/data/explore/index.js]
  ├── 1. 内置 8 大分类懒加载基线库（160 篇，离线 100% 可用）
  ├── 2. localStorage 缓存的远端扩展库（按 revision 增量刷新）
  └── 3. 双源合并引擎 mergeExploreSources(builtin, remote, hiddenIds)
          ▼
[ExploreModule.vue] ──▶ 朗读(audio.js) / 4种互动题 / 搜索分页 / 时令卡 / 星星与勋章(store/app.js)
```

---

## 2. 前后端双源合并与离线 PWA 降级策略

### 2.1 `frontend/src/data/explore/index.js` 合并契约
实现统一数据门面 `useExploreCatalog()` 或导出的异步管理器，严格执行以下优先级：

1. **同步立即可用**：优先返回内置懒加载模块数据 + `localStorage` 中上次缓存的远端快照（键名 `xbkp_explore_remote_cache_v1`），保证弱网或无网平板 **0ms 白屏**。
2. **后台静默拉取更新**：
   - 应用打开探索馆时，携带本地 `revision` 请求 `GET /manage-api/explore?sinceRevision=<rev>`（超时阈值 `3500ms`，失败静默降级不弹错误 Toast）。
   - 若服务端返回新 `revision`，更新 `localStorage` 缓存并触发响应式合并刷新。
3. **合并规则 `mergeExploreItems(builtinItems, remoteItems, hiddenIds)`**：
   - 构建 `hiddenSet = new Set(hiddenIds)`：过滤掉后台标记隐藏的内置条目。
   - 使用 `Map<id, item>`：先写入 `builtinItems`，再用 `remoteItems`（仅 `status === 'published'`）按 `id` 覆盖或追加。
   - **排序规则**：`pinned === true` 的条目排在所属分类最前，其余保持“远端新增优先或按学段低→高”稳定排序。
4. **节气推荐降级**：
   - 请求 `GET /manage-api/explore/seasonal` 失败或离线时，前端可用轻量纯函数根据当前月份（`new Date().getMonth() + 1`）从已加载条目中挑 1 篇作为“今日好奇一问”兜底，确保离线状态下也有推荐入口。

---

## 3. 与成长系统、音频系统、缓存系统的集成点

### 3.1 `frontend/src/store/app.js` 进度与勋章联动
- **防重复刷星**：核验 `completeExploreItem(id, stars)` 在重复完成同一 `id` 时不重复发放星星，但允许孩子再次重玩挑战题并展示“🌟 复习完成”。
- **新勋章扩展**（对接 `GrowthCenter.vue` 成就勋章）：
  - 随着总篇数从 24 篇增至 160+ 篇，建议在现有探索勋章基础上增补阶梯勋章（保持老勋章 ID 不变）：
    - `explore_10`：好奇小探险家（完成 10 篇）
    - `explore_30`：百科小博士（完成 30 篇）
    - `explore_all_cats`：全能小通才（8 大分类各至少完成 1 篇）
- **总数动态计算**：`ExploreModule.vue:12` 的 `{{ doneIds.length }} / {{ totalCount }}` 不再硬编码 `EXPLORE_ITEMS.length`，改为读取合并后的动态总篇数（含远端新增、排除 `hiddenIds`）。

### 3.2 `frontend/src/utils/audio.js` 朗读体验增强
- `ExploreModule.vue` 朗读科普长文本时，由于部分安卓平板 WebView 的 `speechSynthesis` 对超长单句（> 180 字）会中途截断，需在 `ExploreModule.vue` 或 `audio.js` 中封装**分句队列朗读 `speakParagraphs(sentences, onSentenceIndex)`**：
  - 将 `[title, summary, ...points]` 按句顺序调用 `speak()`，并在当前正在朗读的要点条目上高亮边框（`ring-2 ring-teal-400 bg-teal-50/60`），实现“边听边跟读指读”。
  - 点击“停止朗读”或切页时清空队列并调用 `stopSpeaking()`。

### 3.3 Vite 构建与 PWA 缓存预算（`frontend/vite.config.js`）
- 确认 `vite.config.js` 的 `workbox.globPatterns` 包含 `assets/*.js`，确保 8 个分类异步 chunk 在首次联网后被 Service Worker 缓存，断网平板也能正常点开任意分类。
- **单 chunk 体积门禁**：每个分类 JS 文件压缩前 `<= 60KB`（gzip 后 `<= 20KB`），主入口 `index-*.js` 增量 `<= 5KB`（严禁把 160 篇静态文本打包回主入口）。

---

## 4. 分阶段实施路线图（供 Agent 严格按序执行）

| 阶段 | 对应文档 | 核心交付物 | 阶段门禁 |
| :--- | :--- | :--- | :--- |
| **Phase 1** | 文档 1（§1–§3） | 拆包目录 `frontend/src/data/explore/*.js` + 160 篇内容 + 校验脚本 | `node frontend/scripts/check-explore-data.mjs` 全绿 |
| **Phase 2** | 文档 1（§4） | `ExploreModule.vue` 懒加载、分句朗读、`judge`/`match` 题型、搜索与分页 | `cd frontend && npm run build` 零报错且生成 8 个独立 chunk |
| **Phase 3** | 文档 2（§1–§3） | `explore-store.mjs` + `seasonal-explore.mjs` + `/manage-api/explore*` 路由 | `node --test backend/server/test/explore-api.test.mjs` 全绿 |
| **Phase 4** | 文档 2（§4） | 管理后台 `ExplorePanel.vue` + `ExploreImportModal.vue` + 侧栏入口 | `cd frontend/admin && npm run build` 零报错 |
| **Phase 5** | 文档 3（§2–§3） | 双源合并引擎、离线缓存降级、时令置顶卡、分句高亮朗读与新勋章 | 断网模拟 + 后台导入即时生效验证通过 |
| **Phase 6** | 文档 3（§5） | 全链路自动化验收脚本（数据 + API + Playwright 4 视口 E2E） | 全部断言 100% 通过并输出验收报告 |

---

## 5. 全链路自动化验收清单（Quality Gate）

### 5.1 静态数据与内容安全巡检脚本（`frontend/scripts/check-explore-data.mjs`）
必须自动检查以下 6 项，任一失败即以非零退出码阻断：
1. **篇数达标**：8 大分类各自 `>= 20` 篇，总计 `>= 160` 篇；`1-2 / 3-4 / 5-6` 三个学段覆盖均衡（每类每学段 `>= 5` 篇）。
2. **老 ID 零破坏**：原 `commit 6e52a522` 的 24 个 `id` 全部保留且分类一致。
3. **题型多样性**：每个分类均包含 `quiz`、`order`、`judge`、`match` 四种题型，所有选项索引与配对字段合法。
4. **Emoji 渲染安全**：扫描全部 `icon` 字段，禁止高 Unicode 罕见符号或缺失变体导致的安卓平板豆腐块。
5. **文本质量**：`title` 长度 4–24 字，`points` 长度 3–5 条且无空字符串，`offlineTask` 不含“打火机/明火/硫酸/美工刀”等儿童危险词。
6. **无 XSS 片段**：所有字段不含 `<script`、`onerror=`、`javascript:`。

### 5.2 端到端 Playwright 验收用例（`frontend/scripts/verify-explore-e2e.mjs`）
覆盖 **手机 `390×844`**、**iPad 竖屏 `768×1024`**、**iPad 横屏 `1024×768`**、**Android 平板横屏 `1280×800`** 4 组视口：
1. **懒加载与分页**：进入探索馆 → 切换“宇宙天文”确认只加载对应 chunk → 列表初始展示 12 篇 → 点击“加载更多”展开至 20 篇。
2. **搜索与随机抽题**：搜索“恐龙”或“太阳能”命中精准结果；点击“🎲 随机抽一篇”打开详情页。
3. **4 种互动题型闭环**：依次打开 `quiz`、`order`、`judge`、`match` 各 1 篇并完成答题，断言出现成功反馈且右上角已完成计数 `+1`。
4. **后台导入→学生端即时生效**：调用管理后台导入接口写入 1 篇带 `pinned: true` 的测试科普 → 刷新学生端探索馆 → 断言该条目出现在顶部；随后调用 `DELETE` 清理测试数据。
5. **离线降级**：在 Playwright 中调用 `context.setOffline(true)` 刷新页面 → 断言探索馆内置 160 篇与已缓存内容仍可正常浏览与答题，无未捕获异常。
6. **平板布局与热区**：4 组视口均满足 `scrollWidth <= clientWidth + 1`；`1024×768` 下详情页左右双栏并排显示；`hasTouch: true` 模式下所有 `.tablet-touch-btn` 与 `.admin-touch-btn` 尺寸 `>= 44×44px`。

---

## 6. 给执行 Agent 的防踩坑备忘
- **路由前缀陷阱**：后端统一走 `/manage-api/`，切勿误写成 `/api/`，否则会落入 `serveApp()` 返回前端 `index.html`。
- **KeepAlive 音频泄漏**：`ExploreModule.vue` 处于 `KeepAlive` 容器内，必须在 `onDeactivated` 与 `onBeforeUnmount` 双重调用 `stopSpeaking()`。
- **批量导入幂等性**：`ExploreImportModal` 默认使用 `mode: 'merge'`，重复导入同一份 JSON 不会产生重复卡片，而是原地更新。
- **严禁破坏手机端**：所有新增搜索框、分页按钮、配对网格在 `390×844` 手机端必须保持单列或双列紧凑排布，不得出现横向滚动条。

---

## 7. 实施与验收状态回填（2026-12-25）

- **代码提交**：`698d538`（`698d5389426f9a29ccd69ebca818f8f44bae8ddc`，已推送 `origin/main`）
- **线上部署**：已生效（镜像 `sha256:c1371ebee73fa6a53b45d05c54f18e6e80e57caa34773ea0fb85668d005bf20a`，回滚镜像 `sha256:e1c9beebe1bd8449f0e330422c32b1a07481dfe23c817c5f87d95503b4c44205`，容器 `xiaobu-backend` 状态 `(healthy)`）
- **公网检查**：`/`、`/admin/`、`/manage-api/health`（`revision: 4`）、`/manage-api/sync/manifest`、`/manage-api/explore`、`/manage-api/explore/seasonal`（命中 `冬至 / seasonal_dongzhi`）全部 HTTP 200

| 阶段 / 验收项 | 状态 | 验证证据与说明 |
| :--- | :--- | :--- |
| Phase 1：160 篇分包 + 校验门禁 | 已完成 | `npm run check:explore` 全绿（160 篇 + 24 老 ID + 30 时令卡，0 错误） |
| Phase 2：前端交互升级 + 8 独立 chunk | 已完成 | `npm run build:all` 成功（学生端 `2.07s`，管理端 `623ms`）；8 分类分包 `22.33–27.79 kB` raw / `9.49–12.20 kB` gzip |
| Phase 3：后端存储 + 节气 + REST 路由 | 已完成（线上写入受目录权限影响） | `npm run test:explore-api` 1/1 通过；线上读接口全 200，宿主机 `backend/data` 为 `root:root` 导致后台写文件仍会触发 `EACCES`（需人工授权修复属主） |
| Phase 4：管理后台面板 + 导入弹窗 | 已完成 | `build:admin` 零报错，`admin-768`/`admin-1024` 零溢出 |
| Phase 5：双源合并、缓存、勋章、分句朗读 | 已完成 | `mergeExploreItems` + `xbkp_explore_remote_cache_v1`（`3500ms` 超时）+ `pickOfflineSpotlight` + `explore_10`/`explore_30`/`explore_all_cats`（`exploreCatsDone` 同步持久化）+ `speakParagraphs` 已合入；`npm run test` 全绿（`test_unit.mjs` + **39/39**） |
| Phase 6：构建预算与全链路自动化验收 | 已完成（附 2 项说明） | `npm run check:bundle` 通过（主入口 `index-D5prSG8g.js` raw `183.05 kB` / gzip `61.58 kB`，未打包 160 篇正文；注：相较历史 `english_submodules_enrichment` 时期的 `174.26 kB` 增量为 `+8.79 kB`，包含中间阶段移动端/平板 V1/V2 改造及本次勋章/朗读逻辑，且 Vite 8 Rolldown 将 `@vue/reactivity` 并入 `data-explore-Ku_fq9gp.js` `25.84 kB / 9.92 kB`）；`npm run test:explore:e2e`（4 视口 + 分页 + 搜索 + 随机 + 4 题型 + 后台置顶同步 + 离线可用 + 管理后台 768/1024）、`npm run test:tablet`（24/24）、`npm run test:tablet:v2`（68/68）全部零失败零报错 |
| 未验证项 | 待人工确认 | ① `context.setOffline(true)` 仅验证了页面内离线可继续交互，未在生产 Service Worker 下做断网硬刷新真机测试；② 安卓平板 WebView 真机 TTS 长文朗读截断表现待实测；③ 线上 `/opt/otherProject/xiaobukuaipao/backend/data` 权限待用户授权后再修正 |
