# 小步成长乐园 V2.9.19 全栈细节打磨与接口加固 — 独立可执行开发任务清单

> **文档定位**：本清单面向**独立执行者 / 本地 Coding Agent** 编写。执行者无需了解任何前序对话，直接按 **T01 → T16** 顺序逐项实施、逐项验证即可。
> **适用项目**：`xiaobukuaipao`（小步成长乐园，Vue 3.5 + Tailwind CSS v4 + Vite 8 前端 + Node.js ESM 管理后端 + PocketBase 云同步）
> **全站统一设计基准（执行所有 UI 任务前必读）**：
> - **学科语义主色**：数学 = `sky`（天蓝），语文 = `rose`（玫瑰红），英语 = `indigo`（靛蓝），探索 = `teal`（青绿），中性灰阶统一使用暖灰 `stone-*`（禁止混入冷灰 `gray-*`）。
> - **触控热区下限**：面向小学儿童与平板/手机操作的所有主要按钮、输入框、下拉框、复选框热区高度不得低于 `44px`（`min-h-[44px]`）。
> - **圆角与边框层级**：弹窗/主卡片外壳统一 `rounded-3xl border-2`；内部子卡片统一 `rounded-2xl border-2`（禁止 `rounded-3xl` 直接嵌套 `rounded-3xl`）；按钮/输入框/小标签统一 `rounded-xl` 或 `rounded-full`；同一卡片内边框厚度不超过 2 档。
> - **文字可读性**：白底/浅底上的正文与辅助说明文字至少使用 `text-stone-600`（不低于 WCAG AA 4.5:1），禁止使用 `text-stone-300`/`text-stone-400` 呈现可读文本，字号不低于 `text-xs`（`12px`）或徽标最低 `text-[11px]`。
> - **通用构建验证命令**：前端改动在 `frontend/` 执行 `npm run build`；后端改动在项目根目录使用 `node --check <file>` 或运行对应接口测试。

---

## 任务总览与执行顺序

| 阶段 | 任务号 | 优先级 | 任务名称 | 维度 | 前置依赖 |
|---|---|---|---|---|---|
| **Phase A：P0 防崩与安全** | **T01** | P0 | 修复 `pb/client.js` 漏导入 `mergeChildState` 导致的云端同步崩溃 | 接口 / 数据一致性 | 无 |
| | **T02** | P0 | 修复 `ssrf.mjs` 十六进制 IPv4-mapped IPv6 与 NAT64 绕过及 DNS 超时 | 安全 / 后端接口 | 无 |
| | **T03** | P0 | 修复 `explore-store.mjs` 固定临时文件竞态与读盘异常清空数据隐患 | 并发 / 存储原子性 | 无 |
| | **T04** | P0 | 修复 `ChallengeQuizView.vue` 误读 `props.levelMode` 导致选项排版失效 | 布局 / 样式 Bug | 无 |
| **Phase B：接口与状态同步** | **T05** | P1 | 加固 `store/auth.js` 多孩切换竞态、版本号漂移与启动断网覆写保护 | 并发 / 状态同步 | T01 |
| | **T06** | P1 | 修复 `pb/mergeState.js` 库存覆盖、300 条流水重复加星与 `stats` 合并方向 | 数据一致性 | T01 |
| | **T07** | P1 | 修复 `audio-jobs.mjs` 共享 `killTimer` 孤儿进程风险与参数边界校验 | 后端服务 / 并发 | 无 |
| | **T08** | P1 | 补齐 `curriculum-routes.mjs` 异步 `sendJson` 捕获、`http.mjs` 流回收与 `audio.js` 超时/协议校验 | 接口健壮性 / 网络 | 无 |
| **Phase C：动效、圆角与触控** | **T09** | P1 | 修复 360px–390px 窄屏横向溢出与宠物飘字遮挡 | 样式 / 响应式 | 无 |
| | **T10** | P1 | 补齐手机端 `<44px` 触控热区并解除关卡卡内嵌按钮误触 | 间距 / 触控体验 | T04 |
| | **T11** | P1 | 统一 5 个自定义弹窗 `z-index`、`dvh` 安全区及弹窗/切题 `<Transition>` 动效 | 动效 / 弹窗层级 | 无 |
| | **T12** | P2 | 优化宠物无限呼吸/闪烁动效、统一圆角边框层级并补全全局 `focus-visible` | 动效 / 圆角 / 无障碍 | T10, T11 |
| **Phase D：配色、命名与可读性** | **T13** | P1 | 统一数学/语文/英语子模块跨学科串色与正向/危险按钮语义 | 配色语义 | 无 |
| | **T14** | P1 | 清除家长端与古诗宝库中的开发黑话及面向儿童的开源协议文案 | 功能命名 / 文案 | T13 |
| | **T15** | P1 | 提升英语单词卡与家长诊断面板的低对比灰字及极小字号 | 对比度 / 可读性 | 无 |
| | **T16** | P2 | 补齐家长后台与词汇筛选栏触控高度、空状态提示与删除二次确认 | 交互反馈 / 触控 | T14, T15 |

---

## Phase A：P0 严重缺陷、安全与防崩修复

### T01 [P0] 修复 `pb/client.js` 漏导入 `mergeChildState` 导致的云端冲突同步崩溃
- **任务目标**：解决双端云同步发生版本冲突或 404 回退拉取云端档案时抛出 `ReferenceError: mergeChildState is not defined` 的严重崩溃。
- **要改哪些文件**：
  - `frontend/src/api/pb/client.js`（第 4–5 行、第 217–221 行、第 235–239 行）
- **具体做什么**：
  1. 当前第 4–5 行为：
     ```js
     import PocketBase from 'pocketbase'
     import { derivePetFromTotalExp, normalizePetState } from '../../utils/petEngine.js'
     ```
     但第 218 行和第 236 行直接调用了 `mergeChildState(profile, currentRemote.state)` 与 `mergeChildState(profile, existingState)`，且 `derivePetFromTotalExp`、`normalizePetState` 在本文件未使用。
  2. 将顶部导入改为：
     ```js
     import PocketBase from 'pocketbase'
     import { mergeChildState } from './mergeState.js'
     ```
  3. 确认 `saveChildState` 中两处 `mergeChildState(...)` 调用参数与 `./mergeState.js` 导出签名一致。
- **验收标准**：
  - `frontend/src/api/pb/client.js` 不存在任何未定义符号或未使用的死导入。
  - 双端 `stateVersion` 冲突场景调用 `saveChildState()` 能正常返回 `{ childId, mergedState, syncedVersion }`，不再抛 `ReferenceError`。
- **如何验证**：
  ```bash
  node --check frontend/src/api/pb/client.js
  rg -n "mergeChildState|derivePetFromTotalExp|normalizePetState" frontend/src/api/pb/client.js
  cd frontend && npm run build
  ```

---

### T02 [P0] 修复 `ssrf.mjs` 十六进制 IPv4-mapped IPv6 / NAT64 绕过与 DNS 挂起风险
- **任务目标**：封堵 `new URL()` 将 `[::ffff:127.0.0.1]`、`[::ffff:169.254.169.254]`、`[64:ff9b::127.0.0.1]` 规范化为十六进制 IPv6 后绕过内网与云元数据 SSRF 校验的漏洞，并为 DNS 解析增加超时保护。
- **要改哪些文件**：
  - `backend/server/lib/ssrf.mjs`（第 14–38 行、第 68–84 行）
- **具体做什么**：
  1. 当前第 18–19 行仅识别点分十进制 `::ffff:127.0.0.1`，但 Node.js WHATWG `new URL()` 会把上述地址分别归一化为 `::ffff:7f00:1`、`::ffff:a9fe:a9fe`、`64:ff9b::7f00:1`，导致 `isPrivateOrReservedIp` 返回 `false`。
  2. 在 `isPrivateOrReservedIp` 前新增辅助函数 `expandIpv4FromIpv6(clean)`，将以下格式还原为点分十进制 IPv4 并递归走 IPv4 私有段判定：
     - `^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$`（IPv4-mapped 十六进制）
     - `^::([0-9a-f]{1,4}):([0-9a-f]{1,4})$`（IPv4-compatible 十六进制）
     - `^64:ff9b::([0-9a-f]{1,4}):([0-9a-f]{1,4})$`（NAT64 十六进制）
     - 点分形式 `::ffff:<ipv4>` 与 `64:ff9b::<ipv4>`
  3. 对纯 IPv6 补充拦截全零扩展环回（如 `0:0:0:0:0:0:0:1`、`0000:0000:0000:0000:0000:0000:0000:0001`）、`2002::/16`（6to4）与 `::/96`。
  4. 为第 79 行 `dns.lookup(host, { all: true })` 加上 3000ms 超时保护（使用 `Promise.race` 并在超时后抛出带 `status = 422` 或 `504` 的 Error）。
- **验收标准**：
  - `[::ffff:127.0.0.1]`、`[::ffff:7f00:1]`、`[::ffff:169.254.169.254]`、`[64:ff9b::127.0.0.1]`、`[0:0:0:0:0:0:0:1]` 全部由 `isPrivateOrReservedIp` 返回 `true`，并被 `validateFeedUrlSyntax` 以 `422` 拒绝。
  - DNS 解析超时时不会无限挂起请求。
- **如何验证**：
  ```bash
  node --input-type=module -e "
  import { isPrivateOrReservedIp, validateFeedUrlSyntax } from './backend/server/lib/ssrf.mjs';
  const urls = [
    'http://[::ffff:127.0.0.1]/',
    'http://[::ffff:169.254.169.254]/latest/meta-data/',
    'http://[64:ff9b::127.0.0.1]/',
    'http://[0:0:0:0:0:0:0:1]/'
  ];
  for (const u of urls) {
    try { validateFeedUrlSyntax(u); console.error('FAIL ALLOWED:', u); process.exit(1); }
    catch (e) { console.log('BLOCKED:', u, e.status || e.message); }
  }
  "
  ```

---

### T03 [P0] 修复 `explore-store.mjs` 固定 `.tmp` 并发写竞态与读盘异常清空数据隐患
- **任务目标**：消除并发写 `explore.json` 时的 `.tmp` 互相覆盖/`ENOENT`，并杜绝磁盘瞬态解析失败回退空数组后被写操作永久清空历史数据。
- **要改哪些文件**：
  - `backend/server/lib/explore-store.mjs`（第 190–218 行、第 256–327 行）
  - `backend/server/lib/papers-store.mjs`（第 184–186 行同步加固）
- **具体做什么**：
  1. 在 `explore-store.mjs` 的 `writeExploreStore`（第 214–216 行）中，将固定文件名 `` `${dataFile}.tmp` `` 改为唯一临时文件名：
     ```js
     const tmp = `${dataFile}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
     ```
     并在 `try/catch` 中发生写盘异常时执行 `try { unlinkSync(tmp) } catch {}` 后向上抛错。
  2. 在 `readExploreStore({ allowFallback = true } = {})` 中区分「`ENOENT` 文件不存在（返回初始空结构）」与「文件存在但读取/JSON 解析失败」：
     - 公开只读接口可保持容错（或返回缓存）；
     - 所有写入口（`upsertExploreItem`、`deleteExploreItem`、`batchImportExploreItems`）必须传入 `{ allowFallback: false }`，一旦读盘损坏立即抛错（HTTP 500）拒绝覆盖原文件。
  3. 同步检查 `papers-store.mjs` 第 184–186 行，若存在写路径遇损坏文件静默覆盖的情况一并阻止，并将临时文件名也改为唯一后缀。
- **验收标准**：
  - 并发执行 20 次 `upsertExploreItem` 无 `ENOENT` 错误，最终 `items.length === 20` 且 `revision` 正确递增。
  - 手动将测试用 `explore.json` 写入非法 JSON 后调用 `upsertExploreItem`，抛出异常且损坏的原文件不会被覆写为空列表。
- **如何验证**：
  ```bash
  node --check backend/server/lib/explore-store.mjs backend/server/lib/papers-store.mjs
  ```
  并用临时目录编写 Node 验证脚本：先写入 5 条合法记录，再破坏 JSON 内容并调用 `upsertExploreItem`，确认抛错且原文件内容未被覆盖；再对全新目录并发执行 20 次 `upsertExploreItem`，断言最终条数为 20。

---

### T04 [P0] 修复 `ChallengeQuizView.vue` 误读 `props.levelMode` 导致三类玩法选项排版失效
- **任务目标**：修复冒险闯关答题页因读取不存在的 `props.levelMode`（恒为 `undefined`）导致语文果园、古诗补字、古诗接句选项高度与排版全部失效的问题。
- **要改哪些文件**：
  - `frontend/src/components/challenge/ChallengeQuizView.vue`（第 121–136 行、第 202 行、第 263–269 行）
- **具体做什么**：
  1. 第 202 行已定义 `const levelMode = computed(() => resolveLevelMode(props.quizLevel))`，将第 264 行 `const m = props.levelMode` 改为 `const m = levelMode.value`。
  2. 为 `chinese_orchard` 分支补充 `pr-6`（避免右上角水果角标 `absolute -top-2 -right-1.5` 与文字贴边重叠），并移除与模板第 125 行重复的 `relative`。
  3. 将第 121 行 `v-for="(opt, idx) in currentQ.options" :key="idx"` 改为 `:key="`${qIndex}-${idx}`"`，防止切题时复用 DOM 残留旧题焦点态或反馈样式。
- **验收标准**：
  - 进入语文果园关时选项按钮计算高度 `>= 76px`、字号 `20px`（`text-xl`）且水果角标不压字。
  - 进入古诗补字关时选项字号 `24px`（`text-2xl`）；进入古诗接句关时选项左对齐（`text-left`）且行高 `leading-relaxed`。
- **如何验证**：
  ```bash
  rg -n "props\.levelMode" frontend/src/components/challenge/ChallengeQuizView.vue
  cd frontend && npm run build
  ```
  浏览器分别进入语文果园、古诗补字、古诗接句关卡，DevTools 核查选项元素 `minHeight`、`fontSize`、`textAlign`。

---

## Phase B：接口契约、状态同步与后端稳定性

### T05 [P1] 加固 `store/auth.js` 多孩切换竞态、版本号漂移与启动断网覆写保护
- **任务目标**：解决快速切换孩子或登出时的异步响应串号、云端拉取后版本号虚增 1、以及启动拉取云端失败误把空档入队覆写云端三大同步隐患。
- **要改哪些文件**：
  - `frontend/src/store/auth.js`（第 67–70 行、第 138–163 行、第 194–214 行、第 277–288 行）
- **具体做什么**：
  1. 在 `auth.js` 模块作用域新增 `let authEpoch = 0`。每次进入 `switchChildProfile`、`addChildProfile`、`handleLogout`、`completeLogin` 时执行 `const epoch = ++authEpoch`。在每个 `await` 返回后立即校验 `if (epoch !== authEpoch) return false`（或 `return`），丢弃过期异步回调。
  2. 在 `switchChildProfile`（第 156 行）与 `addChildProfile`（第 207 行）中，云端成功回填本地缓存时改为调用 `saveProfile(false, { bumpVersion: false })`，避免本地 `stateVersion` 平白比云端大 1。
  3. 在 `initStore()`（第 282–287 行）与 `submitAuth()` 中显式记录 `let cloudLoadFailed = false`，`catch` 分支置为 `true`；将 `cloudLoadFailed` 传入 `completeLogin(...)`，仅在 `mode === 'pocketbase' && !cloudState && !cloudLoadFailed` 时才执行 `pb.enqueueSnapshot(store.profile)`。
- **验收标准**：
  - 模拟 A→B 快速切换且 A 的 `loadChildState` 晚于 B 返回，最终 `store.profile.childId` 保持为 B。
  - 切换中途调用 `handleLogout()`，旧请求返回后 `store.session` 与 `store.profile` 仍为 `null`。
  - `initStore` 时模拟 `loadChildState` 抛网络异常，同步队列 `pendingSync` 不增加。
- **如何验证**：
  ```bash
  node --check frontend/src/store/auth.js
  cd frontend && npm run build
  ```
  并用单测或 DevTools Network 断网模拟复现上述 3 个场景。

---

### T06 [P1] 修复 `pb/mergeState.js` 库存整对象覆盖、超 300 条流水重复加星与 `stats` 合并方向
- **任务目标**：修复多端合并学习档案时丢失宠物道具库存、老流水挤出 300 条上限后被重复累加星星、以及 `stats` 扩展字段无视时间戳强制被 `local` 覆盖的问题。
- **要改哪些文件**：
  - `frontend/src/api/pb/mergeState.js`（第 224 行、第 249–268 行、第 420–429 行）
- **具体做什么**：
  1. **防老流水重复加星（第 249–268 行）**：当 `baseLedger.length >= 300` 时，取 `baseLedger` 中最早一条流水的时间戳作为 `minBaseTime`；遍历 `otherLedger` 计算 `otherExtraDelta` 时，跳过 `entry.time < minBaseTime` 的历史陈旧记录，避免已滚动出 300 条窗口的老流水再次叠加到 `baseStars`。
  2. **宠物道具库存合并（第 224 行）**：不再直接 `inventory: newerPet.inventory ? { ...newerPet.inventory } : undefined`，改为对 `local.pet?.inventory` 与 `remote.pet?.inventory` 的所有道具键取合并（同键取 `Math.max(Number(a||0), Number(b||0))`），防止另一设备刚掉落的果实被覆盖丢失。
  3. **`stats` 合并方向（第 428 行）**：将 `{ ...(remote.stats?.[subject] || {}), ...(local.stats?.[subject] || {}), right, total }` 改为 `{ ...(other.stats?.[subject] || {}), ...(base.stats?.[subject] || {}), right, total }`，遵循 `base`（更新端）优先原则。
- **验收标准**：
  - 构造 `base` 含 300 条流水（时间 `2..301`）、`other` 含旧流水（时间 `1`，`delta: +50`），合并后 `merged.stars === base.stars`。
  - 设备 A 有 `{ math_fruit: 2 }`、较新的设备 B 有 `{ math_fruit: 1, chinese_leaf: 3 }`，合并后保留 `{ math_fruit: 2, chinese_leaf: 3 }`。
  - `remote` 较新且含扩展统计字段时，合并结果保留 `remote` 字段。
- **如何验证**：
  ```bash
  node --input-type=module -e "
  import { mergeChildState } from './frontend/src/api/pb/mergeState.js';
  const baseLedger = Array.from({ length: 300 }, (_, i) => ({ id: 'id_' + (i + 2), delta: 1, time: i + 2 }));
  const otherLedger = [{ id: 'id_1', delta: 50, time: 1 }, ...baseLedger.slice(0, 10)];
  const res = mergeChildState(
    { stars: 300, stateVersion: 10, updatedAt: 2000, starLedger: baseLedger, pet: { inventory: { math_fruit: 2 } } },
    { stars: 60, stateVersion: 5, updatedAt: 1000, starLedger: otherLedger, pet: { inventory: { math_fruit: 1, chinese_leaf: 3 } } }
  );
  console.log({ stars: res.stars, inv: res.pet?.inventory });
  if (res.stars !== 300) process.exit(1);
  "
  ```

---

### T07 [P1] 修复 `services/audio-jobs.mjs` 共享 `killTimer` 孤儿进程隐患与参数边界校验
- **任务目标**：防止取消音频生成任务后 5 秒内启动新任务误清旧进程的 `SIGKILL` 兜底定时器导致双进程并发写盘，并收敛前端传入的非法任务参数。
- **要改哪些文件**：
  - `backend/server/services/audio-jobs.mjs`（第 163–176 行、第 280–291 行、第 350–362 行、第 381–383 行、第 413–432 行）
- **具体做什么**：
  1. 在 `terminateActiveChild(child)` 中移除模块级共享 `killTimer`，改为每个 `child` 独立的局部 `const localKillTimer = setTimeout(...)`，并绑定 `child.once('close', () => clearTimeout(localKillTimer))`。`clearJobTimers()` 不再清除其他已取消子进程的强杀定时器。
  2. 在 `startJob`（第 284–286 行）对传入参数进行强校验与边界收敛：
     - `effConcurrency`：整数 clamp 到 `[1, 8]`，非法值回退默认；
     - `effDelay`：有限数值 clamp 到 `[0, 30]`；
     - `effRetries`：整数 clamp 到 `[0, 20]`；
     - `maxItems`：非负整数（`>= 0`），非法值回退 `0`。
- **验收标准**：
  - 取消任务 A 后立即启动任务 B，若 A 忽略 `SIGTERM`，A 仍会在第 5 秒收到 `SIGKILL`。
  - 传入 `{ concurrency: -5, delay: NaN, retries: 999, maxItems: -1 }` 时，实际传给子进程的参数全部落在安全区间内。
- **如何验证**：
  ```bash
  node --check backend/server/services/audio-jobs.mjs
  rg -n "killTimer" backend/server/services/audio-jobs.mjs
  ```
  确认不再存在跨任务共享的可变 `let killTimer`。

---

### T08 [P1] 补齐 `curriculum-routes.mjs` 异步 `sendJson` 捕获、`http.mjs` 流回收与 `audio.js` 超时/协议校验
- **任务目标**：消除后端路由丢弃异步 `sendJson` Promise 导致的 `unhandledRejection`、修复静态文件流断开未销毁导致的 FD 泄漏与 413 无限排水，并给前端音频预加载加上超时/取消控制及 URL 协议白名单。
- **要改哪些文件**：
  - `backend/server/routes/curriculum-routes.mjs`（第 249–422 行所有 `sendJson(` 调用）
  - `backend/server/lib/http.mjs`（第 144–156 行、第 267–269 行、第 282–284 行）
  - `frontend/src/utils/audio.js`（第 35–40 行、第 148–152 行、第 334–360 行）
- **具体做什么**：
  1. `curriculum-routes.mjs`：将所有未 `await` 的 `sendJson(...)` 和 `return sendJson(...), true` 统一改为 `await sendJson(...); return true`。
  2. `http.mjs`：
     - `serveStaticFile` 中创建 `stream` 后立即注册 `res.on('close', () => { if (!res.writableEnded) stream.destroy() })`。
     - `readJsonBody` 超过 4MB 触发 `413` 时，不再无上限 `req.resume()`，在返回 413 前设置 `Connection: close` 或在超限后调用 `req.destroy()` 及时释放连接。
  3. `frontend/src/utils/audio.js`：
     - `setAudioBaseUrl(url)` 增加协议白名单：仅允许 `''`、以 `/` 开头的同源相对路径（不含 `//`），或 `http://` / `https://` 绝对 URL；非法协议（如 `javascript:` / `data:`）直接忽略并返回 `false`。
     - `precacheTermAudio(termData, onProgress = null, { concurrency = 4, signal = null, timeoutMs = 10000 } = {})` 增加外部 `AbortSignal` 与单请求超时 `AbortController`，`signal?.aborted` 时立即退出 worker 循环。
- **验收标准**：
  - `curriculum-routes.mjs` 内未 `await` 的 `sendJson(` 调用数为 `0`。
  - `http.mjs` 静态流在客户端中途断连时调用 `stream.destroy()`；超 4MB 请求返回 `413` 并快速关闭连接。
  - `setAudioBaseUrl('javascript:alert(1)')` 不写入 `localStorage`；`precacheTermAudio` 收到 abort 后立即停止新请求。
- **如何验证**：
  ```bash
  rg -n "sendJson\(" backend/server/routes/curriculum-routes.mjs | grep -v "await sendJson" || echo "ALL_AWAITED"
  node --check backend/server/lib/http.mjs backend/server/routes/curriculum-routes.mjs
  cd frontend && npm run build
  ```

---

## Phase C：动效、圆角、样式与触控热区打磨

### T09 [P1] 修复 360px–390px 窄屏横向溢出与宠物飘字气泡遮挡
- **任务目标**：解决窄屏手机上试卷成绩单胶囊行横向撑破、宠物喂食飘字压住标题/被裁切，以及打印工坊工具栏筛选框错位问题。
- **要改哪些文件**：
  - `frontend/src/components/math-paper/PaperResultSummary.vue`（第 9–19 行）
  - `frontend/src/components/pet/PetStatusCard.vue`（第 58–77 行）
  - `frontend/src/components/PrintWorksheetModal.vue`（第 32–38 行、第 132–136 行、第 231 行）
- **具体做什么**：
  1. `PaperResultSummary.vue:9`：将 `flex items-center justify-center gap-4 text-sm font-extrabold` 改为 `flex flex-wrap items-center justify-center gap-2 sm:gap-4 text-xs sm:text-sm font-extrabold`，并给 3 个结果胶囊补 `whitespace-nowrap`。
  2. `PetStatusCard.vue:58-77`：
     - `bubbleText` 改为 `left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 max-w-[200px] whitespace-normal text-center`（避免窄屏超界裁切）；
     - `floatExpText` 从 `top-0 left-full ml-3` 改为相对宠物舞台顶部居中上浮 `left-1/2 -translate-x-1/2 -top-2`，避免跨列压住右侧宠物标题与 `Lv.` 徽章。
  3. `PrintWorksheetModal.vue:32-38,132`：外层工具栏 `<select>` 容器改为 `w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-2`；第 231 行横线由 `min-w-[140px]` 改为 `min-w-[96px] sm:min-w-[140px]`。
- **验收标准**：
  - 在 `360×800` 与 `390×844` 视口下，三处页面 `document.documentElement.scrollWidth <= window.innerWidth`。
  - 喂食/摸头飘字不遮挡宠物名称与等级徽章。
- **如何验证**：
  - Chrome DevTools 切到 `360×800` 分别查看数学试卷交卷（含小果掉落文案）、宠物喂食飘字、打印工坊「田字格」与「口算 50 题」，在控制台确认 `document.documentElement.scrollWidth <= window.innerWidth`。

---

### T10 [P1] 补齐手机端 `<44px` 触控热区并解除关卡卡内嵌按钮误触
- **任务目标**：解决 `.tablet-touch-btn` 在 `<768px` 手机端不生效导致的大量高频按钮偏小问题，并将冒险地图关卡按钮内嵌的教具徽章拆出为独立按钮避免误触启动答题。
- **要改哪些文件**：
  - `frontend/src/style.css`（第 360–365 行）
  - `frontend/src/components/challenge/ChallengeMapView.vue`（第 41–43 行、第 90–100 行、第 155–163 行）
  - `frontend/src/components/pet/PetStatusCard.vue`（第 115–121 行、第 138–145 行、第 151–160 行）
  - `frontend/src/components/PrintWorksheetModal.vue`（第 20–29 行、第 32–39 行、第 56–133 行）
  - `frontend/src/components/math-paper/PaperQuestionCard.vue`（第 14–21 行）
  - `frontend/src/components/math-paper/PaperTimerHeader.vue`（第 6–12 行）
- **具体做什么**：
  1. `style.css:360`：将 `@media (pointer: coarse) and (min-width: 768px)` 中对 `.tablet-touch-btn` 的 `min-height: 44px` 扩展为 `@media (pointer: coarse)`（覆盖手机与平板全部触屏设备）。
  2. `ChallengeMapView.vue`：
     - 第 41–43 行自由练习按钮补 `min-h-[44px] px-2.5 inline-flex items-center rounded-xl`；
     - 第 90–100 行与第 155–163 行教具徽章 `<span role="button">` 移出外层关卡 `<button>`，改为外层 `div.relative` 下的同级独立 `<button type="button">`（避免嵌套可交互元素），并赋予 `min-h-[44px] px-3 rounded-xl`。
  3. `PetStatusCard.vue`：图鉴（L117）、免费喂（L140）、零食（L155）按钮统一补 `min-h-[44px] inline-flex items-center justify-center`。
  4. `PrintWorksheetModal.vue`：所有 `<select>` 与复选框 `<label>` 补 `min-h-[44px]`，`<input type="checkbox">` 统一加 `w-5 h-5`。
  5. `PaperQuestionCard.vue:16` 朗读喇叭按钮改为 `w-11 h-11 sm:w-12 sm:h-12`；`PaperTimerHeader.vue:8` 返回按钮补 `min-h-[44px]`。
- **验收标准**：
  - 在 `390×844` 触控视口下，上述所有主要按钮/下拉框实测高度 `>= 44px`。
  - `ChallengeMapView.vue` 中不再存在 `<button>` 嵌套 `[role="button"]` 的非法 HTML 结构。
- **如何验证**：
  ```bash
  cd frontend && npm run build
  ```
  浏览器切至 `390×844` 触控模拟，DevTools 抽检上述按钮 `getBoundingClientRect().height >= 44`，点击教具按钮确认直接跳转教具且不误触发关卡答题。

---

### T11 [P1] 统一 5 个自定义弹窗 `z-index`、`dvh` 安全区及弹窗/切题 `<Transition>` 动效
- **任务目标**：解决多弹窗层叠遮挡（复习弹窗盖住宠物进化庆典）、移动端 `vh` 截断底部按钮，以及弹窗开关与连续切题无过渡硬闪的问题。
- **要改哪些文件**：
  - `frontend/src/style.css`（新增轻量 `.modal-fade` 与 `.quiz-slide` 过渡类）
  - `frontend/src/components/pet/EvolutionCelebrationModal.vue`（第 2–10 行）
  - `frontend/src/components/pet/EvolutionGalleryModal.vue`（第 2–10 行）
  - `frontend/src/components/review/UnifiedReviewRunner.vue`（第 2–21 行）
  - `frontend/src/components/papers/CustomPaperBuilderModal.vue`（第 2 行）
  - `frontend/src/components/PrintWorksheetModal.vue`（第 2 行）
  - `frontend/src/components/papers/SubjectPaperRunner.vue`（第 4、71、177、232 行）
  - `frontend/src/components/math-paper/MathPaperRunner.vue`（第 3、17、44 行）
  - `frontend/src/components/challenge/ChallengeQuizView.vue`（第 70–137 行）
- **具体做什么**：
  1. 统一 5 个弹窗的 `z-index` 语义分层：
     - `UnifiedReviewRunner.vue`、`EvolutionGalleryModal.vue` → `z-[80]`
     - `CustomPaperBuilderModal.vue` → `z-[90]`（同时补上 `pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-xs` 与 `@click.self="emit('close')"`）
     - `PrintWorksheetModal.vue` → `z-[95]`
     - `EvolutionCelebrationModal.vue` → `z-[100]`
     并将 `UnifiedReviewRunner.vue` 的 `max-h-[92vh]` 改为 `max-h-[90dvh]` 且补齐底部 `env(safe-area-inset-bottom)`。
  2. 在 `style.css` 定义仅动画化 `opacity` 与 `transform`（180ms–200ms）的 `.modal-fade-*` 与 `.quiz-slide-*` 过渡类（遵循已有 `prefers-reduced-motion` 降级）。
  3. 为上述 5 个弹窗根节点包裹 `<Transition name="modal-fade">`，为 `ChallengeQuizView`、`SubjectPaperRunner`、`MathPaperRunner`、`UnifiedReviewRunner` 的题目卡片区域包裹 `<Transition name="quiz-slide" mode="out-in">` 并绑定题目唯一 `:key`。
  4. 将 `SubjectPaperRunner.vue:232`、`UnifiedReviewRunner.vue:18`、`PetStatusCard.vue:48` 进度条改为 `transition-[width] duration-300 ease-out`。
- **验收标准**：
  - 打开「今日必复习」时触发「宠物进化庆典」，进化庆典始终在最上层可见。
  - 5 个弹窗开关与答题切题均有平滑过渡无硬闪；全部弹窗使用 `dvh` 与安全区内边距。
- **如何验证**：
  ```bash
  rg -n "<Transition" frontend/src/components/{pet,papers,math-paper,challenge,review}/ frontend/src/components/PrintWorksheetModal.vue
  cd frontend && npm run build
  ```

---

### T12 [P2] 优化宠物无限呼吸/闪烁动效、统一圆角边框层级并补全全局 `focus-visible`
- **任务目标**：降低图鉴页多图并行无限动画开销、消除飘字定时器硬截断与 `animate-pulse` 闪烁降对比问题，收敛 6 个组件内混用的圆角与边框厚度，并补全键盘 `focus-visible` 焦点环。
- **要改哪些文件**：
  - `frontend/src/style.css`（新增全局 `:focus-visible` 规则）
  - `frontend/src/components/pet/EvolutionGalleryModal.vue`（第 10、88、104–115 行）
  - `frontend/src/components/pet/PetStatusCard.vue`（第 81 行、第 270–300 行）
  - `frontend/src/components/challenge/ChallengeQuizView.vue`（第 51–59 行、第 276 行）
  - `frontend/src/components/papers/CustomPaperBuilderModal.vue`（第 3、28–111 行）
  - `frontend/src/components/math-paper/MathKeypad.vue`（第 2 行）
  - `frontend/src/components/papers/SubjectPaperRunner.vue`（第 142 行）
  - `frontend/src/components/review/UnifiedReviewRunner.vue`（第 72 行）
  - `frontend/src/components/FocusModule.vue`（第 74 行）
- **具体做什么**：
  1. **动效精修**：
     - `EvolutionGalleryModal.vue:110` 仅对当前激活形态（`speciesDerived.stage === s.stage`）保留 `pet-idle-breathe`，其余已解锁形态静态展示；
     - `PetStatusCard.vue:286-300` 飘字清空改为 `@animationend` 触发（或将 fallback 定时器放宽至 `1300ms`/`1100ms`）；
     - `ChallengeQuizView.vue:276` 将护盾订正态的 `animate-pulse` 替换为 `animate-pop ring-2 ring-emerald-400`；第 55 行桥板加 `transition-colors duration-300`。
  2. **圆角与边框层级统一**：
     - 5 个弹窗外壳统一改为 `rounded-3xl border-2`（将 `CustomPaperBuilderModal.vue:3` 的 `border-3`、`EvolutionGalleryModal.vue:10` 的 `border-4` 统一收敛为 `border-2`）；
     - 消除双 `rounded-3xl` 嵌套：`EvolutionGalleryModal.vue:88` 阶段卡改为 `rounded-2xl border-2`，`MathKeypad.vue:2` 改为 `rounded-2xl border-2`；
     - `CustomPaperBuilderModal.vue` 同层表单选项统一为 `rounded-xl`。
  3. **全局无障碍焦点态**：
     - 在 `style.css` 增加 `:is(button, a, select, input, textarea, [role="button"]):focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }`；
     - `PetStatusCard.vue:81` 移除裸 `focus:outline-none`（改为 `focus:outline-none focus-visible:ring-3 focus-visible:ring-emerald-400 focus-visible:ring-offset-2`）；
     - `SubjectPaperRunner.vue:142`、`UnifiedReviewRunner.vue:72`、`FocusModule.vue:74` 补充 `focus-visible:ring-2 focus-visible:ring-indigo-300`。
- **验收标准**：
  - 打开图鉴弹窗时 `document.querySelectorAll('.pet-idle-breathe').length <= 1`。
  - 负责范围内 5 个弹窗外壳均为 `rounded-3xl border-2`，无 `rounded-3xl` 嵌套 `rounded-3xl`。
  - 键盘 `Tab` 遍历各按钮/输入框均可见清晰焦点环，鼠标点击无黑框。
- **如何验证**：
  ```bash
  rg -n "border-3|animate-pulse" frontend/src/components/pet/ frontend/src/components/papers/ frontend/src/components/challenge/ChallengeQuizView.vue
  cd frontend && npm run build
  ```

---

## Phase D：学科配色语义、命名去黑话与可读性精修

### T13 [P1] 统一数学/语文/英语子模块跨学科串色与正向/危险按钮语义
- **任务目标**：修正数学/语文/英语 4 个高频组件跨学科借用他科主色的问题，并修正英语词汇栏将正向复习 CTA 误设为危险色 `bg-rose-500` 的问题。
- **要改哪些文件**：
  - `frontend/src/components/math/MathSandbox.vue`（第 3–14、32、36–37、59、65、102、112 行）
  - `frontend/src/components/MathInteractive.vue`（第 4、16、36、44、72、84–85 行）
  - `frontend/src/components/PinyinLab.vue`（第 6–15、27、31、39、45、51、60–69、97–113、147、155–161 行）
  - `frontend/src/components/english/WordSpellGame.vue`（第 4–16、24、46、49、98、101、130–132 行）
  - `frontend/src/components/english/vocab/VocabFilterBar.vue`（第 3、54、66、85 行）
- **具体做什么**：
  1. **数学（主色 `sky`）**：将 `MathSandbox.vue` 与 `MathInteractive.vue` 中所有结构与激活态的 `indigo-*` 替换为 `sky-*`；`MathSandbox.vue` L36–37 的 `-1 时 / +1 时` 从 `rose-*` 改为 `amber-*`（与分针 `sky-*` 区分，不借用语文/危险色）。
  2. **语文（主色 `rose`）**：将 `PinyinLab.vue` 的头部、模式切换条、声母区、合成大字区与「🔊 拼读发音」按钮的 `sky-*` 替换为 `rose-*`；三拼介母区 `indigo-*` 替换为 `amber-*`；顺手将 L7/L45 的 `text-stone-400` 提亮至 `text-stone-600`，L63/L81 的 `text-[10px]` 升至 `text-xs`。
  3. **英语（主色 `indigo`）**：将 `WordSpellGame.vue` 所有 `sky-*` 替换为 `indigo-*`，L46/L98/L101 的 `text-stone-400` 改为 `text-stone-600`；将 `VocabFilterBar.vue:54` 的正向主按钮「🚀 开始今日复习小测」从 `bg-rose-500` 改为 `bg-indigo-600 hover:bg-indigo-700`，L3/L66/L85 收敛到 `indigo-*`（或 `amber-*` 区分教材来源）。
- **验收标准**：
  - `MathSandbox.vue` 与 `MathInteractive.vue` 中 `indigo-*` 计数为 `0`；
  - `PinyinLab.vue` 中 `sky-*`、`indigo-*` 计数为 `0`；
  - `WordSpellGame.vue` 无 `sky-*`；`VocabFilterBar.vue` 复习小测按钮不再使用 `bg-rose-500`。
- **如何验证**：
  ```bash
  rg -n "indigo-" frontend/src/components/math/MathSandbox.vue frontend/src/components/MathInteractive.vue || echo "MATH_OK"
  rg -n "(sky|indigo)-" frontend/src/components/PinyinLab.vue || echo "PINYIN_OK"
  rg -n "sky-" frontend/src/components/english/WordSpellGame.vue || echo "SPELL_OK"
  rg -n "bg-rose-500" frontend/src/components/english/vocab/VocabFilterBar.vue || echo "VOCAB_OK"
  cd frontend && npm run build
  ```

---

### T14 [P1] 清除家长端与古诗宝库中的开发黑话及面向儿童的开源协议文案
- **任务目标**：把面向家长和小学生界面中的 `IndexedDB`、`JSON`、`SHA-256`、`TTS`、`URL`、`Apache-2.0`、`poem-viz` 等技术/工程文案替换为自然易懂的产品语言，并收敛古诗宝库配色至语文主色 `rose`。
- **要改哪些文件**：
  - `frontend/src/components/parent/ParentDiagnosisOverview.vue`（第 303 行）
  - `frontend/src/components/parent/ParentBackupPanel.vue`（第 7、9 行）
  - `frontend/src/components/parent/ParentCustomCurriculum.vue`（第 5 行）
  - `frontend/src/components/parent/ParentAccountSettings.vue`（第 43、155、169、178、189 行）
  - `frontend/src/components/chinese/ChinesePoemVault.vue`（第 4、14、25、40、61、103、119–149 行）
- **具体做什么**：
  1. 家长端文案精确替换：
     - `ParentDiagnosisOverview.vue:303` → `录音仅保存在当前设备中，不会自动同步到其他设备；换平板时可点上方「导出备份 / 导入备份」迁移。`
     - `ParentBackupPanel.vue:7` → `防误删丢记录 · 自动完整性校验`
     - `ParentBackupPanel.vue:9` → `建议每月保存一份备份文件到本机或网盘；换平板时导入即可恢复星星、错题、徽章与宠物成长记录。`
     - `ParentCustomCurriculum.vue:5` → `📝 快速批量录入题库`
     - `ParentAccountSettings.vue:43` → `离线语音包地址（默认 /audio/，留空则使用设备自带朗读）`
     - `ParentAccountSettings.vue:155,169,178,189` → 统一改为「学习档案备份文本」/「粘贴备份文本...」/「备份内容格式不正确」。
  2. `ChinesePoemVault.vue`：
     - 移除第 149 行面向儿童展示的 `讲解数据来源：PoeMath（Apache-2.0），由 poem-viz 整理`；
     - 将全文件 `orange-*` 与讲解面板 `sky-*` 收敛至语文主色 `rose-*` + 暖辅色 `amber-*`；
     - 第 61 行挖空按钮由 `bg-amber-100 text-amber-500` 改为高对比 `bg-amber-100 text-amber-800 border-amber-400`。
- **验收标准**：
  - 家长端 4 个组件的用户可见文案中不再出现 `IndexedDB`、`JSON`、`SHA-256`、`TTS`、`URL`（仅允许 `accept=".json,application/json"` 属性和代码注释）。
  - `ChinesePoemVault.vue` 不再出现 `Apache-2.0`、`poem-viz` 与 `sky-*`。
- **如何验证**：
  ```bash
  rg -n "(JSON|IndexedDB|SHA-256|TTS|URL)" frontend/src/components/parent/
  rg -n "Apache-2.0|poem-viz|sky-" frontend/src/components/chinese/ChinesePoemVault.vue || echo "POEM_OK"
  cd frontend && npm run build
  ```

---

### T15 [P1] 提升英语单词卡与家长诊断面板的低对比灰字及极小字号
- **任务目标**：修复单词图卡中 `9px` 极小徽标、`text-stone-300` 隐形星标、浅灰音标，以及家长诊断面板流水/录音区块的 `10px` 浅灰文字与删除按钮语义不清晰问题。
- **要改哪些文件**：
  - `frontend/src/components/english/vocab/VocabWordCard.vue`（第 11、20、29、35、51、60、63 行）
  - `frontend/src/components/parent/ParentDiagnosisOverview.vue`（第 263、271、276、284、298、302–303 行）
- **具体做什么**：
  1. `VocabWordCard.vue`：
     - L11 未收藏星标改为 `text-stone-500 hover:text-amber-600`，已收藏改为 `bg-amber-100 text-amber-700`；
     - L20/L29/L35 的 `text-[9px]` 统一升至 `text-[11px] px-2 py-0.5`；
     - L51 音标 `text-stone-400` 改为 `text-stone-600`；
     - L60/L63 的 `text-[10px]` 升至 `text-xs`。
  2. `ParentDiagnosisOverview.vue`：
     - L271 `text-[10px] text-stone-400` → `text-xs text-stone-600`；
     - L276/L302/L303 `text-stone-400` → `text-stone-600`；L284 `text-sky-500` → `text-sky-700`；
     - L298 讲题录音 `删除` 按钮改为危险语义 `bg-rose-50 border border-rose-200 text-rose-700`（与 L263 驳回退星保持一致），并确保删除前有二次确认弹窗。
- **验收标准**：
  - `VocabWordCard.vue` 中 `text-[9px]`、`text-[10px]`、`text-stone-300`、`text-stone-400` 均为 `0`。
  - `ParentDiagnosisOverview.vue` L260–L304 范围内无 `text-stone-400` 与 `text-[10px]`，`删除` 按钮具备 `rose` 危险语义。
- **如何验证**：
  ```bash
  rg -n "text-\[(9|10)px\]|text-stone-(300|400)" frontend/src/components/english/vocab/VocabWordCard.vue || echo "CARD_OK"
  sed -n '260,305p' frontend/src/components/parent/ParentDiagnosisOverview.vue | rg "text-stone-400|text-\[10px\]" || echo "DIAG_OK"
  cd frontend && npm run build
  ```

---

### T16 [P2] 补齐家长后台与词汇筛选栏触控高度、空状态提示与删除二次确认
- **任务目标**：消除家长端提交/删除按钮与英语词汇筛选栏低于 `44px` 的触控瓶颈，补齐自定义奖励列表空状态提示与删除二次确认。
- **要改哪些文件**：
  - `frontend/src/components/parent/ParentCustomCurriculum.vue`（第 18、32、55、57–62 行）
  - `frontend/src/components/parent/ParentAccountSettings.vue`（第 32–34、62 行）
  - `frontend/src/components/english/vocab/VocabFilterBar.vue`（第 54、74、85 行）
- **具体做什么**：
  1. `ParentCustomCurriculum.vue`：
     - 为 L18、L32、L55 提交按钮补齐 `min-h-[44px]`；
     - 在 L57 列表容器下方补充空状态提示：
       ```html
       <div v-if="!shopItems.length" class="text-xs text-stone-500 bg-stone-50 rounded-xl px-3 py-3 text-center">
         还没有自定义奖励，添加一条鼓励孩子吧！
       </div>
       ```
     - L60 `删除` 按钮由裸文字改为 `min-h-[44px] px-3 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold`，并接入站内 `showModal` 二次确认后再执行删除。
  2. `ParentAccountSettings.vue`：为 L32–L34（`+10 星星` / `-5 星星` / `归档已掌握错题`）与 L62（`退出登录`）统一补齐 `min-h-[44px]`。
  3. `VocabFilterBar.vue`：为 L54（`开始今日复习小测`）、L74（`当前学期教材`）、L85（`全部教材词`）补齐 `min-h-[44px] px-3.5 py-2 text-xs`（或 `touch-hit-expand`）。
- **验收标准**：
  - 上述所有按钮在移动端/平板视口计算高度均 `>= 44px`。
  - 删除全部自定义奖励后显示明确空状态卡片；点击删除自定义奖励需经弹窗确认才生效。
- **如何验证**：
  ```bash
  cd frontend && npm run build
  ```
  浏览器进入家长后台与英语词汇库，清空自定义奖励验证空状态、点击删除验证二次确认弹窗，并用 DevTools 核查上述按钮高度 `>= 44px`。

---

## 最终全量回归检查清单

- [x] `npm run build:verify`（含 `qa-check-all.mjs` 10/10 与前台/管理端构建）零报错通过。
- [x] `node --check backend/server/lib/ssrf.mjs backend/server/lib/json-store-helpers.mjs backend/server/lib/explore-store.mjs backend/server/lib/papers-store.mjs backend/server/lib/http.mjs backend/server/routes/curriculum-routes.mjs backend/server/services/audio-jobs.mjs` 全部通过。
- [x] 云端同步冲突合并（T01/T05/T06）与 SSRF IPv6/NAT64/6to4 拦截（T02）、并发写与损坏文件防覆写（T03）、`setAudioBaseUrl` 协议白名单（T08）冒烟与 `npm test` 90/90 全部通过。
- [ ] 360px 窄屏（T09/T10）、弹窗层级与动效（T11/T12）、三科配色与无黑话文案（T13–T16）：已完成静态门禁与 Playwright 360px 首页/图鉴/冒险地图自动化核验；**未完成项**：打印工坊、家长后台登录态删除弹窗、护眼/进化庆典叠加、DNS 超时与 PocketBase 双端断网实机肉眼抽检待人工确认。

---

## 执行回填（2026-12-29）

- **代码提交**：`dc7a360a25350ba3ce4019cbc8b15aafe39059a9`（`dc7a360`，38 个文件，+626 / -431）
- **线上镜像**：`xiaobu-backend:2.0`（ID `7ae8b97a0532`，`sha256:7ae8b97a053260cdf228fe1976822a8515038967235d9100632ea94f5adb077f`）
- **公网核验**：`/assets/index-BrRSJP-N.css` → **200**、`/assets/index-BWt2JQPZ.js` → **200**、`/admin/` → **200**、健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`、音频抽检 **16 / 16 → 200**（`hz_游.mp3` `LEN=11232`）。
- **测试与构建**：`qa-check-all.mjs` **10 / 10**、`npm run build:all` 通过、`npm test` **90 / 90** 通过、`npm run typecheck` **0 错误**、`npm run check:bundle` 通过（`index-BWt2JQPZ.js` raw `230.86 kB` / gzip `74.71 kB`）。
- **Playwright 360px 触控核验**：`homeOverflow: false`、`chalOverflow: false`、`nestedCount: 0`、`feedH: 44`、`consoleErrors: []`、`pageErrors: []`；整页 `GALLERY_BREATHE_COUNT: 3`（`EvolutionGalleryModal.vue` 内已核实仅激活形态绑定 `pet-idle-breathe`，其余为背景卡片）。
- **测试契约同步说明**：`scripts/test_frontend_logic.mjs:1004` 原断言旧覆写行为（`math_fruit === 1`），已按 **T06** 明确要求的新合并契约（跨端库存按键取 `Math.max`）同步更新为 `3`。

| 任务号 | 状态 | Commit | 验证与说明 |
| --- | --- | --- | --- |
| T01 | 已完成（前序落地） | `206bc78` | `pb/client.js` 已导入 `mergeChildState` 并清理死导入；AST 门禁与 `npm test` 90/90 通过 |
| T02 | 已完成 | `dc7a360` | 补充 `2002::/16`（6to4）拦截与 `dns.lookup` 3000ms 超时；冒烟确认 5 类内网 IPv6/NAT64/6to4 全拦截、`::ffff:8.8.8.8` 放行 |
| T03 | 已完成 | `dc7a360` | `atomicWriteJson` 随机后缀+失败清理临时文件；`createJsonFileCache` 区分 `ENOENT` 与损坏文件，写路径 `{ allowFallback: false }`；20 并发与损坏文件防覆写冒烟通过 |
| T04 | 已完成 | `dc7a360` | `ChallengeQuizView.vue` 修复 `props.levelMode` → `levelMode.value`、加 `pr-6` 去重复 `relative`、`:key` 改为 ``${qIndex}-${idx}``；静态门禁与构建通过 |
| T05 | 已完成 | `dc7a360` | `store/auth.js` 补 `authEpoch`、`{ bumpVersion: false }` 与 `cloudLoadFailed` 防断网覆写保护；构建与 `npm test` 通过（双端断网实机未验证） |
| T06 | 已完成 | `dc7a360` | 老流水窗口截断此前已落地；本次补齐 `inventory` 按键 `Math.max`（含 `isSafeKey`）与 `stats` 以 `base` 优先合并；`npm test` 90/90 通过 |
| T07 | 已完成 | `dc7a360` | `terminateActiveChild` 局部 timer 此前已落地；本次清除残留 `killTimer` 并对 `startJob` 并发/延迟/重试/条数做区间收敛；`node --check` 通过 |
| T08 | 已完成 | `dc7a360` | `curriculum-routes.mjs` 全量 `await sendJson`（`ALL_AWAITED`）；`http.mjs` 断连销毁流与 413 延迟 `destroy`；`audio.js` 协议白名单与 `precacheTermAudio` 超时/AbortSignal；冒烟通过 |
| T09 | 已完成 | `dc7a360` | `PaperResultSummary`、`PetStatusCard` 飘字/气泡、`PrintWorksheetModal` 窄屏适配；Playwright 360px 首页零溢出（打印工坊实机未逐项肉眼检查） |
| T10 | 已完成 | `dc7a360` | `.tablet-touch-btn` 扩展至全部 `@media (pointer: coarse)`；拆分 `ChallengeMapView` 嵌套按钮；Playwright 360px 实测 `nestedCount: 0`、`feedH: 44` |
| T11 | 已完成 | `dc7a360` | 5 弹窗 `z-index` 分层、`dvh`/安全区、`.modal-fade` 与 `.quiz-slide` 过渡上线；构建通过（多弹窗叠加肉眼抽检未验证） |
| T12 | 已完成 | `dc7a360` | 图鉴仅激活态呼吸、飘字定时器放宽、`animate-pulse` 换 `animate-pop`、圆角/边框收敛与全局 `focus-visible` 上线；构建通过 |
| T13 | 已完成 | `dc7a360` | 数学 `sky`、语文 `rose`、英语 `indigo` 去串色，`VocabFilterBar` 主按钮去 `bg-rose-500`；静态门禁 `STATIC_GATES_OK` |
| T14 | 已完成 | `dc7a360` | 家长端去技术黑话、`ChinesePoemVault` 移除儿童可见开源协议与 `sky-*` 收敛；静态门禁通过 |
| T15 | 已完成 | `dc7a360` | `VocabWordCard` 与 `ParentDiagnosisOverview` 对比度/字号升级、录音删除改 `rose` 危险语义（保留 `showModal` 确认）；静态门禁通过 |
| T16 | 已完成 | `dc7a360` | `ParentCustomCurriculum` / `ParentAccountSettings` / `VocabFilterBar` 补 `min-h-[44px]`、自定义奖励空状态与 `showModal` 删除二次确认；构建通过（家长后台登录态实点未验证） |

- **并行协作说明**：本次实际启用 **3 个 Flash 子代理**（文件零重叠）协同完成 `T02`/`T03`/`T07`/`T08(后端)`、`T04`/`T09`–`T12`、`T13`–`T16`，主代理完成 `T05`/`T06`/`T08(前端)` 与最终合并验证上线。
- **未验证项**：真实 PocketBase 双端并发断网切换；真实 `dns.lookup` 超时分支与打印工坊/进化庆典叠加/家长后台登录态删除弹窗手工点击肉眼抽检；`VocabFilterBar` 从父级传入的 `levelActiveClass`（超出本任务文件清单，未越界改动）。
