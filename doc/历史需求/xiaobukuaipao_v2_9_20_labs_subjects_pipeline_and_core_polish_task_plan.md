# 小步成长乐园 V2.9.20 互动实验台、学科子模块、内容流水线与底层加固 — 独立可执行开发任务清单

> **文档定位**：本清单面向**独立执行者 / 本地 Coding Agent** 编写。执行者无需了解任何前序对话，直接按 **T01 → T16** 顺序逐项实施、逐项验证即可。
> **适用项目**：`xiaobukuaipao`（小步成长乐园，Vue 3.5 + Tailwind CSS v4 + Vite 8 前端 + Node.js ESM 管理后端 + PocketBase 云同步）
> **全站统一设计基准（执行所有 UI 任务前必读）**：
>
> * **学科语义主色**：数学 = `sky`（天蓝），语文 = `rose`（玫瑰红），英语 = `indigo`（靛蓝），探索 = `teal`（青绿），错误/警告 = `rose`，奖励/提示 = `amber`，完成/达标 = `emerald`，中性灰阶统一暖灰 `stone-*`。
>
> * **触控热区下限**：面向小学儿童与手机/平板操作的所有主要按钮、输入框、选择框有效点击区不低于 `44×44px`（使用 `min-h-[44px]` / `tablet-touch-btn` / `touch-hit-expand`）。
>
> * **圆角与边框层级**：主舞台/弹窗外卡统一 `border-4 rounded-3xl`（或弹窗规范 `border-2 rounded-3xl`），内部操作块与选项按钮统一 `border-2 rounded-2xl`（禁止混用 `border-3`），次级静态信息条统一 `border rounded-xl`。
>
> * **文字可读性与对比度**：白底/浅底上的正文与辅助提示文字至少使用 `text-stone-500` 或 `text-stone-600`（对比度 `>= 4.5:1`），禁止使用 `text-stone-300`/`text-stone-400` 呈现可读信息，信息性字号不低于 `text-xs`（`12px`），极窄徽标最低 `text-[11px]`。
>
> * **通用构建验证命令**：前端在 `frontend/` 执行 `npm run build`；后端在项目根目录使用 `node --check <file>` 或运行对应 Node 脚本测试。

## 任务总览与执行顺序

| 阶段 | 任务号 | 优先级 | 任务名称 | 维度 | 前置依赖 | 
| ----- | ----- | ----- | ----- | ----- | ----- | 
| **Phase A：P0 门禁、动效与热区** | **T01** | P0 | 修复 `pipeline/index.mjs` 单条发布 `approve(id)` 绕过 `validatePack` 校验门禁 | 后端安全 / 校验 | 无 | 
|  | **T02** | P0 | 修复 `SolidVolumeLab` / `FractionAreaLab` / `GeometryCutLab` SVG 状态硬切动画 | 动画效果 | 无 | 
|  | **T03** | P0 | 修复 `VerticalCalcBoard` 与 `LegacyLabs` 小于 `44×44px` 的触控热区 | 间距 / 触控体验 | 无 | 
| **Phase B：后端流水线、安全与前端底层** | **T04** | P1 | 加固 `pipeline/index.mjs` 与 `seed.mjs` 原子写盘（唯一 `.tmp` + 错误上抛） | 后端并发 / 存储 | T01 | 
|  | **T05** | P1 | 修复 `weekly-topic.mjs` 外部 Fetch 流式字节上限与跨年漏检元旦 | 内存安全 / 边界 | 无 | 
|  | **T06** | P1 | 强化 `pack-validators.mjs` XSS 正则与异常占位检查 + `daily-pack.mjs` 选项去重 | 数据校验 / 安全 | 无 | 
|  | **T07** | P1 | 修复 `backend/server/index.mjs` 限流 LRU 淘汰与 5xx 内部错误脱敏 | 后端安全 / 入口 | 无 | 
|  | **T08** | P1 | 修复 `store/sync.js` 切学期竞态、`checkDayRollover` 丢 11 个字段 | 状态同步 / 数据 | 无 | 
|  | **T09** | P1 | 修复 `store/parent.js` 与 `store/state.js` 忽略懒加载 `store.builtinTerms` | 数据一致性 | 无 | 
|  | **T10** | P1 | 修复 `kvStore.js` `onblocked` 挂死、`useDialogA11y.js` 焦点泄漏与 `asyncTab.js` 串扰 | 底层工具 / 资源 | 无 | 
| **Phase C：窄屏布局、动效与圆角层级** | **T11** | P1 | 修复 `DecimalShiftLab` 数位表与 `CookieDivisionLab` 动物盘 360px 窄屏溢出 | 移动端溢出 / 间距 | 无 | 
|  | **T12** | P1 | 修复 `MatchPairsBoard` 选中态 `scale-105` 导致连线坐标偏移与抖动 | 动画 / SVG 定位 | 无 | 
|  | **T13** | P2 | 统一实验台与配对板 `border-3` 混用及圆角失配；补全 `ExploreReaderSheet` 与 `ScrollPillBar` 细节 | 圆角 / 触控 / 提示 | T11, T12 | 
| **Phase D：学科配色、命名去黑话与对比度** | **T14** | P1 | 统一数学实验台/脑力/配对板/时钟表盘配色至数学主色 `sky`（消除 `indigo`/`purple`/`rose` 串色） | 配色语义 | 无 | 
|  | **T15** | P1 | 统一英语阅读/游戏/词库与语文拼音/写字/写作/听写配色至 `indigo` / `rose`，修正文案误导与黑话 | 配色语义 / 命名 | 无 | 
|  | **T16** | P2 | 全面清理探索子组件、学科子模块与数位表的 `text-[9px/10px]` / `text-stone-300/400` 及漏加触控类 | 对比度 / 触控 | T14, T15 | 

## Phase A：P0 门禁、硬切动画与触控热区

### T01 \[P0\] 修复 `pipeline/index.mjs` 单条发布 `approve(id)` 绕过 `validatePack` 校验门禁

* **任务目标**：补齐单条内容包发布时的质量与安全校验，防止空题、答案不在选项内或含危险脚本片段的草稿被直接上线。

* **要改哪些文件**：

  * `backend/server/lib/pipeline/index.mjs`（第 271–280 行）

* **具体做什么**：

  1. 当前 `run()`、`ensureDailyDrafts()`、`approveAll()` 均调用了 `validatePack(pack)`，唯独 `approve(id)` 直接调用 `publishPackInPlace(pack)`。

  2. 修改 `approve(id, { force = false } = {})`：

```
function approve(id, { force = false } = {}) {
  const pack = state.packs.find((p) => p.id === id)
  if (!pack) return null
  const check = validatePack(pack)
  if (!check.ok && !force) {
    const err = new Error(`内容包校验未通过：${check.errors.join('；')}`)
    err.status = 400
    err.errors = check.errors
    throw err
  }
  publishPackInPlace(pack)
  state.revision++
  state.updatedAt = new Date().toISOString()
  persist()
  onAudit({
    action: 'pipeline-publish',
    summary: `发布内容包：${pack.title}（${termMeta(pack.termId, getTerms()[pack.termId]).label || pack.termId}）${!check.ok && force ? ' [强制]' : ''}`,
  })
  return pack
}

```

* **验收标准**：

  * 含空 `questions` 或非法选项的草稿调用 `approve(id)` 时抛出 `err.status === 400`，包状态保持 `draft` 且 `revision` 不变。

  * 合法内容包调用 `approve(id)` 正常变为 `published` 并递增 `revision`。

* **如何验证**：

  ```
  node --input-type=module << 'EOF'
  import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
  import { createContentPipeline } from './backend/server/lib/pipeline/index.mjs';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pipe-'));
  const file = path.join(dir, 'packs.json');
  fs.writeFileSync(file, JSON.stringify({
    format: 'xiaobu-packs', revision: 1, updatedAt: '', settings: {}, lastRun: null,
    packs: [{ id: 'bad-1', kind: 'daily', termId: 'g1_s1', date: '2026-12-29', title: '坏包', status: 'draft', content: { questions: [] } }]
  }));
  const p = createContentPipeline({ dataFile: file, getTerms: () => ({ g1_s1: { id: 'g1_s1' } }) });
  try { p.approve('bad-1'); console.error('FAIL: should throw'); process.exit(1); }
  catch (e) { console.log('PASS blocked:', e.status, e.message); }
  EOF
  
  ```

### T02 \[P0\] 修复 `SolidVolumeLab`、`FractionAreaLab`、`GeometryCutLab` SVG 状态硬切动画

* **任务目标**：让核心几何/分数/立体实验台的展开、切割、涂色、变形操作具备平滑过渡，消除 1 帧硬切。

* **要改哪些文件**：

  * `frontend/src/components/math-interactive/SolidVolumeLab.vue`（第 23–66 行）

  * `frontend/src/components/math-interactive/FractionAreaLab.vue`（第 21–38 行）

  * `frontend/src/components/math-interactive/GeometryCutLab.vue`（第 44–57、74–93 行）

* **具体做什么**：

  1. `FractionAreaLab.vue:24,30,36`：给网格 `<rect>` 增加 `class="transition-[fill,opacity] duration-300 ease-out"`。

  2. `SolidVolumeLab.vue:23,52` 与 `GeometryCutLab.vue:74`：将 `v-if / v-else` 切换包裹在 `<Transition mode="out-in" enter-active-class="transition duration-300 ease-out" enter-from-class="opacity-0 scale-95" leave-active-class="transition duration-200 ease-in" leave-to-class="opacity-0 scale-95">` 内（或在 SVG 内保留两个 `<g>` 并用 `opacity` + `transform` 切换）。

  3. `GeometryCutLab.vue:44,55`：去掉 `v-if="cutDone"`，保留克隆元素 DOM 并使用 `class="transition-[transform,opacity] duration-700"` 配合 `:style="{ opacity: cutDone ? 1 : 0, transform: ... }"`，避免首帧瞬移。

* **验收标准**：

  * 点击切割、涂色、展开或圆变长方形按钮时，均出现 `200ms–700ms` 可感知过渡动画，不再 1 帧硬切。

* **如何验证**：

  ```
  cd frontend && npm run build
  
  ```

  浏览器依次打开三个实验台，开启 DevTools Animations 面板操作，确认每次点击均有 CSS `transition` 触发。

### T03 \[P0\] 修复 `VerticalCalcBoard` 与 `LegacyLabs` 小于 `44×44px` 的触控热区

* **任务目标**：补齐竖式计算板进/退位点、结果输入框及经典实验台增减/退回按钮的儿童触控热区，防止误触。

* **要改哪些文件**：

  * `frontend/src/components/math-paper/VerticalCalcBoard.vue`（第 4–34 行）

  * `frontend/src/components/math-interactive/LegacyLabs.vue`（第 138、146、224、232、327–328、334–335、386 行）

* **具体做什么**：

  1. `VerticalCalcBoard.vue`：

     * 第 8 行进/退位点按钮从 `w-9 h-5`（36×20px）改为 `w-11 h-7 touch-hit-expand`；

     * 同行数字列（第 17、18、21、22、25、33 行）的 `w-9` 统一调整为 `w-11`，第 33 行结果输入框高度从 `h-10` 改为 `h-11`。

  2. `LegacyLabs.vue`：

     * 第 327–328、334–335 行天平左右增减按钮从 `w-9 h-9`（36×36px）改为 `w-11 h-11 tablet-touch-btn`；

     * 第 138、146、224、232、386 行操作按钮统一补齐 `min-h-[44px] tablet-touch-btn`。

* **验收标准**：

  * `360×800` 视口下，上述所有按钮与输入框有效点击区域宽、高均 `>= 44px` 且无重叠遮挡。

* **如何验证**：

  ```
  cd frontend && npm run build
  
  ```

  Chrome DevTools 切换至 `360×800` 移动仿真，在控制台检测相关元素 `getBoundingClientRect()` 均满足宽/高 `>= 44px`（或含 `touch-hit-expand` 扩展后 `>= 44px`）。

## Phase B：后端流水线、安全与前端底层稳定性

### T04 \[P1\] 加固 `pipeline/index.mjs` 与 `seed.mjs` 原子写盘（唯一 `.tmp` + 写失败上抛）

* **任务目标**：消除固定 `${dataFile}.tmp` 并发冲突与静默吞掉写盘异常导致的内存/磁盘状态分裂，并让 `seed.mjs` 改用原子写入防截断损坏。

* **要改哪些文件**：

  * `backend/server/lib/pipeline/index.mjs`（第 56–65 行及调用 `persist()` 的写入口）

  * `backend/server/seed.mjs`（第 97、108 行）

* **具体做什么**：

  1. 编写或抽取共享原子写函数 `writeJsonAtomic(filePath, data)`：

```
import { mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
function writeJsonAtomic(filePath, data) {
  mkdirSync(path.dirname(filePath), { recursive: true })
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`
  try {
    writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8')
    renameSync(tmp, filePath)
  } catch (err) {
    try { unlinkSync(tmp) } catch {}
    throw err
  }
}

```

2. `pipeline/index.mjs` 的 `persist()` 改为调用 `writeJsonAtomic(dataFile, state)`，去掉静默吞错 `catch`；在 `approve` / `reject` / `setSettings` / `run` 中先写新快照（或失败时回滚内存 `state` 再抛错），禁止写盘失败却返回成功。

3. `seed.mjs` 第 97、108 行直接 `writeFileSync(...)` 改为 `writeJsonAtomic(...)`。

* **验收标准**：

  * 模拟只读目录触发 `persist()` 时抛出权限错误而非静默假成功，且目录无残留 `.tmp` 文件。

  * 并发 10 次调用 `writeJsonAtomic` 写入后目标文件仍为合法 JSON。

* **如何验证**：

  ```
  node --check backend/server/lib/pipeline/index.mjs backend/server/seed.mjs
  
  ```

### T05 \[P1\] 修复 `weekly-topic.mjs` 外部 Fetch 流式字节上限与跨年漏检元旦

* **任务目标**：防止远程 Feed 省略/伪造 `Content-Length` 发送超大 chunked 响应耗尽内存，并修复 12 月末跨年周匹配不到次年元旦的日历边界 bug。

* **要改哪些文件**：

  * `backend/server/lib/pipeline/weekly-topic.mjs`（第 300–317 行、第 346–375 行）

* **具体做什么**：

  1. 在 `fetchFeedTheme` 中替换 `await res.text()`，改用流式读取函数 `readTextWithLimit(res, MAX_FEED_BYTES, ctrl)`：

```
async function readTextWithLimit(res, maxBytes, ctrl) {
  if (!res.body?.getReader) {
    const text = await res.text()
    return Buffer.byteLength(text, 'utf8') <= maxBytes ? text : null
  }
  const reader = res.body.getReader()
  const chunks = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      try { ctrl.abort() } catch {}
      try { await reader.cancel() } catch {}
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8')
}

```

2. 在 `pickLocalWeeklyTheme(dateStr)`（第 303–307 行）中，将候选节气与节日扩展为 `[year - 1, year, year + 1]` 三个年份（对齐 `seasonal-matcher.mjs` 写法）。

* **验收标准**：

  * 远程服务返回无 `Content-Length` 的 5MB chunked 响应时，读取刚超 `MAX_FEED_BYTES` 即中断并返回 `null`。

  * `pickLocalWeeklyTheme('2026-12-29')` 准确命中 `2027-01-01` 元旦。

* **如何验证**：

  ```
  node --check backend/server/lib/pipeline/weekly-topic.mjs
  
  ```

  并通过本地测试脚本（临时 HTTP server 返回 chunked 大响应）与 `pickLocalWeeklyTheme('2026-12-29')` 断言验证。

### T06 \[P1\] 强化 `pack-validators.mjs` XSS 正则与异常占位检查 + `daily-pack.mjs` 选项去重

* **任务目标**：封堵 `onload=`/`onmouseover=`/`<svg>`/`vbscript:` 等 XSS 绕过，补齐周包随堂小测的异常占位检查，并防止远程词表中文对应相同英文时产生重复选项导致周包卡死在草稿。

* **要改哪些文件**：

  * `backend/server/lib/pipeline/pack-validators.mjs`（第 23 行、第 50–55 行）

  * `backend/server/lib/pipeline/daily-pack.mjs`（第 150–170 行）

* **具体做什么**：

  1. `pack-validators.mjs:23` 升级正则：

```
const UNSAFE_CONTENT_RE = /<\s*(?:script|iframe|object|embed|svg)\b|\b(?:javascript|vbscript)\s*:|\bon[a-z]{2,20}\s*=/i
if (UNSAFE_CONTENT_RE.test(serialized)) {
  errors.push('内容包含不安全脚本片段')
}

```

```
 并在第 50–55 行 `weekly` 随堂小测校验循环中补齐：`if (opts.some((o) => o.includes('·'))) errors.push(\`随堂小测 ${idx + 1} 存在异常占位选项\`)`。

```

2. `daily-pack.mjs:159,167` 生成 `weekly` 随堂小测选项时先用 `new Set(...)` 去重再 `shuffle`：

```
const enOpts = [...new Set([w1.en, ...words.slice(1).map((w) => w.en).filter(Boolean)])].slice(0, 4)
if (enOpts.length >= 2) {
  quiz.push({ prompt: `“${w1.text}” 的英文是？`, answer: w1.en, options: shuffle(enOpts, rnd) })
}

```

* **验收标准**：

  * 含 `onload=`、`onmouseover=`、`<svg>`、`vbscript:` 的内容包均被 `validatePack` 判为 `ok: false`。

  * 含重复 `en` 的 4 词主题经 `buildWeeklyContent` 生成的每题选项无重复项且通过 `validatePack`。

* **如何验证**：

  ```
  node --check backend/server/lib/pipeline/pack-validators.mjs backend/server/lib/pipeline/daily-pack.mjs
  
  ```

### T07 \[P1\] 修复 `backend/server/index.mjs` 限流 LRU 淘汰与 5xx 内部错误脱敏

* **任务目标**：避免活跃攻击 IP 在 Map FIFO 淘汰下重置限流计数，并防止全局 `catch` 向客户端透传 5xx 内部路径或异常细节。

* **要改哪些文件**：

  * `backend/server/index.mjs`（第 124–144 行、第 265–269 行）

* **具体做什么**：

  1. 在 `checkPublicRate`（第 124–144 行）中命中已有 IP 时执行 `delete + set` 维护真实 LRU 顺序，超出 2000 条时优先清理已过期条目，并添加带 `.unref()` 的周期清理定时器。

  2. 在全局 `catch`（第 265–269 行）中区分 4xx 与 5xx：

```
const status = Number(err?.status) || 500
const message = status < 500 ? (err.message || '请求参数有误') : '服务器内部错误'
if (!res.headersSent) await sendJson(req, res, status, { error: message, requestId: req.requestId })
else res.end()

```

* **验收标准**：

  * 2001 个新 IP 并发访问时，处于活跃窗口内的高频 IP 不被淘汰且继续返回 `429`。

  * 触发 500 内部错误时响应体不含绝对路径/堆栈，且包含可与 `error.log` 对应的 `requestId`。

* **如何验证**：

  ```
  node --check backend/server/index.mjs
  curl -i http://127.0.0.1:8787/manage-api/health
  
  ```

### T08 \[P1\] 修复 `store/sync.js` 切学期竞态与 `checkDayRollover` 抹除 11 个 `dailyExtra` 字段

* **任务目标**：防止快速切换学期时旧学段内容包晚返回覆盖新学段，并修复跨日重置把 `dailyExtra` 硬编码为 5 字段导致 11 个任务计数丢失。

* **要改哪些文件**：

  * `frontend/src/store/sync.js`（第 262–270 行、第 273–292 行）

* **具体做什么**：

  1. 在 `refreshPacks` 前定义 `let packsReqSeq = 0`；每次调用递增 `const seq = ++packsReqSeq`，异步 `syncPacks` 返回后仅在 `data && seq === packsReqSeq && activeTerm.value === termId && todayStr() === date` 时写入 `store.packs`。

  2. 在 `checkDayRollover`（第 279–286 行）中复用 `store/state.js` 的 `ensureDailyExtra(p)`（确保传入/对齐 `nowDate`），保留全部 15 个默认字段；并将 `p.claimedQuests` 重置为 `{ date: nowDate, ids: [], bonusClaimed: false }`。

* **验收标准**：

  * 快速 `g1_s1` → `g2_s1` 切换且 `g1_s1` 慢返回后，`store.packs` 仍为 `g2_s1`。

  * 跨日重置后 `p.dailyExtra` 保留全部 15 个字段且 `p.claimedQuests.bonusClaimed === false`。

* **如何验证**：

  ```
  node --check frontend/src/store/sync.js
  cd frontend && npm run build
  
  ```

### T09 \[P1\] 修复 `store/parent.js` 与 `store/state.js` 忽略懒加载的 `store.builtinTerms`

* **任务目标**：补齐 `g2_s2 ~ g6_s2` 离线场景下 `remoteTerms > builtinTerms > DEFAULT_CURRICULUM` 回退链，防止家长导入自定义词库重复写入内置生字及丢失学段元信息。

* **要改哪些文件**：

  * `frontend/src/store/parent.js`（第 54、68 行）

  * `frontend/src/store/state.js`（第 328–332 行）

* **具体做什么**：

  1. `parent.js:54,68`：

```
const base = store.remoteTerms?.[p.gradeTerm] || store.builtinTerms?.[p.gradeTerm] || DEFAULT_CURRICULUM[p.gradeTerm]

```

2. `state.js:328-332`：

```
export const activeTermMeta = computed(() => {
  const id = activeTerm.value
  const remote = store.remoteTerms?.[id]
  const builtin = store.builtinTerms?.[id] || DEFAULT_CURRICULUM[id] || null
  return getTermMeta(id, remote || builtin)
})

```

* **验收标准**：

  * 离线（`store.remoteTerms = null`）加载 `g3_s1` 后，`activeTermMeta.value` 正确读取 `store.builtinTerms.g3_s1`，家长录入不重复保存内置生字。

* **如何验证**：

  ```
  cd frontend && npm run build
  
  ```

### T10 \[P1\] 修复 `kvStore.js` `onblocked` 挂死、`useDialogA11y.js` 卸载焦点泄漏与 `asyncTab.js` 串扰

* **任务目标**：消除多标签页升级 IndexedDB 时永久 hang、弹窗打开态直接卸载导致焦点丢失，以及 `asyncTab` 重试定时器/闭包相互覆盖。

* **要改哪些文件**：

  * `frontend/src/utils/kvStore.js`（第 11–34 行）

  * `frontend/src/composables/useDialogA11y.js`（第 40–44 行）

  * `frontend/src/utils/asyncTab.js`（第 15–44 行）

* **具体做什么**：

  1. `kvStore.js`：在 `openDb()` 增加 `req.onblocked = () => { dbPromise = null; resolve(null) }`（立即降级到 `localStorage`），并在 `req.onsuccess` 中注册 `db.onversionchange = () => { db.close(); dbPromise = null }`。

  2. `useDialogA11y.js`：在 `onBeforeUnmount` 中复用焦点恢复逻辑（若 `prevFocus?.focus` 存在则恢复焦点并置 `prevFocus = null`）。

  3. `asyncTab.js`：将共享闭包中的 `retryFn` 改为安全局部或实例绑定，保存第 38 行 `setTimeout` 的 timer ID 并在组件卸载/成功时清理。

* **验收标准**：

  * `indexedDB.open` 触发 `onblocked` 时，`kvGet`/`kvSet` 立即回退 `localStorage` 不挂死。

  * 打开弹窗后直接卸载，焦点正确恢复且无残留监听/定时器。

* **如何验证**：

  ```
  node --check frontend/src/utils/kvStore.js frontend/src/composables/useDialogA11y.js frontend/src/utils/asyncTab.js
  cd frontend && npm run build
  
  ```

## Phase C：窄屏布局、动效与圆角边框层级统一

### T11 \[P1\] 修复 `DecimalShiftLab` 数位表与 `CookieDivisionLab` 动物盘 360px 窄屏溢出

* **任务目标**：消除 360px 手机屏下小数数位表的横向滚动条以及 `÷ 5` 分饼干动物盘被压成 53px 竖条的问题。

* **要改哪些文件**：

  * `frontend/src/components/math-interactive/DecimalShiftLab.vue`（第 20–38 行）

  * `frontend/src/components/math-interactive/CookieDivisionLab.vue`（第 44–56 行）

* **具体做什么**：

  1. `DecimalShiftLab.vue`：内卡手机端 padding 改为 `p-2 sm:p-3`；第 21、32 行 `min-w-[300px]` 改为 `min-w-0 w-full`；列标签在窄屏使用 `text-[11px] leading-tight`，数字格改为 `h-12 sm:h-14 text-base sm:text-2xl`。

  2. `CookieDivisionLab.vue:44`：去掉强制 5 列的内联 `gridTemplateColumns` 在手机端的影响，改用 `grid grid-cols-3 sm:grid-cols-5 gap-2`（或按 `divisor` 响应式切换，确保手机端最多 3 列）。

* **验收标准**：

  * `360×800` 视口下，`DecimalShiftLab` 数位表 `scrollWidth <= clientWidth`；`CookieDivisionLab` 在 `divisor = 5` 时每个盘子宽度 `>= 88px`。

* **如何验证**：

  * Chrome DevTools `360×800` 仿真加载小数移位题与 `÷ 5` 饼干题，核验无横向溢出且饼干排布舒展。

### T12 \[P1\] 修复 `MatchPairsBoard` 选中态 `scale-105` 导致连线坐标偏移与抖动

* **任务目标**：消除左侧配对卡片选中缩放时改变 bounding box 导致 SVG 连线端点脱节的问题。

* **要改哪些文件**：

  * `frontend/src/components/math-paper/MatchPairsBoard.vue`（第 12、28、136–165 行）

* **具体做什么**：

  1. 第 162 行 `leftCardClass` 移除 `scale-105`，改为不改变布局包围盒的高对比选中态 `bg-sky-100 border-sky-500 text-sky-900 ring-2 ring-sky-400 shadow-sm`。

  2. 给 `svgLines` 的 `<line>` 增加 `class="transition-opacity duration-200"`，消除连线增删瞬间的闪跳。

* **验收标准**：

  * 连续点击配对卡片建立/取消连线时，卡片与邻居间距零位移，连线端点紧贴卡片左右中点（误差 `<= 1px`）。

* **如何验证**：

  ```
  cd frontend && npm run build
  
  ```

  浏览器打开含连线题的数学模拟卷连续操作验证。

### T13 \[P2\] 统一实验台/配对板圆角与边框厚度；补全 `ExploreReaderSheet` 与 `ScrollPillBar` 细节

* **任务目标**：收敛混用的 `border-3` 和不统一的选项按钮圆角，补全科普卡片挑战按钮 `44px` 热区，并提升横向滚动提示箭头可见度。

* **要改哪些文件**：

  * `frontend/src/components/math-interactive/LegacyLabs.vue`（第 51、191 行）

  * `frontend/src/components/math-paper/MatchPairsBoard.vue`（第 12、28 行）

  * `frontend/src/components/math-interactive/BundleSticksLab.vue`（第 25 行）

  * `frontend/src/components/math-interactive/CookieDivisionLab.vue`（第 80、95 行）

  * `frontend/src/components/ExploreReaderSheet.vue`（第 104–111、153–170 行）

  * `frontend/src/components/common/ScrollPillBar.vue`（第 22–26 行）

* **具体做什么**：

  1. 将 `LegacyLabs.vue:51,191`、`MatchPairsBoard.vue:12,28` 的 `border-3` 收敛为 `border-2`（强调态使用 `ring-2`）。

  2. `CookieDivisionLab.vue:80,95` 选项按钮 `rounded-xl` → `rounded-2xl`；`BundleSticksLab.vue:25` 十位捆 `rounded-lg` → `rounded-xl`。

  3. `ExploreReaderSheet.vue:155,164`（「是真的/是假的」）补 `min-h-[44px] rounded-2xl`；第 107 行（「重排」）补 `min-h-[44px] flex items-center justify-center`。

  4. `ScrollPillBar.vue:25` 右箭头从 `text-[11px] font-black text-stone-400/90` 改为 `text-sm font-black text-stone-600 leading-none select-none`。

* **验收标准**：

  * 上述文件内 `border-3` 命中数为 `0`；`ExploreReaderSheet` 全部挑战按钮高度 `>= 44px`；`ScrollPillBar` 右箭头清晰可读。

* **如何验证**：

  ```
  grep -rn "\bborder-3\b" frontend/src/components/math-interactive frontend/src/components/math-paper/MatchPairsBoard.vue || echo "BORDER_OK"
  cd frontend && npm run build
  
  ```

## Phase D：学科配色语义、命名去黑话与对比度收口

### T14 \[P1\] 统一数学实验台、脑力、配对板、时钟表盘配色至数学主色 `sky`

* **任务目标**：消除数学模块大面积借用英语 `indigo`、紫色 `purple` 与语文/错误色 `rose` 的跨学科串色，同时修复排除表 `✗` 极低对比度。

* **要改哪些文件**：

  * `frontend/src/components/math-interactive/DecimalShiftLab.vue:10`, `EquationBalanceLab.vue:10`, `FractionAreaLab.vue:10`, `GeometryCutLab.vue:10`, `PercentRatioLab.vue:9`, `PizzaFractionLab.vue:10`, `SolidVolumeLab.vue:10`

  * `frontend/src/components/math-interactive/LegacyLabs.vue`（第 5、7、18–19、33、156、461 行）

  * `frontend/src/components/math-interactive/BundleSticksLab.vue`（第 34、68、76 行）、`CookieDivisionLab.vue`（第 60、96、121 行）

  * `frontend/src/components/math-paper/MatchPairsBoard.vue`（第 74、162 行）、`ClockSVG.vue`（第 4、63 行）

  * `frontend/src/components/MathBrainModule.vue`（第 4、7、10、16、37–38、48、50、59、66、83、180、224、301、304 行）

  * `frontend/src/components/math/MathClockLab.vue`（第 3、7、14、38、47–48、84–89 行）

* **具体做什么**：

  1. 7 个新版实验台 `tierLabel`：`bg-indigo-50 text-indigo-700 border-indigo-200` → `bg-sky-50 text-sky-700 border-sky-200`。

  2. `LegacyLabs.vue` 主舞台与 CTA 中 `indigo-*` → `sky-*`；`MatchPairsBoard.vue:74` `#6366F1` → `#0284C7`、`162` 行 `indigo-*` → `sky-*`；`ClockSVG.vue:4,63` `#6366F1`/`#4F46E5` → `#0284C7`/`#0369A1`。

  3. `BundleSticksLab.vue` 与 `CookieDivisionLab.vue` 中非错误语义的 `rose-*` 替换为 `amber-*` 或 `orange-*`。

  4. `MathBrainModule.vue` 全文件 24 处 `purple-*` → `sky-*`；第 180 行排除表 `✗` 的 `text-stone-300` → `text-stone-500`；第 304 行未选选项 `text-stone-400` → `text-stone-500`。

  5. `MathClockLab.vue` 外框/模式切换/选项边框 `amber-*` → `sky-*`；第 48 行去掉冗余三元判断，直接渲染 `{{ clockFreeText }}`。

* **验收标准**：

  * `MathBrainModule.vue` 中 `purple-` 为 `0`；`MathClockLab.vue` 无冗余 `startsWith('现在是：')`；7 个实验台角标与 `MatchPairsBoard`/`ClockSVG` 均归属 `sky` 色系。

* **如何验证**：

  ```
  grep -nE "purple-|text-stone-(300|400)" frontend/src/components/MathBrainModule.vue || echo "BRAIN_OK"
  grep -nE "startsWith\('现在是：'\)|border-amber-" frontend/src/components/math/MathClockLab.vue || echo "CLOCK_OK"
  cd frontend && npm run build
  
  ```

### T15 \[P1\] 统一英语阅读/游戏/词库与语文拼音/写字/写作/听写配色，并修正误导文案与黑话

* **任务目标**：收口英语 6 个模块（81 处 `violet`）至 `indigo`、语文 4 个模块（`pink`/`amber`/`sky`/`orange`）至 `rose`，去掉面向小学生的“艾宾浩斯”黑话，并修正拼音听音选字首题“再听一遍”的误导提示。

* **要改哪些文件**：

  * 英语：`EnglishReaderModule.vue`、`EnglishWordGames.vue`、`WordListenGame.vue`、`WordMatchGame.vue`、`EnglishVocabBank.vue`、`vocab/VocabQuizModal.vue`

  * 语文：`chinese/ChinesePinyinQuiz.vue`、`chinese/ChineseHanziWriter.vue`、`chinese/ChineseWritingCoach.vue`、`chinese/ChineseDictation.vue`

* **具体做什么**：

  1. **英语（统一 `indigo`）**：将上述 6 个英语组件内的 `violet-*` 与 `WordListenGame.vue:33` 的 `purple-*` 统一替换为 `indigo-*`（状态区分保留 `amber` 生词本、`rose` 今日复习、`emerald` 已掌握）。

  2. `EnglishReaderModule.vue`：

     * 第 8 行改为：`逐句点读 · 点生词加入生词本 · 自动提醒复习`（去掉“艾宾浩斯”）；

     * 第 115 行单句朗读按钮从 `w-8 h-8`（32px）改为 `tablet-touch-btn w-11 h-11 rounded-full bg-indigo-100 text-indigo-700` 并补 `aria-label="朗读本句"`。

  3. **语文（统一 `rose`）**：

     * `ChinesePinyinQuiz.vue` 全文件 13 处 `pink-*` → `rose-*`；第 46 行未播音前文案从 `点击大喇叭再听一遍` 改为 `点击大喇叭听读音`（或根据 `hasPlayedOnce` 动态切换）。

     * `ChineseHanziWriter.vue` 与 `ChineseWritingCoach.vue` 主结构色 `amber-*` 收敛为 `rose-*`（仅保留 `amber` 用于提示/好词），将 `ChineseWritingCoach.vue:119-120,155` 的 `sky-*` 改为 `rose-*`。

     * `ChineseDictation.vue:32` 的 `sky-*` 改为 `rose-*`（或中性 `stone`），第 77、106 行 `orange-*` 收口为 `rose-*`。

* **验收标准**：

  * 上述 6 个英语组件内 `violet-` 与 `purple-` 为 `0`；`EnglishReaderModule` 单句朗读按钮 `>= 44×44px` 且无“艾宾浩斯”。

  * `ChinesePinyinQuiz.vue` 无 `pink-` 且首题无“再听一遍”；`ChineseWritingCoach`/`ChineseDictation` 无 `sky-`。

* **如何验证**：

  ```
  grep -rnE "violet-|purple-" frontend/src/components/EnglishReaderModule.vue frontend/src/components/english/EnglishWordGames.vue frontend/src/components/english/WordListenGame.vue frontend/src/components/english/WordMatchGame.vue frontend/src/components/EnglishVocabBank.vue frontend/src/components/english/vocab/VocabQuizModal.vue || echo "EN_COLOR_OK"
  grep -nE "pink-|再听一遍" frontend/src/components/chinese/ChinesePinyinQuiz.vue || echo "PINYIN_OK"
  grep -nE "sky-" frontend/src/components/chinese/ChineseWritingCoach.vue frontend/src/components/chinese/ChineseDictation.vue || echo "CN_COLOR_OK"
  cd frontend && npm run build
  
  ```

### T16 \[P2\] 全面清理 `text-[9px/10px]` / `text-stone-300/400` 低对比字及漏加触控类

* **任务目标**：补齐最后一波极小字号、弱对比文字与单个漏加 `tablet-touch-btn min-h-[48px]` 的面额按钮。

* **要改哪些文件**：

  * `frontend/src/components/ExploreSolarTermBanner.vue`（第 15、18 行）

  * `frontend/src/components/ExploreTopicGrid.vue`（第 43、49、50、72 行）

  * `frontend/src/components/ExploreReaderSheet.vue`（第 60、95、118、133、172 行）

  * `frontend/src/components/math-interactive/DecimalShiftLab.vue`（第 23 行）

  * `frontend/src/components/math-paper/SceneVisuals.vue`（第 38、56、59、81 行）

  * `frontend/src/components/ChineseFunModule.vue`（第 22 行）

  * `frontend/src/components/english/WordListenGame.vue`（第 12、39、42、53 行）

  * `frontend/src/components/PhonicsQuiz.vue`（第 28、45、81、122 行）

  * `frontend/src/components/chinese/ChineseReadingLab.vue`（第 28、144、188、192 行）

  * `frontend/src/components/english/vocab/VocabQuizModal.vue`（第 15、27 行）

  * `frontend/src/components/math/MathMarketGame.vue`（第 35、54、183 行）

  * `frontend/src/components/EnglishDialogModule.vue`（第 275 行）

* **具体做什么**：

  1. 将上述文件中所有信息性 `text-[9px]` / `text-[10px]` 统一提升至至少 `text-[11px]` 或 `text-xs`（`12px`）。

  2. 将承担阅读/提示职责的 `text-stone-400` 统一提亮为 `text-stone-500` 或 `text-stone-600`；`ExploreReaderSheet.vue:133` 与 `EnglishDialogModule.vue:275` 已用/已选词块的 `text-stone-300` 改为 `text-stone-500 line-through opacity-75`。

  3. `MathMarketGame.vue:183`（「硬币 1角」按钮）补全 `tablet-touch-btn min-h-[48px]`，与同组另外 3 个面额按钮（5元/1元/5角）保持一致。

* **验收标准**：

  * 上述 12 个文件中不再存在信息性 `text-[9px]`、`text-[10px]` 与 `text-stone-300`；

  * `MathMarketGame.vue` 全部 4 个钱币面额按钮高度统一为 `>= 48px`。

* **如何验证**：

  ```
  grep -rnE "text-\[9px\]|text-stone-300" frontend/src/components/ChineseFunModule.vue frontend/src/components/ExploreReaderSheet.vue frontend/src/components/EnglishDialogModule.vue || echo "CONTRAST_OK"
  sed -n '145,190p' frontend/src/components/math/MathMarketGame.vue
  cd frontend && npm run build
  
  ```

## 最终全量回归检查清单

* \[x\] `npm run build:verify`（含 `qa-check-all.mjs` 10/10 与前台/管理端构建）零报错通过。

* \[x\] `node --check backend/server/index.mjs backend/server/seed.mjs backend/server/lib/pipeline/index.mjs backend/server/lib/pipeline/weekly-topic.mjs backend/server/lib/pipeline/pack-validators.mjs backend/server/lib/pipeline/daily-pack.mjs` 及全部前端 store/util 改动文件全部通过。

* \[x\] `T01` 非法内容包单条发布拦截、`T05` 跨年周 `2026-12-29` 命中元旦、`T06` XSS（含顺带补齐 `pack.title` 扫描）与选项去重、`T08` 跨日重置 15 字段、`T09` `store.builtinTerms` 回退冒烟测试全部通过。

* \[ \] `360×800` 窄屏下实验台（T02/T03/T11）、配对板（T12/T13）及三科子模块（T14–T16）：静态门禁、17 个数学 `.vue` 模板编译及 Playwright 360px 小步龙小店/拼音/思维拓展/英语阅读自动化校验通过；**待人工肉眼抽检**：DevTools Animations 面板下展开/切割过渡、`VerticalCalcBoard`/`LegacyLabs` 实机触控、`MatchPairsBoard` 连线误差、`DecimalShiftLab`/`CookieDivisionLab` 360px 实机排版。

## 执行回填（2026-12-29）

* **代码提交**：`faf669086e2843492a6704ff41c44da54e36ebf1`（`faf6690`，47 个文件，+511 / -337）
* **线上镜像**：`xiaobu-backend:2.0`（ID `12d5bf5cd7bc`，`sha256:12d5bf5cd7bc826a0d97eaaaef90e8262c31a32cb3b5f722d522b21b51cb291d`）
* **公网核验**：`/assets/index-BrjC7Yls.css` → **200**、`/assets/index-DIy-W-pF.js` → **200**、`/admin/` → **200**、健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`、音频抽检 **16 / 16 → 200**（`hz_游.mp3` `LEN=11232`）。
* **测试与构建**：`V2920_SMOKE_OK`、`ALL_STATIC_GATES_OK`、`qa-check-all.mjs` **10 / 10**、`npm run build:all` 通过、`npm test` **90 / 90** 通过、`npm run typecheck` **0 错误**、`npm run check:bundle` 通过（`index-DIy-W-pF.js` raw `231.27 kB` / gzip `74.87 kB`）、`V2920_PLAYWRIGHT_OK`（360px `coin1H: 80.5`、`marketOverflow: false`、`brainOverflow: false`、`consoleErrors: []`、`pageErrors: []`）。
* **额外漏洞修复**：冒烟验证发现 `pack-validators.mjs:22` 原仅序列化扫描 `pack.content`，已同步扩展为 `{ title: pack.title || '', content: pack.content || {} }`，封堵标题 XSS 绕过。

| 任务号 | 状态 | Commit | 验证与说明 |
| --- | --- | --- | --- |
| T01 | 已完成 | `faf6690` | `approve()` 接入 `validatePack`，坏包抛 `status === 400` 不改状态/revision，支持 `force: true` 记 `[强制]` 审计；冒烟通过 |
| T02 | 已完成 | `faf6690` | `FractionAreaLab`、`SolidVolumeLab`、`GeometryCutLab` SVG 内改用常驻 `<g>` 配合 CSS `opacity`/`transform` 过渡；`@vue/compiler-sfc` 编译通过（Animations 面板人工目视未验证） |
| T03 | 已完成 | `faf6690` | `VerticalCalcBoard` 列宽/输入框 `w-11`/`h-11` 与进退位点 `w-11 h-7 touch-hit-expand`；`LegacyLabs` 天平与操作按钮 `>=44px`；构建通过（360px 实机点按未验证） |
| T04 | 已完成 | `faf6690` | `pipeline/index.mjs` 复用 `atomicWriteJson` 并加 `structuredClone` 回滚，`seed.mjs` 改为 `atomicWriteJson`；`node --check` 与 `test_backend` 通过 |
| T05 | 已完成 | `faf6690` | `weekly-topic.mjs` 增加 `readTextWithLimit` 流式上限与 `[year-1, year, year+1]`；冒烟验证 `2026-12-29` 命中 `元旦`（5MB chunked 断流未单独压测） |
| T06 | 已完成 | `faf6690` | `pack-validators.mjs` 升级 XSS 正则并同时扫描 `pack.title` + `pack.content`，`weekly` 小测补 `·` 占位检查；`daily-pack.mjs` `Set` 去重；冒烟全通过 |
| T07 | 已完成 | `faf6690` | `backend/server/index.mjs` 维护 LRU + `.unref()` 周期清理定时器并按 4xx/5xx 脱敏全局 `catch`（含 `requestId`）；`node --check` 与 `test_backend` 通过 |
| T08 | 已完成 | `faf6690` | `store/sync.js` 增加 `packsReqSeq` 防切学期竞态；`state.js` `ensureDailyExtra(p, nowDate)` + `checkDayRollover` 保留全部 15 字段且 `bonusClaimed: false`；冒烟通过 |
| T09 | 已完成 | `faf6690` | `store/parent.js` 与 `store/state.js` 补齐 `store.builtinTerms` 回退；冒烟确认 `activeTermMeta` 读取 `builtinTerms` |
| T10 | 已完成 | `faf6690` | `kvStore.js` 补 `onblocked`/`onversionchange`；`useDialogA11y.js` 卸载恢复焦点；`asyncTab.js` 管理 `retryTimer` 生命周期；`node --check` 与构建通过（浏览器多标签页升级阻塞未验证） |
| T11 | 已完成 | `faf6690` | `DecimalShiftLab` 去 `min-w-[300px]`，`CookieDivisionLab` 改为响应式 `grid-cols-2/3`（手机端最多 3 列）；模板编译与构建通过（360px 实机目视未验证） |
| T12 | 已完成 | `faf6690` | `MatchPairsBoard` 移除 `scale-105` 改用 `ring-2`，连线加 `transition-opacity duration-200`；构建通过（实机连线坐标误差未验证） |
| T13 | 已完成 | `faf6690` | 清除 `border-3`（静态门禁 0 命中），圆角收敛，`ExploreReaderSheet` 按钮 `min-h-[44px]`，`ScrollPillBar` 右箭头提亮；构建通过 |
| T14 | 已完成 | `faf6690` | 7 实验台角标、`LegacyLabs`、`MatchPairsBoard`、`ClockSVG`、`BundleSticksLab`/`CookieDivisionLab`、`MathBrainModule`、`MathClockLab` 全统一至 `sky`/`amber`/`orange`；静态门禁通过 |
| T15 | 已完成 | `faf6690` | 6 英语组件清零 `violet`/`purple`、`EnglishReaderModule` 去「艾宾浩斯」并升朗读按钮至 `w-11 h-11`；`ChinesePinyinQuiz` 去 `pink` 并改首题文案「点击大喇叭听读音」（保留错题提示语）；汉字/写作/听写主色统一 `rose`；静态门禁与 Playwright 校验通过 |
| T16 | 已完成 | `faf6690` | 12 文件清理 `text-[9px/10px]` 与 `text-stone-300/400`；`MathMarketGame`「硬币 1角」补 `tablet-touch-btn min-h-[48px]`；Playwright 360px 实测 `coin1H: 80.5`、`marketOverflow: false` |

* **并行协作说明**：本次实际启用 **3 个 Flash 子代理**（文件零重叠）协同完成 `T01`/`T04`–`T07`、`T02`/`T03`/`T11`–`T14`/`T16(数学)`、`T13(探索/ScrollPillBar)`/`T15`/`T16(语英/探索)`，主代理完成 `T08`–`T10`、修复 `pack-validators.mjs:22` 标题 XSS 漏扫并统一验证上线。
* **未越界与未验证项**：工作区中你原本移动的 6 份旧文档保持未动；`EnglishReaderModule.vue`（不在 T16 清单内）残留少量 `text-[10px]`/`text-stone-400` 未越界改动；人工肉眼抽检项见上方勾选框说明。