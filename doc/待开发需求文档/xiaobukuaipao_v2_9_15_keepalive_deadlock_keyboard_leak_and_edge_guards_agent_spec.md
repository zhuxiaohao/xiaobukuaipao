# 小步成长乐园 V2.9.15 深度细节打磨与交互防呆修复 Agent 开发规范

- **审计基线提交**：`9bf8097f1a31da5f1f81175a89eb725d77144318`（已包含 V2.9.14）
- **文档定位**：面向本地 AI Coding Agent（如 Antigravity IDE）的增量精修规范，聚焦 V2.9.14 之后仍潜伏在 `<KeepAlive>` 生命周期、全局键盘监听、异步竞态、多娃状态同步、试卷/口算重入与持久化链路中的 **10 项高隐蔽性细节缺陷**。
- **执行原则**：按 Wave 1 → Wave 2 → Wave 3 顺序落地，每完成一个 Wave 立即执行 `npm run build` 与对应回归检查。

---

## 一、问题总览与优先级矩阵

| 编号 | 级别 | 影响范围 | 核心缺陷摘要 |
| :--- | :---: | :--- | :--- |
| **F-01** | **P0** | `WordListenGame.vue`、`WordSpellGame.vue` | `<KeepAlive>` 切走英语 Tab 后未解绑 `window` `keydown` 监听，后台静默抢占数学/语文按键并误判错题与扣减 SRS 熟练度 |
| **F-02** | **P0** | 10 个 `<KeepAlive>` 互动学习组件 | `onDeactivated` 仅 `clearTimeout` 清除了自动切题/解锁定时器，未重置 `*Locked` 状态或推进下一题，切回 Tab 后页面**永久卡死** |
| **F-03** | **P0** | `MathCalcPractice.vue` | `keySubmit()` 缺少提交锁定守卫，答对后 700ms 过渡窗口内连按 Enter 或连点提交可重复刷 `rewardStars(2)` 与 `recordStat` |
| **F-04** | **P0** | `MathPaperRunner.vue`、`SubjectPaperRunner.vue` | `doSubmitPaper()` 缺少阶段重入守卫、`SubjectPaperRunner` 发星缺少 `refKey`、`importAllWrong()` 缺少幂等守卫 |
| **F-05** | **P0** | `VaultModule.vue`、`store/ledger.js` | 同一错题二次录制讲题音频时 `rewardStars` 因 `refKey` 命中提前 `return false` 跳过 `saveProfile()`，导致新录音元数据刷新后丢失 |
| **F-06** | **P1** | `MathPaperRunner.vue` | 实体键盘监听正则遗漏 `:`、`+`、`>`、`<`、`=`，且小数模式下误放行 `/`；输入满 8 位时直接覆盖清空整串答案 |
| **F-07** | **P1** | `ChineseHanziWriter.vue` | 快速切字时旧字 `onLoadCharDataSuccess` / `onLoadCharDataError` 异步回调未校验 `targetChar`，会把新字打入离线降级模式 |
| **F-08** | **P1** | `FocusModule.vue` | 切换孩子档案时未同步新孩子的 `focusMinutes`；`finishReview()` / `skipReview()` 未在入口拦截 `reviewOpen` 防止双击重复写入专注记录 |
| **F-09** | **P1** | `ExploreReaderSheet.vue`、`useExploreChallenge.js` | 选择题答对后未锁定 `challengeOk`，重复点击正确答案会反复触发 `completeExploreItem` 刷爆每日探索任务计数 |
| **F-10** | **P1** | `WordSpellGame.vue`、`MathMarketGame.vue` | 拼词提示在目标字母已被错放到前槽位时静默失效无提示；小店结账锁定期间仍允许增删钱币导致界面错乱 |

---

## 二、逐项根因分析与代码级修复方案

### F-01（P0）：英语听音/拼词在 `<KeepAlive>` 失活后泄漏全局键盘监听

#### 问题定位
- `frontend/src/components/english/WordListenGame.vue:143-153`
- `frontend/src/components/english/WordSpellGame.vue:215-232`
- 对照参考：`frontend/src/composables/useMathKeyboard.js:25-40`

#### 根因分析
全站 `useMathKeyboard` 已在 `onDeactivated` 中解绑 `window` `keydown` 并在 `onActivated` 中重新绑定；但 `WordListenGame` 与 `WordSpellGame` 手动在 `onMounted` 调用 `window.addEventListener('keydown', onKeydown)`，仅在 `onBeforeUnmount` 解绑。当孩子从英语切到数学、语文或闯关 Tab 时，英语模块处于 `<KeepAlive>` 缓存态，其内部 `props.active` 仍为 `true`，导致按下 `1~4`、`Space`、`Backspace` 或字母键时，后台英语组件同步触发答题、播报音频并向错题本写入幽灵错题。

#### 修复方案
两处统一改为复用 `useMathKeyboard`（或在 `onActivated` / `onDeactivated` 中对称绑定与解绑，推荐直接复用 `useMathKeyboard` 以统一守卫）：

```js
// frontend/src/components/english/WordListenGame.vue
import { useMathKeyboard } from '../../composables/useMathKeyboard.js'

useMathKeyboard((e) => {
  if (!props.active || props.activeTab !== 'listen') return
  if (e.code === 'Space') { e.preventDefault(); playEnglishAudio(); return }
  const num = Number(e.key)
  if (num >= 1 && num <= 4 && engOptions.value[num - 1]) {
    e.preventDefault()
    answerEnglish(engOptions.value[num - 1])
  }
})
```

```js
// frontend/src/components/english/WordSpellGame.vue
import { useMathKeyboard } from '../../composables/useMathKeyboard.js'

useMathKeyboard((e) => {
  if (!props.active || spellLocked.value) return
  if (e.key === 'Backspace') {
    for (let i = spellSlots.value.length - 1; i >= 0; i--) {
      if (spellSlots.value[i] && !spellSlots.value[i].fixed) {
        e.preventDefault()
        removeSpellSlot(i)
        break
      }
    }
    return
  }
  if (/^[a-zA-Z]$/.test(e.key)) {
    const tile = spellTiles.value.find((t) => !t.used && t.ch === e.key.toLowerCase())
    if (tile) {
      e.preventDefault()
      pickSpellTile(tile)
    }
  }
})
```

同时移除两文件中手动的 `window.addEventListener('keydown', ...)` 与 `window.removeEventListener('keydown', ...)`。

---

### F-02（P0）：10 个 `<KeepAlive>` 互动模块在 `onDeactivated` 清定时器后永久锁死

#### 问题定位（全量核验清单）

| 组件文件 | 失活清理行号 | 锁死残留状态 | 触发复现路径 |
| :--- | :---: | :--- | :--- |
| `frontend/src/components/ChallengeModule.vue` | `L308` | `answered.value === true` 且未切下一题 | 闯关答对后 0.8s 内切 Tab，切回后卡死在当前题 |
| `frontend/src/components/math/MathClockLab.vue` | `L140-143` | `clockLocked.value === true` | 钟表答对后 850ms 内切 Tab，切回后所有选项无响应 |
| `frontend/src/components/math/MathMarketGame.vue` | `L402-405` | `marketLocked.value === true` | 小店结账后 1.1s 内切 Tab，切回后无法再结账 |
| `frontend/src/components/chinese/ChinesePinyinQuiz.vue` | `L201-205` | `pinyinLocked.value === true` | 识字答对 850ms 或答错锁定 1.5s 内切 Tab，切回永久锁死 |
| `frontend/src/components/PinyinLab.vue` | `L447` | `drillPicked.value !== ''` | 易混音答题后 1.1s 内切 Tab，切回无法进入下一题 |
| `frontend/src/components/english/WordListenGame.vue` | `L150-152` | `engLocked.value === true` | 听音答对 850ms 或答错锁定 1.5s 内切 Tab，切回永久锁死 |
| `frontend/src/components/english/WordMatchGame.vue` | `L192, L194` | `matchSolved.length >= matchLeft.length` | 连连看最后一词配对后 1.5s 内切 Tab，切回停在空盘面 |
| `frontend/src/components/english/WordSpellGame.vue` | `L229-231` | `spellLocked.value === true` | 拼词答对后 1.2s 内切 Tab，切回永久无法点字母 |
| `frontend/src/components/PhonicsQuiz.vue` | `L353-360` | `comboLocked.value === true` / `pendingRhymeCards.length === 0` | 拼读组合或押韵分类通关 1.4s 内切 Tab，切回永久卡死 |
| `frontend/src/components/EnglishDialogModule.vue` | `L632-639` | `scrambleLocked` / `pairLocked` 为 `true` | 连词成句或问答答对后 1.3s 内切 Tab，切回永久卡死 |

#### 统一修复策略
1. 每个模块区分 **“答对待切下一题”** 与 **“答错防误触短锁”** 两种待执行定时器（例如增加 `let pendingNext = false` 标志，或直接检查锁定态）。
2. 在 `onDeactivated` 清除定时器后，于 `onActivated` 中执行无痛恢复：
   - 若处于“答对等待切题”状态：直接调用对应的 `nextQuestion()` / `initRound()` / `advanceQuestion()`（**不要**自动播放刺耳语音，保持静默刷新到下一题）。
   - 若处于“答错 1.5s 冷却锁”状态：直接重置 `*Locked.value = false`，允许孩子切回后立即继续作答。
   - 对 `WordMatchGame.vue:194` 的 `resumeIfNeeded()`：补充 `if (matchLeft.value.length && matchSolved.value.length >= matchLeft.value.length) initMatchRound()`。
   - 对 `ChallengeModule.vue:308`：记录 `pendingAdvance`，在 `onActivated` 若 `phase.value === 'quiz' && answered.value && !needsFix.value`，立即推进下一题或调用 `finishQuiz()`。

---

### F-03（P0）：数学口算练习 `MathCalcPractice.vue` 缺少提交锁导致可连刷星星

#### 问题定位
- `frontend/src/components/math/MathCalcPractice.vue:416-468, 490`

#### 根因分析
`keySubmit()` 答对后开启 `mathNextTimer = setTimeout(generateQuestion, 700)`，但未设置 `calcLocked` 锁，也未清空 `mathInputVal.value`。孩子在 700ms 庆祝期间连按回车或连点「确定」，每次都会重复执行 `recordStat('math', true)` 与 `rewardStars(2, 'math')`。

#### 修复方案
1. 新增 `const calcLocked = ref(false)`，在 `generateQuestion()` 开头重置 `calcLocked.value = false`。
2. 在 `keyInput`、`keyDelete`、`keySubmit` 首行加入 `if (calcLocked.value) return`。
3. `keySubmit()` 判定答对后第一时间设置 `calcLocked.value = true`。
4. 增加 `onActivated(() => { if (calcLocked.value) generateQuestion() })`，彻底避免与 F-02 同源的切 Tab 锁死问题。

---

### F-04（P0）：数学/语文/英语模拟卷交卷与错题导入缺少重入守卫

#### 问题定位
- `frontend/src/components/math-paper/MathPaperRunner.vue:299-359`
- `frontend/src/components/papers/SubjectPaperRunner.vue:400-449`

#### 根因分析
1. 两处 `doSubmitPaper()` 均未检查当前是否仍在作答阶段（`mode.value !== 'quiz'` / `phase.value !== 'quiz'`），快速双击交卷或弹窗「仍然交卷」会导致逐题 `recordStat`、错题写入与 `attempts` 计数翻倍。
2. `SubjectPaperRunner.vue:417` 调用 `rewardStars(saved.rewardStars, subj, { ... })` 时未传入 `refKey`，失去账本层幂等兜底。
3. `SubjectPaperRunner.vue:431` 的 `importAllWrong()` 未在函数顶部校验 `if (wrongImported.value) return`。

#### 修复方案
```js
// MathPaperRunner.vue:299
function doSubmitPaper() {
  if (mode.value !== 'quiz') return
  mode.value = 'result' // 先切状态阻断重入，再执行批改与落库
  // ...其余逻辑保持不变
}

// SubjectPaperRunner.vue:400
function doSubmitPaper() {
  if (phase.value !== 'quiz') return
  phase.value = 'result' // 先切状态阻断重入
  // ...
  if (saved.rewardStars > 0) {
    rewardStars(saved.rewardStars, subj, {
      refKey: `subject_paper:${props.paper.id}:${props.paper.attemptSeed || todayStr()}:${saved.stars}`,
      reason: `${props.paper.title} 得分 ${earned}`,
      skillTrack: subj === 'english' ? 'english' : 'language',
    })
  }
  // ...
}

// SubjectPaperRunner.vue:431
function importAllWrong() {
  if (wrongImported.value || !wrongItems.value.length) return
  wrongImported.value = true
  // ...
}
```

---

### F-05（P0）：错题二次录制讲题音频后元数据未持久化，刷新页面消失

#### 问题定位
- `frontend/src/components/VaultModule.vue:672-685`
- 关联：`frontend/src/store/ledger.js:64, 99`

#### 根因分析
`VaultModule.vue:673` 将新录音元数据 `meta` 写入 `store.profile.retellRecords.unshift(meta)`，随后依赖 `rewardStars(3, ..., { refKey: 'retell:' + q.id })` 顺带调用 `saveProfile()`。但当孩子对同一错题录制第 2 条录音时，`ledger.js:64` 命中 `hasEventKey` 直接 `return false`，跳过 `saveProfile()`。结果音频 Blob 已写入 IndexedDB，但 `retellRecords` 未写入 `localStorage` 与云端，页面刷新后第二条录音凭空消失并成为 IndexedDB 孤儿数据。

#### 修复方案
在 `VaultModule.vue:679` 无论 `granted` 真假，当 `!granted` 时显式调用 `saveProfile()`（或统一在 `retellRecords` 更新后调用 `saveProfile()`）：

```js
    if (!Array.isArray(store.profile.retellRecords)) store.profile.retellRecords = []
    store.profile.retellRecords.unshift(meta)
    store.profile.retellRecords = store.profile.retellRecords.slice(0, 100)
    const granted = rewardStars(3, q.subject || null, {
      refKey: `retell:${q.id}`,
      reason: '错题讲题录音',
    })
    if (!granted) saveProfile()
```

---

### F-06（P1）：数学互动卷实体键盘不支持时间冒号/运算符，小数模式误放行 `/` 且超长清空

#### 问题定位
- `frontend/src/components/math-paper/MathPaperRunner.vue:211-226, 380-382`

#### 根因分析
1. `L381` 键盘正则为 `/^[0-9.\-/]$/`，遗漏了 `onKeypadInput` 已支持的 `:`（时间题如 `08:30`）与 `+`、`>`、`<`、`=`（运算符与比大小题）。
2. `L215-221` 中，当 `kt === 'decimal'` 时按下 `/` 会落入 `else` 分支被拼进小数答案；当 `cur.length >= 8` 时 `arr[idx] = ch` 会直接覆盖清空原本 8 位输入，体验突兀。

#### 修复方案
```js
// L215-222 按键盘类型严格白名单过滤，超长时直接忽略而非覆盖清空
  } else if (['decimal', 'fraction', 'time'].includes(kt)) {
    const cur = String(arr[idx] || '')
    if (ch === '-') arr[idx] = cur.startsWith('-') ? cur.slice(1) : `-${cur}`
    else if (ch === '.' && kt === 'decimal') arr[idx] = cur.includes('.') ? cur : `${cur || '0'}.`
    else if (ch === '/' && kt === 'fraction') arr[idx] = cur.includes('/') ? cur : `${cur || '0'}/`
    else if (ch === ':' && kt === 'time') arr[idx] = cur.includes(':') ? cur : `${cur || '0'}:`
    else if (/^[0-9]$/.test(ch)) {
      if (cur.length >= 8) return
      arr[idx] = cur + ch
    } else {
      return
    }
  }

// L381 放行时间冒号与常用比较/运算符键
  if (/^[0-9.\-/:+><=]$/.test(e.key)) { e.preventDefault(); onKeypadInput(e.key) }
```

---

### F-07（P1）：汉字笔顺快速切字时异步回调竞态误触发离线降级

#### 问题定位
- `frontend/src/components/chinese/ChineseHanziWriter.vue:248-279`

#### 根因分析
`renderCurrentHanzi()` 内为超时的 `setTimeout` 校验了 `currentHanzi.value === targetChar`，但 `onLoadCharDataSuccess`（L268）和 `onLoadCharDataError`（L272）均未校验请求代次或 `targetChar`。快速切换生字 A → B 时，若 A 的请求失败或晚到，会误执行 `renderFallbackCanvas()` 清空正在正常加载/描红的生字 B。

#### 修复方案
新增递增令牌 `let renderSeq = 0`：
```js
const seq = ++renderSeq
// 在 setTimeout、onLoadCharDataSuccess、onLoadCharDataError 首行均校验：
if (seq !== renderSeq || currentHanzi.value !== targetChar) return
```

---

### F-08（P1）：专注钟多娃切换时长串档 & 复盘保存未防重入

#### 问题定位
- `frontend/src/components/FocusModule.vue:120, 231-260`

#### 根因分析
1. `L257-260` 监听 `store.profile?.childId` 变化时仅调用 `resetTimer()`，未重新读取新孩子的 `store.profile?.focusMinutes || 15`，导致大宝设了 30 分钟后切到二宝，二宝页面仍显示 30 分钟。
2. `finishReview()`（L231）与 `skipReview()`（L244）未在首行检查 `if (!reviewOpen.value) return`，且 `persistSession()` 在 `if (!rewardedForSession)` 之外，极端连点会重复累加当日专注分钟数与次数。

#### 修复方案
```js
function finishReview() {
  if (!reviewOpen.value) return
  reviewOpen.value = false
  if (!rewardedForSession) {
    rewardedForSession = true
    persistSession()
    rewardStars(5)
    noteFocusComplete()
  }
  reflection.value = ''
  remaining.value = totalSeconds.value
  playCelebrateSound()
}

function skipReview() {
  if (!reviewOpen.value) return
  reviewOpen.value = false
  if (!rewardedForSession) {
    rewardedForSession = true
    persistSession()
    rewardStars(3)
    noteFocusComplete()
  }
  reflection.value = ''
  remaining.value = totalSeconds.value
  showToast('已记录本次专注，+3⭐')
}

watch(
  () => [store.profile?.childId, activeTerm.value],
  () => {
    focusMinutes.value = store.profile?.focusMinutes || 15
    resetTimer()
  },
)
```

---

### F-09（P1）：探索馆选择题答对后可重复点击刷每日探索计数

#### 问题定位
- `frontend/src/components/explore/useExploreChallenge.js:134-140`
- `frontend/src/components/ExploreReaderSheet.vue:271-279`
- `frontend/src/store/learning.js:118-119`

#### 根因分析
`answerQuiz()` 与 `markCompleted()` 均未检查 `if (challengeOk.value) return`。孩子在任意探索卡片答对后，连续点击正确选项会反复调用 `completeExploreItem()`，虽然星星受 `refKey` 保护不会重复发，但 `extra.exploreCount` 每次都会 `+1`，点两下同一题即可直接白嫖每日探索任务。

#### 修复方案
1. 在 `useExploreChallenge.js` 的 `answerQuiz`、`pickOrderItem`、`pickMatchRight`、`answerJudge` 入口均补充 `if (challengeOk.value) return`。
2. 在 `ExploreReaderSheet.vue:271` 的 `markCompleted` 首行补充 `if (challengeOk.value) return`。
3. 在 `store/learning.js:118` 中，仅在 `!alreadyDone` 或当日首次完成该 `item.id` 时才递增 `extra.exploreCount`（可结合 `refKey` 或当日完成去重集合）。

---

### F-10（P1）：拼词提示静默失效 & 数学小店结账锁定态仍可改动钱币

#### 问题定位
- `frontend/src/components/english/WordSpellGame.vue:187-198`
- `frontend/src/components/math/MathMarketGame.vue:347-364`

#### 根因分析
1. `WordSpellGame.vue:191`：`const tile = spellTiles.value.find((t) => !t.used && t.ch === spellChars.value[emptyIdx])`。若孩子前面已经把该字母误填到了错误槽位，此时 `!t.used` 找不到可用字母块，点击「提示一个字母」会彻底无反应、无提示。
2. `MathMarketGame.vue:347-364`：`addMoney`、`removeCoinAt`、`clearMoney` 未判断 `if (marketLocked.value) return`，结账成功庆祝的 1.1s 期间继续点钱币会污染托盘视觉。

#### 修复方案
1. **`WordSpellGame.vue`**：若 `hintOneSpellLetter` 未找到未使用的目标字母，优先查找被孩子误放在非固定错误槽位中的该字母并自动收回再填入正确槽位；若仍不可用则 `showToast('请先点退回填错的字母再使用提示哦')`。
2. **`MathMarketGame.vue`**：在 `addMoney`、`removeCoinAt`、`clearMoney` 首行统一增加 `if (marketLocked.value) return`。

---

## 三、分波次（Wave）可执行 Agent 提示词

### Wave 1：P0 全局键盘泄漏与 10 模块 KeepAlive 锁死彻底根治（F-01 + F-02）

> 请严格按照 `xiaobukuaipao-v2-9-15` 规范中的 **F-01** 和 **F-02** 执行修复：
> 1. 将 `frontend/src/components/english/WordListenGame.vue` 和 `WordSpellGame.vue` 的手动 `window.addEventListener('keydown')` 改为使用 `useMathKeyboard`，确保 `<KeepAlive>` 失活时自动解绑、激活时重绑。
> 2. 为以下 10 个组件补齐 `onActivated` 恢复逻辑，避免 `onDeactivated` 清除定时切题/解锁器后造成页面永久卡死：`ChallengeModule.vue`、`MathClockLab.vue`、`MathMarketGame.vue`、`ChinesePinyinQuiz.vue`、`PinyinLab.vue`、`WordListenGame.vue`、`WordMatchGame.vue`、`WordSpellGame.vue`、`PhonicsQuiz.vue`、`EnglishDialogModule.vue`。注意切回恢复切题时保持静默，不自动播放语音。
> 3. 完成后运行 `npm run build` 确认零报错。

### Wave 2：P0 刷星漏洞、试卷重入与二次讲题录音持久化（F-03 + F-04 + F-05）

> 请严格按照 `xiaobukuaipao-v2-9-15` 规范中的 **F-03、F-04、F-05** 执行修复：
> 1. 在 `MathCalcPractice.vue` 中增加 `calcLocked` 锁定守卫（覆盖 `keyInput`/`keyDelete`/`keySubmit`）及 `onActivated` 恢复逻辑，阻断 700ms 过渡期内连按回车刷星。
> 2. 在 `MathPaperRunner.vue` 与 `SubjectPaperRunner.vue` 的 `doSubmitPaper()` 顶部加入阶段重入守卫；为 `SubjectPaperRunner.vue` 的 `rewardStars` 补充 `refKey`；为 `importAllWrong()` 增加 `wrongImported` 重入守卫。
> 3. 在 `VaultModule.vue` 的 `saveRetell()` 中确保当 `rewardStars` 返回 `false`（二次录音）时仍显式调用 `saveProfile()` 持久化 `retellRecords`。
> 4. 完成后运行 `npm run build` 验证。

### Wave 3：P1 交互边界、异步竞态与多娃一致性精修（F-06 ~ F-10）

> 请严格按照 `xiaobukuaipao-v2-9-15` 规范中的 **F-06 ~ F-10** 执行修复：
> 1. 修复 `MathPaperRunner.vue` 实体键盘正则（支持 `:`、`+`、`>`、`<`、`=`）及 `decimal/fraction/time` 字符过滤与超长不清空。
> 2. 为 `ChineseHanziWriter.vue` 的 `renderCurrentHanzi` 引入递增 `renderSeq` 令牌，防止快速切字时旧回调误触发离线降级。
> 3. 修复 `FocusModule.vue` 切换孩子时同步 `focusMinutes`，并为 `finishReview`/`skipReview` 补充 `reviewOpen` 防重入守卫。
> 4. 修复 `ExploreReaderSheet.vue`、`useExploreChallenge.js` 与 `store/learning.js` 的探索选择题重复点击刷计数问题。
> 5. 优化 `WordSpellGame.vue` 提示字母自动收回误放字母的逻辑，并为 `MathMarketGame.vue` 的 `addMoney`/`removeCoinAt`/`clearMoney` 补充 `marketLocked` 守卫。
> 6. 运行 `npm run build` 与全量单元测试，确保全部通过。

---

## 四、回归验收清单

- [ ] **键盘隔离**：进入英语「听音选图」或「拼词」后切到数学口算，按 `1~4` / `Space` / `Backspace` / 字母键，英语后台不再出声、不新增英语错题。
- [ ] **KeepAlive 切回不卡死**：分别在闯关、钟表、小店、识字、拼音易混音、听音、连连看、拼词、自然拼读、英语对话答对瞬间（0.3s 内）切换主 Tab 再切回，均可正常继续作答。
- [ ] **防连刷星星**：数学口算答对后狂按 Enter，仅记 1 次统计与 +2⭐；模拟卷快速双击交卷，仅记 1 次成绩与星级。
- [ ] **二次讲题持久化**：同一错题录第 2 段讲题音频并刷新浏览器，家长控制台与宝库中第 2 段录音仍存在且可正常回放。
- [ ] **高年级键盘输入**：数学互动卷时间题可直接敲 `:`，比大小题可直接敲 `>`/`<`/`=`，小数题敲 `/` 不写入且输满 8 位不清空。
- [ ] **快切生字稳定**：汉字描红连续快速点击 5 个生字，不会因前一个字请求中断而被错误切入离线手写模式。
- [ ] **多娃专注钟独立**：大宝设 30 分钟、二宝设 10 分钟，来回切换孩子时专注钟时长随档案即时同步。
- [ ] **探索计数防刷**：探索馆选择题答对后再点正确选项，每日探索任务计数不再递增。

---

## 五、执行回填（2026-12-28）

- **代码提交**：`02a860a`（`02a860a110ff18582b3182a526bcfc310cc99341`），已推送 `origin/main`（19 files changed, +133 / -40）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 已生效（`xiaobu-backend:2.0`，`sha256:313954dfcb4c4fcf9ab94055a677ff65e89e2fdf5ed01d51717154bb6b0b3c32`）。
- **自动化验证**：
  - `npm run build:verify`：QA **10 / 10** 通过，前台与管理端 Vite 生产构建通过。
  - `npm test`：`test_unit.mjs` 全部通过，`node --test` **80 / 80** 通过、0 失败。
  - 线上健康检查：`{"ok":true,"service":"xiaobu-admin","revision":6}`；公网资源 `/assets/index-B1sOG13c.js`、`/assets/index-C96uaFgN.css` 及 16 项音频抽检均返回 `200`。
- **人工浏览器回归**：未验证（上述回归验收清单需在真实浏览器/平板交互复核）。

| 编号 | 状态 | 说明 |
| --- | --- | --- |
| F-01 | 已完成 | `WordListenGame.vue`、`WordSpellGame.vue` 改用 `useMathKeyboard`，失活自动解绑、激活重绑 |
| F-02 | 已完成 | 10 个 `<KeepAlive>` 组件补齐 `onActivated` 静默恢复逻辑（不自动播音） |
| F-03 | 已完成 | `MathCalcPractice.vue` 新增 `calcLocked` 守卫与 `onActivated` 恢复 |
| F-04 | 已完成 | `MathPaperRunner.vue`、`SubjectPaperRunner.vue` 增加 `doSubmitPaper` 阶段重入守卫、`refKey` 与 `importAllWrong` 防重入 |
| F-05 | 已完成 | `VaultModule.vue` 的 `saveRetell` 在 `rewardStars` 返回 `false` 时显式调用 `saveProfile()` |
| F-06 | 已完成 | `MathPaperRunner.vue` 扩展键盘正则并严格过滤 `decimal`/`fraction`/`time` 字符且满 8 位不再覆盖 |
| F-07 | 已完成 | `ChineseHanziWriter.vue` 新增 `renderSeq` 令牌过滤过期回调与超时降级 |
| F-08 | 已完成 | `FocusModule.vue` 切换孩子同步 `focusMinutes`，`finishReview`/`skipReview` 增加 `reviewOpen` 防重入 |
| F-09 | 已完成 | `useExploreChallenge.js`、`ExploreReaderSheet.vue`、`learning.js` 阻断答对后重复点击刷 `exploreCount` |
| F-10 | 已完成 | `WordSpellGame.vue` 提示自动收回误放字母并兜底文案；`MathMarketGame.vue` 锁定态守卫钱币操作 |
