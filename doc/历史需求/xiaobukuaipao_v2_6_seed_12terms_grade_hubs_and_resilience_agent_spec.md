# 小步成长乐园 V2.6 种子 12 学期补齐、四馆年级联动与全站收口 Agent 开发文档

> **审计基准**：`zhuxiaohao/xiaobukuaipao` @ `commit d843b1f5537c546f56a6534371eb635cfb3e8a10`  
> **定位**：针对 V2.4 + V2.5 落地后的复查结果，解决 **5 项收口级遗留问题**：后端 `seed.mjs` 仅初始化 3 学期且丢弃二类字/园地/句型、4 个内容型子模块未完整联动年级切换、QA 门禁 2 处新增紧凑按钮回退、二级懒加载模块未接入防白屏容错，以及 `TERM_ORDER` 常量语义过时。

---

## 一、任务清单与优先级排期

| 优先级 | 任务编号 | 涉及文件 | 核心问题与改造目标 |
| :--- | :--- | :--- | :--- |
| **P0** | **T1** | `shared/term-meta.mjs`、`backend/server/seed.mjs`、`scripts/export_wordbank.mjs`、`frontend/src/utils/englishVocabMerger.js`、`scripts/test_challenge_engine.mjs` | 将 `TERM_ORDER` 升级/统一为全部 12 学期（同步提供 `ALL_TERM_IDS` 别名）；修复 `seed.mjs` 完整初始化 `g1_s1 ~ g6_s2` 全部 12 学期并完整保留 `recognizeChars`、`garden`、`keySentences` 字段，杜绝「恢复初始版本」或新部署丢数据。 |
| **P0** | **T2** | `frontend/src/components/EnglishReaderModule.vue`、`frontend/src/components/ExploreModule.vue`、`frontend/src/components/chinese/ChineseReadingLab.vue`、`frontend/src/components/chinese/ChineseWritingCoach.vue` | 英语分级阅读按年级自动切换 `L1 / L2 / L3`；探索馆按当前年级自动默认筛选适龄学段并支持随时点「全部」；语文阅读理解与看图写话补齐 `watch(() => store.profile?.gradeTerm)` 响应式同步。 |
| **P1** | **T3** | `frontend/src/components/MathModule.vue`、`frontend/src/components/EnglishModule.vue`、`frontend/src/components/EnglishReaderModule.vue`、`frontend/src/components/papers/CustomPaperBuilderModal.vue` | 清零 `npm run qa` 第 7 项最新报出的 2 处紧凑按钮回退（`MathModule.vue:42`、`EnglishModule.vue:9`）并顺手补齐另外 2 处小按钮的 44px 触控热区。 |
| **P1** | **T4** | `frontend/src/components/MathModule.vue`、`frontend/src/components/ChineseModule.vue`、`frontend/src/components/StudyHub.vue`、`frontend/src/components/MathInteractive.vue` | 将 4 个容器内 20+ 个裸 `defineAsyncComponent(() => import(...))` 全部切换为 V2.3 已封装的 `defineResilientAsyncTab(...)`，彻底消除弱网/发版后切换二级子 Tab 的 Chunk 失效白屏。 |
| **P2** | **T5** | `scripts/test_backend.mjs`、`scripts/test_frontend_logic.mjs`、`scripts/qa-check-all.mjs` | 补齐 `buildSeedTerms()` 12 学期与增量字段无损单测、四馆年级映射单测与 QA 回归验证。 |

## 实施状态回填（2026-12-26 · Commit `45d44cf`）

| 任务 | 状态 | 核心改动与验证结果 | 备注 / 遗留 |
| :--- | :--- | :--- | :--- |
| **T1（P0）`TERM_ORDER` 12 学期与无损 `seed.mjs`** | **已完成** | `shared/term-meta.mjs` 将 `TERM_ORDER` 扩至 12 学期并导出 `ALL_TERM_IDS`；`backend/server/seed.mjs` 改为异步加载 12 学期（含 `loadBuiltinTerm` + `loadTermPoems` 保留 108 首高段古诗），完整保留 `recognizeChars`、`garden`、`keySentences`、`words`；`curriculum-routes.mjs` 通过 `execFileSync` 同步兜底调用 `seed.mjs`；`scripts/export_wordbank.mjs` 同步兼容 12 学期回退；更新 `scripts/test_challenge_engine.mjs` 断言。验证：`node backend/server/seed.mjs` 生成完整 `backend/data/seed.json`（二类字 2,125 / 园地 210 / 核心句型 258 / 12 学期古诗全 >= 6），`qa [10/10]` 通过。 | `npm run seed:server -- --reset` 在 npm 下忽略了 `--reset` 参数，安全保留了既有 `curriculum.json`。 |
| **T2（P0）四馆按年级联动与响应式同步** | **已完成** | `gradeNavConfig.js` 新增 `levelForGradeTerm` 与 `exploreGradeForTerm`；`EnglishReaderModule.vue`（初始化 + `watch` 自动切 `L1/L2/L3` 并加「推荐」角标）、`ExploreModule.vue`（默认定位当前学段 + `watch` 同步，保留「全部年级」）、`ChineseReadingLab.vue`（`watch` 切学段并收起旧文停音）、`ChineseWritingCoach.vue`（`watch` 切学段，草稿非空时不丢作文）。验证：单测覆盖 1–6 年级映射通过，`build:all` 通过。 | 未在真实浏览器执行交互手测。 |
| **T3（P1）清零紧凑按钮回退与小热区补齐** | **已完成** | 补齐 `MathModule.vue`（低段复习切换钮与展开条按钮）、`EnglishModule.vue`（动态 Tab 按钮）、`EnglishReaderModule.vue`（关闭生词卡片按钮 `aria-label="关闭生词卡片"`）及 `CustomPaperBuilderModal.vue`（全选按钮提升至 `min-h-[44px]`）触控热区。验证：`npm run qa` `[7/7]` 达到 **`剩余未扩展: 0 处`**。 | — |
| **T4（P1）二级异步子模块接入 `defineResilientAsyncTab`** | **已完成** | `MathModule.vue`（8）、`ChineseModule.vue`（7）、`StudyHub.vue`（3）、`MathInteractive.vue`（8）共 26 处裸 `defineAsyncComponent` 全部切换为 `defineResilientAsyncTab`。验证：`build:all` 与 `check:bundle` 通过（主入口 `index-DWmTOlaM.js raw=89.43 kB / gzip=27.64 kB`）。 | — |
| **T5（P2）自动化单测与全量回归验证** | **已完成** | `scripts/test_backend.mjs` 新增 `buildSeedTerms()` 12 学期与增量字段无损单测；`scripts/test_frontend_logic.mjs` 新增四馆年级映射单测。验证：`check:data`（12 学期 + 词库 627/627 音频）、`npm run test` **61/61**、`npm run qa` **10/10**、`build:all`（`precache 153 entries`）、`check:bundle` 全绿。 | — |

### 发布与线上核验摘要
- **代码提交**：`45d44cf`（已推送 `origin/main`，19 个文件）
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` → `120.27.157.65` 容器 `xiaobu-backend` 已重建启动
- **线上镜像**：`sha256:e4fc27da973d1bfae86c26d181ddd035a8f901804e3f1015b32b185e39ce19a0`
- **健康检查**：`{"ok":true,"service":"xiaobu-admin","revision":6,"time":"2026-12-26T00:08:45.275Z"}`
- **公网入口**：`assets/index-BBO0YHdB.js`（`200`）、`assets/index-CcwRNn3h.css`（`200`），16 个抽检音频均为 `200`
- **未验证项**：未在真实浏览器/平板上执行四馆切换与弱网 Chunk 重试实测。

---

## 二、T1（P0）：`TERM_ORDER` 12 学期统一收口与 `seed.mjs` 完整无损初始化

### 2.1 问题定位（逐行实证）
1. `shared/term-meta.mjs:6`：
   ```js
   export const TERM_ORDER = ['g1_s1', 'g1_s2', 'g2_s1']
   ```
   全站已完成 12 学期（`g1_s1 ~ g6_s2`）全科教材充实，但 `TERM_ORDER` 仍停留在早期 3 学期，导致下游脚本静默漏掉 9 个高年级学期。
2. `backend/server/seed.mjs:23-77`：
   - L54：`for (const id of TERM_ORDER)` 仅初始化 3 个学期；
   - L28：`lessons: (u.lessons || []).map((l) => ({ title: l.title, chars: [...l.chars] }))` **直接丢弃了 `recognizeChars` 与单元级 `garden`**；
   - L45：`words: (u.words || []).map(...)` **直接丢弃了单元级 `keySentences`**。
   - **风险**：新环境执行 `npm run seed:server` 或管理后台点击「恢复初始版本」时，二下～六下 9 个学期及 2,125 个二类字、210 条语文园地、258 条 PEP 核心句型会瞬间清空。

### 2.2 改造方案

1. **升级 `shared/term-meta.mjs:5-8`**：
   - 将 `TERM_ORDER` 扩展为全部 12 学期，并导出同义常量 `ALL_TERM_IDS` 方便语义化引用：
     ```js
     export const TERM_ORDER = [
       'g1_s1', 'g1_s2',
       'g2_s1', 'g2_s2',
       'g3_s1', 'g3_s2',
       'g4_s1', 'g4_s2',
       'g5_s1', 'g5_s2',
       'g6_s1', 'g6_s2',
     ]
     export const ALL_TERM_IDS = TERM_ORDER
     ```
   - 同步更新 `scripts/test_challenge_engine.mjs:22` 的旧断言：
     `assert.equal(TERM_ORDER.length, 12)` 且首尾分别为 `'g1_s1'` 与 `'g6_s2'`。
2. **修复 `backend/server/seed.mjs`（完整保留 12 学期 + 3 类增量字段）**：
   - 确认 `buildSeedTerms()` 加载全部 12 学期数据（若 `DEFAULT_CURRICULUM` 仅内置静态首屏学期而二下～六下在独立分包或 `loadBuiltinTerm(id)` 中，则将 `buildSeedTerms()` 改为 `async` 或通过 `await loadBuiltinTerm(id)` / 直接读取 12 学期数据源，确保 12 个学期无一缺漏）。
   - 修改 `toChineseUnits(cur, id)`（L23–38）：
     - 保留每个单元的 `garden: Array.isArray(u.garden) ? clone(u.garden) : []`；
     - 保留每课的 `recognizeChars: Array.isArray(l.recognizeChars) ? [...l.recognizeChars] : []` 及 `words: Array.isArray(l.words) ? [...l.words] : []`。
   - 修改 `toEnglishUnits(cur)`（L40–50）：
     - 保留每个单元的 `keySentences: Array.isArray(u.keySentences) ? clone(u.keySentences) : []`。
   - 日志输出（L99–104）同步打印 `recognizeChars`、`garden`、`keySentences` 统计。
3. **核对关联调用方**：
   - `scripts/export_wordbank.mjs:42`：因 `TERM_ORDER` 升级为 12 学期，无后台 `curriculum.json` 时的回退分支将自动覆盖全部 12 学期（若内置题库为异步按学期加载，同步改为 `await loadBuiltinTerm(id)`）。
   - `frontend/src/utils/englishVocabMerger.js:73`：核实合并全部 12 学期词汇时无重复/顺序异常。

### 2.3 验收标准
- 执行 `node backend/server/seed.mjs` 后，`backend/data/seed.json` 包含全部 12 学期（`Object.keys(seed.terms).length === 12`），且 `g2_s2 ~ g6_s2` 的 `recognizeChars` 总数 ≥ 2,125、`garden` ≥ 210、`keySentences` ≥ 258。

---

## 三、T2（P0）：4 个内容馆按当前年级自动定位与响应式同步

统一复用 V2.5 已创建的 `shared/grade-stage.mjs`（`parseGradeNum`、`getGradeStage`），避免重复写正则解析。

### 3.1 英语分级小短文 `frontend/src/components/EnglishReaderModule.vue`
- **现状问题**：L235 写死 `const activeLevel = ref('L1')`，五六年级打开仍看一年级 L1 启蒙绘本。
- **改造方案**：
  - 定义年级映射函数 `levelForGradeTerm(term)`：
    - `low`（1–2 年级）→ `'L1'`
    - `mid`（3–4 年级）→ `'L2'`
    - `high`（5–6 年级）→ `'L3'`
  - 初始化：`const activeLevel = ref(levelForGradeTerm(store.profile?.gradeTerm))`。
  - 响应式监听：`watch(() => store.profile?.gradeTerm, (nextTerm) => { const lv = levelForGradeTerm(nextTerm); if (activeLevel.value !== lv) { closeStory(); activeLevel.value = lv } })`。
  - 在对应级别按钮上为当前年级匹配级别加一个轻量「推荐」小角标，仍允许孩子随时手动点选其他级别跨级阅读。

### 3.2 科学探索馆 `frontend/src/components/ExploreModule.vue`
- **现状问题**：L156 写死 `const activeGrade = ref('all')`，切换年级时 160 篇探索馆文章不自动按学段过滤。
- **改造方案**：
  - 对照 `GRADE_FILTERS`（L146）的真实 `id`（例如 `'1-2'` / `'3-4'` / `'5-6'` 或 `'low'` / `'mid'` / `'high'`），新增映射函数 `exploreGradeForTerm(term)`：
    - 1–2 年级 → 匹配低段滤项；3–4 年级 → 匹配中段滤项；5–6 年级 → 匹配高段滤项。
  - 初始化时将 `activeGrade` 默认设为 `exploreGradeForTerm(store.profile?.gradeTerm)`（若该滤项不存在则回退 `'all'`）。
  - 新增 `watch(() => store.profile?.gradeTerm, (nextTerm) => { activeGrade.value = exploreGradeForTerm(nextTerm); activeItem.value = null })`。
  - 保留「全部年级」按钮，孩子想看跨年级科普时一键切换。

### 3.3 语文阅读理解与看图写话 `ChineseReadingLab.vue` & `ChineseWritingCoach.vue`
- **现状问题**：两组件仅在 `onMounted`（`ChineseReadingLab.vue:308`、`ChineseWritingCoach.vue:255`）读了一次 `store.profile?.gradeTerm`，在 `<KeepAlive>` 缓存下缺少 `watch`，切年级后不会自动切到新学段。
- **改造方案**：
  - **`ChineseReadingLab.vue`**：新增 `watch(() => store.profile?.gradeTerm, (nextTerm) => { ... })`，调用 `selectBand(mod.bandByGradeTerm(nextTerm || 'g1_s1'))` 并关闭当前打开的旧短文 `activePassage.value = null`（先 `stopSpeaking()`）。
  - **`ChineseWritingCoach.vue`**：新增 `watch(() => store.profile?.gradeTerm, (nextTerm) => { ... })`，按 `getGradeStage(nextTerm)` 更新 `activeBand.value`，仅当当前未处于编辑草稿状态（`!draftText.value.trim()`）时收起旧题 `activePrompt.value = null`，避免意外丢失孩子正在写的作文。

---

## 四、T3（P1）：清零 2 处紧凑按钮回退 + 2 处小热区补齐

1. **`frontend/src/components/MathModule.vue:42`**（V2.5 新增的「📚 低段复习」按钮）：
   - 补齐 `tablet-touch-btn min-h-[44px] touch-hit-expand`。
2. **`frontend/src/components/EnglishModule.vue:9`**（V2.5 重构的 `v-for="tab in englishTabs"` 按钮）：
   - 补齐 `tablet-touch-btn min-h-[44px] touch-hit-expand`。
3. **顺手补齐其余 2 处小按钮触控热区**：
   - `frontend/src/components/EnglishReaderModule.vue:146`（关闭生词浮层按钮）：补齐 `tablet-touch-btn min-h-[44px] min-w-[44px]` + `aria-label="关闭生词卡片"`。
   - `frontend/src/components/papers/CustomPaperBuilderModal.vue:41`（全选/取消全选按钮）：将 `min-h-[36px]` 提升至 `min-h-[44px] touch-hit-expand`。

**验收标准**：运行 `npm run qa` 第 7 项输出 `剩余未扩展: 0 处`。

---

## 五、T4（P1）：二级异步子模块全量接入 `defineResilientAsyncTab` 防白屏

### 5.1 问题定位
V2.3 已在 `frontend/src/utils/asyncTab.js` 封装了带骨架加载、12s 超时、自动退避重试与发版后 Chunk 失效友好刷新卡片的 `defineResilientAsyncTab`，但目前仅顶层 `App.vue` 接入，以下 4 个容器内的 20+ 个二级懒加载子模块仍使用裸 `defineAsyncComponent(() => import(...))`：
- `frontend/src/components/MathModule.vue:65-74`（8 个数学子模块）
- `frontend/src/components/ChineseModule.vue:51-59`（7 个语文子模块）
- `frontend/src/components/StudyHub.vue:52-56`（3 个学科主模块）
- `frontend/src/components/MathInteractive.vue:111-120`（1 个 `LegacyLabs` + 7 个新算理实验室）

### 5.2 改造方案
- 在上述 4 个文件中将 `import { ..., defineAsyncComponent } from 'vue'` 替换为 `import { defineResilientAsyncTab } from '../utils/asyncTab.js'`（注意 `MathInteractive.vue` 相对路径一致）。
- 将全部裸 `defineAsyncComponent(() => import(...))` 替换为 `defineResilientAsyncTab(() => import(...))`。
- 保持原有 `:key` 与 `<KeepAlive>` 行为不变；在 `qa-check-all.mjs` 第 7 项可追加温和检查或人工确认 `frontend/src/components/` 中不再残留裸 `defineAsyncComponent`。

---

## 六、T5（P2）：自动化单测与全量回归验证

1. **`scripts/test_backend.mjs`**：
   - 新增测试用例验证 `buildSeedTerms()`：
     - 返回全部 12 学期（`g1_s1` 到 `g6_s2`）；
     - 抽检 `g3_s1`、`g6_s2` 必须包含非空 `recognizeChars`、`garden`、`keySentences`。
2. **`scripts/test_frontend_logic.mjs`**：
   - 新增四馆年级映射函数单测（`levelForGradeTerm('g1_s1') === 'L1'`、`levelForGradeTerm('g4_s1') === 'L2'`、`levelForGradeTerm('g6_s2') === 'L3'`；探索馆低/中/高段映射准确）。
3. **最终全量回归命令（全部退出码为 `0`）**：

```bash
npm run seed:server -- --reset
npm run check:data
npm run test
npm run qa
npm run build:all
npm run check:bundle
```
