# 小步成长乐园（`xiaobukuaipao`）全栈问题审计与 Agent 开发任务书

> **适用仓库**：`zhuxiaohao/xiaobukuaipao`  
> **审计范围**：后端零依赖 Node 服务（`backend/`）、学生端 Vue 3 + Vite + PWA（`frontend/src/`）、管理后台（`frontend/admin/`）、PocketBase 同步层、构建部署配置与测试脚本。  
> **执行原则**：按 **P0（功能失效/数据损坏/防刷漏洞） → P1（体验闭环/数据一致性/界面减负） → P2（后端性能/架构加固/仓库卫生与测试门禁）** 分阶段实施；每完成一个阶段运行 `npm test && npm run build:all`，全部完成后运行 `npm run test:smoke` 验证。

---

## 一、全量问题总览表（已回填修复状态 · 2026-12-23）

> **本轮验证门禁**：`npm run check:data`（✅ g1_s1 81关 / g1_s2 71关 / g2_s1 66关）、`npm test`（✅ `test_unit.mjs` + 14/14）、`npm run build:all`（✅ 学生端 120 模块 + 管理后台 25 模块）。

| 编号 | 优先级 | 所属模块 | 核心问题 | 修复状态 | 说明 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P0-01** | P0 | 后端数据与校验 | `g2_s1` 单词 `new` 跨单元重复导致后台保存 422 必失败；`cake` 拼读缺字母 `c`；`seed.json` 落后于 `curriculum.json` | ✅ 已修复 | 修复 `build_g2_data.mjs` / `g2_s1.js` / `curriculum.json`（`cake` 补 `c`、`u6 new→New Year`），`validate.mjs` 改为单单元去重，重建 `seed.json` |
| **P0-02** | P0 | 错题闭环 | `MathPaperModule` 错题入库未传 `options` 且无配图，导致「错题怪兽」弹窗选项空白直接卡死 | ✅ 已修复 | 新增 `toWrongQuestionEntry(q)`；`VaultModule.vue` 增加 `self_check`/无选项兜底自查解析模式 |
| **P0-03** | P0 | 数学互动卷 | 掌握度 key 缺失学期前缀导致 12 学期互相覆盖；「只重做错题」提交后会把整卷成绩覆盖为 100% 3★ | ✅ 已修复 | 键名升级为 `${termId}::${modeId}` 并无损迁移旧键；新增 `isRetryWrongMode` 不覆盖整卷成绩 |
| **P0-04** | P0 | 每日一练与错题变式 | 语文听写回退题/变式题直接剧透答案；非数字干扰项生成 `答案·`；听写错词写入 `'再写一遍'` 作选项；每日一练错题未入库；`variantMath` 无法处理混合运算/括号题；默认日期用 UTC | ✅ 已修复 | 前后端改为「看拼音选字词」+ `🔊 听一听`；移除 `·` 假选项；`ChineseModule` 真实干扰项入库；`DailyHub` 答错收录；增强 `variantMath` 与本地日期 `localDateStr()` |
| **P0-05** | P0 | 激励防刷 | 数学互动卷 0 分交卷照样掉经验与数学小果；英语词卡小测 0 分也给 +2⭐ 与糖果且 `refKey` 含时间戳失效；天平比大小可手动归零刷星 | ✅ 已修复 | 数学卷 0 分不发奖且每日最多掉 3 颗小果；英语小测 0 分不发奖且每主题每日限 2 次；天平增加 `balanceDirty` 防刷 |
| **P0-06** | P0 | 闯关乐园 | 拓展古诗（116 首）点「再来一次」报错找不到题目，且无「下一关」跳转 | ✅ 已修复 | `retryLevel` 与 `nextLevel` 均兼容 `isExtraPoem` 分支路由 `startExtraPoemLevel` |
| **P0-07** | P0 | PocketBase 同步 | `pushDailyRecords` 把今日错题覆写进过去 14 天所有记录并触发全量重写；`pushRewards` 把兑换历史单点挂在 `shopItems[0]` | ✅ 已修复 | 仅当日写入活跃错题、历史日保留原 `mistakes`；兑换历史按 `item.name` 拆分挂载 |
| **P0-08** | P0 | 数学 SVG 组件 | 看图列式 `leftLabel` 与大括号重叠；连线板 SVG 端点整体下偏；3D 积木 3×3/高层裁切；两处钟表指针配色相反且文字重复 `"现在是：现在是："` | ✅ 已修复 | 调整 `BraceEquationSVG` 留白与 `braceY`；`MatchPairsBoard` 连线层独立包裹；`IsometricCubesSVG` 动态 `viewBox`；统一红时针蓝分针并去重 `"现在是："` |
| **P0-09** | P0 | 多学期扩展 | 新建学段初始为空数组无法分步保存草稿；周专题副标题与后台音频/工具多处硬编码 3 学期 | ✅ 已修复 | `validate.mjs` 允许新建空数组；`buildWeeklyPack` 改用 `termMeta().label`；后台 `utils.js` 与 `AudioPanel.vue` 改用动态正则解析 |
| **P0-10** | P0 | 护眼与防误触 | 护眼硬锁屏可无验证一键跳过；顶部常驻 `🔒` 测试锁屏键易误触；头像下拉菜单点击外部不关闭 | ✅ 已修复 | `EyeLockModal` 紧急跳过改为家长乘法验证；移除顶部常驻 🔒 按钮；头像下拉增加全屏点击遮罩关闭 |
| **P0-11** | P0 | 小步龙养成 | 跨多阶段进化漏解锁中间阶段；首页喂食无法自选食物且看不到各食物数量；除 3 个模块外其他练习不掉学科食物 | ✅ 已修复 | `petEngine.applyExpGain` 按 `1..toStage` 补齐；`feedPet(foodCode)` 与 `PetStatusCard` 支持 3 枚自选食物按钮；`rewardStars` 每 5 次打卡里程碑掉食物 |
| **P1-01** | P1 | 小步龙小店 | 小店金币/客人数/解锁商品孤立存于 `localStorage`，不随云端同步与 JSON 备份导出 | ✅ 已修复 | 纳入 `store.profile.shopProgress` 并自动迁移旧 `localStorage` 数据，联动 `saveProfile()` |
| **P1-02** | P1 | 教学与音频细节 | 乘法积木语音残留“小鸡”；离线描红无打卡奖励；听音关切题不自动读题；`RubyText` 缓存放错作用域；`audio.js` 缺 `onerror` 兜底；键盘删改缺 `fixedValue` 保护；`g1_s2` 古诗数描述错误 | ✅ 已修复 | 已修复：`RubyText` 顶层缓存、`audio.js` `onerror` 兜底、`MathPaperModule` `fixedValue` 保护、`g1_s2` 8 首古诗、乘法积木文案（小鸡→积木）、离线描红清除重写+≥2笔打卡奖励、听音关（果园/拼音/英语）切题自动播报、`ChallengeModule` 结算页 `nextLevel.isExtraPoem` 路由 |
| **P1-03** | P1 | 平板导航与减负 | 学科页（`study`）成为导航孤岛无高亮；`MathPaperModule` 藏太深首页无入口；语文顶部两排重复 Tab；`DailyHub` 与 `GrowthCenter` 徽章墙重复 | ✅ 已修复 | 已修复：`AppNav` 增加「📚 学科」高亮入口、`DailyHub` 加入「📝 数学互动密卷」直达卡片并精简重复徽章墙为摘要卡片、合并 `ChineseModule` 顶部双排 Tab 为统一 6 步导航（1 认–5 练 + 6 拓） |
| **P2-01** | P2 | 后端性能 | `packs.json` 只增不减；`/sync/manifest` 热路径每次全量序列化计算 SHA-256 | ✅ 已修复 | `content-pipeline.mjs` 增加 `cachedPublishedHash` 缓存与 `pruneOldPacks(60)` 历史清理 |
| **P2-02** | P2 | 多端并发同步 | PocketBase `children.state` 整包覆盖无版本合并机制，双设备同时使用易丢进度 | ✅ 已修复 | `profile` 增加 `stateVersion`/`updatedAt`；`pb.js` `saveChildState` 新增 `mergeChildState` 安全合并 |
| **P2-03** | P2 | 架构解耦 | 后端跨目录直接 import `frontend/src/data/*` | ⏸ 待后续规划 | 涉及 Dockerfile 与目录迁移，暂保留现状避免非必要大范围改动 |
| **P2-04** | P2 | 仓库与构建卫生 | 根目录误提交 `codebase.md`(2.8MB)、`frontend-core.md`(828KB)；`poemCatalog.js`(312KB) 仅脚本使用却在 `frontend/src/data/` | ⏸ 待确认 | 待确认 Git 清理策略后再移除/迁移 |
| **P2-05** | P2 | 测试与数据门禁 | 缺少数据一致性校验脚本及上述所有 Bug 的自动化回归测试 | ✅ 已修复 | 新增 `scripts/check_data.mjs` 并注册 `npm run check:data`；补充 P0/P1 回归测试（`npm test` 14/14 通过） |

---

## 二、P0 阻塞性 Bug 与数据修复详设（最高优先级）

### P0-01｜修复 `g2_s1` 题库数据错误、校验冲突与 `seed.json` 脱节

* **定位与根因**：
  1. `backend/data/curriculum.json` 中 `g2_s1` 的英语 `u3`（`My friends`）含 `{"word":"new","cn":"新的"}`，`u6`（`Happy holidays`）又含 `{"word":"new","cn":"新年；新的"}`。而 `backend/server/lib/validate.mjs` 使用全学期 `wordLoc` Map 校验英语单词重复，导致管理员只要在后台点击保存 `g2_s1`，`PUT /manage-api/admin/terms/g2_s1` 必然返回 422 报错。
  2. `backend/data/curriculum.json` 与 `frontend/src/data/terms/g2_s1.js` 中 `g2_s1.phonics[0]` 为 `{ "word": "cake", "letters": ["a", "k", "e"] }`，漏掉首字母 `"c"`。
  3. `backend/data/seed.json` 的 `g2_s1` 仍是早期 1 单元示例数据，与 `curriculum.json`（8 单元 250 字 + 6 单元英语）不一致；后台点击「恢复初始版本」会把二年级上册清空。
* **开发改动**：
  1. **数据修复**：
     * 修复 `backend/data/curriculum.json` 与 `frontend/src/data/terms/g2_s1.js`（以及生成脚本 `scripts/build_g2_data.mjs`）中 `cake` 的 `letters` 为 `["c", "a", "k", "e"]`。
     * 将 `g2_s1` 英语 `u6` 中的 `"new"` 调整为教材对应词组 `"New Year"`（`cn: "新年"`），彻底消除同词冲突。
  2. **校验规则合理化（`backend/server/lib/validate.mjs`）**：
     * 英语单词去重粒度改为**单单元内禁止重复**（教材不同单元可能复现一词多义，如 `orange` 颜色/水果、`new` 新的/新年），跨单元重复不再阻断保存。
     * `phonics` 校验增加断言：`letters.join('').toLowerCase() === word`，服务端统一用 `word.split('')` 生成并同步回写。
  3. **同步初始快照**：
     * 重新执行 `node backend/server/seed.mjs` 刷新 `backend/data/seed.json`，保证 `seed.json`、`frontend/src/data/terms/g2_s1.js`、`backend/data/curriculum.json` 三处一致。

---

### P0-02｜修复「数学互动卷」错题进入「错题怪兽」空白卡死

* **定位与根因**：
  * `frontend/src/components/MathPaperModule.vue`（`submitPaper`）交卷写入错题时只传了 `{ type: '数学互动卷', subject: 'math', prompt: q.title, answer: (q.answer?.validSets?.[0] || []).join(' ') }`，**缺少 `options`**。
  * `frontend/src/components/VaultModule.vue` 战斗弹窗只遍历 `fighting.options || []`，导致该类错题打开后没有任何按钮可点。
  * 同时，看图列式/钟表/连线题的 `q.title`（如 `"看图列式计算"`）脱离了视觉图本身，只看文字无法作答。
* **开发改动**：
  1. **在 `frontend/src/utils/mathPaper.js` 新增导出函数 `toWrongQuestionEntry(q)`**：
     * 生成适合错题本独立复现的文字题干 `prompt`（优先取 `q.ttsText || q.title`，算式/口算/应用题拼接具体算式或题干，避免只存 `"看图列式计算"`）；
     * 生成标准展示答案 `answer = formatCorrectAnswer(q)`；
     * **必须生成 4 个去重选项 `options`**：
       * 若 `q.interaction.kind === 'choice'`，直接取 `q.interaction.options.map(o => o.label)`；
       * 若为数值答案（口算/计数/填数/应用题），基于标准答案生成 3 个合理范围干扰项（不出现负数、不超纲、去重）；
       * 若为纯图形/连线/拨珠类（脱离原交互组件无法单靠文字出 4 选 1），显式标记 `reviewMode: 'self_check'`，并附带 `explanation: q.explanation` 与 `options: [answer]`。
  2. **改造 `MathPaperModule.vue`（`submitPaper`）**：调用 `addWrongQuestion(toWrongQuestionEntry(q))`。
  3. **兜底加固 `VaultModule.vue`（战斗弹窗）**：
     * 当 `!fighting.options || fighting.options.length < 2` 或 `fighting.reviewMode === 'self_check'` 时，渲染**「查看解析 + 我学会啦（消灭怪兽）」**自查模式（展示 `fighting.answer` 与 `fighting.explanation`），彻底杜绝任意历史遗留错题出现空白弹窗卡死。

---

### P0-03｜修复数学互动卷掌握度跨学期覆盖 & 错题重做刷 100%

* **定位与根因**：
  * `MathPaperModule.vue` 使用 `modeId`（如 `u1`、`midterm`、`final`）作为 `profile.mathPaperMastery` 的键，未包含 `selectedTerm.value`。切换 `g1_s1` ~ `g6_s2` 时所有学期的同类试卷共享同一个进度键。
  * `retryWrongOnly()` 提交后依然调用 `recordMathPaperResult`，重做 1 题全对会把原卷低分覆盖成 100% 3★。
* **开发改动**：
  1. **键名隔离与旧数据兼容**：
     * 掌握度存储键改为 `${selectedTerm.value}::${modeId}`。
     * `masteryOf(modeId)` 兼容读取：优先读 `mathPaperMastery['${selectedTerm}::${modeId}']`；仅当 `selectedTerm === 'g1_s1'` 且新键不存在时回退读取旧键 `mathPaperMastery[modeId]`。
     * 在 `store/app.js` 的 `normalizeProfile` 中，对无 `::` 前缀的旧 `mathPaperMastery` 键自动无损迁移为 `g1_s1::${key}`。
  2. **区分重做模式**：
     * `MathPaperModule.vue` 新增 `isRetryWrongMode = ref(false)`：`startPaper()` 置为 `false`，`retryWrongOnly()` 置为 `true`。
     * `submitPaper()` 在 `isRetryWrongMode === true` 时**不调用 `recordMathPaperResult()`** 覆盖整卷掌握度，且不重复发放整卷满额食物。

---

### P0-04｜修复每日一练与错题变式练（剧透答案 / 假选项 / 漏入错题本 / UTC 日期）

* **定位与根因**：
  1. `backend/server/lib/content-pipeline.mjs` 的 `genChineseQuestions` 与 `frontend/src/utils/daily.js` 的 `genChineseQuestions` / `variantChinese`：回退听写题生成的题干是 `“${word}” 的正确写法是？`，答案即 `word`，直接泄题。
  2. 两处文件的 `makeOptions()` 在非数字题选项不足 4 个时会拼出 `${ans}·`、`${ans}··` 假选项。
  3. `frontend/src/components/ChineseModule.vue`（`markDictationWord`）将听写错词入错题本时，把 `options` 写死为 `[word, '再写一遍', '已订正']`。
  4. `frontend/src/components/DailyHub.vue`（`answerQuiz`）在 `mode === 'daily'` 答错时没有调用 `addWrongQuestion()`。
  5. `frontend/src/utils/daily.js` 的 `variantMath` 正则 `/(\d+)\s*([+\-×x*÷/])\s*(\d+)/` 遇到混合运算或填括号题会错误截断；`buildReviewQuestions` / `countDueWrong` 默认日期使用 `new Date().toISOString().slice(0, 10)`（UTC 日期，北京时间 00:00~08:00 差一天）。
* **开发改动**：
  1. **消除听写题剧透**：
     * 听写题改为**「看拼音选字/词」**（利用已安装的 `pinyin-pro` 为 `word` 生成带声调拼音 `py`，题干为 `听一听 / 看拼音“${py}”，选出正确的字词`，并携带 `audioText: word` 与 `audioKey: 'dict_' + word`）。
     * `DailyHub.vue` 答题弹窗支持显示 `🔊 听一听` 按钮（当 `currentQ.audioText` 存在时调用 `speak()`）。
  2. **修复 `makeOptions()`**：
     * 严禁拼接 `·` 造假选项；非数字题在干扰池不足时直接返回去重后的实际可用选项（确保 ≥2 项即可）。
  3. **修复 `ChineseModule.vue` 听写错词入库选项**：
     * 从当前单元或同学期 `dictation` 字词库随机抽取 3 个不等于 `word` 的真实汉字/词语作为干扰项，连同 `word` 打乱存入 `options`，并用拼音作为 `prompt`（`听音/看拼音“${py}”选字`）。
  4. **补齐 `DailyHub.vue` 错题收录**：
     * `answerQuiz` 中当 `qz.mode === 'daily' && !ok` 时，调用 `addWrongQuestion({ type: q.type, subject: q.subject, prompt: q.prompt, answer: q.answer, options: q.options })`。
  5. **修复 `daily.js` 的 `variantMath` 与本地日期**：
     * 优先识别括号题（`/(\d+)\s*\+\s*\(\s*\)\s*=\s*(\d+)/`）生成同类填括号变式；对三项混合运算（如 `a × b ± c`）生成同类混合变式；其他复杂文字题直接回退原题打乱选项。
     * 所有默认日期统一改用本地时间工具函数 `localDateStr()`（与 `store/app.js` 保持一致）。

---

### P0-05｜封堵 3 处「0 分 / 归零无限刷奖励」漏洞

* **开发改动**：
  1. **`MathPaperModule.vue`**：
     * 交卷结算必须判断 `correct > 0` 才发放宠物经验；仅当 **非重做模式且 `pct >= 60`** 时掉落 1 颗 `math_fruit`（每日通过互动卷最多掉落 3 颗，记录于 `profile.dailyExtra` 防刷）。
     * 0 分交卷提示 `"还没有答对题目哦，看看解析再试一次！"`，不给星星、不给经验、不掉食物。
  2. **`EnglishVocabBank.vue`**：
     * 奖励星星改为 `const stars = qz.correct > 0 ? qz.correct : 0`（取消 `Math.max(2, qz.correct)`）。
     * 仅当 `qz.correct >= 3` 时掉落 1 颗 `english_candy` 并给宠物经验；`refKey` 改为按天防重键（例如每主题每日最多领 2 次奖励：`eng_vocab_quiz:${activeCat}:${todayStr()}:${attemptNo}` 且限制每日次数上限）。
  3. **`MathInteractive.vue`（`balance` 天平比大小）**：
     * 区分「探索模式（自由调积木）」与「闯关模式」：当用户手动调整了 `balance.left/right` 后将 `balanceDirty = true`，答对仅播放鼓励语音不重复发放 `+3⭐`，点击「换一题」才重置可领奖状态。

---

### P0-06｜修复「拓展古诗」重玩报错与下一关断链

* **定位与根因**：`ChallengeModule.vue` 中 `retryLevel()` 无条件调用 `startLevel(quizLevel.value)`；但拓展古诗（`isExtraPoem: true`）不在当前学期 `curriculum.value.poems` 中，导致重玩必失败。
* **开发改动（`frontend/src/components/ChallengeModule.vue`）**：
  1. `retryLevel()` 修改为：
     ```js
     function retryLevel() {
       if (!quizLevel.value) return
       if (quizLevel.value.isExtraPoem) startExtraPoemLevel(quizLevel.value)
       else startLevel(quizLevel.value)
     }
     ```
  2. `nextLevel` computed 兼容 `quizLevel.value?.isExtraPoem`：从 `extraPoemLevels.value` 查找下一首诗，并在结果页点击「下一关」时同样路由至 `startExtraPoemLevel(nextLevel)`。

---

### P0-07｜修复 PocketBase 云端同步历史污染与单点挂载风险

* **定位与根因（`frontend/src/api/pb.js`）**：
  1. `pushDailyRecords` 循环过去 14 天日期，将**当前时刻**的 `mistakesBySubject[subject]` 写入每一天的云端 `records` 记录。只要今日新增 1 道错题，就会改写过去 14 天全部历史记录，引发最多 42 次无意义写入并污染历史数据。
  2. `pushRewards` 仅在 `i === 0` 时写入完整 `redeemed_history`，其余记录写空数组；一旦家长删除第 1 个奖励项，云端兑换历史同步会出现断层。
* **开发改动（`frontend/src/api/pb.js`）**：
  1. `pushDailyRecords` 仅对 `date === today`（本地日期）的记录写入当日新增/活跃错题（`q.createdAt === date || q.lastWrongAt === date`）；历史日期（`date < today`）如果 `existing` 已存在，保持 `existing.mistakes` 不变，仅比对 `correct_count` / `wrong_count`。
  2. `pushRewards` 将 `redeemHistory` 按 `item.name === record.title` 拆分到各自对应的奖励记录上，不再全部堆在 `shopItems[0]`。

---

### P0-08｜修复 4 个数学参数化 SVG / 钟表组件渲染缺陷

* **开发改动**：
  1. **`BraceEquationSVG.vue`**：
     * 当存在 `leftLabel` 时，将 `braceY` 计算改为 `18 + boxH.value + (props.leftLabel ? 24 : 6)`，彻底避免标签压线。
     * 左框 `rect` 的 `x` 改为 `14`，`leftPoints` 起始 `offsetX` 改为 `18`，`leftBoxW = leftCols * cell + 8`，保证左右对称留白。
  2. **`MatchPairsBoard.vue`**：
     * 新增一层 `<div class="relative">` 仅包裹双列卡片网格与 `<svg class="absolute inset-0">`，将底部提示语 `先点左边，再点右边连线...` 移出该 `relative` 容器，确保连线端点精准居中对齐每张卡片。
  3. **`IsometricCubesSVG.vue`**：
     * 根据实际遍历得到的 `cubes` 顶点坐标动态计算 `minX / maxX / minY / maxY`，加 `padding = 16` 动态生成 `viewBox="${minX} ${minY} ${w} ${h}"`；底部投影改为按底面 `z === 0` 实际存在的格子动态绘制，确保 `3×3×3` 高堆叠永不裁切。
  4. **统一全站钟表规范（`MathModule.vue` & `ClockSVG.vue`）**：
     * 删除 `MathModule.vue` 中重复手写的 `<svg>` 钟表，直接复用 `math-paper/ClockSVG.vue`。
     * 全站统一指针视觉规范：**短而粗的深灰/红色时针 + 细而长的蓝色分针**，图例与 `ClockSVG.vue` 颜色完全一致。
     * 修复 `MathModule.vue` 中 `clockFreeText` 重复前缀问题，页面仅展示一次 `"现在是：3点整 (03:00)"`。

---

### P0-09｜解除新建高年级学段卡点 & 消除硬编码 3 学期

* **开发改动**：
  1. **`backend/server/lib/validate.mjs` + `backend/server/index.mjs`**：
     * 支持 `PUT /manage-api/admin/terms/:id` 在新建学段初期允许某一科暂为空数组（若数组非空则严格校验每项合法），避免新建学段后无法先保存语文再编辑英语。
  2. **`backend/server/lib/content-pipeline.mjs`（`buildWeeklyPack`）**：
     * 将 `TERM_LABELS[termId] || termId` 改为 `termMeta(termId, getTerms()[termId]).label`，确保 `g2_s2` ~ `g6_s2` 正确显示 `"二年级·下册"` 等中文标签。
  3. **`frontend/admin/src/components/AudioPanel.vue` & `frontend/admin/src/utils.js`**：
     * 将写死的 `TERM_SHORT` / `TERM_EMOJI` 映射改为基于学段正则 `^g(\d+)_s(\d+)$` 的动态计算函数，任意高年级学段均可正常显示简称与图标。

---

### P0-10｜加固护眼硬锁屏 & 清理顶部易误触按钮

* **开发改动**：
  1. **`frontend/src/components/EyeLockModal.vue`**：
     * 移除无验证直接 `skipRemind()` 的跳过按钮；若需“家长紧急跳过”，必须完成另一道两位数加减/乘法题验证，防止孩子一键绕过。
  2. **`frontend/src/components/AppHeader.vue`**：
     * 移除顶部状态栏常驻的 `🔒 测试护眼硬锁屏` 按钮（将该测试入口移至 `ParentDashboard.vue` 家长后台的护眼设置区），防止孩子做题时误触锁屏。
     * 为 `childMenuOpen` 下拉菜单增加透明全屏遮罩层或 `document` 外部点击监听（卸载时清理），点击菜单外空白处自动关闭。

---

### P0-11｜完善小步龙养成闭环（跨阶修复 + 自选喂食 + 全科食物掉落）

* **开发改动**：
  1. **`frontend/src/utils/petEngine.js`（`applyExpGain`）**：
     * 跨多阶段升级时，使用 `Array.from({ length: toStage }, (_, i) => i + 1)` 合并进 `unlockedStages`，确保不漏掉中间阶段。
  2. **`frontend/src/store/app.js`（`feedPet(foodCode = null)`）**：
     * `feedPet` 支持接收可选参数 `foodCode`（`'math_fruit' | 'chinese_leaf' | 'english_candy'`），优先消耗用户选定的食物；未传参时保持原逻辑。
  3. **`frontend/src/components/pet/PetStatusCard.vue`**：
     * 当背包中拥有 ≥1 种食物时，在经验条下方展示紧凑的 3 枚小食物按钮（`🍎×N`、`🌿×N`、`🍬×N`），孩子可直接点击想喂的食物；背包全空时保留 `🍎 每日喂食` / `今日已喂` 按钮。
  4. **打通全模块食物掉落闭环（`store/app.js`）**：
     * 在 `rewardStars(amount, subject)` 触发某科每日打卡里程碑（每累计答对 5 题，如 `dailyTasks[subject]` 达到 5 / 10 / 15）时，自动调用 `rewardPetFromActivity` 掉落 1 份对应学科食物（数学→`math_fruit`，语文→`chinese_leaf`，英语→`english_candy`）并弹 Toast 提示。

---

## 三、P1 体验闭环、数据一致性与平板减负

### P1-01｜将「小步龙小店」进度纳入 `store.profile` 实现云同步与备份

* **开发改动**：
  1. **`frontend/src/store/app.js`**：
     * 在 `createEmptyProfile` 与 `normalizeProfile` 中新增字段：
       ```js
       shopProgress: { gold: 0, customers: 0, unlocked: [] }
       ```
     * 首次规范化档案时，若 `incoming.shopProgress` 为空，自动尝试从旧 `localStorage` 键 `xiaobu_shop_progress_v1::${childId}`（及默认键 `xiaobu_shop_progress_v1`）迁移一次数据。
  2. **`frontend/src/components/MathModule.vue`**：
     * 读写 `shopGold`、`shopCustomers`、`unlockedNames` 改为直接绑定 `store.profile.shopProgress`，修改后调用 `saveProfile()`，自动接入 PocketBase 同步队列与 JSON 导入导出备份。

---

### P1-02｜教学交互与底层细节清单（7 处小缺陷一并收口）

1. **`MathInteractive.vue`**：乘法积木 `teacherLine` 里的 `"摆出 X 排小鸡 / 一共有多少只小鸡"` 统一修正为 `"摆出 X 排积木 / 一共有多少块积木"`，与画面积木 SVG 保持一致。
2. **`ChineseModule.vue`（离线 Canvas 描红）**：在 `hanziFallback === true` 离线手写模式下，增加「🧹 清除重写」与「✅ 写完打卡 (+2⭐)」按钮（需至少绘制 ≥2 笔才可打卡，防空点），保证离线也能拿奖励。
3. **`ChallengeModule.vue`（听音关自动播报）**：在 `startLevel` / `nextQuestion` 中，当题目为 `chinese_orchard`、`pinyin` 或 `english` 且包含 `audioText` 时，延迟 `250ms` 自动调用 `playQuestionAudio()`，减少一年级孩子每题重复点击小喇叭的操作。
4. **`components/math-paper/RubyText.vue`**：将 `const cache = new Map()` 从 `<script setup>` 移至普通的 `<script>` 顶层模块作用域，避免组件每次重新挂载缓存失效。
5. **`MathPaperModule.vue`（`onKeypadBackspace` / `onKeypadClear`）**：增加 `if (q.interaction.slots[activeSlotIdx.value]?.fixedValue !== undefined) return` 守卫，防止误清空只读符号槽位。
6. **`frontend/src/utils/audio.js`（`playMp3`）**：为 `audio` 绑定一次性 `onerror` 回调触发 `markFail()`（触发后移除监听），修复部分 Android WebView / Safari 下 MP3 404 不 reject `play()` Promise 导致静默无声的问题。
7. **`frontend/src/data/curriculum.js`**：`g1_s2` 描述中的 `7 首古诗` 修正为 `8 首古诗`。

---

### P1-03｜平板导航减负与重复 UI 清理

1. **消除 `study` 学科页导航孤岛（`AppNav.vue` & `DailyHub.vue`）**：
   * 当 `ui.tab === 'study'` 时，在 `AppNav.vue` 中提供明确的高亮状态（或在底部导航增加独立「📚 学科」入口并做好 390px 竖屏适配），确保进入语/数/英练习时导航清晰、随时一键切回。
   * 在 `DailyHub.vue` 的「🎮 动手玩一玩」顶部网格中，把核心新功能 **「📝 数学互动密卷」**（跳 `switchTab('math', 'paper')`）放到第一排显眼位置。
2. **合并 `ChineseModule.vue` 顶部双排重复导航**：
   * 将顶部两排重复切换栏合并为**单排带数字徽章的 5 步学习条**：`1 认·听音选字`、`2 读·古诗跟读`、`3 写·笔顺描红`、`4 拼·声调小车`、`5 练·听写与拓展`，释放平板首屏纵向空间。
3. **移除 `DailyHub.vue` 重复徽章墙**：
   * 折叠区中删除与 `GrowthCenter.vue` 完全重复的 `🏅 徽章墙` 完整网格，改为一行带进度条的摘要卡片，点击调用 `switchTab('growth')` 跳转查看完整徽章与成长纪念册。

---

## 四、P2 后端性能、架构加固与仓库工程卫生

### P2-01｜`content-pipeline.mjs` 缓存优化与历史包清理

* **改动文件**：`backend/server/lib/content-pipeline.mjs`
* **实现要求**：
  1. 在内存中维护 `cachedPublishedHash`，初始化为 `null`；仅在 `approve()`、`reject()`、加载初始化时置空重算，避免 `/manage-api/sync/manifest` 高频轮询时反复 `JSON.stringify` 全量内容包。
  2. 每次 `run()` 持久化前执行 `pruneOldPacks(retentionDays = 60)`：自动清理超过 60 天且非当日/当周的 `draft` 与 `rejected` 记录（已发布历史最多保留最近 90 条），防止 `packs.json` 随年累月膨胀。

---

### P2-02｜PocketBase 多端并发写入保护（轻量化合并）

* **改动文件**：`frontend/src/store/app.js`、`frontend/src/api/pb.js`
* **实现要求**：
  1. 在 `profile` 顶层增加 `stateVersion`（单调递增整数）与 `updatedAt`（ISO 时间戳），每次 `saveProfile()` 自增 `stateVersion`。
  2. 在 `pb.js` 的 `saveChildState` 更新前，如检测到云端 `rec.state.stateVersion > profile.stateVersion`，执行安全并集合并（`challengeProgress` 按每关取最高 `stars`/`best`、`mathPaperMastery` 取最高 `bestPct`、`exploreDone` / `badges` / `rewardEventKeys` 取并集、`stars` 与 `pet.totalExp` 取较大值），防止平板与手机同时登录互相覆盖进度。

---

### P2-03｜提取前后端共享模块，解除跨目录耦合

* **改动文件**：新建 `shared/term-meta.mjs`（含 `parseTermId`、`defaultCapabilitiesForTerm`、`TERM_LABELS`、`sortTermIds`），迁移 `textbookToc.js` 至 `shared/textbookToc.js`。
* **同步更新**：
  * `backend/server/lib/term-format.mjs` 与 `frontend/src/data/curriculum.js` 均从 `shared/` 导入，消除两处重复代码。
  * 更新 `Dockerfile` 的 `COPY` 指令，将 `COPY shared ./shared` 纳入 `build` 与 `runtime` 阶段。

---

### P2-04｜仓库工程卫生清理

1. **清理误提交的大文件与临时产物**：
   * 从 Git 仓库移除根目录的 `codebase.md`（2.8MB）、`frontend-core.md`（828KB）以及任何遗留 `.zip` 压缩包。
   * 在 `.gitignore` 与 `.dockerignore` 中追加：
     ```gitignore
     codebase.md
     frontend-core*.md
     *.zip
     ```
2. **整理仅构建脚本使用的静态大文件**：
   * `frontend/src/data/poemCatalog.js`（312KB）仅被 `scripts/build_g2_data.mjs` 与 `scripts/import_poem_catalog.mjs` 引用，未被任何前端运行时模块引入。将其移至 `scripts/data/poemCatalog.js` 并更新两处脚本 import 路径。

---

### P2-05｜新增数据一致性门禁脚本与全量回归测试

1. **新增 `scripts/check_data.mjs`（并在 `package.json` 注册 `"check:data": "node scripts/check_data.mjs"`）**：
   * 校验 `backend/data/curriculum.json` 所有学段通过 `validateTerm()`。
   * 校验每个 `phonics` 条目满足 `letters.join('').toLowerCase() === word`。
   * 校验 `backend/data/seed.json` 与 `backend/data/curriculum.json`、`frontend/src/data/terms/*.js` 的学段与单元数量一致。
   * 校验 `textbookToc.js` 所有可玩关卡都能在对应学段正常生成非空题目。
2. **补充单元测试（`scripts/test_frontend_logic.mjs` & `scripts/test_backend.mjs`）**：
   * `test_backend.mjs`：
     * 验证 `g2_s1` 完整数据能通过 `PUT /manage-api/admin/terms/g2_s1` 保存（不再报 422）。
     * 验证新增 `g2_s2` 后 `buildWeeklyPack` 副标题显示 `"二年级·下册"` 而非 `"g2_s2"`。
     * 验证 `genDailyQuestions` 生成的所有题目均不含 `"的正确写法是"` 泄题模板与 `·` 假选项。
   * `test_frontend_logic.mjs`：
     * 验证 `toWrongQuestionEntry()` 对 6 种互动卷题型均输出合法 `prompt`、`answer` 与可交互 `options`/`reviewMode`。
     * 验证 `MathPaperModule` 跨学期掌握度键 `${termId}::${modeId}` 不互串，且 0 分不发星、不发经验、不掉食物。
     * 验证 `petEngine.applyExpGain()` 一次性从 Lv.1 升至 Lv.20 时 `unlockedStages` 为 `[1, 2, 3]`（不漏中间阶段 2）。
     * 验证 `daily.js` 听写变式题无答案剧透，且混合运算/填括号错题可正常生成变式。
3. **补充浏览器冒烟测试（`scripts/smoke_test.mjs`）**：
   * 互动卷故意答错 1 题交卷 → 进入成长宝库「错题怪兽」→ 确认该错题可正常作答/自查并消灭，无空白弹窗。
   * 闯关乐园进入「拓展古诗」→ 完成 1 首 → 点「再来一次」确认正常重新开局无报错。
   * 数学「小步龙小店」赚取金币 → 导出 JSON 备份再恢复 → 确认金币与已解锁商品完整保留。
   * 首页 `PetStatusCard` 展示各学科食物余量并可自选喂食。

---

## 五、推荐给下游 Agent 的分步执行指令与验收门禁

建议按以下 3 个批次依次交给客户端 Agent 执行，每批独立验证通过后再进入下一批：

1. **Batch 1（P0 数据与核心 Bug 修复）**：完成 P0-01 ~ P0-07 → 执行 `npm run check:data && npm test && npm run build:all`。
2. **Batch 2（P0 图形/护眼/宠物 + P1 体验闭环）**：完成 P0-08 ~ P0-11、P1-01 ~ P1-03 → 执行 `npm test && npm run build:all && npm run test:smoke`，并在 390px 竖屏与 1024px 平板横屏截图复核无溢出。
3. **Batch 3（P2 性能、同步加固与仓库清理）**：完成 P2-01 ~ P2-05 → 执行全套门禁 `npm run check:data && npm test && npm run build:all && npm run test:smoke`，确认退出码均为 `0` 且 `git status` 无大文件残留。