# 小步成长乐园 V2.1 终极收口、家长诊断全模块接入与自动化 QA 门禁 Agent 开发文档

> **基线提交**：`0f152c403dd3b4d32f582a2b6b15006639ec7e4c`  
> **目标**：一次性收口全栈体检中发现的 5 项遗留问题——（1）补齐阳光狮 5 阶立绘并修复 `petEngine.js:107` 乱码；（2）实现全站子模块/子 Tab 切页零语音泄漏；（3）将 6 大新模块接入家长端学情诊断报告；（4）补齐最后 3 处 `< 44px` 小按钮触控热区；（5）落盘一键 `npm run qa` 自动化门禁脚本，防止后续迭代引入回归。

---

## T1. 阳光狮 5 阶立绘补齐、旧冗余图清理与乱码修复

### T1.1 修复 `frontend/src/utils/petEngine.js:107` 编码损坏
- **现状**：`L107` 阳光狮 5 阶定义中 `tagline: '极形态'` 存在 UTF-8 替换字符乱码。
- **修改**：将 `tagline` 修正为 `'终极形态'`，并全库扫描 `frontend/src/` 与 `backend/` 确认零 `\uFFFD`（``）字符残留。

### T1.2 补齐阳光狮 5 阶资源并清理冗余旧图
- **目标目录**：`frontend/public/assets/pets/`
- **操作清单**：
  1. 放入 **`lion_stage_5.png`**（`512×512px`，透明底 PNG，`<= 80KB`，与 `lion_stage_1..4.png` 同画风，可将已生成的荣耀黄金狮王立绘居中裁剪压缩后落盘）。
  2. 生成对应的 **`evolution_chart_lion.jpg`**（1–5 阶横向拼接预览图，与 `evolution_chart_dino.jpg`、`evolution_chart_owl.jpg`、`evolution_chart_unicorn.jpg` 保持齐套）。
  3. 删除已废弃的旧版 **`evolution_chart.jpg`**（208KB，仅包含旧版单宠物图，减少无谓静态资源体积）。
- **验证**：确认 `frontend/public/assets/pets/` 下 4 物种 × 5 阶 = **20 张 PNG 全部齐全**，且 `petEngine.js` 中 20 条 `assetUrl` 与物理文件一一对应。

---

## T2. 学科内部与子 Tab 切页全局停音（杜绝 KeepAlive Audio Leak）

### T2.1 根因
目前 `App.vue` 仅在顶层大 Tab（乐园/冒险/学科/探索/成长/宝库）切换时调用 `stopSpeaking()`，`StudyHub.vue:41` 仅在 `backToAdventure()` 时调用了 `stopSpeaking()`。当孩子在**学科内部切换 数学↔语文↔英语**，或在**语文/英语/数学内部切换二级子模块**时，正在连播的语音不会自动停止。

### T2.2 两层兜底改造（入口拦截 + 组件自清理）
1. **第一层（路由/Tab 切换统一拦截）**：
   - `frontend/src/components/StudyHub.vue`：在 `selectSubject(id)` 函数首行追加 `stopSpeaking()`。
   - `frontend/src/components/ChineseModule.vue`：在 `goLearningStep(step)` 首行追加 `stopSpeaking()`。
   - `frontend/src/components/EnglishModule.vue`：在切换顶部模式（图卡 / 听音 / 连连看 / 拼词 / 自然拼读 / 日常句型 / 分级阅读）的 handler 中调用 `stopSpeaking()`。
   - `frontend/src/components/MathModule.vue`：在切换顶部模式 Tab 的 handler 中调用 `stopSpeaking()`。
2. **第二层（6 个发声组件补齐 `onDeactivated` + `onBeforeUnmount` 自清理）**：
   - 为以下 6 个调用 `speak()` 的组件统一导入 `onDeactivated, onBeforeUnmount` 与 `stopSpeaking`，并清除组件内部的连播定时器/队列状态：
     1. `frontend/src/components/EnglishDialogModule.vue`
     2. `frontend/src/components/ChineseFunModule.vue`
     3. `frontend/src/components/MathBrainModule.vue`
     4. `frontend/src/components/MathPaperModule.vue`
     5. `frontend/src/components/PhonicsQuiz.vue`
     6. `frontend/src/components/DailyHub.vue`

---

## T3. 家长端学情诊断接入全部新模块（`learningDiagnosis.js` + `ParentDashboard.vue`）

### T3.1 扩展 `frontend/src/utils/learningDiagnosis.js`（纯函数）
在 `buildLearningDiagnosis(profile, today)` 的返回值中新增 `moduleSnapshots`（4 大拓展维度快照）并同步向 `weakItems` 注入针对性薄弱建议（保持原有返回值字段 100% 向后兼容）：

```js
moduleSnapshots: {
  reading: {
    cnDone: (p.chineseReadingDone || []).length,       // 语文短文阅读（共 60 篇）
    cnTotal: 60,
    enDone: (p.englishReadingDone || []).length,       // 英语分级阅读（共 48 篇）
    enTotal: 48,
    writingWorks: (p.writingWorks || []).length,       // 保存的小作文/写话数
  },
  phonicsAndPinyin: {
    pinyinConfuseCorrect: Number(p.stats?.pinyinConfuseCorrect) || 0,
    pinyinConfuseWrong: Number(p.stats?.pinyinConfuseWrong) || 0,
    phonicsCorrect: Number(p.stats?.phonicsCorrect) || 0,
    phonicsWrong: Number(p.stats?.phonicsWrong) || 0,
  },
  mathBrain: {
    brainCorrect: Number(p.stats?.mathBrainCorrect) || 0,
    brainWrong: Number(p.stats?.mathBrainWrong) || 0,
    weakCategories: [...] // 从 wrongQuestions 中聚合 math_brain 错题最多的前 2 个思维分类（如“鸡兔同笼”“行程相遇”）
  },
  explore: {
    doneCount: (p.exploreDone || []).length,
    totalCount: 160,
    categoryCounts: { science: 0, space: 0, history: 0, geo: 0, coding: 0, reading: 0, art: 0, life: 0 },
    leastExploredCat: '...' // 探索最少的分类，用于推荐家长引导拓展
  }
}
```

- **智能诊断建议规则（追加至 `weakItems`）**：
  - 若 `pinyinConfuseWrong >= 3` 且正确率 `< 70%`：生成诊断项「拼音平翘舌/前后鼻音易混」，建议去「语文 → 拼 → 易混音闯关」专项练习。
  - 若 `cnDone + enDone === 0` 且当前年级 `>= 3`：生成诊断项「尚未开启短文阅读理解」，建议每周完成 2 篇语文/英语阅读。
  - 若 `mathBrain.weakCategories.length > 0`：精确点出最薄弱的思维题型（如「鸡兔同笼」），支持一键跳转数学思维拓展对应分类。
  - 若 `explore.doneCount >= 5` 且存在 0 篇分类：提示家长“孩子偏爱 X 类科普，可引导看看 Y 类拓展视野”。

### T3.2 升级 `frontend/src/components/ParentDashboard.vue`
- 在家长端「全科诊断」区块下方新增 **「📈 拓展能力全景（4 宫格）」**（`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3`）：
  1. **📖 阅读与写作**：展示语文阅读 `X/60`、英语阅读 `Y/48`、已保存小作文 `Z` 篇。
  2. **🎧 拼音与自然拼读**：展示易混音闯关与自然拼读正确率。
  3. **🧠 数学思维拓展**：展示思维题累计答对数与薄弱题型标签。
  4. **🧭 知识探索馆**：展示已探索 `N/160` 篇与 8 大分类覆盖度微条。
- 所有新增区块支持打印友好（`@media print` 清晰排版，不溢出 A4 页宽）。

---

## T4. 最后 3 处小按钮平板触控热区补齐（`>= 44px`）

| # | 文件与行号 | 当前代码 | 目标修改 |
| :--- | :--- | :--- | :--- |
| 1 | `frontend/src/components/chinese/ChineseWritingCoach.vue:155` | `class="text-[11px] font-bold text-sky-700 px-2 py-1 rounded-lg bg-sky-50"` | `class="tablet-touch-btn text-xs font-bold text-sky-700 px-3 py-2 rounded-xl bg-sky-50"` |
| 2 | `frontend/src/components/chinese/ChineseWritingCoach.vue:156` | `class="text-[11px] font-bold text-rose-500 px-2 py-1 rounded-lg bg-rose-50"` | `class="tablet-touch-btn text-xs font-bold text-rose-500 px-3 py-2 rounded-xl bg-rose-50"` |
| 3 | `frontend/src/components/pet/PetStatusCard.vue:51` | `class="text-xs font-extrabold text-stone-400 px-2 py-1 shrink-0"` | `class="tablet-touch-btn text-xs font-extrabold text-stone-500 px-3 py-2 rounded-xl shrink-0"` |

---

## T5. 落盘一键 `npm run qa` 自动化门禁脚本

### T5.1 新增 `frontend/scripts/qa-check-all.mjs`
使用原生 Node.js ESM（零额外依赖），一条命令执行 **7 项全栈质量门禁**，任意一项不通过即以退出码 `1` 阻断发布：

1. **UTF-8 编码与乱码扫描**：遍历 `frontend/src/`、`frontend/admin/src/`、`backend/server/` 所有 `.js/.mjs/.vue/.json`，断言不含 `\uFFFD`（``）替换乱码字符。
2. **宠物 20 张资产完整性校验**：断言 `frontend/public/assets/pets/` 包含 4 物种 × 5 阶共 20 张 PNG，每张体积 `> 5KB && <= 85KB`，且不存在未引用的旧 `evolution_chart.jpg`。
3. **拼音全集与规则校验**：断言 `PINYIN_INITIALS.length === 23`、`PINYIN_FINALS.length === 24`、`WHOLE_SYLLABLES.length === 16`，并验证 `j/q/x/y + ü` 去两点及 `iu/ui` 标调规则。
4. **阅读理解与探索馆数据校验**：
   - `chinese-reading/{low,mid,high}.js` 总计 `>= 60` 篇，无重复 ID、无越界 `answer`。
   - `english-readers/{level1,level2,level3}.js` 总计 `>= 48` 篇，无重复 ID、无越界 `answer`。
   - `explore/*.js` 8 分类各 `>= 20` 篇（总计 `>= 160` 篇），无重复 ID、无危险实验词。
5. **数学思维生成器压力测试**：16 个具体题型各随机生成 100 题（共 1600 题），断言零异常、选项无重复、答案有效。
6. **游戏化旧存档兼容校验**：构造最小旧版 `profile`（仅 `{ pet: { exp: 0 }, badges: [] }`），断言全部 `BADGES` 的 `progress()` 与 `check()`、以及 `buildLearningDiagnosis()` 均零报错、无 `NaN`。
7. **静态触控与安全扫描**：
   - 扫描 `frontend/src/` 与 `frontend/admin/src/` 所有 `.vue` 文件，断言无 `<button` 使用 `py-0.5` 或 `py-1` 且缺失 `tablet-touch-btn` / `admin-touch-btn`。
   - 断言无 `v-html` 与无动态 Tailwind 类名拼接（如 `border-${...}`）。

### T5.2 接入 `frontend/package.json`
在 `frontend/package.json` 的 `scripts` 中新增：
```json
"qa": "node scripts/qa-check-all.mjs",
"build:verify": "npm run qa && npm run build"
```

---

## 执行顺序与最终验收命令

按 **T1 → T2 → T3 → T4 → T5** 顺序执行完成后，依次运行以下 3 条命令并全部通过即视为 V2.1 终极收口完成：

```bash
cd frontend && npm run qa && npm run build
cd ../admin && npm run build
```

---

## 执行与回填状态（2026-12-25）

- **代码提交**：`50b5bdd`（`50b5bdd30e4f528ecf9cffdf72183839478ffa74`，已推送 `origin/main`）
- **线上部署镜像**：`sha256:4f0ff623ac2c27d7058e3e586f578e09d3d3f348fb63d911b22e94e1cec498dc`（回滚镜像：`sha256:637455dbae2d8a12c0e9e861085be2e67c8e400489a5604fef0564efacfd0603`；注：已同步清理构建机与线上宿主机残留的旧版 `evolution_chart.jpg` 并重建发布）
- **仓库实际结构说明**：仓库为根目录单 `package.json` 架构（无 `frontend/package.json` / `admin/package.json` / `frontend/scripts/`），按用户确认将 `qa-check-all.mjs` 落盘至根目录 `scripts/qa-check-all.mjs`，并在根 `package.json` 新增 `qa` 与 `build:verify`。

### 逐项交付与验证结果

| 任务 | 状态 | 实现详情与验证结果 | Commit |
| :--- | :--- | :--- | :--- |
| **T1.1** `petEngine.js:107` 乱码修复与 `\uFFFD` 扫描 | 已完成 | `petEngine.js:107` 当前已为 `'终极形态'`；全库扫描 `frontend/src`、`frontend/admin/src`、`backend/server` 共 218 个文件，零 `\uFFFD` 乱码（已纳入 `qa` 门禁 1/7） | 已无乱码 / `50b5bdd` |
| **T1.2** 删除废弃 `evolution_chart.jpg` | 已完成 | 已删除 `frontend/public/assets/pets/evolution_chart.jpg`（213 KB），线上确认返回 HTTP `404` | `50b5bdd` |
| **T1.2** 补齐 `lion_stage_5.png` 及 `evolution_chart_lion.jpg` | 受阻 | 生图模型配额上限（`HTTP 429 RESOURCE_EXHAUSTED`）未重置且无本地原图；按方案保留严格 20 张门禁标准，`qa` 门禁 2/7 如实报错 `缺失: lion_stage_5.png`（退出码 `1`）；线上已通过三级 `@error` 兜底降级至 `lion_stage_1.png` | 未生成 |
| **T2** 学科内部与子 Tab 切页全局停音 | 已完成 | 补齐 `StudyHub.vue`、`MathModule.vue`（新增 `selectMathTab`）、`EnglishModule.vue`（7 个 Tab 统一经 `onSwitchEnglishTab` 调 `stopSpeaking()`）；`ChineseModule.vue` 原本已具备；为 `EnglishDialogModule.vue`、`ChineseFunModule.vue`、`MathBrainModule.vue`、`MathPaperModule.vue`、`PhonicsQuiz.vue`、`DailyHub.vue` 统一补齐 `onDeactivated` + `onBeforeUnmount` 调 `stopSpeaking()`（含定时器清理）。构建与切页 E2E 无报错 | `50b5bdd` |
| **T3.1** `learningDiagnosis.js` + `store` 错题计数接入 | 已完成 | 不破坏原 `p.stats` 结构，在 `store/state.js` 与 `store/learning.js` 的 `p.counters` 补齐 `pinyinConfuseWrong`、`phonicsWrong`、`mathBrainWrong`；修复 `PhonicsQuiz.vue` 答错传入 `'phonics'`、`MathBrainModule.vue` 记录 `数学思维·<题型>`；`learningDiagnosis.js` 返回 `moduleSnapshots`（4 维度）与 4 条诊断建议规则，兼容旧档（`test_frontend_logic.mjs` 新增断言全部通过） | `50b5bdd` |
| **T3.2** `ParentDashboard.vue` 新增「拓展能力全景（4 宫格）」 | 已完成 | 新增打印友好（`break-inside-avoid`）4 宫格卡片（阅读与写作、拼音与自然拼读、数学思维拓展、知识探索馆 8 分类微条）并适配 `explore` 跳转配色；Playwright `768×1024` 与 `1024×768` 实测可见、`overflow=0.0`、截图人工复核无拥挤 | `50b5bdd` |
| **T4** 补齐最后 3 处（含同文件 1 处好词胶囊）触控热区 | 已完成 | 修复 `ChineseWritingCoach.vue:155,156`（编辑/删除）、`PetStatusCard.vue:51`（知道了，实测 `60×44px`），并顺手补齐门禁 7/7 发现的 `ChineseWritingCoach.vue:87`（好词胶囊 `+ {{ chip }}`） | `50b5bdd` |
| **T5** 一键 `npm run qa` 自动化门禁 | 已完成 | 新增 `scripts/qa-check-all.mjs`（原生 ESM 零依赖，复用已有 `check_pinyin_catalog.mjs`、`check_chinese_reading.mjs`、`check_english_readers.mjs`、`check_explore_data.mjs`），在根 `package.json` 添加 `qa`、`build:verify`；运行结果 **6/7 通过**（仅 2/7 因 `lion_stage_5.png` 缺失如实返回退出码 `1`；存量紧凑按钮告警 `116` 处） | `50b5bdd` |

### 汇总验证结果

- `npm run qa`：**6 / 7 项通过**（退出码 `1`，仅缺 `lion_stage_5.png`）。
- `npm run test:gamification`：通过。
- `npm run test`：**42 / 42 通过**（含 `buildLearningDiagnosis` 拓展快照与 4 规则新断言）。
- `npm run build:all` & `npm run check:bundle`：通过（主入口 `index-DHyEeybq.js raw=218.88 kB / gzip=72.52 kB`，PWA `128 entries / 3508.22 KiB`）。
- `npm run test:tablet`：**24 / 24 通过**；`npm run test:tablet:v2`：**68 / 68 通过**。
- V2.1 专项 Playwright（`768×1024`、`1024×768`）：`knowBtn=60x44`、`panorama=true`、`overflow=0.0`、零 `pageerror`。
- 线上验证（`https://xbkp.21weixiao.com`）：`/`、`/manage-api/health`、`evolution_chart_dino.jpg` 返回 `200`；已删除的 `evolution_chart.jpg` 与缺失的 `lion_stage_5.png` 返回 `404`；后台音频已自动累计至 `2582` 个 MP3。
