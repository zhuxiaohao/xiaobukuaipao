# 小步成长乐园 V2.6 种子 12 学期补齐、全站 7 处学年联动与防白屏收口 Agent 开发文档

> **审计基准**：`zhuxiaohao/xiaobukuaipao` @ `commit d843b1f5537c546f56a6534371eb635cfb3e8a10`  
> **定位**：一次性收口 V2.4 + V2.5 落地后复查出的全部遗留问题——涵盖 **后端 `seed.mjs` 12 学期与新字段完整初始化**、**全站 7 处未完整联动顶部学年学期的子模块**、**2 处紧凑按钮回退清零**、**二级子模块全量防白屏懒加载**，以及 **`TERM_ORDER` 常量统一收口**。

---

## 一、任务清单与优先级排期

| 优先级 | 任务编号 | 涉及文件 | 核心问题与改造目标 |
| :--- | :--- | :--- | :--- |
| **P0** | **T1** | `shared/term-meta.mjs`、`backend/server/seed.mjs`、`scripts/export_wordbank.mjs`、`frontend/src/utils/englishVocabMerger.js`、`scripts/test_challenge_engine.mjs` | 将 `TERM_ORDER` 升级为全部 12 学期（并导出 `ALL_TERM_IDS` 别名）；修复 `seed.mjs` 完整初始化 `g1_s1 ~ g6_s2` 全部 12 学期且完整保留 `recognizeChars`、`garden`、`keySentences` 字段，杜绝「恢复初始版本」或新部署丢数据。 |
| **P0** | **T2** | `ChineseFunModule.vue`、`ChineseReadingLab.vue`、`ChineseWritingCoach.vue`、`ExploreModule.vue`、`EnglishReaderModule.vue`、`PhonicsLab.vue`、`EnglishVocabBank.vue`、`MathBrainModule.vue` | 一次性修复全站 **7 处**与顶部学年学期（`activeTerm` / `store.profile.gradeTerm`）未联动、仅首次挂载读一次或 3 年级归组错位的问题。 |
| **P1** | **T3** | `MathModule.vue`、`EnglishModule.vue`、`EnglishReaderModule.vue`、`CustomPaperBuilderModal.vue` | 清零 `npm run qa` 第 7 项报出的 2 处紧凑按钮回退（`MathModule.vue:42`、`EnglishModule.vue:9`）并顺手补齐另外 2 处小按钮 44px 触控热区。 |
| **P1** | **T4** | `MathModule.vue`、`ChineseModule.vue`、`StudyHub.vue`、`MathInteractive.vue` | 将 4 个容器内 20+ 个裸 `defineAsyncComponent(() => import(...))` 全部切换为 V2.3 封装的 `defineResilientAsyncTab(...)`，彻底消除弱网/发版后切换二级子 Tab 的 Chunk 失效白屏。 |
| **P2** | **T5** | `scripts/test_backend.mjs`、`scripts/test_frontend_logic.mjs`、`scripts/qa-check-all.mjs` | 补齐 `buildSeedTerms()` 12 学期与增量字段无损单测、7 处年级映射单测与 QA 回归验证。 |

## 实施状态回填（2026-12-26 · Commits `45d44cf` + `0c78934`）

| 任务 | 状态 | 核心改动与验证结果 | 备注 / 遗留 |
| :--- | :--- | :--- | :--- |
| **T1（P0）`TERM_ORDER` 12 学期与无损 `seed.mjs`** | **已完成（`45d44cf`）** | 已在 `45d44cf` 完整落地（`TERM_ORDER` / `ALL_TERM_IDS` 12 学期、`seed.mjs` 无损保留 108 首高段古诗与二类字/园地/句型、`seed.json` 重生并通过 `qa [10/10]`）。 | 本轮 `_1.md` 无新增改动。 |
| **T2（P0）全站 7 处学年学期联动收口** | **已完成（`45d44cf` + `0c78934`）** | `45d44cf` 已落地探索馆/英语阅读/语文阅读/看图写话基础联动；`0c78934` 补齐：`gradeNavConfig.js` 新增 `chineseFunGradeForTerm` / `englishReaderLevelForTerm` / `phonicsLevelForTerm` / `mathBrainGroupForTerm`；`ChineseFunModule.vue` 默认按年级筛选 + `watch(activeTerm)` + `stopSpeaking()` + 「本年级」角标；`ChineseReadingLab.vue` 增加「当前年级」角标；`ChineseReadingHub.vue` 文案明确为「分学段共 60 篇」；`ChineseWritingCoach.vue` 副标题动态显示本学段主题数；`PhonicsLab.vue` 默认与 `watch(activeTerm)` 同步 `cvc/cvce/digraph`；`EnglishVocabBank.vue` 默认切为 `current_term` 并补 `watch(activeTerm)`/`activeSource` 重置与分级联动；`MathBrainModule.vue` 修正 3 年级归组为 `basic`（1–3 年级启蒙）。验证：`check:data`、`npm run test` **61/61**、`qa` **10/10**、`build:all` 通过。 | 未在真实浏览器/平板上逐项交互手测。 |
| **T3（P1）清零 2 处紧凑按钮回退 + 2 处热区** | **已完成（`45d44cf`）** | 已在 `45d44cf` 清零并补齐，`qa [7/7]` 持续保持 **`剩余未扩展: 0 处`**。 | 本轮 `_1.md` 无新增改动。 |
| **T4（P1）二级异步子模块接入 `defineResilientAsyncTab`** | **已完成（`45d44cf`）** | 4 个容器共 26 处已全部切换为 `defineResilientAsyncTab`。 | 本轮 `_1.md` 无新增改动。 |
| **T5（P2）自动化单测与全量回归** | **已完成（`45d44cf` + `0c78934`）** | `test_frontend_logic.mjs` 补齐全部 4 个新增年级映射函数断言；`check:data`（12 学期 + 词库 627/627 音频）、`npm run test` **61/61**、`npm run qa` **10/10**（`剩余未扩展: 0 处`）、`build:all`（`precache 153 entries`）、`check:bundle`（主入口 `index-BnyREXlk.js raw=89.43 kB / gzip=27.64 kB`）全绿。 | — |

### 发布与线上核验摘要
- **增量提交**：`0c78934`（已推送 `origin/main`，9 个文件，`+114 / -24`）
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` → `120.27.157.65` 容器 `xiaobu-backend` 已重建启动
- **线上镜像**：`sha256:3e0962566bb14b4d76f229831e69d4aa827283dd6596e11009620401c1124533`
- **健康检查**：`{"ok":true,"service":"xiaobu-admin","revision":6,"time":"2026-12-26T00:17:58.843Z"}`
- **公网入口**：`assets/index-D4WIW0-g.js`（`200`）、`assets/index-CcwRNn3h.css`（`200`），16 个抽检音频均为 `200`
- **未验证项**：未在真实浏览器/平板上逐页手测 7 处切年级联动效果。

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
   - 将 `TERM_ORDER` 扩展为全部 12 学期，并导出同义常量 `ALL_TERM_IDS`：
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
   - 同步更新 `scripts/test_challenge_engine.mjs:22` 的旧断言：验证 `TERM_ORDER.length === 12` 且首尾分别为 `'g1_s1'` 与 `'g6_s2'`。
2. **修复 `backend/server/seed.mjs`（完整保留 12 学期 + 3 类增量字段）**：
   - 确认 `buildSeedTerms()` 加载全部 12 学期数据（若二下～六下需通过 `await loadBuiltinTerm(id)` 读取，则将 `buildSeedTerms()` / `runSeed()` 改为 `async` 并在 `index.mjs` 或脚本调用处 `await`）。
   - 修改 `toChineseUnits(cur, id)`（L23–38）：
     - 保留单元级 `garden: Array.isArray(u.garden) ? clone(u.garden) : []`；
     - 保留课文级 `recognizeChars: Array.isArray(l.recognizeChars) ? [...l.recognizeChars] : []` 及 `words: Array.isArray(l.words) ? [...l.words] : []`。
   - 修改 `toEnglishUnits(cur)`（L40–50）：
     - 保留单元级 `keySentences: Array.isArray(u.keySentences) ? clone(u.keySentences) : []`。
   - 日志输出（L99–104）同步打印 `recognizeChars`、`garden`、`keySentences` 统计。
3. **核对关联调用方**：
   - `scripts/export_wordbank.mjs:42`：无后台 `curriculum.json` 时的回退分支同步支持全部 12 学期。
   - `frontend/src/utils/englishVocabMerger.js:73`：核实合并全部 12 学期词汇时无重复/顺序异常。

### 2.3 验收标准
- 执行 `node backend/server/seed.mjs` 后，`backend/data/seed.json` 包含全部 12 学期（`Object.keys(seed.terms).length === 12`），且 `g2_s2 ~ g6_s2` 的 `recognizeChars` 总数 ≥ 2,125、`garden` ≥ 210、`keySentences` ≥ 258。

---

## 三、T2（P0）：全站 7 处学年学期联动全收口

统一复用 `shared/grade-stage.mjs`（`parseGradeNum`、`getGradeStage`），并将以下年级默认映射函数集中导出在 `frontend/src/utils/gradeNavConfig.js` 便于单测复用：

```js
// 追加到 frontend/src/utils/gradeNavConfig.js
export function chineseFunGradeForTerm(term) {
  return parseGradeNum(term) <= 2 ? '1-2' : '3-6'
}
export function englishReaderLevelForTerm(term) {
  const g = parseGradeNum(term)
  return g <= 2 ? 'L1' : g <= 4 ? 'L2' : 'L3'
}
export function phonicsLevelForTerm(term) {
  const g = parseGradeNum(term)
  return g <= 2 ? 'cvc' : g <= 4 ? 'cvce' : 'digraph'
}
export function mathBrainGroupForTerm(term) {
  // 与 MathBrainModule 按钮文案「1-3 年级启蒙 / 4-6 年级进阶」严格一致
  return parseGradeNum(term) <= 3 ? 'basic' : 'advanced'
}
```

### 3.1 语文趣味拓展 `frontend/src/components/ChineseFunModule.vue`（L168–183）
- **现状问题**：`const gradeFilter = ref('all')` 写死「全部」，完全未读 `activeTerm`。一年级打开会混入 3–6 年级成语/歇后语/多音字和高年级干扰选项（「简、输、懒」）。
- **改造方案**：
  - 导入 `activeTerm` 与 `chineseFunGradeForTerm`。
  - 初始化：`const gradeFilter = ref(chineseFunGradeForTerm(activeTerm.value))`。
  - 响应式监听：`watch(activeTerm, (next) => { gradeFilter.value = chineseFunGradeForTerm(next); nextQuestion() })`（切年级同时 `stopSpeaking()` 并立刻重抽一道适龄题）。
  - 仍保留右上角「全部 / 1-2年级 / 3-6年级」手动切换能力，并为当前学段对应项标注「本年级」徽章。

### 3.2 看图写话与短文阅读理解 `ChineseWritingCoach.vue` & `ChineseReadingLab.vue`
- **现状问题**：两组件仅在 `onMounted`（`ChineseReadingLab.vue:308`、`ChineseWritingCoach.vue:255`）读了一次 `store.profile?.gradeTerm`，在 `<KeepAlive>` 缓存下缺少 `watch`，切年级不会自动刷新学段；且标题写死全库总数（`60 篇`、`24 个高频主题`），用户感知不到联动。
- **改造方案**：
  - **`ChineseReadingLab.vue`**：
    - 新增 `watch(() => store.profile?.gradeTerm, (nextTerm) => { stopSpeaking(); activePassage.value = null; selectBand(mod.bandByGradeTerm(nextTerm || 'g1_s1')) })`。
    - 在对应学段按钮上为当前年级匹配项加「当前年级」角标；`ChineseReadingHub.vue` 按钮文案改为动态显示或明确标注 `短文阅读理解（分学段共 60 篇）`。
  - **`ChineseWritingCoach.vue`**：
    - 新增 `watch(() => store.profile?.gradeTerm, (nextTerm) => { const nextBand = getGradeStage(nextTerm); if (activeBand.value !== nextBand) { activeBand.value = nextBand; if (!draftText.value.trim()) activePrompt.value = null } })`（保护正在写作的草稿不被误清）。
    - 副标题动态展示本学段数量：`本学段 {{ bandPrompts.length }} 个高频主题（全套 {{ prompts.length }} 个） · 点选好词胶囊轻松成文`。

### 3.3 科学探索馆 `frontend/src/components/ExploreModule.vue`（L146–156）
- **现状问题**：`const activeGrade = ref('all')` 写死「全部」，完全未读 `activeTerm`。
- **改造方案**：
  - 对照 `GRADE_FILTERS`（L146）的真实 `id` 编写 `exploreGradeForTerm(term)`（1–2 年级匹配低段项、3–4 年级匹配中段项、5–6 年级匹配高段项，兜底 `'all'`）。
  - 初始化 `activeGrade = ref(exploreGradeForTerm(activeTerm.value))`。
  - 新增 `watch(activeTerm, (next) => { activeGrade.value = exploreGradeForTerm(next); activeItem.value = null })`。
  - 保留「全部年级」按钮供跨级浏览。

### 3.4 英语分级阅读 `frontend/src/components/EnglishReaderModule.vue`（L235, 398）
- **现状问题**：仅在 `onMounted` 初始化 `activeLevel`，缺 `watch`，`<KeepAlive>` 下切年级仍停留在旧级别（如 `L1`）。
- **改造方案**：
  - 初始化直接用 `const activeLevel = ref(englishReaderLevelForTerm(store.profile?.gradeTerm))`。
  - 新增 `watch(() => store.profile?.gradeTerm, (nextTerm) => { const lv = englishReaderLevelForTerm(nextTerm); if (activeLevel.value !== lv) { closeStory(); selectLevel(lv) } })`。
  - 在匹配的级别按钮上显示「本年级推荐」小徽标。

### 3.5 自然拼读实验室 `frontend/src/components/PhonicsLab.vue`（L177–179）
- **现状问题**：完全未读 `activeTerm`，任何年级打开永远固定在 `cvc`（L1 短元音）。
- **改造方案**：
  - 初始化将默认级别设为 `phonicsLevelForTerm(activeTerm.value)`（1–2 年级 `cvc`、3–4 年级 `cvce`、5–6 年级 `digraph`）。
  - 新增 `watch(activeTerm, (next) => { ... })` 切年级自动同步对应拼读阶段并刷新当前词卡（先 `stopSpeaking()`）。

### 3.6 英语单词图卡库 `frontend/src/components/EnglishVocabBank.vue`（L147）
- **现状问题**：`activeLevel` 写死 `ref(0)`（全部难度）且缺少 `watch(activeTerm)`，切学期时未重置筛选/分页状态。
- **改造方案**：
  - 新增 `watch(activeTerm, () => { stopSpeaking(); /* 重置分页与选中词卡；若当前处于全库模式可按年级自动提示或默认切回本册课本词 */ })`。
  - 核对默认 `activeSource`：进入「单词图卡」时优先展示「本学期课本词」（随 `activeTerm` 自动切换对应教材单词），切换至「全库扩展词」时默认选中与当前年级匹配的 `activeLevel`（1–2 年级 L1、3–4 年级 L2、5–6 年级 L3）。

### 3.7 数学思维拓展 `frontend/src/components/MathBrainModule.vue`（L247, 329）
- **现状问题**：L247 按钮文案为 `4-6 年级进阶`，但 L329 联动代码写的是 `groupFilter.value = stage === 'low' ? 'basic' : 'advanced'`，导致 **3 年级（`stage === 'mid'`）被错误分进「4-6 年级进阶」**。
- **改造方案**：
  - 将 L329 改为 `groupFilter.value = mathBrainGroupForTerm(activeTerm.value)`（即 `parseGradeNum(term) <= 3 ? 'basic' : 'advanced'`），使 1–3 年级对应 `basic`、4–6 年级对应 `advanced`，与按钮文案 100% 一致。

---

## 四、T3（P1）：清零 2 处紧凑按钮回退 + 2 处小热区补齐

1. **`frontend/src/components/MathModule.vue:42`**（V2.5 新增的「📚 低段复习」按钮）：
   - 补齐 `tablet-touch-btn min-h-[44px] touch-hit-expand`。
2. **`frontend/src/components/EnglishModule.vue:9`**（V2.5 重构的 `v-for="tab in englishTabs"` 按钮）：
   - 补齐 `tablet-touch-btn min-h-[44px] touch-hit-expand`。
3. **顺手补齐另外 2 处小热区按钮**：
   - `frontend/src/components/EnglishReaderModule.vue:146`（关闭生词浮层按钮）：补齐 `tablet-touch-btn min-h-[44px] min-w-[44px]` 与 `aria-label="关闭生词卡片"`。
   - `frontend/src/components/papers/CustomPaperBuilderModal.vue:41`（全选/取消全选按钮）：将 `min-h-[36px]` 提升至 `min-h-[44px] touch-hit-expand`。

**验收标准**：运行 `npm run qa` 第 7 项输出 `剩余未扩展: 0 处`。

---

## 五、T4（P1）：二级异步子模块全量接入 `defineResilientAsyncTab` 防白屏

将以下 4 个容器内全部 20+ 个裸 `defineAsyncComponent(() => import(...))` 替换为 V2.3 已封装的 `defineResilientAsyncTab(() => import(...))`（位于 `frontend/src/utils/asyncTab.js`）：
- `frontend/src/components/MathModule.vue:65-74`（8 个数学子模块）
- `frontend/src/components/ChineseModule.vue:51-59`（7 个语文子模块）
- `frontend/src/components/StudyHub.vue:52-56`（3 个学科主模块）
- `frontend/src/components/MathInteractive.vue:111-120`（`LegacyLabs` + 7 个算理实验室）

> 保持原有 `:key` 与 `<KeepAlive>` 行为不变，使弱网/发版后切换任意二级子 Tab 均具备 1 次自动退避重试与儿童友好恢复卡片。

---

## 六、T5（P2）：自动化单测与最终全量回归

1. **`scripts/test_backend.mjs`**：
   - 新增用例断言 `await buildSeedTerms()` 返回全部 12 学期（`g1_s1 ~ g6_s2`），且 `g3_s1`、`g6_s2` 的 `recognizeChars`、`garden`、`keySentences` 均非空。
2. **`scripts/test_frontend_logic.mjs`**：
   - 新增用例覆盖全部新增映射函数：
     - `chineseFunGradeForTerm('g1_s1') === '1-2'`、`chineseFunGradeForTerm('g3_s1') === '3-6'`；
     - `englishReaderLevelForTerm('g2_s2') === 'L1'`、`('g4_s1') === 'L2'`、`('g6_s2') === 'L3'`；
     - `phonicsLevelForTerm('g1_s1') === 'cvc'`、`('g3_s2') === 'cvce'`、`('g5_s1') === 'digraph'`；
     - `mathBrainGroupForTerm('g3_s2') === 'basic'`、`mathBrainGroupForTerm('g4_s1') === 'advanced'`。
3. **最终回归命令（全部退出码为 `0`）**：

```bash
npm run seed:server -- --reset
npm run check:data
npm run test
npm run qa
npm run build:all
npm run check:bundle
```