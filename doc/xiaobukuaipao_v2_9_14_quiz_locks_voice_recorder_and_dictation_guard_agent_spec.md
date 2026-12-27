# 小步成长乐园（xiaobukuaipao）V2.9.14 细节打磨 Agent 开发文档

- **基线快照**：`commit 6f0fabc14914eb1dd3beeedad994ab4243b91b0d`
- **适用范围**：
  - `frontend/src/components/chinese/ChinesePinyinQuiz.vue`
  - `frontend/src/components/english/WordListenGame.vue`
  - `frontend/src/components/math/MathClockLab.vue`
  - `frontend/src/components/math/MathMarketGame.vue`
  - `frontend/src/components/PhonicsLab.vue`
  - `frontend/src/composables/useVoiceRecorder.js`
  - `frontend/src/components/chinese/ChineseDictation.vue`
  - `scripts/test_frontend_logic.mjs`
- **验证命令**：
  - `npm test`
  - `npm run build:verify`

---

## 任务清单与回填状态表

| 编号 | 优先级 | 目标模块 | 核心问题 | 状态 | Commit | 验证结果 |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | P0 | 5 个答题练习组件 | 答对后 850–1100ms 自动切题窗口未加防连点锁，连点按钮可反复刷星、刷金币与刷学习统计 | 已完成 | `f05383b` | 新增 V2.9.14 T1 单测通过（5 个组件答对分支立即加锁、切题/切模式重置、防重复入口断言）；`npm test` 80/80；`npm run build:verify` 通过（QA 10/10 + 双构建） |
| T2 | P0 | `useVoiceRecorder.js` | 离开页面/卸载时 `MediaRecorder.onstop` 触发幽灵提示并泄漏孤儿 Blob URL；`getUserMedia` 授权期间离开存在麦克风流竞态泄漏 | 已完成 | `f05383b` | 新增 V2.9.14 T2 单测通过（`stop()` 先解绑 `ondataavailable/onstop` 再 `rec.stop()` 并 `sessionSeq++`、`starting`/`mySeq` 竞态拦截与 `finally` 复位）；`npm test` 80/80；`npm run build:verify` 通过 |
| T3 | P1 | `ChineseDictation.vue` | 听写完成 `rewardStars` 缺 `refKey` 可跳到最后一词反复刷星；自动播报中手动切词未重置间隔定时器导致播报被打断 | 已完成 | `f05383b` | 新增 V2.9.14 T3 单测通过（`cn_dictation:` 五段 `refKey` 幂等行为：同组当日二刷不发星、换页/换模式可发；`stepDictationWord` 播放中重设 `scheduleNextDictation()`）；`npm test` 80/80；`npm run build:verify` 通过 |

---

## T1（P0）：5 个答题练习组件答对过渡期防连点刷星与刷统计修复

### 现状与根因

以下 5 个交互练习在答对后都会启动 850ms–1100ms 的自动切题 `setTimeout`，但在过渡期内未锁定答题回调，连续快速点击正确选项/确认按钮会多次进入答对分支：

1. **`frontend/src/components/chinese/ChinesePinyinQuiz.vue:157-175`**
   - `pinyinLocked.value` 仅在答错分支（177 行）置为 `true`，答对分支（160–174 行）未锁定，850ms 内连点会重复触发 `recordStat('chinese', true)` 与 `rewardStars(2, 'chinese')`。
2. **`frontend/src/components/english/WordListenGame.vue:102-116`**
   - `engLocked.value` 仅在答错分支（119 行）置为 `true`，答对分支（105–115 行）未锁定，850ms 内连点会重复触发 `recordStat('english', true)`、`recordVocabReview(q.word, true)`、`engPracticed++`、`engStreak++` 与 `rewardStars(2, 'english')`。
3. **`frontend/src/components/math/MathClockLab.vue:95-125`**
   - 完全没有锁定状态，850ms 过渡期内连点正确选项会重复触发 `recordStat('math', true)` 与 `rewardStars(2, 'math')`。
4. **`frontend/src/components/math/MathMarketGame.vue:363-386`**
   - 完全没有锁定状态，1100ms 过渡期内连点“结账/找零”按钮会重复累加 `shopGold`、`shopCustomers`、`recordStat('math', true)` 与 `rewardStars(2, 'math')`。
5. **`frontend/src/components/PhonicsLab.vue:386-420`**
   - 完全没有锁定状态，1050ms 过渡期内连点“检查答案”会重复累加 `wins`、`recordStat('english', true, 'phonics')` 与 `rewardStars(2, 'english')`。

### 改动方案

1. **`ChinesePinyinQuiz.vue:160-174`**
   - 在 `if (opt === cur.answer)` 开头立即加 `pinyinLocked.value = true`（`nextPinyinQuestion()` 第 122 行已重置为 `false`）。
2. **`WordListenGame.vue:105-115`**
   - 在 `if (opt.word === q.word)` 开头立即加 `engLocked.value = true`（`nextEnglishQuestion()` 第 91 行已重置为 `false`）。
3. **`MathClockLab.vue:95-125`**
   - 新增 `const clockLocked = ref(false)`。
   - `generateClockQuiz()` 开头执行 `clearTimeout(clockNextTimer)` 与 `clockLocked.value = false`。
   - `answerClock(opt)` 开头加 `if (clockLocked.value) return`；答对分支开头置 `clockLocked.value = true`。
4. **`MathMarketGame.vue:297-395`**
   - 新增 `const marketLocked = ref(false)`。
   - `nextMarketItem()` 开头执行 `clearTimeout(marketNextTimer)` 与 `marketLocked.value = false`。
   - `payMarket()` 开头加 `if (marketLocked.value) return`；答对分支开头置 `marketLocked.value = true`。
5. **`PhonicsLab.vue:386-420`**
   - 从 `useManagedTimers()` 解构 `const { setTimeoutSafe, clearAll: clearManagedTimers } = useManagedTimers()`，新增 `const quizLocked = ref(false)`。
   - `switchMode(next)` 与 `nextQuiz()` 开头执行 `clearManagedTimers()` 与 `quizLocked.value = false`。
   - `checkQuiz()` 开头改为 `if (!target.value || quizLocked.value) return`；答对分支开头置 `quizLocked.value = true`。

### 验收标准

- 以上 5 个组件答对后，在自动切到下一题之前的过渡期内再次点击选项或提交按钮均被忽略，每道题严格只计 1 次统计与 1 次星星/金币奖励。
- 自动切到下一题或切换模式后，锁状态正确重置，可正常继续作答。

---

## T2（P0）：`useVoiceRecorder.js` 幽灵回调、Blob URL 泄漏与 `getUserMedia` 竞态修复

### 现状与根因

1. **离开页面或卸载时 `onstop` 产生幽灵 Toast 与孤儿 Blob URL（`frontend/src/composables/useVoiceRecorder.js:53-62, 86-101`）**
   - `stop()` 被 `onDeactivated()` 与 `onBeforeUnmount()` 调用，但第 88–90 行直接 `rec.stop()` 而未先解绑 `rec.ondataavailable` / `rec.onstop`。
   - `MediaRecorder.stop()` 会异步触发 `rec.onstop`：在组件卸载并执行 `URL.revokeObjectURL(state.url)` 之后，`onstop` 仍会创建新的 `URL.createObjectURL(blob)`（永久泄漏），并弹出“录音完成，点击回放听听吧”的幽灵提示。
2. **`getUserMedia` 异步授权竞态（`frontend/src/composables/useVoiceRecorder.js:35-69`）**
   - 等待 `await navigator.mediaDevices.getUserMedia({ audio: true })` 期间，如果用户再次点击录音按钮或切走页面触发 `stop()` / 卸载，权限回调返回后仍会创建 `MediaRecorder` 并 `start()`，导致麦克风持续占用且无处停止。

### 改动方案

在 `frontend/src/composables/useVoiceRecorder.js` 中：

1. 增加 `let sessionSeq = 0` 与 `let starting = false`：
   - `toggle()` 中若 `starting` 为 `true` 直接返回；调用 `getUserMedia` 前 `starting = true; const mySeq = ++sessionSeq`。
   - `getUserMedia` 解析后在 `try` 内立即校验 `if (mySeq !== sessionSeq)`：若已失效则立即 `nextStream.getTracks().forEach((t) => t.stop())` 并 `return`；`finally` 中重置 `starting = false`。
2. 在 `stop()` 中增加废弃清理逻辑：
   - 递增 `sessionSeq++` 使任何在途 `getUserMedia` 失效。
   - 停止 `rec` 之前先置空 `rec.ondataavailable = null`、`rec.onstop = null`，清空 `chunks = []`，置 `state.recording = false`，再 `try { if (rec && rec.state === 'recording') rec.stop() } catch {}`，置 `rec = null` 并调用 `releaseStream()`。
   - 主动点击 `toggle()` 结束录音时保持正常触发 `rec.onstop` 以生成试听音频与提示。

### 验收标准

- 正常录音后点停止：正常生成试听音频并弹出完成提示，再次录制时旧 Blob URL 被正确 `revokeObjectURL`。
- 录音过程中或权限弹窗等待期间切走 Tab / 卸载组件：麦克风流立即释放，不弹出幽灵提示，不泄漏 Blob URL。

---

## T3（P1）：`ChineseDictation.vue` 听写防刷星幂等保护与手动切词重置定时器

### 现状与根因

1. **听写完成奖励缺少 `refKey`（`frontend/src/components/chinese/ChineseDictation.vue:266-283`）**
   - 第 276 行直接调用 `rewardStars(2, 'chinese')`，无幂等键。用户可点“下一个”直接跳到本组最后一词，点“开始报听写”仅等 1 个间隔（数秒）即触发完成并反复领取 `+2⭐`。
2. **播报中手动切词未重置定时器（`frontend/src/components/chinese/ChineseDictation.vue:298-303`）**
   - `stepDictationWord(d)` 在 `dictationPlaying.value === true` 时只更新索引并朗读新词，但未重新调用 `scheduleNextDictation()`，导致上一词残留的定时器在极短时间后触发并突然跳词。

### 改动方案

1. 在 `frontend/src/components/chinese/ChineseDictation.vue:156` 补充导入 `activeTerm`、`todayStr`（均已由 `../../store/app.js` 导出）。
2. 在 `scheduleNextDictation()`（271–278 行）听写完成分支将 `rewardStars(2, 'chinese')` 改为：
   ```js
   const scopeKey = dictationWrongOnly.value ? 'wrong' : selectedUnitId.value
   const refKey = `cn_dictation:${activeTerm.value}:${scopeKey}:${dictationMode.value}:${dictationPageIdx.value}:${todayStr()}`
   const granted = rewardStars(2, 'chinese', {
     refKey,
     reason: `听写完成：${dictationBadge.value}`,
     skillTrack: 'language',
   })
   showToast(granted ? '听写完成！奖励 +2⭐' : '听写完成！（本组今日奖励已领过）')
   ```
3. 在 `stepDictationWord(d)`（298–303 行）末尾补充：
   ```js
   if (dictationPlaying.value) scheduleNextDictation()
   ```

### 验收标准

- 同一学期、同一单元/错词本、同一模式与页码当日首次听写完成获得 `+2⭐`；当日再次完成同一组显示“本组今日奖励已领过”且不重复发星；切换其他单元/分页/模式可正常领取。
- 自动播报过程中点击“上一个 / 下一个”，新词获得完整间隔时间，不会被旧定时器提前打断。

---

## 单元测试补充与最终验收

在 `scripts/test_frontend_logic.mjs` 中补充源码契约/回归断言：

1. 校验 `ChinesePinyinQuiz.vue`、`WordListenGame.vue`、`MathClockLab.vue`、`MathMarketGame.vue`、`PhonicsLab.vue` 均在答对分支立即置位锁定状态并在切题时重置。
2. 校验 `useVoiceRecorder.js` 的 `stop()` 先解绑 `onstop` / `ondataavailable` 并校验 `sessionSeq` 防止 `getUserMedia` 竞态泄漏。
3. 校验 `ChineseDictation.vue` 的 `rewardStars` 携带 `cn_dictation:` `refKey` 且 `stepDictationWord` 在播放中重设 `scheduleNextDictation()`。

全部完成后执行并确认全部通过：

```bash
npm test
npm run build:verify
```

---

## 执行回填（2026-12-27）

- **代码提交**：`f05383b`（`fix(v2.9.14): 练习组件答对过渡期加锁、录音竞态与孤儿回调修复及听写防刷星`），已推送 `origin/main`（8 个文件，`+173 / -9`）。
- **线上部署**：`npm run publish`（两段式发布）成功；镜像 `xiaobu-backend:2.0` `sha256:0954bdf82d097da2de1ee67137e278163e175dd9793a144f5935feb0561ad5da`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-CVzZtPQl.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** 5 个练习组件答对分支立即加锁并在切题/切模式重置（`pinyinLocked` / `engLocked` / `clockLocked` / `marketLocked` / `quizLocked`） | 已完成 | `f05383b` | 新增 V2.9.14 T1 单测通过：`ChinesePinyinQuiz`、`WordListenGame` 答对首行置锁且 `nextXQuestion` 复位；`MathClockLab`、`MathMarketGame` 新增锁状态、入口守卫、生成/切题 `clearTimeout` + 复位；`PhonicsLab` 解构 `clearAll: clearManagedTimers`、`switchMode`/`nextQuiz` 清定时器并复位、`checkQuiz` 守卫；`npm test` 80/80；`npm run build:verify` 通过（QA 10/10 + 双构建） |
| **T2** `useVoiceRecorder.js` 的 `stop()` 解绑孤儿回调、清空分片并释放流；`sessionSeq` + `starting` 拦截 `getUserMedia` 竞态 | 已完成 | `f05383b` | 新增 V2.9.14 T2 单测通过：源码契约校验 `starting` 守卫、`mySeq = ++sessionSeq`、`mySeq !== sessionSeq` 时停止 `nextStream` tracks、`finally` 复位、`stop()` 递增 `sessionSeq` 且 `onstop/ondataavailable` 解绑先于 `rec.stop()`、主动停止路径保留 `onstop`；`npm test` 80/80；`npm run build:verify` 通过 |
| **T3** `ChineseDictation.vue` 听写完成奖励 `cn_dictation:` 幂等 `refKey` 与播放中切词重置定时器 | 已完成 | `f05383b` | 新增 V2.9.14 T3 单测通过：`refKey` 五段格式（学期:范围:模式:页码:日期）、`granted` 分支 Toast 文案、裸发星消除断言、`stepDictationWord` 播放中 `scheduleNextDictation()`；行为测试同组当日二刷不发星、换页/换模式可发；`npm test` 80/80；`npm run build:verify` 通过 |

- **未验证项**：浏览器人工回归（5 个练习组件过渡期连点界面表现、录音中/权限弹窗中切换 Tab 与卸载后的实际麦克风释放与提示、听写自动播报中手动切词节奏与重复完成 Toast）未在本机浏览器执行，仅完成单测、构建与线上资源/健康检查验证。
