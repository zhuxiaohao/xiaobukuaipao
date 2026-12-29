# 小步成长乐园 V2.9.18 顶栏动效、首页网格配色、分龄命名与云端接口精修指南（Agent 开发规范）

> **适用仓库**：`zhuxiaohao/xiaobukuaipao`
> **与前序版本关系**：与 V2.9.15（KeepAlive/状态防重入）、V2.9.16（全局弹窗层级/过渡框架/暗黑模式/AI限流）、V2.9.17（学科子导航命名/主色统一/syncQueue 毒丸）**完全零重叠**，聚焦顶栏 `AppHeader`、首页 `DailyHub`、护眼锁 `EyeLockModal`、全局轻提示 `ToastHost`、登录/家长端文案，以及 PocketBase 云同步与后端管理路由的遗留缺陷。

---

## 一、全量问题总览（9 项，按优先级排序）

| 编号 | 优先级 | 维度 | 涉及文件与行号 | 核心问题摘要 |
|---|---|---|---|---|
| **I-09** | **P0** | 接口 / 运行时崩溃 | `frontend/src/api/pb/records.js:121,160`<br>`frontend/src/api/pb/client.js:13,79` | `lastRewardsHashByUser` 未导出也未导入，云端同步调用 `pushRewards()` 必抛 `ReferenceError` |
| **I-10** | **P1** | 接口 / ETag 与分块传输 | `backend/server/routes/explore-routes.mjs:15`<br>`backend/server/routes/papers-routes.mjs:14`<br>`backend/server/routes/pipeline-routes.mjs:29` | 增量与全量查询 ETag 碰撞；`pipeline/run` 在 `Transfer-Encoding: chunked` 下静默丢弃 JSON 参数 |
| **A-03** | **P1** | 动画 / 安全区 / 溢出 | `frontend/src/components/ToastHost.vue:1-8`<br>`frontend/src/components/AppHeader.vue:21-27,96-102` | `ToastHost` 缺位移缩放、未适配刘海安全区且 `whitespace-nowrap` 窄屏溢出；顶栏下拉菜单无进出场动效 |
| **L-03** | **P1** | 间距 / 触控热区 / 色板 | `frontend/src/components/AppHeader.vue:155,164,186,254` | 顶栏右侧 3 枚图标按钮仅 `28×28px` 且漏加 `touch-hit-expand` 与 `aria-label`；同行混用 `border-2`/`border`；L254 混入冷灰 `gray-*` |
| **L-04** | **P1** | 网格节奏 / 学科配色语义 | `frontend/src/components/DailyHub.vue:48-132` | 「动手玩一玩」4 列网格放 7 张卡导致桌面端缺角、平板端孤卡；同属数学的卡片错用 `indigo`/`purple`/`emerald` |
| **N-04** | **P1** | 功能命名 / 分龄文案 | `frontend/src/components/DailyHub.vue:56,68,80-81` | 「数学互动密卷」与站内「模拟卷」不统一；「凑十/破十操作台」「声调小车拼装台」写死一年级文案，中高年级货不对板 |
| **N-05** | **P1** | 功能命名 / 交互冗余 | `frontend/src/components/EyeLockModal.vue:12-60` | 「解锁续时」与「家长紧急跳过（需验证）」均解乘法题且执行完全相同动作，命名与流程双重冗余；跳过输入框缺 `min-h-[44px]` |
| **C-03** | **P1** | 对比度 / 圆角与边框层级 | `frontend/src/components/DailyHub.vue:12,139`<br>`frontend/src/components/TabLoadState.vue:10`<br>`frontend/src/components/ExploreModule.vue:4,10,27,46,69` | 首页与加载态副文案 `text-stone-400` 对比度仅 `2.56:1`；探索馆顶卡混用 `border-4/2/1` 与 4 档圆角 |
| **N-06** | **P2** | 命名去技术黑话 | `frontend/src/components/AuthView.vue:89,94`<br>`frontend/src/components/parent/ParentAccountSettings.vue:40,47` | 面向家长的登录页与设置页直接暴露底层框架名 `PocketBase` 与开发术语「本地多账号持久化」 |

---

## 二、逐项详细规格与修改方案

### Wave 1：接口防崩与缓存一致性修复（P0 / P1）

#### I-09（P0）修复 `pushRewards()` 引用未定义 `lastRewardsHashByUser` 导致的云同步崩溃
- **问题根因**：早期将 `pb.js` 拆分为 `pb/client.js` 与 `pb/records.js` 时，`const lastRewardsHashByUser = new Map()` 留在 `frontend/src/api/pb/client.js:13` 且未导出，`pb/records.js:121,160` 直接读写该变量导致云端同步积分商城时触发 `ReferenceError`。
- **修改方案**：
  1. 在 `frontend/src/api/pb/client.js` 中导出 `lastRewardsHashByUser`（或在 `client.js` 末尾 `export { ..., lastRewardsHashByUser }`）。
  2. 在 `frontend/src/api/pb/records.js:4` 显式导入：
     ```js
     import { getPb, getUserId, lastRewardsHashByUser } from './client.js'
     ```
  3. 同步检查 `frontend/src/api/pb/records.js` 全文，确认不存在其他隐式全局符号（建议运行 `eslint` / `vite build` 校验）。

#### I-10（P1）修复探索/试卷接口 ETag 碰撞与流水线接口 `chunked` 请求丢参
- **问题根因**：
  1. `backend/server/routes/explore-routes.mjs:15` 的 `etag: \`exp-r${data.revision}-${category || 'all'}\`` 与 `backend/server/routes/papers-routes.mjs:14` 的 `etag: \`pap-r${data.revision}-${subject || 'all'}-${termId || 'all'}\`` 均未纳入 `sinceRevision`，导致 `?sinceRevision=N` 返回的 `{ unchanged: true }` 与全量请求共享同一 ETag。
  2. `backend/server/routes/pipeline-routes.mjs:29` 仅在 `Number(req.headers['content-length'] || 0) > 0` 时读取 JSON 请求体；当反向代理（Caddy/Nginx）或 HTTP/2 使用 `Transfer-Encoding: chunked` 时 `content-length` 为空，导致 `date` / `force` / `autoPublish` 参数被静默忽略。
- **修改方案**：
  1. `explore-routes.mjs:15`：
     ```js
     const sinceTag = sinceRevision === null ? 'full' : `s${sinceRevision}`
     sendJson(req, res, 200, data, {
       etag: `exp-r${data.revision}-${category || 'all'}-${sinceTag}`,
       cacheControl: 'no-cache',
     })
     ```
  2. `papers-routes.mjs:14`：
     ```js
     const sinceTag = sinceRevision === null ? 'full' : `s${sinceRevision}`
     sendJson(req, res, 200, data, {
       etag: `pap-r${data.revision}-${subject || 'all'}-${termId || 'all'}-${sinceTag}`,
       cacheControl: 'no-cache',
     })
     ```
  3. `pipeline-routes.mjs:27-32`：改为同时判断 `content-length` 与 `transfer-encoding`（或直接调用可容忍空体的 `readOptionalJsonBody(req)`）：
     ```js
     const hasBody = Number(req.headers['content-length'] || 0) > 0 || Boolean(req.headers['transfer-encoding'])
     if (hasBody) body = await readJsonBody(req)
     ```

---

### Wave 2：动效打磨、顶栏触控与对比度/圆角层级统一（P1）

#### A-03（P1）`ToastHost` 弹性微动效 + 安全区适配 + 顶栏下拉菜单 `<Transition>`
- **问题根因**：
  1. `frontend/src/components/ToastHost.vue:2-7` 使用 `top-16`（未适配 iOS/iPadOS 刘海 `env(safe-area-inset-top)`）、`whitespace-nowrap`（360px 窄屏长文案直接溢出视口）、仅做 `transition-opacity` 且缺少 `role="status" aria-live="polite"`。
  2. `frontend/src/components/AppHeader.vue:21-27` 与 `L96-102` 两个下拉弹窗直接 `v-if` 瞬闪，无任何进出场过渡。
- **修改方案**：
  1. 升级 `ToastHost.vue`：
     ```html
     <template>
       <div
         role="status"
         aria-live="polite"
         class="fixed left-1/2 -translate-x-1/2 top-[calc(3.75rem+env(safe-area-inset-top))] max-w-[calc(100vw-2rem)] bg-stone-800/92 text-white font-bold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-2xl shadow-lg z-[110] text-center break-words transition-[opacity,transform] duration-200 ease-out"
         :class="ui.toast.visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 -translate-y-2 scale-95 pointer-events-none'"
       >
         {{ ui.toast.msg }}
       </div>
     </template>
     ```
  2. 在 `AppHeader.vue` 中为 `childMenuOpen` 与 `gradeMenuOpen` 面板包裹 `<Transition>`（`enter-active-class="transition-[opacity,transform] duration-150 ease-out"`、`enter-from-class="opacity-0 -translate-y-1 scale-95"`、`leave-active-class="transition-[opacity,transform] duration-100 ease-in"`、`leave-to-class="opacity-0 -translate-y-1 scale-95"`），并设置 `origin-top-left`。

#### L-03（P1）`AppHeader` 触控热区、边框厚度与暖灰色板统一
- **问题根因**：
  1. `AppHeader.vue:155`（主题）、`L164`（静音）、`L186`（家长后台）三枚按钮尺寸为 `w-7 h-7 sm:w-8 sm:h-8`，未加 `touch-hit-expand` 且缺少 `aria-label`，移动端实际触控热区仅 `28×28px`。
  2. 同一行药丸中，孩子/年级/星星/连签/护眼用 `border-2`，而同步徽章（L137）、三科气泡容器（L149）与右侧三枚图标按钮用 `border`（1px），视觉粗细割裂。
  3. `AppHeader.vue:254` 是全站组件中唯一一处使用冷灰 `border-gray-200 text-gray-400` 的代码，与全站暖灰 `stone-*` 色板不一致。
- **修改方案**：
  1. 为 L155、L164、L186 三枚图标按钮统一追加 `touch-hit-expand`、`border-2` 与明确 `aria-label`（如 `:aria-label="themeTitle"`、`aria-label="静音或开启声音"`、`aria-label="家长后台"`）。
  2. 将 L137 同步徽章与 L149 三科气泡外框统一改为 `border-2`（或统一全行轻描边策略，保证同级控件边框一致）。
  3. 将 L254 `border-gray-200 text-gray-400` 改为 `border-stone-200 text-stone-500`（既统一暖灰色板，也提升对比度）。

#### C-03（P1）补齐首页/加载态对比度 & 统一 `ExploreModule` 顶卡边框与圆角层级
- **问题根因**：
  1. `DailyHub.vue:12,139` 与 `TabLoadState.vue:10` 使用 `text-[11px] text-stone-400` / `text-xs text-stone-400`（白底对比度 `2.56:1`，不满足 WCAG AA `4.5:1`）。
  2. `ExploreModule.vue` 顶部筛选卡（L4 `border-4 rounded-3xl`）内部混用 L10 `border rounded-2xl`、L27 `border-2 rounded-xl`、L46 `border rounded-full`、L69 `border-2 rounded-2xl`，边框厚度 3 档、圆角 4 档同框出现。
- **修改方案**：
  1. 将 `DailyHub.vue:12,139` 与 `TabLoadState.vue:10` 的 `text-stone-400` 升级为 `text-stone-500`，并将 `text-[11px]` 统一提升至 `text-xs`。
  2. 统一 `ExploreModule.vue` 顶卡层级：外层卡片 `border-2 border-teal-200 rounded-3xl`；内部统计块/搜索框/随机按钮统一 `border-2 rounded-2xl`；所有筛选胶囊（八大分类 + 年级 + 收藏）统一为 `border-2 rounded-full min-h-[38px]`，形成清晰的「大卡 `rounded-3xl` → 控件 `rounded-2xl` → 筛选胶囊 `rounded-full`」三层同心圆角秩序。

---

### Wave 3：首页网格配色、分龄命名与去技术黑话（P1 / P2）

#### L-04（P1）修复 `DailyHub`「动手玩一玩」7 卡缺角网格与学科配色错位
- **问题根因**：
  1. `DailyHub.vue:48-132` 使用 `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5` 渲染 7 张卡片，在 `lg` 下第二行右侧空缺 1 格，在 `sm/md` 下第 7 张孤立成行。
  2. 学科主题色混乱：数学的 4 张卡分别用了 `indigo`（英语色）、`sky`（数学色）、`emerald`（探索/护眼色）、`purple`；语文用了 `pink` 和 `rose`。
- **修改方案**：
  1. **补齐为 8 张对称卡片**（增加第 8 张英语快捷入口「🔤 单词趣味闯关」跳转 `goQuick('english', 'games')`），使 `sm:grid-cols-2`（4×2）与 `lg:grid-cols-4`（2×4）在全断点均严丝合缝、无缺角。
  2. **按学科主色统一卡片色系**（与 `StudyHub` / V2.9.17 保持一致）：
     - 数学系（4 张）：统一 `sky`（`border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 / text-sky-700`）
     - 语文系（2 张）：统一 `rose`（`border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-900 / text-rose-700`）
     - 英语系（2 张）：统一 `indigo`（`border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 / text-indigo-700`）
     - 内部图标底块统一 `w-11 h-11 rounded-xl bg-white border`（与外卡 `rounded-2xl` 形成 `16px - 12px` 同心圆角）。

#### N-04（P1）修正 `DailyHub` 快捷入口跨年级文案失配与命名不统一
- **问题根因**：
  1. `DailyHub.vue:56` 叫「数学互动密卷」，但 `MathModule` 和 `gradeNavConfig` 全站统一叫「模拟卷」。
  2. `DailyHub.vue:68-69` 写死「凑十 / 破十操作台 · 亲手凑满 10 变十棒」，`L80-81` 写死「声调小车拼装台 · 认读写拼练 · 听音拼」——3~6 年级学生使用同一首页卡片时，标题与实际进入的分数/方程/阅读内容完全脱节。
- **修改方案**：
  1. 将 L56 统一改为 **「数学模拟卷」**（副标题 `1~6 年级同步真题`）。
  2. 根据 `currentGrade`（从 `activeTerm` 解析年级 1~6）动态展示分龄卡片标题与副标题：
     - `math/interactive`：1~2 年级显示 **「凑十/破十操作台」**（`动手摆一摆，秒懂加减法`）；3~6 年级显示 **「数学互动实验台」**（`分数/方程/几何可视化操作`）。
     - `chinese/pinyin`：1~2 年级显示 **「声调小车拼装台」**（`听音拼读 · 轻松学拼音`）；3~6 年级改跳 `chinese/reading` 并显示 **「语文读写工坊」**（`精读赏析 · 写作小教练`）。

#### N-05（P1）消除 `EyeLockModal` 重复解锁入口并补齐触控高度
- **问题根因**：`EyeLockModal.vue:16-60` 中，主区的「解锁续时」与底部的「家长紧急跳过（需验证）」均要求家长回答一道乘法题，答对后执行的代码完全一致（`closeEyeLock(); emit('unlocked')`），造成家长困惑；且 L49 跳过输入框未设 `min-h-[44px]`。
- **修改方案**：
  1. 合并冗余的二次乘法验证：保留清晰的主解锁区，并将主按钮文案调整为 **「家长验证解锁」**，下方直接提供一个低干扰次要操作 **「换一题」**（重新生成乘法题，防止孩子偷记旧题），去掉与主流程完全重复的「家长紧急跳过（需验证）」折叠分支。
  2. 如确需区分「延长时间」与「今日不再提醒」，则应让第二个按钮真正执行 `disableEyeLockToday()` 而非重复调用 `emit('unlocked')`，并给输入框补齐 `min-h-[44px]`。

#### N-06（P2）移除面向家长 UI 中的技术黑话
- **问题根因**：`AuthView.vue:89,94` 与 `ParentAccountSettings.vue:40,47` 直接暴露 `PocketBase` 框架名与「本地多账号持久化」等工程词汇，增加普通家长理解门槛。
- **修改方案**：
  - `AuthView.vue:89`：`⚙️ 自建 PocketBase 服务器配置` → `⚙️ 自定义云同步服务器（高级）`
  - `AuthView.vue:94`：`留空时使用本地多账号持久化；填入你的 PocketBase 域名...` → `留空时数据仅保存在本机浏览器；如需多设备同步，可填入自建云同步服务地址（兼容 PocketBase）。`
  - `ParentAccountSettings.vue:40`：`☁️ 音频服务器、PocketBase 与档案备份` → `☁️ 云同步、语音服务与档案备份`
  - `ParentAccountSettings.vue:47`：`PocketBase 后端域名（留空为本地模式）` → `云同步服务器地址（留空仅本机保存）`

---

## 三、给本地 Coding Agent 的分波次执行 Prompt

> 请严格按 **Wave 1 → Wave 2 → Wave 3** 顺序执行，每完成一个 Wave 后执行 `npm run build` 验证无语法/引用错误。

### Wave 1 Prompt（接口防崩与缓存一致性）
```text
请按以下 2 项规格修复云同步与后端路由问题，不改动无关文件：
1. [I-09] 在 frontend/src/api/pb/client.js 导出 lastRewardsHashByUser，并在 frontend/src/api/pb/records.js 顶部从 ./client.js 导入它，修复 pushRewards() 运行时 ReferenceError。
2. [I-10]
   - 修改 backend/server/routes/explore-routes.mjs:15 与 papers-routes.mjs:14，将 sinceRevision（null 时为 'full'，否则为 `s${sinceRevision}`）拼入 ETag，避免增量与全量响应 ETag 碰撞。
   - 修改 backend/server/routes/pipeline-routes.mjs:29，将读取请求体条件改为 `Number(req.headers['content-length'] || 0) > 0 || Boolean(req.headers['transfer-encoding'])`，兼容反代 chunked 传输。
完成后运行前后端构建与测试验证。
```

### Wave 2 Prompt（动效、顶栏热区与对比度/圆角层级）
```text
请按以下 3 项规格打磨动效、触控热区与视觉层级：
1. [A-03]
   - 升级 frontend/src/components/ToastHost.vue：适配 `top-[calc(3.75rem+env(safe-area-inset-top))]`、`max-w-[calc(100vw-2rem)] break-words rounded-2xl`、加入 `opacity + translate-y + scale` 过渡动效及 `role="status" aria-live="polite"`。
   - 在 frontend/src/components/AppHeader.vue 为 childMenuOpen 和 gradeMenuOpen 两个下拉面板加上 150ms 淡入缩放 `<Transition>`（origin-top-left）。
2. [L-03] 在 frontend/src/components/AppHeader.vue：
   - 给主题切换、静音、家长后台 3 枚图标按钮补齐 `touch-hit-expand`、`border-2` 和 `aria-label`。
   - 将同步状态徽章（L137）与三科气泡容器（L149）边框统一为 `border-2`。
   - 将 L254 的 `border-gray-200 text-gray-400` 改为暖灰 `border-stone-200 text-stone-500`。
3. [C-03]
   - 将 DailyHub.vue:12,139 与 TabLoadState.vue:10 的 `text-stone-400` 提升为 `text-stone-500`、字号不低于 `text-xs`。
   - 统一 ExploreModule.vue 顶卡：外卡 `border-2 rounded-3xl`，内块与搜索/随机按钮 `border-2 rounded-2xl`，所有分类/年级/收藏筛选按钮统一 `border-2 rounded-full min-h-[38px]`。
完成后运行 `npm run build` 验证。
```

### Wave 3 Prompt（首页网格配色、分龄命名与去技术黑话）
```text
请按以下 4 项规格完成首页网格、分龄命名与文案精修：
1. [L-04 & N-04] 修改 frontend/src/components/DailyHub.vue「动手玩一玩」区域：
   - 补齐第 8 张卡片（🔤 单词趣味闯关 -> goQuick('english', 'games')），保证 sm:grid-cols-2 与 lg:grid-cols-4 全断点无缺角。
   - 按学科统一配色：数学 4 张卡统一 sky-*，语文 2 张卡统一 rose-*，英语 2 张卡统一 indigo-*；内图标块统一 rounded-xl。
   - 将「数学互动密卷」统一为「数学模拟卷」；按 activeTerm 年级动态切换「凑十/破十操作台 vs 数学互动实验台」及「声调小车拼装台（1-2年级）vs 语文读写工坊（3-6年级，跳 chinese/reading）」。
2. [N-05] 精简 frontend/src/components/EyeLockModal.vue：移除与主解锁完全重复的「家长紧急跳过（需验证）」二次乘法流程，主按钮改为「家长验证解锁」并在下方提供「换一题」按钮。
3. [N-06] 优化 AuthView.vue:89,94 与 ParentAccountSettings.vue:40,47 文案，去除面向家长界面的 PocketBase/本地多账号持久化等技术黑话。
完成后运行 `npm run build` 验证。
```

---

## 四、验收核对清单

- [ ] **云端同步（实机登录未验证，静态与导出契约已通过）**：`lastRewardsHashByUser` 已于 `206bc78` 导出并导入，`npm test` 90/90 与 315 文件 AST 扫描通过；未在公网用真实登录账号修改积分商城写入测试数据。
- [x] **后端接口**：公网实测 `/manage-api/explore` → `"exp-r0-all-full"` vs `?sinceRevision=0` → `"exp-r0-all-s0"`；`/manage-api/papers` → `"pap-r0-all-all-full"` vs `?sinceRevision=0` → `"pap-r0-all-all-s0"`；单测验证 `/manage-api/admin/pipeline/run` `Transfer-Encoding: chunked` JSON 参数 `{ date: '2026-12-20' }` 正常生效。
- [x] **Toast 与顶栏**：`ToastHost` 保留 `<Transition name="xb-toast">` 并补齐 `env(safe-area-inset-top)`、`max-w-[calc(100vw-2rem)] break-words`、`role="status" aria-live="polite"`；`AppHeader` 3 枚图标按钮补齐 `touch-hit-expand`、`border-2`、`aria-label`，同步徽章与气泡容器统一 `border-2`，`gray-*` 替换为 `stone-*`，下拉面板补齐 `origin-top-left`（Playwright 360px 零横向溢出、`headerBtns: 3`）。
- [x] **首页网格与分龄**：Playwright 实测 1 年级显示「数学模拟卷 / 凑十/破十操作台 / 声调小车拼装台 / 单词趣味闯关（跳 `english/listen`）」共 8 卡（数学 `sky-*`、语文 `rose-*`、英语 `indigo-*`）；切 5 年级显示「数学互动实验台 / 语文读写工坊（跳 `chinese/reading`）」，不再出现低龄标题。
- [x] **护眼锁与登录页**：`EyeLockModal` 移除重复的「家长紧急跳过（需验证）」分支，主按钮改为「家长验证解锁」并提供「换一题」（复用 `openEyeLock()`）；Playwright 校验 `AuthView` 已去除 `PocketBase` 与「本地多账号持久化」黑话。

---

## 五、执行回填（2026-12-29）

- **代码提交**：`983132abcca5558cb6c631ebc94fdcc06d817aa7`（`983132a`，12 个文件，+120 / -105）
- **线上镜像**：`xiaobu-backend:2.0`（ID `61801f5f59bb`，`sha256:61801f5f59bb34f935bf0a226f430bf0e3742b00f5d2102df2b295734f5bb192`）
- **构建与测试**：`npm run build:verify`（QA **10 / 10** + 前台/管理端构建通过）、`npm test`（**90 / 90** 通过，含 I-10 ETag 与 `chunked` 回归 + 315 文件 AST 扫描）、`npm run typecheck`（**0 错误**）、`npm run check:bundle`（`index-28aQLoER.js` raw `228.97 kB` / gzip `74.27 kB` 通过）、Playwright Chromium 360px & 1280px 校验通过（`consoleErrors: []`, `pageErrors: []`, `overflow: false`, `headerBtns: 3`）。
- **与文档差异及推荐处理**：
  1. **I-09** 已在前序 V3.3（`206bc78`）落地，本次未重复修改。
  2. **A-03** 的 `ToastHost` 与 `AppHeader` 下拉面板在当前代码中已有 `<Transition name="xb-toast">` 与 `<Transition name="xb-drop">`，本次保留现有过渡并补齐安全区、换行、A11y 与 `origin-top-left`。
  3. **L-04** 文档建议的 `goQuick('english', 'games')` 在 `EnglishModule.vue` 中不存在 `'games'` 子标签（实际为 `listen` / `match` / `spell`），按推荐模式改为跳转 `goQuick('english', 'listen')`。
  4. **N-04** 中 3~6 年级语文跳转 `chinese/reading`（已在 `ChineseModule.vue:58` 核实存在）。
- **公网核验**：`/assets/index-28aQLoER.js` → **200**、`/assets/index-DstnK3wn.css` → **200**、`/admin/` → **200**、健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；`/manage-api/explore` 与 `/manage-api/papers` 全量/增量 `ETag` 已分离（`exp-r0-all-full` vs `exp-r0-all-s0`、`pap-r0-all-all-full` vs `pap-r0-all-all-s0`）。注：部署输出中 `/audio/hz_%E6%B8%B8.mp3` 状态码显示为空，稍后单独复测并在汇报中说明。

| 编号 | 状态 | Commit | 验证与说明 |
| --- | --- | --- | --- |
| I-09 | 已完成（前序落地） | `206bc78` | `client.js` 已导出、`records.js` 已导入 `lastRewardsHashByUser`；`npm test` 90/90 与 AST 扫描通过（公网登录态实写未验证） |
| I-10 | 已完成 | `983132a` | `explore-routes.mjs` / `papers-routes.mjs` / `pipeline-routes.mjs` 修复；单测 + 公网 `ETag` 实测通过 |
| A-03 | 已完成 | `983132a` | 保留 `xb-toast`/`xb-drop`，补齐 `safe-area-inset-top`、`break-words`、`role="status"`、`origin-top-left`；Playwright 360px 零溢出 |
| L-03 | 已完成 | `983132a` | 3 枚图标按钮补齐 `touch-hit-expand`、`border-2`、`aria-label`；同行 `border-2` 统一；`gray-*` → `stone-*`；Playwright `headerBtns: 3` |
| L-04 | 已完成 | `983132a` | 补齐第 8 张卡（跳 `english/listen`），数学 `sky-*` / 语文 `rose-*` / 英语 `indigo-*`，图标块 `rounded-xl`；Playwright 360px 验证通过 |
| N-04 | 已完成 | `983132a` | 统一「数学模拟卷」，按 `parseGradeNum(activeTerm)` 动态切换 1~2 与 3~6 年级卡片文案与路由；Playwright 1/5 年级双测通过 |
| N-05 | 已完成 | `983132a` | 删除重复跳过分支，保留「家长验证解锁」与「换一题」（复用 `openEyeLock()`）；构建与单测通过（实机触发护眼锁弹窗点按未验证） |
| C-03 | 已完成 | `983132a` | `DailyHub` / `TabLoadState` 副文案升为 `text-stone-500` / `text-xs`；`ExploreModule` 顶卡统一 `border-2` 与三层圆角秩序；Playwright 渲染通过 |
| N-06 | 已完成 | `983132a` | `AuthView` 与 `ParentAccountSettings` 去除黑话；Playwright `AuthView` 断言通过（家长设置页未在浏览器登录态实点） |

- **未验证项**：真实 PocketBase 登录态下修改积分商城并触发 `pushRewards()`；真实浏览器手动触发 `EyeLockModal`「换一题」点击与解锁以及 `ParentAccountSettings` 实机目视检查；真实 iOS/iPadOS 刘海屏真机 Toast 避让效果。
