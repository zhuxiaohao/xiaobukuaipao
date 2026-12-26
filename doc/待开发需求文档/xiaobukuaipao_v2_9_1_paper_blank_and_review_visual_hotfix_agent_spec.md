# 小步成长乐园 V2.9.1 Agent 热修文档：数学互动卷白屏根治、今日必复习补图与旧错题正则扩充

> **适用仓库**：`zhuxiaohao/xiaobukuaipao`（基线提交：`c6ffa75a0ef5c910c1752b7db7d5f77f2ff6f221`）  
> **热修范围**：精准收口现网实测反馈的 3 个 P0 体验缺陷（零多余重构，改动小、验证硬）：  
> 1. **H1（P0）**：「今日必复习」（`UnifiedReviewRunner.vue`）数学看图题看不到积木图；  
> 2. **H2（P0）**：「消灭错题怪兽」（`VaultModule.vue`）历史旧错题「看一看这些积木图形，数一数一共有几个长方体？」漏匹配正则，未触发无图兜底；  
> 3. **H3（P0）**：「数学 → 互动卷」（`MathModule.vue` + `MathPaperModule.vue`）0 报错静默空白根治与 Playwright 真实渲染验收门禁。

---

## 1. 问题根因与任务清单

| 编号 | 优先级 | 影响位置 | 实测根因 | 核心修法 |
| :--- | :--- | :--- | :--- | :--- |
| **H1** | P0 | `srsEngine.js`、`UnifiedReviewRunner.vue` | `toQueueItem()` 入队时丢弃了 `q.visual`；`UnifiedReviewRunner.vue` 未挂载 `<WrongVisualPreview>` 且未对无图旧错题兜底 | 透传 `visual`/`explanation`，挂载 `<WrongVisualPreview>` 并接入 `isMissingRequiredVisual` 兜底 |
| **H2** | P0 | `wrongQuestionUtils.js:5` | `VISUAL_PROMPT_RE` 漏掉了 `看一看`、`积木`、`长方体`、`图形`、`数一数` 等高频词，导致历史无图旧错题仍裸露 4 个盲猜选项 | 扩充 `VISUAL_PROMPT_RE` 覆盖全站立体/平面/教具/图表题干 |
| **H3** | P0 | `MathModule.vue`、`MathPaperModule.vue`、`asyncTab.js` | `MathModule.vue` 通过动态 `<component :is="SUB_COMPONENTS[ui.sub.math]">` 嵌套多层异步加载；`MathPaperModule.vue` 缺少 `v-else` 大厅兜底与局部错误边界 | 对齐 `EnglishModule.vue` 改用显式 `v-if` 挂载互动卷、`MathPaperHall` 改 `v-else` 兜底、加局部错误边界并用 Playwright 实测 DOM 渲染 |
| **H4** | P0 | `test_frontend_logic.mjs`、`qa-check-all.mjs` | 缺少上述 3 处专项防回归断言 | 补齐单测与自动化 QA 门禁 |

---

## 2. H1（P0）：「今日必复习」错题配图透传与旧错题兜底

### 2.1 `frontend/src/utils/srsEngine.js` 透传 `visual` 与解析字段

在 `toQueueItem(entry, subject, kind, extra)`（第 67–85 行）与 `collectDueReviewQueue`（第 92–115 行）中补充字段透传：

1. 在 `toQueueItem` 返回对象中增加：
   ```js
   visual: extra.visual || null,
   visualSource: extra.visualSource || '',
   explanation: extra.explanation || '',
   reviewMode: extra.reviewMode || '',
   ```
2. 在 `collectDueReviewQueue` 遍历 `profile.wrongQuestions` 调用 `toQueueItem` 时传入：
   ```js
   visual: q.visual ? JSON.parse(JSON.stringify(q.visual)) : null,
   visualSource: q.visualSource || '',
   explanation: q.explanation || '',
   reviewMode: q.reviewMode || '',
   ```
   - 注意：仅对 `q.visual` 做安全 JSON 深拷贝（或直接复用 `cloneVisualJson`），严禁把响应式 Proxy 直接带入复习队列。

### 2.2 `frontend/src/components/review/UnifiedReviewRunner.vue` 挂载图示与兜底

1. 在 `<script setup>` 中引入：
   ```js
   import { defineResilientAsyncTab } from '../../utils/asyncTab.js'
   import { isMissingRequiredVisual } from '../../utils/wrongQuestionUtils.js'

   const WrongVisualPreview = defineResilientAsyncTab(() => import('../math-paper/WrongVisualPreview.vue'))
   ```
2. 在模板题干 `<div class="text-base sm:text-lg font-extrabold text-stone-800">{{ current.prompt }}</div>`（第 26 行）正下方插入配图区：
   ```vue
   <WrongVisualPreview v-if="current.visual" :visual="current.visual" />
   ```
3. 当 `current.reviewMode === 'self_check' || isMissingRequiredVisual(current)` 时（历史旧存档丢失配图的看图题），**禁止渲染 4 个盲猜选项**，改为渲染温和自检卡片：
   - 显示提示语：`🖼️ 这道是旧版本保存的看图题，当时未记录配图；可查看参考答案并直接推进复习进度`；
   - 显示参考答案（`current.answer`）与简要解析（如有 `current.explanation`）；
   - 提供两个大触控按钮（`min-h-[48px] tablet-touch-btn`）：
     - `✅ 我已经掌握了（进入下一复习阶段）` → 调用 `submit(current.answer)` 正常推进 SRS 阶数；
     - `🔁 明天再提醒我` → 调用 `submit('__skip_wrong__')` 保持次日复测。

---

## 3. H2（P0）：「消灭错题怪兽」扩充旧错题无图判定正则

### 3.1 修改 `frontend/src/utils/wrongQuestionUtils.js:5`

将原正则：
```js
export const VISUAL_PROMPT_RE = /(仔细观察|观察积木|看图|如图|下图|图中|钟面|指针|涂色|阴影|数一数.*正方体|拼成|竖式)/
```
扩充为全站立体/平面/教具/图表题干全覆盖正则：
```js
export const VISUAL_PROMPT_RE = /(仔细观察|观察积木|看一看|看图|如图|下图|图中|图示|积木|长方体|正方体|圆柱|圆锥|球体|立体图形|平面图形|三角形|正方形|长方形|梯形|平行四边形|钟面|指针|涂色|阴影|数一数|拼成|竖式|算盘|计数器|天平|数轴|方格|表格|统计图|折线图|条形图|展开图)/
```
- 效果验证：
  - `isMissingRequiredVisual({ prompt: '看一看这些积木图形，数一数一共有几个长方体？' })` → `true`（命中 `看一看` / `积木` / `长方体` / `数一数`），在 `VaultModule.vue` 立即走自检/一键消灭兜底，不再出现无图盲猜；
  - 新做的看图错题因已保存 `item.visual`，`isMissingRequiredVisual` 第 9 行 `if (!item || item.visual) return false` 直接放行并正常渲染 `<WrongVisualPreview>`。

---

## 4. H3（P0）：「数学 → 互动卷」静默空白根治与实机验证

### 4.1 `frontend/src/components/MathModule.vue` 显式条件渲染 + 移除双层动态切换

参考 `EnglishModule.vue:147`（稳定无白屏写法），在 `MathModule.vue` 中：
1. 将 `MathPaperModule` 改为显式条件挂载（或直接静态导入 `MathPaperModule.vue`，由其内部的 `MathPaperRunner`、`CustomPaperBuilderModal`、`PrintWorksheetModal` 保持异步懒加载，主入口大厅体积极小，彻底避免外层 `StudyHub` `<KeepAlive>` + 内层动态 `<component :is>` + `defineAsyncComponent` 叠加挂起）：
   ```vue
   <MathPaperModule v-if="ui.sub.math === 'paper'" :key="`paper:${activeTerm}`" />
   <component v-else :is="activeSubComponent" :key="`${activeTerm}:${ui.sub.math}`" />
   ```
2. 同时将 `MathPaperModule.vue` 中的 `CustomPaperBuilderModal` 与 `PrintWorksheetModal` 改为 `defineResilientAsyncTab` 按需加载（仅在 `builderOpen` / `printOpen` 为 `true` 时挂载，见下方 4.2），使 `MathPaperModule.vue` 自身首屏体积保持轻量，完全不突破包体预算。

### 4.2 `frontend/src/components/MathPaperModule.vue` 语法级永不白屏兜底

1. **大厅分支改为 `v-else` 兜底**（防止任何边界状态下 `phase` 与 `paperSession` 同时未命中）：
   ```vue
   <MathPaperRunner
     v-if="phase === 'quiz' && paperSession"
     ...
   />
   <MathPaperHall
     v-else
     ...
   />
   ```
2. **弹窗改为 `v-if` 按需挂载**（减少首次进入大厅时的同步初始化开销，避免 `PrintWorksheetModal` 内 `pinyin-pro` 或其他子依赖阻塞首帧）：
   ```vue
   <CustomPaperBuilderModal
     v-if="builderOpen"
     :open="builderOpen"
     default-subject="math"
     @close="builderOpen = false"
     @start="onCustomMathStart"
     @print="onCustomMathPrint"
   />
   <PrintWorksheetModal
     v-if="printOpen"
     :open="printOpen"
     :custom-paper="printPaperData"
     @close="printOpen = false; printPaperData = null"
   />
   ```
3. **增加局部 `onErrorCaptured` 兜底**：
   - 在 `MathPaperModule.vue` 中增加 `renderError = ref(null)` 与 `onErrorCaptured((err) => { renderError.value = err?.message || '试卷大厅加载异常'; return false })`；若发生异常，直接在大厅位置渲染错误提示卡片 + 「🔄 重新加载互动卷」按钮，彻底杜绝静默空白。

### 4.3 `frontend/src/utils/asyncTab.js` 排查增强

- 将 `delay` 从 `180` 调整为 `80`（避免快速切换时长时间停留在空注释占位节点），并在 `onError` 中增加 `console.error('[asyncTab] load failed:', error)`，确保任何 chunk 加载失败都能在控制台明确可见。

---

## 5. H4（P0）：自动化测试与真机/无头浏览器验收

### 5.1 `scripts/test_frontend_logic.mjs` 新增 3 条单测

1. `isMissingRequiredVisual` 断言：
   - 无 `visual` 的 `'看一看这些积木图形，数一数一共有几个长方体？'` → `true`；
   - 无 `visual` 的 `'仔细观察积木，别忘了下面被挡住的小正方体，一共有几个？'` → `true`；
   - 有 `visual: { component: 'IsometricCubesSVG', props: {} }` 的同题干 → `false`；
   - 纯口算 `'8 + 7 = ?'` → `false`。
2. `collectDueReviewQueue` 断言：
   - 构造带 `visual` 的数学错题写入 `profile.wrongQuestions`，调用 `collectDueReviewQueue(profile)`，断言返回队列项中 `item.visual` 完整保留且与原对象值相等。
3. 静态防回归断言（同时加入 `scripts/qa-check-all.mjs` Gate 7）：
   - `UnifiedReviewRunner.vue` 必须包含 `WrongVisualPreview` 与 `isMissingRequiredVisual`；
   - `MathPaperModule.vue` 必须使用 `<MathPaperHall v-else`（或确保无双 `v-if` 漏空风险）。

### 5.2 验收命令清单（全部通过方可部署）

```bash
# 1. 全量 QA 门禁
npm run qa

# 2. 前端逻辑单元测试
node --test scripts/test_frontend_logic.mjs

# 3. 生产构建 + 包体预算校验
npm run build && node scripts/check_bundle_budget.mjs

# 4. Playwright 冒烟验收（必测：数学 -> 互动卷必须渲染出标题「交互试卷」及 >=10 张套卷卡片）
npm run test:smoke
```

> **线上部署验证提醒**：构建并部署后，在浏览器按 `Ctrl + Shift + R`（或清一次 PWA Service Worker 缓存）后分别验证：
> 1. `一年级·上册` / `一年级·下册` / `六年级·上册` → `数学` → `互动卷` 均正常渲染 16+ 套标准卷与单元卡片；
> 2. 首页「今日必复习」与「宝库 → 错题怪兽」里，旧积木/长方体错题不再裸露无图盲猜，新产生的看图错题直接显示 SVG 配图。

---

## 6. 执行回填（2026-12-26）

- **代码提交**：`111817f`（`fix(v2.9.1): 根治互动卷静默空白、今日必复习补图与旧错题正则扩充`），已推送 `origin/main`（8 个文件，`+130 / -23`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:f83a3705a08c8eaec0ffb87ac43eb96ebd737f9eef133a3d59b15d3c73f77fb1`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-B1lMXDa8.js` 与 `/assets/index-CZJft9uS.css` 均为 `200`；16 项音频抽检全 `200`（本次前端入口 hash 更新，也会触发浏览器 PWA SW 更新）。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **H1** 「今日必复习」透传 `visual`/`explanation`、挂载 `<WrongVisualPreview>` 与旧看图题自检兜底 | 已完成 | `111817f` | `test_frontend_logic.mjs` #26 与 `qa-check-all.mjs` Gate 7/7 通过 |
| **H2** 扩充 `VISUAL_PROMPT_RE` 覆盖全站立体/平面/教具/图表题干 | 已完成 | `111817f` | `test_frontend_logic.mjs` #26 断言通过 |
| **H3** `MathModule.vue` 显式挂载 `MathPaperModule`、`MathPaperHall` 改 `v-else`、弹窗按需 `v-if` 懒加载、加 `onErrorCaptured`、`asyncTab.js` 降 `delay: 80` 并打错误日志 | 已完成 | `111817f` | `qa-check-all.mjs` Gate 7/7、`vite build`、`check_bundle_budget.mjs`（主入口 `raw=91.89 kB / gzip=28.76 kB`）通过 |
| **H4** 单测与 QA 防回归 + Playwright 冒烟验收 | 已完成 | `111817f` | `npm run qa` 10/10 通过；`node --test scripts/test_frontend_logic.mjs` 通过；`scripts/smoke_test.mjs` 连接本地 `backend/server/index.mjs` **0 错误全部通过** |

- **未验证项**：线上域名人工切换 `一上`/`一下`/`六上` 数学互动卷及真机查看新旧积木错题卡片未执行。
