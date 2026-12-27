# 小步成长乐园 V2.9.10 细节打磨 Agent 开发文档

> **基线提交**：`67f5c0cc54cef38264eaebc3a62af40e66eec77a`（已合入 V2.9.9）  
> **定位**：第八轮源码级深度打磨，聚焦云端冲突合并回调回滚在途本地进度、切回标签页触发双重并发内容同步、数学思维拓展盲点刷星，以及课程闯关答题防误切与卸载停音。  
> **实施原则**：零猜测、最小侵入、全部变更附对应单测并走完构建验证。

---

## 一、问题总览与优先级

| 优先级 | 编号 | 问题摘要 | 涉及文件 |
| :--- | :--- | :--- | :--- |
| P0 | T1 | 云端 `flushQueue` 上传期间孩子继续本地答题后，冲突合并回调 `onMerged` 直接用旧快照的 `mergedState` 覆盖 `store.profile`，导致在途星星与做题记录被回滚；且 `res.ok` 写死 `pendingSync = 0` 忽略剩余队列 | `frontend/src/store/sync.js` |
| P1 | T2 | `window.focus` 与 `document.visibilitychange` 切回标签页时同时触发 `checkContentSync`，因缺少防重入锁与静默冷却，每次切回都发出 2 份完全相同的并发网络请求 | `frontend/src/store/sync.js` |
| P1 | T3 | 数学思维拓展（`MathBrainModule`）允许多次盲猜试错，把 4 个选项点完后点中正确答案仍拿满 `+3⭐`，与英语听音（错超 1 次不给星）防刷星口径不一致 | `frontend/src/components/MathBrainModule.vue` |
| P1 | T4 | 课程闯关（`ChallengeModule`）答题中途未设置 `ui.busyQuiz`，误点顶部学期切换器直接清空整关进度无确认；且 `onBeforeUnmount` 漏调 `stopSpeaking()` | `frontend/src/components/ChallengeModule.vue` |

---

## 二、逐项详细改造规范

### T1（P0）：防止云端冲突合并回调回滚在途本地进度，并正确保留剩余同步队列计数

#### 现状与根因
- `frontend/src/store/sync.js:176-191`：
  ```js
  const res = await pb.flushQueue(null, ({ childId, mergedState, syncedVersion }) => {
    if (mergedState && store.profile && (store.profile.childId || 'default') === (childId || 'default')) {
      const normalized = normalizeProfile(createEmptyProfile(store.profile.username || ''), mergedState)
      normalized.childId = childId
      store.profile = normalized
      pb.setLastSyncedVersion(childId, syncedVersion)
      saveProfile(false, { bumpVersion: false })
    }
  })
  store.syncing = false
  if (res.ok) {
    store.pendingSync = 0
    if (!silent) showToast('☁️ 已同步至 PocketBase 服务器')
    return true
  }
  ```
- **竞态场景 1（在途进度回滚）**：
  1. `op` 以 `stateVersion = 10`（例如 100 颗星）入队并开始异步上传。
  2. 上传耗时 1–2 秒期间，孩子在本地答对新题，`store.profile` 推进到 `stateVersion = 11`（102 颗星），同时新快照入队。
  3. 服务端返回基于 v10 与远端合并后的 `mergedState`（100 颗星），`onMerged` 回调直接执行 `store.profile = normalized` 并落盘，瞬间把孩子刚赚到的 2 颗星和刚答的题**覆盖回滚**。
- **竞态场景 2（剩余队列被误清零）**：
  - `flushQueue` 在达到单轮 50 次循环上限或末尾有新操作入队时返回 `{ ok: true, remaining: N }`（`N > 0`），但第 187 行写死 `store.pendingSync = 0`，界面误显示“已全部同步”且不再调度后续回放。

#### 改造要求
1. 修改 `frontend/src/store/sync.js:176-184` 的 `onMerged` 回调：
   - 合并服务端 `mergedState` 时，先与当前内存中的 `store.profile` 再做一次无损合并，保留所有在途新增本地进度：
     ```js
     const combined = mergeChildState(mergedState, store.profile)
     const normalized = normalizeProfile(createEmptyProfile(store.profile.username || ''), combined)
     normalized.childId = childId
     store.profile = normalized
     pb.setLastSyncedVersion(childId, syncedVersion)
     saveProfile(false, { bumpVersion: false })
     ```
2. 修改 `frontend/src/store/sync.js:186-190`：
   - 将 `store.pendingSync = 0` 改为 `store.pendingSync = Number(res.remaining) || 0`；
   - 若 `store.pendingSync > 0`，自动调用 `scheduleAutoFlush()` 继续追平剩余队列。
3. 在 `scripts/test_frontend_logic.mjs` 中补充针对该竞态的合并/回放断言：确认在途本地进度（更高星星或新增答题记录）在 `mergeChildState(mergedState, liveLocal)` 后完整保留。

---

### T2（P1）：`checkContentSync` 增加防重入锁与静默冷却，消除切页双发请求

#### 现状与根因
- `frontend/src/store/auth.js:266-269` 同时绑定了 `window.addEventListener('focus', autoSync)` 与 `document.addEventListener('visibilitychange', ...)`。
- 用户从其他标签页或应用切回时，两个事件几乎同时触发，导致 `checkContentSync({ silent: true })` 在同一毫秒被连调两次。
- `frontend/src/store/sync.js:210-235` 的 `checkContentSync` 没有检查 `store.contentSync.updating`，也没有静默冷却时间，结果每次切回都并发发出 2 份完全相同的远端题库校验请求。

#### 改造要求
1. 在 `frontend/src/store/sync.js` 新增常量 `const SILENT_CONTENT_SYNC_COOLDOWN_MS = 30 * 1000` 及 `let lastSilentSyncAt = 0`。
2. 在 `checkContentSync({ silent = true } = {})` 入口处加入防重入与静默节流：
   ```js
   if (store.contentSync.updating) return { updated: false, reason: 'busy' }
   if (silent && Date.now() - lastSilentSyncAt < SILENT_CONTENT_SYNC_COOLDOWN_MS) {
     return { updated: false, reason: 'cooldown' }
   }
   ```
3. 请求完成（成功或进入 `finally`）时若本次实际发起网络校验，更新 `lastSilentSyncAt = Date.now()`；手动点击同步（`silent: false`）不受冷却限制，可随时强制拉取。

---

### T3（P1）：数学思维拓展（`MathBrainModule`）增加每题错次统计，防止盲点刷满星

#### 现状与根因
- `frontend/src/components/MathBrainModule.vue:303-326`：
  - `pickOption(opt)` 在孩子选错后未递增每题错误次数，只设置 `isRight.value = false` 并写入错题本。
  - 孩子可以依次把 4 个选项全点一遍，点到最后一个正确选项时依然执行 `rewardStars(3, 'math', ...)` 拿满 3 颗星，与英语听音（`WordListenGame.vue:107` 错超 1 次不给星）的防盲点机制不一致。

#### 改造要求
1. 在 `frontend/src/components/MathBrainModule.vue` 新增 `const wrongAttempts = ref(0)` 与 `const rewardHint = ref('')`；在 `nextQuestion()` 中重置 `wrongAttempts.value = 0` 与 `rewardHint.value = ''`。
2. 修改 `pickOption(opt)`：
   - 答错时执行 `wrongAttempts.value += 1`。
   - 答对时按错次分级奖励：
     - `wrongAttempts.value === 0`：奖励 `+3⭐`（首次答对满分），`rewardHint.value = '+3⭐'`；
     - `wrongAttempts.value === 1`：奖励 `+1⭐`（鼓励订正），`rewardHint.value = '订正成功 +1⭐'`；
     - `wrongAttempts.value >= 2`：不奖励星星（`0⭐`），`rewardHint.value = '已订正（错超过1次不给星，已入错题本）'`。
3. 在答对后的反馈条中展示 `rewardHint`，让孩子清楚知道“一次做对拿满星、认真订正也有鼓励、乱点不给星”。

---

### T4（P1）：课程闯关（`ChallengeModule`）挂载 `ui.busyQuiz` 防误切，并补齐卸载停音

#### 现状与根因
- `frontend/src/components/ChallengeModule.vue:266-300`：
  - 与 `MathPaperRunner.vue`、`SubjectPaperRunner.vue` 不同，闯关答题进行中未更新 `ui.busyQuiz`，孩子在闯关中途（例如第 7/10 题）误触顶部学期下拉框时，第 294 行 `watch(() => [activeTerm.value, store.profile?.childId])` 直接静默清空整关进度，不会触发 `AppHeader.vue:290` 的二次确认弹窗。
  - 第 300 行 `onBeforeUnmount(() => { clearAdvance() })` 遗漏了 `stopSpeaking()`（第 299 行 `onDeactivated` 有调用但组件卸载时未停音）。

#### 改造要求
1. 在 `frontend/src/components/ChallengeModule.vue` 中导入 `ui`（来自 `../store/ui.js`）。
2. 新增 `watch([phase, qIndex, answered], () => { ui.busyQuiz = phase.value === 'quiz' && (qIndex.value > 0 || answered.value) }, { immediate: true })`。
3. 在 `resetQuizState()`、`finishLevel()`、`onDeactivated()`、`onBeforeUnmount()` 中统一复位 `ui.busyQuiz = false`；同时在 `onBeforeUnmount` 中补齐 `try { stopSpeaking() } catch {}`。

---

## 三、QA 验收与自检清单

1. **命令校验**
   - `npm test` 全部通过（含新增的云端 `onMerged` 在途本地进度不回滚单测）。
   - `npm run build:verify`（含 `npm run qa`、`npm run build`、`npm run build:admin`）零报错。
2. **功能回归用例**
   - **T1 云端同步竞态**：模拟上传 v10 快照期间本地新增星星推进至 v11，返回冲突合并结果后确认本地新增星星未被回滚，且剩余队列自动继续追平。
   - **T2 切页同步节流**：打开浏览器 Network 面板，切换标签页再切回，确认仅发出 1 次题库同步请求；30 秒内再次切回不再重复发静默请求，但家长端点击“手动检查更新”仍立即发请求。
   - **T3 思维拓展分级给星**：在数学思维拓展中分别测试“一次答对（+3⭐）”、“错 1 次后答对（+1⭐）”、“错 2 次后答对（0⭐ 且文案提示清晰）”。
   - **T4 闯关防误切**：在课程冒险进入关卡并作答 1 题后点击顶部切换学期，确认弹出“切换学期会清空答题进度”确认框；取消后进度保留，确认切换或通关后 `ui.busyQuiz` 正确复位，卸载组件时语音立即停止。

---

## 四、执行回填（2026-12-27）

- **代码提交**：`614d9b1`（`fix(v2.9.10): 修复云端合并回调回滚本地进度、切页同步双发、思维刷星与闯关防误切`），已推送 `origin/main`（4 个文件，`+72 / -7`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:e1753cac6d6c36f6778b20b91c637ab53bdda327aa4363b366df831cbfb33c3c`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-CY43HI6t.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** `sync.js` 的 `onMerged` 与在途 `store.profile` 二次合并防回滚 + 正确保留 `res.remaining` 并继续调度 | 已完成 | `614d9b1` | `node --test --test-name-pattern="V2\.9\.10" scripts/test_frontend_logic.mjs` 通过 |
| **T2** `checkContentSync` 增加 `updating` 防重入锁与 30s 静默冷却（手动同步不受限） | 已完成 | `614d9b1` | `npm run build:verify` 通过 |
| **T3** `MathBrainModule.vue` 增加每题 `wrongAttempts` 与分级奖励（0 错 `+3⭐` / 1 错 `+1⭐` / ≥2 错 `0⭐`） | 已完成 | `614d9b1` | `npm run build:verify` 通过 |
| **T4** `ChallengeModule.vue` 同步 `ui.busyQuiz` 防误切 + `onBeforeUnmount` 补齐 `stopSpeaking()` | 已完成 | `614d9b1` | `npm run build:verify`（`npm run qa` **10/10** + 双构建）通过 |

- **未验证项**：§三 第 2 条浏览器人工回归（云端并发上传模拟、切页 Network 单发/冷却观察、思维拓展三档给星界面、闯关切学期二次确认弹窗）未执行。
