# 小步成长乐园 V2.9.11 细节打磨 Agent 开发文档

> **基线提交**：`d71c034806afee4e21c2c9db2b48240e9c00a7f9`（已合入 V2.9.10）  
> **定位**：第九轮源码级深度打磨，聚焦语英互动卷交卷 `rewardStars` 参数错位导致打卡/食物掉落/流水异常、每日一练缺少幂等 `refKey` 可同日无限刷星、语文趣味与英语情景问答盲点刷星，以及英语情景对话答错漏记 `'dialog'` 细分技能维度。  
> **实施原则**：零猜测、最小侵入、全部变更附对应单测并走完构建验证。

---

## 一、问题总览与优先级

| 优先级 | 编号 | 问题摘要 | 涉及文件 |
| :--- | :--- | :--- | :--- |
| P0 | T1 | `SubjectPaperRunner` 交卷调用 `rewardStars` 时把文案字符串错传到第 2 参数 `subject`，导致语英互动卷不计今日打卡、不掉宠物食物、流水文案出现“得分 95学习奖励”；同步补强填空判分空白/全角符号容错 | `frontend/src/components/papers/SubjectPaperRunner.vue` |
| P0 | T2 | `DailyHub` 每日一练结算未传幂等 `refKey`，同日可无限重做刷 `+15⭐`；且关闭答题弹窗/切换孩子档案时未停播语音或重置弹窗状态 | `frontend/src/components/DailyHub.vue` |
| P1 | T3 | `ChineseFunModule` 语文趣味问答未统计每题错误次数，盲点完所有选项再选正确答案仍拿满 `+2⭐` | `frontend/src/components/ChineseFunModule.vue` |
| P1 | T4 | `EnglishDialogModule` 拼句与情景问答答错两处漏传 `'dialog'` 细分能力维度（导致学情诊断高估对话正确率），且情景问答同样存在多次盲猜刷满 `+2⭐` | `frontend/src/components/EnglishDialogModule.vue` |

---

## 二、逐项详细改造规范

### T1（P0）：修复 `SubjectPaperRunner` 的 `rewardStars` 参数错位与填空判分容错

#### 现状与根因
1. **`rewardStars` 参数错位（`frontend/src/components/papers/SubjectPaperRunner.vue:415`）**：
   - `ledger.js:58` 的真实签名为 `rewardStars(amount, subject = null, meta = {})`。
   - 但 `SubjectPaperRunner.vue:415` 写成了：
     ```js
     if (saved.rewardStars > 0) rewardStars(saved.rewardStars, `${props.paper.title} 得分 ${earned}`)
     ```
   - 由于第 2 参数不是 `'chinese'` / `'english'`，导致：
     - `p.dailyTasks[subj]` 永不递增（写完一整张语文/英语卷不算今日打卡）；
     - 宠物学科食物掉落（`chinese_leaf` / `english_candy`）无法触发；
     - `addSkillPointInternal` 收到无效的学科标题字符串；
     - 星星流水账单显示 `"xxx 得分 95学习奖励"`。
2. **填空判分严格度过高（`frontend/src/components/papers/SubjectPaperRunner.vue:359-368`）**：
   - 当前仅执行 `.trim().toLowerCase()`，平板/手机输入法常见的全角空格（`\u3000`）、单词间双空格或全角撇号（`’` 代替 `'`，如 `don’t` vs `don't`）会被直接判错。

#### 改造要求
1. 修改 `frontend/src/components/papers/SubjectPaperRunner.vue:415`：
   ```js
   if (saved.rewardStars > 0) {
     rewardStars(saved.rewardStars, subj, {
       reason: `${props.paper.title} 得分 ${earned}`,
       skillTrack: subj === 'english' ? 'english' : 'language',
     })
   }
   ```
2. 抽取规范化辅助函数用于 `gradeOne(q)`（lines 359–368）：
   ```js
   function normalizeFill(text) {
     return String(text || '')
       .replace(/\u3000/g, ' ')
       .replace(/[’‘]/g, "'")
       .replace(/[”“]/g, '"')
       .replace(/\s+/g, ' ')
       .trim()
       .toLowerCase()
   }
   ```
   比较 `normalizeFill(val)` 与 `(q.fillAnswers || []).map(normalizeFill)`。

---

### T2（P0）：`DailyHub` 每日一练补齐幂等 `refKey` 防同日无限刷星，并收口弹窗停音与切孩重置

#### 现状与根因
- `frontend/src/components/DailyHub.vue:619-628`：
  ```js
  if (qz.mode === 'daily') {
    const reward = Math.min(15, correct * 2)
    qz.reward = reward
    if (reward > 0) rewardStars(reward)
    recordDailyPractice(correct, total)
  ```
- `ledger.js:63-64` 已内置 `meta.refKey` 幂等去重机制，但 `DailyHub.vue:622` 未传入 `refKey`。孩子当天可以反复进入“每日一练”（题目按 `todayStr()` 确定性生成，答案完全一致）无限次领取 `+15⭐`。
- 另外，第 507 行 `useDialogA11y(..., () => { quiz.value = null })` 关闭弹窗时未调用 `stopSpeaking()`，且切换 `store.profile?.childId` 时若弹窗处于开启状态也不会自动关闭。

#### 改造要求
1. 修改 `frontend/src/components/DailyHub.vue:619-628`：
   ```js
   if (qz.mode === 'daily') {
     const reward = Math.min(15, correct * 2)
     let granted = false
     if (reward > 0) {
       granted = rewardStars(reward, null, {
         refKey: `daily_practice:${todayStr()}`,
         reason: '每日一练完成奖励',
       })
     }
     qz.reward = granted ? reward : 0
     qz.alreadyClaimed = reward > 0 && !granted
     recordDailyPractice(correct, total)
   ```
   在结果页模板中，当 `quiz.alreadyClaimed` 为 `true` 时给出友好提示（如 `"今日奖励已领取，再练一遍巩固记忆！"`），保留复刷练习能力但不重复发星。
2. `closeQuiz()` 封装 `stopSpeaking(); quiz.value = null`，并在 `useDialogA11y` 回调及 `watch(() => store.profile?.childId, () => closeQuiz())` 中统一调用。

---

### T3（P1）：`ChineseFunModule` 补齐每题错误计数与分级给星

#### 现状与根因
- `frontend/src/components/ChineseFunModule.vue:245-267`：`pickOption(opt)` 答错后允许继续点选其他选项，直到选出正确答案时依然无条件执行 `rewardStars(2, 'chinese', ...)` 拿满 2 颗星，与 `MathBrainModule`（V2.9.10）和 `WordListenGame` 的防盲点口径不一致。

#### 改造要求
1. 新增 `const wrongAttempts = ref(0)` 与 `const rewardHint = ref('')`，在 `nextQuestion()` 中复位为 `0` / `''`。
2. `pickOption(opt)`：
   - 答错分支递增 `wrongAttempts.value += 1`。
   - 答对分支按错次分级奖励：
     - `wrongAttempts.value === 0`：`rewardStars(2, 'chinese', { reason: \`语文趣味：\${q.value.tag}\`, skillTrack: 'language' })`，`rewardHint.value = '+2⭐'`；
     - `wrongAttempts.value === 1`：`rewardStars(1, 'chinese', { reason: \`语文趣味订正：\${q.value.tag}\`, skillTrack: 'language' })`，`rewardHint.value = '订正成功 +1⭐'`；
     - `wrongAttempts.value >= 2`：不发星，`rewardHint.value = '已订正（错超过1次不给星，已入错题本）'`。
3. 在答对反馈区展示 `rewardHint`。

---

### T4（P1）：`EnglishDialogModule` 补齐答错 `'dialog'` 维度统计与情景问答分级给星

#### 现状与根因
1. **答错漏传细分技能维度（`frontend/src/components/EnglishDialogModule.vue:493, 591`）**：
   - 第 486 行与第 584 行答对均调用 `recordStat('english', true, 'dialog')`；
   - 但第 493 行（连词成句答错）与第 591 行（情景问答答错）写成了 `recordStat('english', false)`，漏传 `'dialog'`，导致 `dialog` 维度只有正确数没有错误数，学情诊断失真。
2. **情景问答盲点刷星（`frontend/src/components/EnglishDialogModule.vue:576-595`）**：
   - `answerPairQuiz(opt)` 答错不锁定也不记错次，点完所有选项最后选对仍拿满 `+2⭐`。

#### 改造要求
1. `EnglishDialogModule.vue:493` 与 `591` 均改为 `recordStat('english', false, 'dialog')`。
2. 在情景问答中新增 `const pairWrongAttempts = ref(0)`（在 `nextPairQuiz()` 中归零）：
   - 答错时 `pairWrongAttempts.value += 1`；
   - 答对时按错次分级：`0` 错给 `+2⭐`、`1` 错给 `+1⭐`、`>= 2` 错给 `0⭐`，并相应更新 `pairFeedback.text`（如 `'✅ 选对啦！（错超过1次不给星），即将进入下一题'`）。

---

## 三、QA 验收与自检清单

1. **命令校验**
   - `npm test` 全部通过（含新增的每日一练 `refKey` 幂等单测及填空归一化单测）。
   - `npm run build:verify`（含 `npm run qa`、`npm run build`、`npm run build:admin`）零报错。
2. **功能回归用例**
   - **T1 语英互动卷**：完成一套语文或英语互动卷交卷，核对：① 今日语文/英语打卡数 `+1`；② 星星流水文案为 `<试卷名> 得分 <分>`（无多余“学习奖励”后缀）；③ 英语填空题输入全角撇号 `don’t` 或前后多余空格可正常判对。
   - **T2 每日一练幂等**：同一天连续完成 2 次每日一练，第 1 次正常发星，第 2 次不重复加星并展示“今日奖励已领取”提示；答题中按 Esc 或切换孩子，语音立即停止且弹窗关闭。
   - **T3 & T4**：语文趣味与英语情景问答测试 `0错 / 1错 / 2+错` 分级发星；英语连词成句与情景问答故意答错后，检查 `profile.skillStats` 中 `dialog` 错误计数正确增加。

---

## 四、执行回填（2026-12-27）

- **代码提交**：`5fc7783`（`fix(v2.9.11): 修复语英互动卷奖励参数、每日一练幂等刷星与趣味模块分级给星`），已推送 `origin/main`（6 个文件，`+215 / -17`）。
- **线上部署**：`npm run publish`（两段式发布）成功；镜像 `xiaobu-backend:2.0` `sha256:1612ba4f2a55225034cd5b711bc06016140e4ba2df91e2ef251f6832479d9a25`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-DQD-TUEu.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** `SubjectPaperRunner` 的 `rewardStars` 传参修正 + 新增 `fillNormalize.js` 统一全角空格/撇号/引号/空白归一化 | 已完成 | `5fc7783` | `node --test --test-name-pattern="V2\.9\.11" scripts/test_frontend_logic.mjs` 通过（含归一化与奖励流水/打卡计数断言）；`npm test` 71/71 通过；`npm run build:verify` 通过 |
| **T2** `DailyHub` 每日一练 `daily_practice:${todayStr()}` 幂等 `refKey`、已领取提示、`closeQuiz` 停音与切换孩子关闭弹窗 | 已完成 | `5fc7783` | 新增 V2.9.11 T2 单测验证同日二次发星返回 `false`、次日可正常发星，并校验组件接线；`npm test` 与 `npm run build:verify` 通过 |
| **T3** `ChineseFunModule` 每题 `wrongAttempts` 与 `0/1/2+` 错分级奖励及 `rewardHint` 展示 | 已完成 | `5fc7783` | 新增 V2.9.11 T3 源码契约单测；`npm test` 71/71 与 `npm run build:verify` 通过 |
| **T4** `EnglishDialogModule` 答错补 `'dialog'` 维度 + 情景问答 `pairWrongAttempts` 分级给星 | 已完成 | `5fc7783` | 新增 V2.9.11 T4 单测校验两处答错均带 `dialog` 且无漏传；`npm test` 71/71 与 `npm run build:verify` 通过（`npm run qa` 10/10 + 双构建） |

- **附带修复**：`5fc7783` 中将既有 V2.4 多端合并单测的“当前时间”固定到样本同日，避免宠物心情按真实日期衰减导致该测试随运行日期漂移失败；断言未放宽（仍严格校验 `mood === 90`）。
- **未验证项**：§三 第 2 条浏览器人工回归（真实交卷/重做每日一练 UI 观察、Esc/切孩停音弹窗、语文趣味与英语情景问答三档给星界面及 `skillStats.dialog` 实际落库）未执行，仅完成单测与构建验证。
