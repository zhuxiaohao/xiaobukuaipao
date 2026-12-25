# 知识探索馆（文档 2/3）：后端存储、管理后台 CRUD、JSON 批量导入与二十四节气联动 Agent 开发文档

> **基线提交**：`6e52a5222abaa06ac9de48856bb6ab56ce00cbd3`  
> **路由前缀约定**：严格遵循现有 `backend/server/index.mjs` 的 `/manage-api/` 前缀（公开接口 `/manage-api/explore*`，受鉴权保护的管理接口 `/manage-api/admin/explore*`）。  
> **核心目标**：打通知识探索馆的后端数据存储与管理后台，支持可视化增删改查、大模型产出 JSON 一键批量导入校验，并复用 `backend/server/lib/content-pipeline.mjs` 的二十四节气算法输出“当季/今日好奇一问”接口。

---

## 1. 后端存储与服务层设计（`backend/server/`）

### 1.1 新增数据文件：`backend/data/explore.json`
采用与 `packs.json` / `curriculum.json` 一致的**原子写入（写 `.tmp` 后 `renameSync`）**与快照审计机制：

```json
{
  "revision": 1,
  "updatedAt": "2026-12-25T06:00:00.000Z",
  "items": [
    {
      "id": "custom_science_aurora",
      "category": "science",
      "title": "极光为什么像天上的彩带？",
      "icon": "🌌",
      "summary": "太阳风带来的带电粒子撞上地球高层大气，就会发出绚丽的光芒。",
      "grades": "3-6 年级",
      "durationMin": 4,
      "difficulty": "进阶",
      "skillTrack": "science",
      "rewardStars": 4,
      "tags": ["极光", "地球磁场", "太阳风"],
      "source": "后台扩展科普",
      "points": ["...", "...", "..."],
      "offlineTask": "...",
      "challenge": { "type": "quiz", "prompt": "...", "options": ["A", "B", "C"], "answer": 0, "explain": "..." },
      "status": "published",
      "hidden": false,
      "pinned": false,
      "seasonalTag": "",
      "createdAt": "2026-12-25T06:00:00.000Z",
      "updatedAt": "2026-12-25T06:00:00.000Z"
    }
  ]
}
```

- **字段说明**：
  - `status`: `'draft' | 'published'`（学生端公开接口只返回 `status === 'published' && !hidden` 的条目）。
  - `hidden`: `boolean`（若后台想屏蔽前端内置的某篇旧条目，可存一条同 `id` 且 `hidden: true` 的覆写记录）。
  - `pinned`: `boolean`（后台手工置顶推荐）。
  - `seasonalTag`: `string`（可选，如 `'冬至'`、`'春节'`、`'立春'`，用于节气/节日自动匹配置顶）。

### 1.2 新增核心模块：`backend/server/lib/explore-store.mjs`
提供纯 Node.js 原生实现（零额外 npm 依赖）：
1. `readExploreStore()`：不存在时自动初始化空 `{ revision: 0, updatedAt: ..., items: [] }`。
2. `writeExploreStore(nextData)`：原子写入 `backend/data/explore.json`，递增 `revision` 并刷新 `updatedAt`。
3. `validateExploreItem(item)`：强校验器，返回 `{ ok, errors, normalized }`：
   - 必填校验：`id`（仅允许 `^[a-z0-9_-]{3,64}$`）、`category`（8 大分类枚举）、`title`（2–40 字）、`summary`（5–120 字）、`points`（数组长度 2–8）、`offlineTask`、`challenge`。
   - 4 种题型精细校验：
     - `quiz`：`options.length >= 2 && options.length <= 4`，`answer` 为有效整数索引。
     - `order`：`items.length >= 3 && items.length <= 6`。
     - `judge`：`statements.length >= 1 && statements.length <= 4`，每项含 `text` 与布尔值 `isTrue`。
     - `match`：`pairs.length >= 2 && pairs.length <= 5`，每项含非空 `left` 与 `right`。
   - XSS / 净文本防御：拒绝 `<script`、`javascript:` 等危险片段，所有字符串执行 `trim()`。
4. `upsertExploreItem(item)` / `deleteExploreItem(id)` / `batchImportExploreItems(items, { mode = 'merge' })`：
   - `mode = 'merge'`：同 `id` 更新、新 `id` 插入，返回 `{ inserted, updated, skipped, errors }`。
   - `mode = 'skip'`：遇到已存在 `id` 跳过，仅新增。
   - 每次写入调用现有 `backend/server/services/audit.mjs` 记录操作日志（如 `explore.create` / `explore.import` / `explore.delete`）。

---

## 2. 二十四节气与传统节日联动引擎

复用 `backend/server/lib/content-pipeline.mjs` 中已实现的 `solarTermsOfYear(year)` 与 `localDateStr(d)`（建议将 `solarTermsOfYear` 导出供复用）：

### 2.1 内置 24 节气 + 6 大传统节日知识卡库（`backend/server/lib/seasonal-explore.mjs`）
- 覆盖全部 24 节气（小寒、大寒、立春……冬至）+ 6 个传统节点（春节、元宵、端午、中秋、重阳、国庆/世界地球日），共 **30 篇高质量时令百科卡**（符合完全一致的探索馆 Schema，带 `seasonalTag` 与 `isSeasonal: true`）。
- **当季计算函数 `getSeasonalSpotlight(dateStr = localDateStr())`**：
  1. 计算当前日期距离本年 24 节气的最近节气（优先命中当天及前后 ±7 天内的节气）。
  2. 优先匹配后台 `explore.json` 中 `status === 'published'` 且 `seasonalTag === currentTerm.name` 的自定义置顶卡；若后台未自定义，则回退到内置 `seasonal-explore.mjs` 中对应的节气卡。
  3. 同时基于 `hashSeed(dateStr)`（复用 `shared/date-rng.mjs`）返回 1 篇 **“今日好奇一问”** 推荐 ID 或完整条目，保证同一天内全端稳定、次日自动轮换。

---

## 3. REST API 路由契约（挂载于 `backend/server/index.mjs`）

在 `handleApi(req, res, pathname, url)`（`L355` 附近）按公开/管理分区挂载：

### 3.1 公开接口（学生端访问，无需管理员 Token）

| 方法与路径 | 查询参数 | 响应结构 | 说明 |
| :--- | :--- | :--- | :--- |
| `GET /manage-api/explore` | `category?`, `sinceRevision?` | `{ revision, updatedAt, items: [...], hiddenIds: [...] }` | 返回后台已发布扩展条目与屏蔽 ID 列表；支持 `If-None-Match` / `sinceRevision` 减少带宽 |
| `GET /manage-api/explore/seasonal` | `date?`（默认当天） | `{ date, solarTerm: { name, date, daysDiff }, spotlightItem, dailyPickId }` | 返回当前节气信息、当季置顶科普卡与今日好奇推荐 |

### 3.2 管理接口（位于 `L425` 管理员鉴权中间件之后）

| 方法与路径 | 请求体 / 参数 | 响应结构 | 说明 |
| :--- | :--- | :--- | :--- |
| `GET /manage-api/admin/explore` | `category?`, `status?`, `q?` | `{ revision, updatedAt, counts: { total, published, draft }, items }` | 后台列表与统计 |
| `POST /manage-api/admin/explore` | 单篇条目 JSON | `{ ok: true, item, revision }` | 新建条目（校验不通过返回 `400` + 逐字段 `errors`） |
| `PUT /manage-api/admin/explore/:id` | 更新条目 JSON | `{ ok: true, item, revision }` | 编辑条目 / 切换发布状态 / 置顶或隐藏 |
| `DELETE /manage-api/admin/explore/:id` | 路径参数 `:id` | `{ ok: true, revision }` | 删除后台条目 |
| `POST /manage-api/admin/explore/import` | `{ items: [...], mode: 'merge'\|'skip', dryRun?: boolean }` | `{ ok, dryRun, summary: { total, valid, invalid, inserted, updated, skipped }, errors: [{ index, id, messages }] }` | 批量导入接口；`dryRun: true` 时仅校验预览不落盘 |

---

## 4. 管理后台 UI 改造（`frontend/admin/src/`）

### 4.1 侧边栏与移动端顶栏接入（`frontend/admin/src/App.vue`）
- 在「资源与数据」分组（`L57-72`）新增导航项：
  - `activeView === 'explore'`：`🧭 探索馆内容`
- 在移动端/平板竖屏顶栏 `<select>`（`L109-120`）同步新增 `<option value="explore">🧭 探索馆内容</option>`。
- 在 `<main>`（`L127-145`）挂载 `<ExplorePanel v-else-if="activeView === 'explore'" />`。

### 4.2 新增 `frontend/admin/src/components/ExplorePanel.vue`
参考 `PipelinePanel.vue` 与 `EnglishPanel.vue` 视觉体系（暖米底 + 白色圆角卡 + `admin-touch-btn`）：
1. **顶部统计条**：已发布数、草稿数、置顶数 + “＋ 新建科普”、“📥 JSON 批量导入”、“📋 复制 AI 生成提示词”三枚主按钮。
2. **筛选与列表区**：
   - 按 8 大分类、状态（全部/已发布/草稿）、关键词筛选。
   - 卡片/表格双适配（平板竖屏 `< lg` 卡片视图，横屏/桌面表格视图），每行提供「编辑」「发布/下线」「置顶」「删除」按钮。
3. **新建/编辑抽屉或弹窗**：
   - 基本信息表单（ID 自动按拼音/英文生成或手动填、分类、学段、难度、图标、标签、节气标签）。
   - 要点动态增删列表（`points`）。
   - 互动题型切换器（`quiz` / `order` / `judge` / `match`），切换时动态渲染对应录入表单并实时显示预览效果。

### 4.3 新增 `frontend/admin/src/components/ExploreImportModal.vue`（JSON 批量导入弹窗）
- 支持 **粘贴 JSON 文本** 或 **上传 `.json` 文件**（支持直接传数组 `[...]` 或 `{ items: [...] }`）。
- 提供 **“🔍 先校验预览（Dry Run）”** 按钮：调用 `/manage-api/admin/explore/import`（`dryRun: true`），清晰列出“将新增 X 篇 / 将覆盖 Y 篇 / 校验失败 Z 篇（精确到第几条哪个字段报错）”。
- 校验通过后点击 **“✅ 确认导入”** 正式落盘并刷新列表。
- 内置 **“复制 AI 批量生产 Prompt 模板”** 按钮，一键复制标准 Prompt，方便运营/家长随时用大模型按统一 Schema 批量生成 30–50 篇新科普直接粘进来导入。

---

## 5. 学生端「当季/今日好奇一问」置顶卡接入（`ExploreModule.vue`）

在 `ExploreModule.vue` 顶部筛选卡与列表之间，新增轻量时令推荐横幅（数据来自 `GET /manage-api/explore/seasonal`，离线或请求失败时静默隐藏不报错）：
- 左侧显示节气徽标（如 `❄️ 冬至 · 时令推荐`）与科普标题、简介。
- 右侧提供 `tablet-touch-btn` 按钮 **“立即探索 →”**，点击直接打开该篇详情页。

---

## 6. 后端与管理后台验收清单

1. **后端接口单测**（新增 `backend/server/test/explore-api.test.mjs`）：
   - 未登录访问 `/manage-api/admin/explore` 返回 `401`。
   - 登录后 `POST` 新建 → `GET /manage-api/explore` 可见已发布条目、不可见 `draft` 或 `hidden: true` 条目。
   - `POST /manage-api/admin/explore/import` 测试合法批量导入、非法题型拦截、`dryRun: true` 不落盘、`mode: 'skip'` 不覆盖已有条目。
   - `GET /manage-api/explore/seasonal?date=2026-12-22` 正确命中“冬至”时令卡。
2. **后台构建与平板验证**：
   - `cd frontend/admin && npm run build` 零错误。
   - 在 `768×1024`（竖屏）与 `1024×768`（横屏）下验证 `ExplorePanel` 列表、编辑弹窗、JSON 导入弹窗无横向溢出。

---

## 7. 实施与验收状态回填（2026-12-25）

- **代码提交**：`698d538`（`698d5389426f9a29ccd69ebca818f8f44bae8ddc`，已推送 `origin/main`）
- **线上部署**：已生效（镜像 `sha256:c1371ebee73fa6a53b45d05c54f18e6e80e57caa34773ea0fb85668d005bf20a`，容器 `xiaobu-backend` 状态 `(healthy)`）

| 验收项 | 状态 | 验证证据与说明 |
| :--- | :--- | :--- |
| `explore-store.mjs` 与原子写入/强校验/XSS 防御 | 已完成 | `backend/server/lib/explore-store.mjs` 已落地；`npm run test:explore-api`（`scripts/test_explore_api.mjs`）1/1 通过，覆盖鉴权 `401`、CRUD、草稿/隐藏过滤、批量导入 `dryRun`/`merge`/`skip`、XSS 拦截 |
| 24 节气 + 6 节日共 30 篇时令卡与联动接口 | 已完成 | `backend/server/lib/seasonal-explore.mjs` 复用导出后的 `solarTermsOfYear`；`npm run check:explore` 验证 30 个标签齐全；线上 `GET /manage-api/explore/seasonal` 返回 HTTP 200（`solarTerm: "冬至"`, `date: "2026-12-22"`, `spotlightId: "seasonal_dongzhi"`） |
| 公开/管理 REST 路由挂载（`/manage-api/explore*`） | 已完成 | 线上 `GET /manage-api/explore` HTTP 200（`revision: 0, items: 0, hiddenIds: 0`）；`GET /manage-api/explore/seasonal` HTTP 200 |
| 管理后台 `ExplorePanel` / `ExploreImportModal` / 导航入口 | 已完成 | `npm run build:admin` 零报错（`623ms`）；`npm run test:explore:e2e` 验证 `admin-768`、`admin-1024` 均 `overflow=0.0px` 并完成后台导入置顶同步学生端闭环 |
| 学生端时令推荐置顶横幅 | 已完成 | `ExploreModule.vue` 已接入 `GET /manage-api/explore/seasonal` 与离线兜底 `pickOfflineSpotlight` |
| 线上管理后台持久化写入（`/app/backend/data` 权限） | 受阻（需人工处理） | 只读检查显示宿主机 `/opt/otherProject/xiaobukuaipao/backend/data` 属主为 `root:root`（容器运行用户为 `node`），容器日志仍存在历史 `EACCES: permission denied, open '/app/backend/data/packs.json.tmp'`；线上只读查询正常，但后台新增/编辑/导入落盘前需由用户授权或手动执行 `chown -R 1000:1000 /opt/otherProject/xiaobukuaipao/backend/data` |
| 单测路径说明 | 已完成（路径按仓库约定调整） | 按确认方案置于根目录 `scripts/test_explore_api.mjs`（`npm run test:explore-api`） |
