# 小步成长乐园 V2.9.21 SVG 题图、出题引擎、管理后台与全局样式 — 独立可执行开发任务清单

> **文档定位**：本清单面向**独立执行者 / 本地 Coding Agent** 编写。执行者无需了解任何前序对话，直接按 **T01 → T16** 顺序逐项实施、逐项验证即可。
> **适用项目**：`xiaobukuaipao`（小步成长乐园，Vue 3.5 + Tailwind CSS v4 + Vite 8 学生端与管理端 + Node.js ESM 后端 + PocketBase 云同步）
> **全站统一设计基准（执行所有 UI 任务前必读）**：
> - **学科语义主色**：数学 = `sky`（`#0284c7` / `#e0f2fe`），语文 = `rose`，英语 = `indigo`，探索 = `teal`，中性灰阶统一暖灰 `stone-*`。
> - **暗黑模式 SVG 变量**：新增 `--xb-svg-text` / `--xb-svg-muted` / `--xb-svg-halo`，杜绝深色背景下硬编码白边或深灰字不可读。
> - **Tailwind v4 层叠规则**：项目使用 `@import "tailwindcss";`，任何全局基础标签样式（如 `ruby` / `rt`）必须包裹在 `@layer base {}` 内，否则会覆盖工具类。
> - **触控热区与对比度**：主要按钮/图标按钮有效热区 `>= 44×44px`；白底文字对比度 `>= 4.5:1`（禁用 `text-stone-300`/`text-stone-400` 呈现可读信息）；信息性字号 `>= 12px`（`text-xs`）。
> - **通用构建验证命令**：学生端在 `frontend/` 执行 `npm run build`；管理端在项目根目录执行 `npm run build:admin`；后端使用 `node --check <file>` 或单测脚本。

---

## 任务总览与执行顺序

| 阶段 | 任务号 | 优先级 | 任务名称 | 维度 | 前置依赖 | 状态 | Commit | 验证结果 |
|---|---|---|---|---|---|---|---|---|
| **Phase A：P0 崩溃、错答与数据丢失** | **T01** | P0 | 修复管理后台编辑保存学段静默清空 `recognizeChars`/`words`/`garden`/`keySentences` | 数据完整性 / 契约 | 无 | 已完成 | `829849f` | `smoke_v2921.mjs` 全 12 学段往返 + 剥离字段兜底 100% 一致（`garden:210 / recognizeChars:2125 / words:3239 / keySentences:258`）；`build:admin` 过 |
| | **T02** | P0 | 修复 `mathGenPart2.js` `mul16()` 漏导入 `nearbyNumbers` 崩溃与双解歧义 | 运行时崩溃 / 题库 | 无 | 已完成 | `829849f` | `mul16()` 1000 轮零异常、4 唯一选项含答案且无旧双解文案（注：`nearbyNumbers` 已在 V3.3 补导入，本次改用 `numOptions` 后已移除未用导入） |
| | **T03** | P0 | 修复 `mathGenPart2.js` `classify()` 计数题答案恒为 `3`（实际显示 `2` 个） | 逻辑边界 / 错答 | 无 | 已完成 | `829849f` | `classify()` 500 轮校验选项唯一、包含答案且计数与 `mix` 显示量一致 |
| | **T04** | P0 | 补齐 4 个数学 SVG 图表组件未定义的 `caption` 计算属性 | 运行时警告 / 无障碍 | 无 | 已完成 | `829849f` | 4 组件均已补 `const caption = computed(() => d.value.caption || '')` 且 `HundredGridSVG` 改为 `caption.value`；Playwright 经 Vite 挂载传入 `caption: '测试标题'`，4 组件均 `aria-label="测试标题"`、含标题文本且 **0 条 Vue 警告** |
| **Phase B：后端校验、日志、迁移与构建配置** | **T05** | P1 | 修复 `validate.mjs` 超限数组静默 `.slice()` 截断未报错 | 后端校验 / 边界 | T01 | 已完成 | `829849f` | 9 处集合上限改用 `checkMaxLen`；`poems=51` 与 `phonics=81` 均返回 `ok: false` 与中文上限报错 |
| | **T06** | P1 | 修复 `migrate-terms.mjs` 并发写保护，补齐管理端审计动作中文映射 | 迁移安全 / 契约 | 无 | 已完成 | `829849f` | `node --check` 过；正常迁移+无 `.tmp` 残留通过；故障注入三分支（revision 变化 / 同 revision 哈希变化 / 并发删除）全部精准中止且零 `.tmp` 残留；`AUDIT_ACTION` 已含 `audio-cancel`/`terms.migrate` 中文标签 |
| | **T07** | P1 | 修复 `audit.mjs` 全量同步读盘（改为尾部 256KB）与轮转竞态 | 后端性能 / 并发 | 无 | 已完成 | `829849f` | 2.1MB（8160 行）临时 `audit.jsonl` 仅尾部读取并正确返回最新 50 条与后续 `append()`；`ENOENT` 防护已合入 |
| | **T08** | P1 | 修复 `vite.config.js` `manifest.json` 30 天 immutable 缓存与 `preview.proxy` 漏配 | 构建配置 / 接口 | 无 | 已完成 | `829849f` | 实启 `vite preview`（4173）：`/audio/manifest.json` → `200` `Cache-Control: no-cache`、`/audio/dict_一.mp3` → `200` `immutable`、`/api/health` → `502`（确认走代理而非 SPA fallback） |
| | **T09** | P2 | 修复 `seasonal-matcher.mjs` 非法日期被 `Date.UTC` 静默进位 | 日期边界 / 接口 | 无 | 已完成 | `829849f` | `getSeasonalSpotlight('2026-02-31').date` 已回退为 `2026-12-29` |
| **Phase C：全局样式、打印与 SVG 可视化** | **T10** | P1 | 修复 `@media print` 高度锁截断长试卷与 `style.css` unlayered `ruby/rt` 覆盖工具类 | 全局样式 / 打印 | 无 | 已完成 | `829849f` | Playwright 验证打印态 `htmlOverflow: 'visible'`，`<rt class="text-stone-500">` 生效（不再被 `#ea580c` 覆盖）；多页试卷真实分页预览见未验证项 |
| | **T11** | P1 | 修复 `DataChartSVG` 图例右越界与 `Geometry2DSVG` `combo_shadow` 底部文字裁切 | SVG 溢出 / 配色 | T04 | 已完成 | `829849f` | Playwright `getBBox()` 实测：`DataChartSVG` 4 系列柱状（`maxR=399.6`/`maxB=312.7`）与折线（`maxR=415.0`/`maxB=312.7`）均在 `440×324` 内；`Geometry2DSVG` `combo_shadow`（方中圆/圆中方）`maxB=293.7`/`vbH=305`（底部留白 `11.3px >= 10px`） |
| | **T12** | P1 | 补齐 `style.css` 暗黑模式 SVG 语义变量并修复 `WrongVisualPreview` 低对比表格 | 暗黑模式 / 对比度 | 无 | 已完成 | `829849f` | Playwright 验证亮/暗 `--xb-svg-halo`（`#fff`/`#292524`）与暗 `--xb-svg-text`（`#f5f0e8`）；`WrongVisualPreview` 零 `text-stone-300` |
| | **T13** | P2 | 消除 `.app-root` 与子容器左右 `safe-area-inset` 双倍叠加；补齐 5 处 SVG `role="img"` 与 `NumberBondSVG` 配色 | 安全区 / 无障碍 / 配色 | 无 | 已完成 | `829849f` | 重复安全区 padding 已删；6 处 `<svg>`（`NumberBondSVG` 双标签）已补 `role="img"`+`:aria-label`；`NumberBondSVG` 零粉色 hex |
| **Phase D：管理后台、引擎与剩余组件细节** | **T14** | P1 | 修复 `OverviewPanel` 未定义类名 `.btn-secondary`/`.input`、音频接口失败卡「加载中」及侧栏低对比 | 管理后台 UI / 接口 | 无 | 已完成 | `829849f` | `frontend/admin/src/` 零 `btn-secondary`/`class="input "`；Playwright 托管 `admin-dist` 拦截 `/admin/audio/status` 返 `500`：显示「音频状态加载失败，点击刷新重试」、无「加载中...」、保留「查看」徽章；侧栏 `#2C241D` 上 `amber-100/70`=`7.44:1`、`/75`=`8.32:1`（原 `/35`=`2.96:1`、`/45`=`3.95:1`） |
| | **T15** | P1 | 修复 `learningDiagnosis.js` 英语错题正则漏匹配中文弯引号 `“...”` | 数据统计 / 一致性 | 无 | 已完成 | `829849f` | `smoke_v2921.mjs` 3 条弯/直引号样例全部提取（`apple` / `banana` / `ice cream`，`length === 3`） |
| | **T16** | P1/P2 | 修复 `VocabSentencePanel`/`PhonicsLab`/`ChallengeResultView` 触控对比度文案 + `petEngine`/`mathBrainGen` 图文注释 | 触控 / 对比度 / 文案 | 无 | 已完成 | `829849f` | 3 组件零 `text-[11px]`/`text-stone-400`/`后续开放`；热区 `min-h-[44px]`/`touch-hit-expand`、蛋壳描述与 `16 类` 注释已更新 |

---

## Phase A：P0 崩溃、错答与数据丢失修复

### T01 [P0] 修复管理后台编辑保存学段静默清空 `recognizeChars`/`words`/`garden`/`keySentences`
- **任务目标**：防止管理员在后台修改任意一个错别字或单词并保存后，该学段全部二类认读字、课文组词、语文园地与英语核心句型被静默抹掉。
- **要改哪些文件**：
  - `frontend/admin/src/utils.js`（第 56–90 行 `toEditorDraft`）
  - `backend/server/lib/validate.mjs`（第 161–187、299–313、343–348 行 `validateTerm`）
- **具体做什么**：
  1. 在 `frontend/admin/src/utils.js` 的 `toEditorDraft(term)` 中原样透传编辑器 UI 未暴露的扩展字段：
     ```js
     chineseUnits: (term.chineseUnits || []).map((u) => ({
       id: u.id,
       title: u.title || '',
       ...(Array.isArray(u.garden) && u.garden.length ? { garden: JSON.parse(JSON.stringify(u.garden)) } : {}),
       lessons: (u.lessons || []).map((l) => ({
         title: l.title || '',
         chars: [...(l.chars || [])],
         ...(Array.isArray(l.recognizeChars) && l.recognizeChars.length ? { recognizeChars: [...l.recognizeChars] } : {}),
         ...(Array.isArray(l.words) && l.words.length ? { words: [...l.words] } : {}),
       })),
     })),
     englishUnits: (term.englishUnits || []).map((u) => ({
       id: u.id,
       title: u.title || '',
       words: (u.words || []).map((w) => ({ word: w.word || '', cn: w.cn || '', emoji: w.emoji || '🌟' })),
       ...(Array.isArray(u.keySentences) && u.keySentences.length ? { keySentences: JSON.parse(JSON.stringify(u.keySentences)) } : {}),
     })),
     ```
  2. 在 `backend/server/lib/validate.mjs` 中形成双保险：当提交的单元/课文对象中 `recognizeChars` / `words` / `garden` / `keySentences` 为 `undefined` 时，按 `id` / `title` 从 `existing` 中兜底保留。
- **验收标准**：
  - 对含上述 4 类字段的学段（如 `g2_s1`）执行「读取 → `toEditorDraft()` → `validateTerm(draft, { existing })`」，保存前后这 4 类字段的数量和内容 100% 相等。
- **如何验证**：
  ```bash
  node --check backend/server/lib/validate.mjs
  npm run build:admin
  ```
  并编写 Node 脚本读取 `seed.json` 中 `g2_s1`，比对保存前后 `recognizeChars`、`words`、`garden`、`keySentences` 数量一致。

---

### T02 [P0] 修复 `mathGenPart2.js` `mul16()` 漏导入 `nearbyNumbers` 崩溃与双解歧义
- **任务目标**：消除 `mul16()` 约 20% 概率抛出 `ReferenceError: nearbyNumbers is not defined` 的崩溃，并消除“其中一个因数是几”导致同时出现两个正确因数的单选歧义。
- **要改哪些文件**：
  - `frontend/src/utils/challenge-engine/mathGenPart2.js`（第 2 行、第 169–172 行）
- **具体做什么**：
  1. 第 2 行补充导入 `nearbyNumbers`：
     ```js
     import { randInt, pick, shuffle, makeOptions, nearbyNumbers, numOptions } from './helpers.js'
     ```
  2. 替换第 170–171 行为答案唯一的乘法结果概念题：
     ```js
     const ans = a * b
     return mathQuestion(
       `${b} 个 ${a} 相加，写成乘法算式的结果是几？`,
       ans,
       numOptions(ans, { min: 0, max: 40, spread: 6 }),
     )
     ```
- **验收标准**：
  - 连续调用 `MATH_GENS_PART2.mul16()` 1,000 次，异常率为 `0%`；每题选项长度均为 `4`、互不重复且包含唯一正确答案。
- **如何验证**：
  ```bash
  node --input-type=module -e "import { MATH_GENS_PART2 } from './frontend/src/utils/challenge-engine/mathGenPart2.js'; for (let i = 0; i < 1000; i++) { const q = MATH_GENS_PART2.mul16(); if (new Set(q.options).size !== 4 || !q.options.includes(String(q.answer))) throw new Error(JSON.stringify(q)); } console.log('PASS 1000')"
  ```

---

### T03 [P0] 修复 `mathGenPart2.js` `classify()` 计数题答案恒为 `3`（实际仅显示 `2` 个）
- **任务目标**：修正分类计数题截取每组前 2 个图标却把原组长度 `3` 当成正确答案的逻辑 bug。
- **要改哪些文件**：
  - `frontend/src/utils/challenge-engine/mathGenPart2.js`（第 146–151 行）
- **具体做什么**：
  将第 146–151 行替换为按随机截取数量计算真实答案：
  ```js
  const takeA = randInt(1, Math.min(3, a.items.length))
  const takeB = randInt(1, Math.min(3, b.items.length))
  const mix = shuffle([...a.items.slice(0, takeA), ...b.items.slice(0, takeB)])
  const target = Math.random() < 0.5 ? a : b
  const answer = target === a ? takeA : takeB
  return mathQuestion(
    `${mix.join(' ')} 中，属于「${target.name}」的有几个？`,
    answer,
    numOptions(answer, { min: 0, max: 6, spread: 2 }),
  )
  ```
- **验收标准**：
  - 1,000 次调用 `classify()`，每道计数题的 `Number(q.answer)` 严格等于题干中属于 `target.name` 的实际图标数，且 `q.options` 包含 `String(q.answer)`。
- **如何验证**：
  运行 Node 脚本对 `MATH_GENS_PART2.classify()` 采样 500 次，校验答案与 `mix` 中实际目标项计数 100% 一致。

---

### T04 [P0] 补齐 4 个数学 SVG 图表组件未定义的 `caption` 计算属性
- **任务目标**：消除 Vue 运行时 `Property "caption" was accessed during render but is not defined on instance` 警告，恢复图表顶部标题渲染与动态 `aria-label`。
- **要改哪些文件**：
  - `frontend/src/components/math-paper/AbacusAndCoinSVG.vue`（第 87 行后）
  - `frontend/src/components/math-paper/NumberLineSVG.vue`（第 68 行后）
  - `frontend/src/components/math-paper/VerticalAlgoSVG.vue`（第 41 行后）
  - `frontend/src/components/math-paper/HundredGridSVG.vue`（第 72、76 行）
- **具体做什么**：
  1. 在上述 4 个文件的 `<script setup>` 中分别补充：
     ```js
     const caption = computed(() => d.value.caption || '')
     ```
  2. 在 `HundredGridSVG.vue:76` 将 `d.value.caption` 改为 `caption.value`。
- **验收标准**：
  - 4 个组件传入 `propsData.caption = '测试标题'` 时，控制台 0 条 Vue undefined property 警告，SVG 顶部显示标题且 `aria-label="测试标题"`。
- **如何验证**：
  ```bash
  grep -rn "const caption" frontend/src/components/math-paper/{AbacusAndCoinSVG,NumberLineSVG,VerticalAlgoSVG,HundredGridSVG}.vue
  cd frontend && npm run build
  ```

---

## Phase B：后端校验、迁移、日志与构建配置

### T05 [P1] 修复 `validate.mjs` 对超限数组静默 `.slice()` 截断且未报错
- **任务目标**：防止批量 JSON 导入或编辑超出集合上限时静默丢弃末尾条目并返回 `ok: true`。
- **要改哪些文件**：
  - `backend/server/lib/validate.mjs`（第 105、133、148、178、197、241、270、302、322 行）
- **具体做什么**：
  1. 新增辅助函数：
     ```js
     function checkMaxLen(arr, max, label, errors) {
       if (Array.isArray(arr) && arr.length > max) {
         errors.push(`${label}数量超过上限（最多 ${max} 项，当前 ${arr.length} 项）`)
       }
       return Array.isArray(arr) ? arr.slice(0, max) : []
     }
     ```
  2. 用 `checkMaxLen(...)` 统一替换上述 9 行的裸 `.slice(0, MAX)` 调用。
- **验收标准**：
  - 传入包含 51 首古诗或 81 张拼读卡的学段对象，`validateTerm()` 返回 `ok: false` 且 `errors` 包含明确的中文超限提示。
- **如何验证**：
  ```bash
  node --input-type=module -e "import { validateTerm } from './backend/server/lib/validate.mjs'; const r = validateTerm({ poems: Array.from({length: 51}, (_, i) => ({ title: '诗'+i, lines: ['床前明月光'] })) }); console.log(r.ok, r.errors); if (r.ok) process.exit(1);"
  ```

---

### T06 [P1] 修复 `migrate-terms.mjs` 并发写保护，补齐管理端审计动作中文映射
- **任务目标**：防止 CLI 迁移脚本与后台服务并发写 `curriculum.json` 互相覆盖，并消除管理端操作日志裸露英文动作名 `terms.migrate`、`audio-cancel`。
- **要改哪些文件**：
  - `backend/server/migrate-terms.mjs`（第 86–133 行）
  - `frontend/admin/src/utils.js`（第 21–33 行 `AUDIT_ACTION`）
- **具体做什么**：
  1. `migrateCurriculumFile()` 在 `renameSync` 前重新读取 `dataFile` 校验 `revision`（或内容哈希）未发生并发变更；若已变更则抛出冲突错误中止覆盖；在 `try / finally` 中清理残留 `.tmp` 文件。
  2. `frontend/admin/src/utils.js` 的 `AUDIT_ACTION` 增加：
     ```js
     'audio-cancel': { label: '停止音频', cls: 'bg-amber-50 text-amber-700', emoji: '⏹️' },
     'terms.migrate': { label: '增量迁移', cls: 'bg-sky-50 text-sky-700', emoji: '🧩' },
     ```
- **验收标准**：
  - 迁移异常时不残留 `.tmp`，检测到并发 `revision` 变更时拒绝覆盖；管理端日志将 `terms.migrate`、`audio-cancel` 正确渲染为中文标签。
- **如何验证**：
  ```bash
  node --check backend/server/migrate-terms.mjs
  npm run build:admin
  ```

---

### T07 [P1] 修复 `audit.mjs` 首次加载全量同步读盘与轮转竞态
- **任务目标**：避免 `audit.jsonl` 达 2MB 时 `hydrate()` 阻塞事件循环及并发 `renameSync` 导致异常。
- **要改哪些文件**：
  - `backend/server/services/audit.mjs`（第 22–65 行）
- **具体做什么**：
  1. 将 `hydrate()` 中的 `readFileSync(auditFile, 'utf8')` 改为使用 `openSync` + `readSync` 仅读取文件尾部最多 `256 * 1024` 字节；若起点 `> 0`，丢弃首条可能被截断的不完整行。
  2. 在 `rotateIfNeeded()` 中对 `statSync` 与 `renameSync` 捕获 `ENOENT`（防并发轮转报错）。
- **验收标准**：
  - 2.1MB `audit.jsonl` 首次调用 `read(50)` 仅读取 `<= 256KB`，正确返回最新 50 条记录且无 JSON 解析错误。
- **如何验证**：
  ```bash
  node --check backend/server/services/audit.mjs
  ```
  并生成 2.1MB 临时日志文件验证 `createAuditService(file).read(50)` 与 `append()`。

---

### T08 [P1] 修复 `vite.config.js` `manifest.json` 30 天 immutable 缓存与 `preview.proxy` 漏配
- **任务目标**：避免重新生成音频后浏览器缓存旧 `manifest.json` 长达 30 天，并让 `npm run preview` 能正常代理 PocketBase 接口。
- **要改哪些文件**：
  - `frontend/vite.config.js`（第 12–28 行、第 90–106 行）
- **具体做什么**：
  1. `pbAudioPlugin()` 第 26 行按扩展名区分缓存头：
     ```js
     res.setHeader(
       'Cache-Control',
       ext === '.json' ? 'no-cache' : 'public, max-age=2592000, immutable',
     )
     ```
  2. 抽取共享 `devProxy` 并同时赋给 `server.proxy` 与 `preview.proxy`：
     ```js
     const devProxy = {
       '/api': { target: 'http://127.0.0.1:8090', changeOrigin: true },
       '/_': { target: 'http://127.0.0.1:8090', changeOrigin: true },
       '/manage-api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
     }
     ```
- **验收标准**：
  - `GET /audio/manifest.json` 返回 `Cache-Control: no-cache`；`GET /audio/*.mp3` 保持 `immutable`；`preview` 下 `/api/*` 与 `/_/*` 正确转发到 `8090`。
- **如何验证**：
  ```bash
  node --check frontend/vite.config.js
  ```
  启动 `npm run preview` 后执行 `curl -I http://127.0.0.1:4173/audio/manifest.json` 检查响应头。

---

### T09 [P2] 修复 `seasonal-matcher.mjs` 非法日期被 `Date.UTC` 静默进位
- **任务目标**：拒绝 `'2026-02-31'`、`'2026-13-01'` 等越界日期，避免返回日期字符串与计算的节气不一致。
- **要改哪些文件**：
  - `backend/server/lib/explore/seasonal-matcher.mjs`（第 8–25 行）
- **具体做什么**：
  在 `parseUtcDayMs(dateStr)` 中构造 `Date.UTC` 后反向核对年/月/日：
  ```js
  function parseUtcDayMs(dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim())
    if (!m) return NaN
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3])
    const ms = Date.UTC(y, mo - 1, d)
    const dt = new Date(ms)
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== d) return NaN
    return ms
  }
  ```
- **验收标准**：
  - `getSeasonalSpotlight('2026-02-31').date` 返回当天有效日期而非 `'2026-02-31'`。
- **如何验证**：
  ```bash
  node -e "import('./backend/server/lib/explore/seasonal-matcher.mjs').then(m => { const d = m.getSeasonalSpotlight('2026-02-31').date; console.log(d); if (d === '2026-02-31') process.exit(1); })"
  ```

---

## Phase C：全局样式、打印截断与 SVG 可视化精修

### T10 [P1] 修复 `@media print` 高度锁截断长试卷与 `style.css` unlayered `ruby/rt` 覆盖工具类
- **任务目标**：解除打印模式下 `h-dvh overflow-hidden` 导致多页试卷被截断为 1 屏的问题，并将全局 `ruby`/`rt` 移入 `@layer base` 让 `RubyText.vue` 的 Tailwind 工具类生效。
- **要改哪些文件**：
  - `frontend/src/style.css`（第 177–187 行、第 212–220 行）
- **具体做什么**：
  1. 在 `@media print` 内补充：
     ```css
     html, body, #app, .app-root, .app-root > div, .app-root > div > div, main#main-content {
       height: auto !important;
       min-height: 0 !important;
       max-height: none !important;
       overflow: visible !important;
       padding: 0 !important;
       display: block !important;
     }
     ```
  2. 将第 212–220 行的 `ruby { ... } rt { ... }` 包裹进 `@layer base { ... }`。
- **验收标准**：
  - 浏览器打印预览长试卷可正常自动分页，无截断与底部 `5.5rem` 空白。
  - `RubyText.vue` 中 `<rt>` 正确呈现 `font-size: 0.58em` 和 `text-stone-500`（不再被橙色 `#ea580c` 覆盖）。
- **如何验证**：
  ```bash
  cd frontend && npm run build
  ```
  浏览器打开试卷页面切换 DevTools Print 仿真与检查 `<rt>` 计算样式。

---

### T11 [P1] 修复 `DataChartSVG` 图例右越界与 `Geometry2DSVG` `combo_shadow` 底部文字裁切
- **任务目标**：消除 3–4 组数据系列的图例溢出 `viewBox` 宽度 `440`、`combo_shadow` 说明文字超出 `vbH=280` 被截断，以及硬编码英语 `indigo` 色值。
- **要改哪些文件**：
  - `frontend/src/components/math-paper/DataChartSVG.vue`（第 2、14、58–61、90–93、113 行）
  - `frontend/src/components/math-paper/Geometry2DSVG.vue`（第 204、210、229 行）
  - `frontend/src/components/math-paper/VerticalAlgoSVG.vue`（第 6 行）
- **具体做什么**：
  1. `DataChartSVG.vue`：当 `safeSeries.length > 2` 时将 `vbH` 从 `300` 增至 `324`，图例改为 2 列换行排布（`legendX(i) = 70 + (i % 2) * 180`、`legendY(i) = 274 + Math.floor(i / 2) * 24`）；第 14 行表头 `#e0e7ff` 改为 `#e0f2fe`（`sky-100`）。
  2. `Geometry2DSVG.vue:229`：将 `'combo_shadow'` 加入 `vbH = 305` 判断列表中。
  3. `VerticalAlgoSVG.vue:6`：运算符 `fill="#4f46e5"` 改为 `fill="#0284c7"`（`sky-600`）。
- **验收标准**：
  - `DataChartSVG` 传入 4 组系列时所有图例边界 `x + width <= 440`；`Geometry2DSVG` `combo_shadow` 底部文字完整可见且留白 `>= 10px`。
- **如何验证**：
  ```bash
  cd frontend && npm run build
  ```
  浏览器渲染 4 系列图表与 `combo_shadow` 题图，用 `getBBox()` 确认无裁切。

---

### T12 [P1] 补齐 `style.css` 暗黑模式 SVG 语义变量并修复 `WrongVisualPreview` 低对比表格
- **任务目标**：消除暗黑模式下 SVG 图表刺眼白色 `.halo` 描边与深灰字不可读问题，修复逻辑推理表格 `text-stone-300`（1.48:1）极低对比度。
- **要改哪些文件**：
  - `frontend/src/style.css`（第 15–41 行）
  - `frontend/src/components/math-paper/Geometry2DSVG.vue`（第 297 行）
  - `frontend/src/components/math-paper/Solid3DSVG.vue`（第 86 行）
  - `frontend/src/components/math-paper/WrongVisualPreview.vue`（第 77 行）
- **具体做什么**：
  1. 在 `style.css` 的 `:root` 与 `html[data-theme='dark']` 中新增：
     - 亮色：`--xb-svg-text: #1e293b; --xb-svg-muted: #64748b; --xb-svg-halo: #ffffff;`
     - 暗黑：`--xb-svg-text: #f5f0e8; --xb-svg-muted: #c2b8ae; --xb-svg-halo: #292524;`
  2. 将 `Geometry2DSVG.vue:297` 与 `Solid3DSVG.vue:86` 中的 `.halo { stroke: #ffffff; }` 改为 `stroke: var(--xb-svg-halo);`。
  3. 将 `WrongVisualPreview.vue:77` 非 `'✓'` 单元格的 `'text-stone-300'` 改为 `'text-stone-500'`。
- **验收标准**：
  - 暗黑模式下几何/立体 SVG 标注无刺眼白边，对比度 `>= 4.5:1`；`WrongVisualPreview` 表格对比度 `>= 4.5:1`。
- **如何验证**：
  ```bash
  grep -n "text-stone-300" frontend/src/components/math-paper/WrongVisualPreview.vue || echo "OK"
  cd frontend && npm run build
  ```

---

### T13 [P2] 消除左右 `safe-area-inset` 双倍叠加；补齐 5 处 SVG 无障碍属性与 `NumberBondSVG` 配色
- **任务目标**：避免横屏刘海屏左右安全区双倍扣减挤压内容宽度，补全读屏语义标签并替换凑十法硬编码粉色。
- **要改哪些文件**：
  - `frontend/src/App.vue`（第 33 行）
  - `frontend/src/style.css`（第 314 行）
  - `frontend/src/components/math-paper/BraceEquationSVG.vue:2`、`CounterSVG.vue:3`、`IsometricCubesSVG.vue:2`、`NumberBondSVG.vue:3,27,49-51`、`WrongVisualPreview.vue:39`
- **具体做什么**：
  1. `App.vue:33` 删除重复的 `pr-[max(...,env(safe-area-inset-right))]` 三项；`style.css:314` 将 `padding-left: calc(0.25rem + env(safe-area-inset-left, 0px));` 改为 `padding-left: 0.25rem;`（由 `.app-root` 统一承载）。
  2. 为上述 5 处 `<svg>` 分别补齐 `role="img"` 与描述性 `:aria-label`（如算式图、计数器、立体方块、数的分与合、相遇/追及线段图）。
  3. `NumberBondSVG.vue:49-51` 将硬编码粉色（`#EC4899` / `#FCE7F3` / `#DB2777` / `#BE185D`）改为数学 `sky` 色（`stroke="#0284C7"`、`fill="#E0F2FE"`、`text fill="#0369A1"`）。
- **验收标准**：
  - `math-paper/` 下全部业务 `<svg>` 均具备 `role="img"` + `aria-label` 或 `aria-hidden="true"`；`NumberBondSVG.vue` 无硬编码粉色。
- **如何验证**：
  ```bash
  grep -rn "<svg" frontend/src/components/math-paper/
  cd frontend && npm run build
  ```

---

## Phase D：管理后台、引擎与剩余组件细节收口

### T14 [P1] 修复管理后台 `OverviewPanel` 未定义类名、接口报错卡「加载中」及侧栏低对比
- **任务目标**：恢复管理端「+ 新增学段」按钮与输入框的边框/焦点样式，修复音频状态接口 500 时永久显示「加载中...」，并提升深色侧栏文字对比度。
- **要改哪些文件**：
  - `frontend/admin/src/components/OverviewPanel.vue`（第 31–34、95、102、106、267–273、289–299 行）
  - `frontend/admin/src/App.vue`（第 26、42、50、66、73 行）
- **具体做什么**：
  1. `OverviewPanel.vue`：第 95 行 `btn-secondary` 改为 `btn-ghost`；第 102、106 行 `input` 改为 `input-box`。
  2. 新增 `const audioError = ref(false)`：当 `/admin/audio/status` 失败时置 `audioError.value = true` 并显示「音频状态加载失败，点击刷新重试」，同时保持按钮徽章可见。
  3. `frontend/admin/src/App.vue`：将侧边栏 `#2C241D` 上的 `text-amber-100/35`、`text-amber-100/45`、`text-amber-100/50` 统一提亮至 `text-amber-100/70`（分组标题）与 `text-amber-100/75`（副标题/统计）。
- **验收标准**：
  - `grep -rn "btn-secondary\|class=\"input " frontend/admin/src/` 返回 0 条；屏蔽 `/admin/audio/status` 返回 500 时显示失败提示而非「加载中...」；侧栏文字对比度 `>= 4.5:1`。
- **如何验证**：
  ```bash
  grep -rn 'btn-secondary\|class="input ' frontend/admin/src/ || echo "ADMIN_CSS_OK"
  npm run build:admin
  ```

---

### T15 [P1] 修复 `learningDiagnosis.js` 英语错题正则漏匹配中文弯引号 `“...”`
- **任务目标**：确保每日一练与闯关模式产生的中文弯引号英语错题（如 `“apple” 的中文意思是？`）能被正确提取进家长诊断报告与一键巩固包。
- **要改哪些文件**：
  - `frontend/src/utils/learningDiagnosis.js`（第 223 行）
- **具体做什么**：
  将第 223 行正则从仅匹配 ASCII 直引号改为兼容中英文引号：
  ```js
  const m = /["“]([A-Za-z][A-Za-z0-9'\- ]*)["”]/.exec(String(q.prompt || ''))
  ```
- **验收标准**：
  - 传入 `'“apple” 的中文意思是？'`、`'"banana" means?'`、`'“ice cream” 的意思是？'` 均可正确提取词条并计入 `topEnglishWords`。
- **如何验证**：
  运行 Node 测试构造含上述 3 条 `activeWrongs` 的 mock `profile`，调用 `buildLearningDiagnosis(profile)` 断言 `consolidationPack.englishWords.length === 3`。

---

### T16 [P1/P2] 修复 `VocabSentencePanel` / `PhonicsLab` / `ChallengeResultView` 细节及 `petEngine` / `mathBrainGen` 文案注释
- **任务目标**：补齐句型速览与拼读实验台的 `44px` 触控热区、去除结算页研发排期占位文案、修复蛋形态图文不符及过时注释。
- **要改哪些文件**：
  - `frontend/src/components/english/vocab/VocabSentencePanel.vue`（第 11、19、21、22 行）
  - `frontend/src/components/PhonicsLab.vue`（第 27、55、86、94、110 行）
  - `frontend/src/components/challenge/ChallengeResultView.vue`（第 3、21–26 行）
  - `frontend/src/utils/petEngine.js`（第 130、157 行）
  - `frontend/src/utils/mathBrainGen.js`（第 2 行）
- **具体做什么**：
  1. `VocabSentencePanel.vue`：L11 按钮改 `min-h-[44px] px-3.5 py-2 text-xs`；L19 改 `text-xs`；L21 改 `text-stone-500`；L22 喇叭按钮改 `min-w-[44px] min-h-[44px]` 并补 `aria-label="朗读例句"`。
  2. `PhonicsLab.vue`：L27 改 `min-h-[40px] px-3 py-1.5 text-xs touch-hit-expand`；L55 改 `text-xs`；L86/L94/L110 的 `text-stone-400` 改为 `text-stone-500`。
  3. `ChallengeResultView.vue`：L3 改 `text-stone-500`；L23 改为 `text-xs`，文案由 `🏮 诗卷盖章成功（诗卷册收集后续开放）` 改为 `🏮 诗卷盖章成功！真棒`。
  4. `petEngine.js`：L130 `羽毛暖蛋` 描述改为 `'裹在软软的书香蛋壳里，悄悄听你读故事'`；L157 `水晶星蛋` 描述改为 `'闪着七彩星光的蛋壳，正积攒好奇心能量'`。
  5. `mathBrainGen.js:2`：注释由 `10 类无限算法出题器` 更新为 `16 类无限算法出题器（10 类基础 + 6 类进阶，纯 JS，可单测）`。
- **验收标准**：
  - 上述 3 个 Vue 组件无 `text-[11px]` 与 `text-stone-400`，`VocabSentencePanel` 按钮均 `>= 44×44px`，结算页无“后续开放”。
- **如何验证**：
  ```bash
  grep -nE "text-\[11px\]|text-stone-400|后续开放" frontend/src/components/english/vocab/VocabSentencePanel.vue frontend/src/components/PhonicsLab.vue frontend/src/components/challenge/ChallengeResultView.vue || echo "UI_OK"
  cd frontend && npm run build
  ```

---

## 最终全量回归检查清单

- [x] `cd frontend && npm run build` 零报错通过；`npm run build:admin` 零报错通过（`npm run build:verify`：`qa-check-all.mjs` **10/10**，学生端主入口 `index-DB_wcrax.js` raw `231.16 kB` / gzip `74.86 kB`，`index-Nud39MqB.css` `156.49 kB` / gzip `22.94 kB`）。
- [x] `node --check backend/server/lib/validate.mjs backend/server/migrate-terms.mjs backend/server/services/audit.mjs backend/server/lib/explore/seasonal-matcher.mjs frontend/vite.config.js` 全部通过；`npm test` **90/90**（含 315 文件 AST 零未声明标识符门禁）、`npm run typecheck` 零错误、`npm run check:bundle` 通过。
- [x] `T01` 后台保存学段不丢失 4 类扩展字段（全 12 学段往返+剥离兜底 100% 一致）；`T02` `mul16()` 1,000 次零异常；`T03` `classify()` 500 次答案 100% 匹配实际数量；`T05`/`T07`/`T09`/`T15` 定向冒烟全通过。
- [x] `T04` 4 个 SVG 组件均定义 `caption` 计算属性且 AST 零未声明；`T10` Playwright 核验 `@layer base` `<rt>` 工具类生效、`@media print` `htmlOverflow: 'visible'`；`T12` Playwright 核验亮/暗 `--xb-svg-halo`（`#fff`/`#292524`）与暗 `--xb-svg-text`（`#f5f0e8`）；`T14` 管理端源码零 `btn-secondary`/`class="input "`、`audioError` 失败态已合入。

## 执行与部署回填记录（2026-12-29）

- **代码提交**：`829849f`（`polish(v2.9.21): T01/T05-T09/T14 backend+admin, T04/T10-T13 svg+css, T02-T03/T15-T16 engines+ui`，29 个文件 `+282/-111`），已推送至 `origin/main`（未强推）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio --no-local-build` 自动判定 `frontend + admin + backend` 增量发布成功，后端镜像 ID `f8684c614bd6`（`sha256:f8684c614bd65362088566a4b009eced5c65cb453930ec2bedae446aa6a7cd75`），线上基线 SHA 已记录为 `829849f`。
- **线上核验**：健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网 `/assets/index-DB_wcrax.js -> 200`、`/assets/index-Nud39MqB.css -> 200`；管理后台 `/admin/ -> 200`；音频抽检 `16/16 -> 200`（含 `/audio/hz_%E6%B8%B8.mp3 -> 200`）。
- **实现差异备注**：
  - `T02`：`nearbyNumbers` 已在 V3.3 补导入，本次改用 `numOptions` 后移除未使用的 `nearbyNumbers` 导入（避免冗余导入）。
  - `T11`：`Geometry2DSVG.vue:229` 原高度为 `300`（文档写作 `305` 判断列表），已统一改为 `305` 并纳入 `'combo_shadow'`。
  - `T12`：范围外文件 `frontend/src/components/math-paper/VerticalCalcBoard.vue:9` 仍有 `text-stone-300`，按最小修改范围未动。
  - `T13`：`NumberBondSVG.vue` 含 2 处 `<svg>`（`tri` 与 `make10`），均已补齐 `role="img"` 与 `:aria-label`。
- **未验证项（需人工真机/浏览器目检）**：
  - **未验证**：浏览器打印预览真实多页长试卷分页效果。
  - **未验证**：横屏刘海屏真机左右安全区效果。

## 补充自动化验证回填（2026-12-29 16:05）

- **T08（`vite preview` 4173 实测）**：`/audio/manifest.json` → `200` `Cache-Control: no-cache`；`/audio/dict_一.mp3` → `200` `Cache-Control: public, max-age=2592000, immutable`；`/api/health` → `502 Bad Gateway`（`text/plain`，确认经 proxy 转发而非回落 SPA）。
- **T06（并发写冲突故障注入）**：模拟在 `writeFileSync(tmp)` 与校验之间并发修改 `revision`（`1 -> 2`）、同 `revision` 内容哈希变化、并发删除 `curriculum.json` 三种场景，均抛出预期中文中止错误、保留并发数据且零 `.tmp` 残留。
- **T04 & T11（Playwright + Vite 实测）**：4 个 SVG 组件挂载传入 `caption: '测试标题'` 均渲染标题、`aria-label="测试标题"` 且 **0 条 Vue 警告**；`DataChartSVG` 4 系列柱状（`maxR=399.6`/`maxB=312.7`，`440×324`）与折线（`maxR=415.0`/`maxB=312.7`，`440×324`）均无越界；`Geometry2DSVG` `combo_shadow`（方中圆/圆中方）`maxB=293.7`/`vbH=305`（底部留白 `11.3px >= 10px`）。
- **T14（Playwright `admin-dist` 实测）**：拦截 `/manage-api/admin/audio/status` 返回 `500` 时，渲染「音频状态加载失败，点击刷新重试」、无「加载中...」、保留「查看」徽章；精确计算 `#2C241D` 上 `amber-100/70` 对比度为 `7.44:1`、`amber-100/75` 为 `8.32:1`（原 `/35`=`2.96:1`、`/45`=`3.95:1`）。
