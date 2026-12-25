# 二下至六下（`g2_s2 ~ g6_s2`）教材内容深度充实与前后端无损同步 Agent 开发文档

> **基线提交**：`0f152c403dd3b4d32f582a2b6b15006639ec7e4c`  
> **覆盖学段**：二年级下册至六年级下册共 **9 个学期**（`g2_s2`, `g3_s1`, `g3_s2`, `g4_s1`, `g4_s2`, `g5_s1`, `g5_s2`, `g6_s1`, `g6_s2`）  
> **核心目标**：  
> 1. 在现有写字表与单词基础上，按统编语文与人教版英语课标体系，为全部 9 个学期补齐 **识字表二类字（会认字）**、**语文园地·日积月累** 与 **PEP 单元核心句型**；  
> 2. 彻底根治“线上持久化文件与 `seed.json` 不同步导致高年级缺数据/缺古诗”的问题，提供无损迁移脚本与前端字段级兜底合并；  
> 3. 将新增教材字段无缝接入学生端（语文认字/园地、英语单元句型、三科互动卷）与管理后台。

---

## 1. 数据结构向后兼容扩展（Schema 规范）

所有新增字段均为**可选增量字段**，保证老版本备份、旧 `curriculum.json` 与现有组件 100% 兼容不报错。

### 1.1 语文单元 `chineseUnits[]` 扩展
```js
{
  id: 'u1',
  title: '第一单元 · 校园生活',
  lessons: [
    {
      title: '1 大青树下的小学',
      chars: ['晨', '绒', '球', '汉', '艳', '服', '装', '扮', '读', '静', '停', '粗', '影'], // 现有：写字表（会写）
      recognizeChars: ['坝', '坪', '戴', '招', '蝴', '蝶', '孔', '雀', '舞', '摔', '跤', '凤', '洁'], // 新增：识字表（会认，不与 chars 重复）
      words: ['早晨', '绒球', '汉族', '鲜艳', '服装', '打扮', '朗读', '安静', '停下', '粗壮', '影子'] // 现有：词语表
    }
  ],
  // 新增：本单元「语文园地 · 日积月累」
  garden: [
    {
      type: 'quote', // 'quote'(名言/谚语) | 'poem'(园地古诗) | 'idiom'(成语/俗语)
      text: '所见（清·袁枚）：牧童骑黄牛，歌声振林樾。意欲捕鸣蝉，忽然闭口立。',
      note: '描绘牧童骑牛高歌、突然停声捕蝉的童趣画面。'
    }
  ]
}
```

### 1.2 英语单元 `englishUnits[]` 扩展
```js
{
  id: 'u1',
  title: 'Unit 1 Making friends',
  words: [ /* 现有词汇数组 */ ],
  // 新增：本单元人教版核心句型（Let's talk 精选 4–6 句）
  keySentences: [
    {
      en: 'Hello! I am Mike Black.',
      cn: '你好！我是迈克·布莱克。',
      pattern: 'Hello! I am ...',
      role: 'greeting' // 可选：greeting | qa | request | describe
    },
    {
      en: 'Nice to meet you. — Nice to meet you too.',
      cn: '很高兴认识你。——我也很高兴认识你。',
      pattern: 'Nice to meet you.'
    }
  ]
}
```

---

## 2. 九个学期内容充实目标与质量红线

> **合规红线**：仅编写课标规定的识字表汉字、公有领域经典名言/谚语/古诗，以及教学核心句型框架；**严禁整篇抓取或粘贴受版权保护的现代教材课文原文或扫描图**。

| 学期 | 语文单元数 | 识字表二类字目标（`recognizeChars`） | 语文园地·日积月累（`garden`） | 英语单元数 | 英语单元核心句型（`keySentences`） |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `g2_s2`（二下） | 8 单元 | 每课 6–12 字，全册 `>= 220` 字 | 每单元 2–3 条（共 `>= 18` 条） | 6 单元 | 人教新起点 2B 每单元 4 句（共 `>= 24` 句） |
| `g3_s1`（三上） | 8 单元 | 每课 6–12 字，全册 `>= 200` 字 | 每单元 2–3 条（共 `>= 18` 条） | 6 单元 | PEP 3A 每单元 4–5 句（共 `>= 26` 句） |
| `g3_s2`（三下） | 8 单元 | 每课 6–12 字，全册 `>= 200` 字 | 每单元 2–3 条（共 `>= 18` 条） | 6 单元 | PEP 3B 每单元 4–5 句（共 `>= 26` 句） |
| `g4_s1`（四上） | 8 单元 | 每课 6–12 字，全册 `>= 200` 字 | 每单元 2–3 条（共 `>= 18` 条） | 6 单元 | PEP 4A 每单元 4–5 句（共 `>= 26` 句） |
| `g4_s2`（四下） | 8 单元 | 每课 6–12 字，全册 `>= 200` 字 | 每单元 2–3 条（共 `>= 18` 条） | 6 单元 | PEP 4B 每单元 4–5 句（共 `>= 26` 句） |
| `g5_s1`（五上） | 8 单元 | 每课 6–10 字，全册 `>= 180` 字 | 每单元 2–3 条（共 `>= 18` 条） | 6 单元 | PEP 5A 每单元 5 句（共 `>= 30` 句） |
| `g5_s2`（五下） | 8 单元 | 每课 6–10 字，全册 `>= 180` 字 | 每单元 2–3 条（共 `>= 18` 条） | 6 单元 | PEP 5B 每单元 5 句（共 `>= 30` 句） |
| `g6_s1`（六上） | 8 单元 | 每课 5–10 字，全册 `>= 150` 字 | 每单元 2–3 条（共 `>= 18` 条） | 6 单元 | PEP 6A 每单元 5 句（共 `>= 30` 句） |
| `g6_s2`（六下） | 6 单元 | 每课 5–10 字，全册 `>= 110` 字 | 每单元 2–3 条（共 `>= 14` 条） | 4 单元 | PEP 6B 每单元 5–6 句（共 `>= 22` 句） |
| **合计** | **70 单元** | **`>= 1,640` 个二类会认字** | **`>= 158` 条园地积累** | **52 单元** | **`>= 240` 句 PEP 核心句型** |

- **数据准确性校验**：
  - 每课 `recognizeChars` 严禁与同课 `chars` 重复，且只允许单个中文汉字（正则 `/^[\u4e00-\u9fa5]$/`）。
  - 英语 `keySentences` 必须语法正确、符合人教版对应单元话题（如 3A 问候/颜色/身体/动物/食物/数字；4A 教室/书包/朋友/家/晚餐/家庭；5A 老师/星期/食物/才艺/房间/自然公园；6A 问路/交通/周末计划/爱好/职业/情绪；6B 比较级/过去式/假期等）。

---

## 3. 前后端同步、种子修复与无损迁移脚本（根治“看不到二下至六下”）

### 3.1 修复 `backend/data/seed.json` 与仓库内 `curriculum.json` 同步脚本
新增统一构建脚本 `scripts/sync-terms-to-backend.mjs`：
1. 读取全部 12 学期 `frontend/src/data/terms/g1_s1.js ~ g6_s2.js` 与 `frontend/src/data/poems/g1_s1.js ~ g6_s2.js`。
2. 重新生成并写回 **`backend/data/seed.json`**，彻底修复当前 `seed.json` 中 `g2_s2 ~ g6_s2` 古诗数为 `0` 的缺陷，同时写入全部新增的 `recognizeChars`、`garden`、`keySentences`。
3. 同步更新仓库内的 `backend/data/curriculum.json` 基线。

### 3.2 新增线上持久化数据无损迁移脚本：`backend/server/migrate-terms.mjs`
解决“线上服务器只存了早期 `g1_s1 / g1_s2 / g2_s1`，更新代码后后台依然看不到二下到六下”的运维痛点：
- **执行方式**：
  ```bash
  node backend/server/migrate-terms.mjs --dry-run   # 预览将补齐哪些学段与字段
  node backend/server/migrate-terms.mjs             # 执行无损增量合入（自动先备份快照）
  ```
- **无损合并规则**：
  1. 先自动把现有 `backend/data/curriculum.json` 备份到快照目录（`snapshots/`）。
  2. 对 `seed.json` 中的全部 12 个学段：
     - 若线上 `curriculum.json` **不存在该学段**（如缺失 `g2_s2 ~ g6_s2`）：直接完整写入。
     - 若线上 **已存在该学段**：保留管理员手工修改过的 `chars` / `words` / `englishUnits.words`，仅**增量回填**缺失的 `poems`（当线上 `poems.length === 0` 时）、`recognizeChars`、`garden` 与 `keySentences`。
  3. 递增 `revision` 并写入审计日志 `terms.migrate`。
- **服务启动自动检测提示**：在 `backend/server/index.mjs` 启动加载 `curriculum.json` 后，若检测到缺少标准 12 学期中的任意学段，打印醒目日志提示执行 `node backend/server/migrate-terms.mjs`（或在管理后台「数据总览」顶部弹出 **“✨ 检测到 9 个新学段可一键补全”** 按钮，调用 `POST /manage-api/admin/terms/sync-builtin` 一键无损同步）。

### 3.3 加固前端字段级兜底合并（`frontend/src/store/state.js:355-365`）
修改 `curriculum` 计算属性，防止远端返回空壳学段时把前端内置数据覆盖成空：
```js
export const curriculum = computed(() => {
  const term = activeTerm.value
  const remote = store.remoteTerms?.[term]
  const builtin = store.builtinTerms[term] || DEFAULT_CURRICULUM[term]
  let base = builtin || EMPTY_CURRICULUM
  if (remote) {
    base = {
      ...base,
      ...remote,
      chineseUnits: remote.chineseUnits?.length ? mergeChineseUnitsFallback(remote.chineseUnits, builtin?.chineseUnits) : (builtin?.chineseUnits || []),
      englishUnits: remote.englishUnits?.length ? mergeEnglishUnitsFallback(remote.englishUnits, builtin?.englishUnits) : (builtin?.englishUnits || []),
      poems: remote.poems?.length ? remote.poems : (builtin?.poems || []),
    }
  }
  const custom = store.profile?.customCurriculum?.[term]
  return mergeCurriculumWithOverlay(base, custom)
})
```
> 其中 `mergeChineseUnitsFallback` / `mergeEnglishUnitsFallback` 按单元 `id` 补齐远端暂缺的 `recognizeChars`、`garden`、`keySentences`。

---

## 4. 前端渲染与交互接入（学生端 + 管理后台）

### 4.1 语文模块接入（`ChinesePinyinQuiz.vue` / `ChineseModule.vue` / `curriculum.js`）
1. **`frontend/src/data/curriculum.js`**：在 `buildChineseUnits(cur)` 中透传每课的 `recognizeChars` 与每单元的 `garden` 数组，并计算扁平字段 `recognizeHanzi`。
2. **「1 认」识字/注音测验（`ChinesePinyinQuiz.vue`）**：
   - 顶部增加词源切换胶囊（`tablet-touch-btn`）：**「✍️ 写字表（会写）」** / **「👀 识字表（会认）」** / **「全部生字」**。默认保持写字表，不干扰现有听写流程。
3. **「6 拓」或语文独立区块新增「🌱 语文园地 · 日积月累」**：
   - 按当前学期的单元列出全部 `garden` 条目，每条提供 **🔊 朗读** 与 **释义展开** 按钮；同时接入语文 100 分模拟卷（`chinesePaperGen.js`）作为第二大题可选题源。

### 4.2 英语模块接入（`EnglishDialogModule.vue` / `EnglishModule.vue`）
1. 在 `EnglishDialogModule.vue` 顶部增加数据源切换（`tablet-touch-btn`）：
   - **「📘 本学期单元句型」**（读取当前学期 `curriculum.englishUnits[].keySentences`，按 Unit 1–6 分组展示，支持逐句朗读、隐藏中文、连词成句与扮演跟读）
   - **「💬 12 大生活情景」**（保留现有 `englishDialogBank.js`）
2. 在 `EnglishVocabBank.vue` 切换到“教材同步”模式时，每个单元标题旁可展开查看本单元 `keySentences` 速览。

### 4.3 管理后台透出（`frontend/admin/src/components/`）
- `OverviewPanel.vue`：若后台当前学段少于 12 个，展示「📥 一键补全内置 12 学期教材数据」按钮（调用 `/manage-api/admin/terms/sync-builtin`）。
- `TermEditor.vue` / `EnglishPanel.vue`：编辑课文时增加「识字表二类字（空格分隔）」与「单元日积月累」输入区；编辑英语单元时增加「单元核心句型」增删行。

---

## 5. 验收与自动化门禁

1. **接入 `frontend/scripts/qa-check-all.mjs`**：
   - 断言全部 12 学期在 `frontend/src/data/terms/*.js`、`backend/data/seed.json`、`backend/data/curriculum.json` 三处学段数均为 `12`，且 `seed.json` 中 12 学期的 `poems.length` 全部 `>= 6`。
   - 断言 `g2_s2 ~ g6_s2` 共 9 个学期的 `recognizeChars` 总计 `>= 1,640`（且与同课 `chars` 零交集）、`garden` 总计 `>= 158` 条、`keySentences` 总计 `>= 240` 句。
2. **迁移脚本单测**：
   - 构造仅含 `g1_s1 / g1_s2 / g2_s1`（且 `g1_s1` 有手工自定义词）的旧版 `curriculum.json`，运行 `migrate-terms.mjs` 后断言：12 学期全部补齐、自定义词零丢失、所有古诗完整存在。
3. **音频增量补跑**：
   - 同步完成后，登录管理后台「🔊 音频中心」执行增量生成，为新增的 `keySentences` 与 `g2_s2 ~ g6_s2` 词汇补齐 `/audio/` MP3 缓存。
4. **构建与平板验证**：
   - `cd frontend && npm run qa && npm run build` 与 `cd frontend/admin && npm run build` 零报错；768px / 1024px 平板下新旧词源切换、园地卡片与单元句型零横向溢出，按钮 `>= 44px`。

---

## 6. 实施状态回填（2026-12-25）

- **代码与数据提交**：`4092966`（`4092966702cd284dea1e47fd46bd7d3bbe86f610`，已推送 `origin/main`）
- **线上部署**：`https://xbkp.21weixiao.com/`，因构建机 `10.1.7.65` SSH 命令执行持续超时，改用仓库内置 `scripts/deploy_remote.py --skip-audio` 直连线上机安全构建发布（并同步上传修复后的 `backend/data/seed.json`）；镜像 `sha256:bd32f8f8f3a979067d9297a382f0d088415386aafadbf7e78e0b97f4589cf22c`（回滚镜像 `sha256:5d449954841aa006e8dbed7b1c3c0d698c5518b05a13d04025921c4910bc3182`），健康检查 `revision: 6`

| 任务项 | 状态 | 产物与验证结果 |
| :--- | :--- | :--- |
| 9 学期识字表二类字（`>= 1,640`） | 已完成 | `scripts/data/enrich_*.mjs` + `scripts/sync-terms-to-backend.mjs` 写入 `frontend/src/data/terms/g2_s2.js ~ g6_s2.js`；实测 **2,125 字**（与同课 `chars` 零重叠、全为单汉字） |
| 9 学期语文园地·日积月累（`>= 158`） | 已完成 | 全 70 单元共 **210 条**（公有领域名言/古诗/成语） |
| 9 学期英语核心句型（`>= 240`） | 已完成 | 全 52 单元共 **258 句** PEP/新起点核心句型 |
| 修复 `backend/data/seed.json`（古诗为 0 缺陷）与 `curriculum.json` 同步 | 已完成 | `seed.json` 与 `curriculum.json` 均为 12 学期，全 12 册古诗 `>= 6` 首，`curriculum.json` `revision=6` |
| 无损迁移脚本与后台一键补全接口 | 已完成 | `backend/server/migrate-terms.mjs`（支持 `--dry-run`、快照备份、保留手工词、幂等）、`POST /manage-api/admin/terms/sync-builtin`、`validate.mjs` 字段透传校验；`scripts/test_migrate_terms.mjs` 通过 |
| 前端字段级兜底合并 | 已完成 | `frontend/src/store/state.js` 新增 `mergeChineseUnitsFallback` / `mergeEnglishUnitsFallback`；`curriculum.js` 透传 `recognizeChars` / `recognizeHanzi` / `garden` / `keySentences` |
| 学生端语英与模拟卷接入 | 已完成 | `ChinesePinyinQuiz.vue`（写字表/识字表/全部生字切换）、`ChineseFunModule.vue`（语文园地·日积月累卡）、`chinesePaperGen.js`（园地积累题源）、`EnglishDialogModule.vue`（本学期单元句型/12 大生活情景）、`EnglishVocabBank.vue`（句型速览）；Playwright 768/1024 实测零溢出、按钮 `44px` |
| 管理后台透出 | 已完成 | `OverviewPanel.vue`（缺学段一键补全按钮）、`ChinesePanel.vue`（二类字/日积月累编辑）、`EnglishPanel.vue`（核心句型编辑）；`build:admin` 零报错 |
| 自动化 QA 门禁 | 已完成 | 根目录 `scripts/qa-check-all.mjs` 新增门禁 `10/10` 通过（整体 `9/10`，仅无关遗留 `2/7` 缺 `lion_stage_5.png`）；`npm run test` **45/45**（串行），`test:tablet` **24/24** |
| 后台音频中心为新增句型手动补跑 | 未完成 | 线上后台自动补音任务（`startAutoFill`）仍在持续推进既有队列（已达 2955+ MP3）；未阻塞发布等待外网 TTS |

### 仓库差异处理记录（按推荐模式）
1. 门禁路径 `frontend/scripts/qa-check-all.mjs` → 实际挂载于根目录 `scripts/qa-check-all.mjs` 门禁 `10/10`。
2. 根构建命令在根目录执行 `npm run qa && npm run build:all`，无独立 `frontend/package.json`。
3. 构建机 `10.1.7.65` SSH 命令超时，已切换至仓库内置 `scripts/deploy_remote.py --skip-audio` 直连生产机发布并验证通过。

