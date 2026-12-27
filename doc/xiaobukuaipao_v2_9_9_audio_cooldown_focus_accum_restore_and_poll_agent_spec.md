# 小步成长乐园 V2.9.9 细节打磨 Agent 开发文档

> **基线提交**：`cb89fc61b71961903e917e59de37860ff713af82`（已合入 V2.9.8）  
> **定位**：第七轮源码级深度打磨，聚焦快速连点误拉黑健康 MP3、同日多次专注时长覆写丢失、手工粘贴恢复与讲题录音跨设备导入 `childId` 错位、异步录音回放竞态、管理后台音频轮询重入及护眼持久化节流。  
> **实施原则**：最小侵入、严格保持向后兼容与单测覆盖；所有修改均需通过文末 QA 验收。

---

## 一、问题总览与优先级

| 优先级 | 编号 | 问题摘要 | 涉及文件 |
| :--- | :--- | :--- | :--- |
| P0 | T1 | 快速连点单词/汉字卡时，旧 `audio.play()` 被 `stopSpeaking()` 中断触发 `AbortError`，误把健康 MP3 写入 60 秒失败冷却缓存并降级为机械 TTS | `frontend/src/utils/audio.js` |
| P0 | T2 | `FocusModule` 同日完成第 2 次专注时直接覆写 `focusSessions[dateKey]`，导致当日累计专注分钟数丢失、跳过复盘时还会抹掉上午已写的复盘心得 | `frontend/src/components/FocusModule.vue` |
| P1 | T3 | `parent.js` 的 `restoreProfile` 覆盖当前 `childId` 且不兼容粘贴 V2 备份 JSON；`importRecordingBackup` 跨设备导入录音沿用旧 `childId`，导致提示“已导入 N 条”但列表不可见 | `frontend/src/store/parent.js`、`frontend/src/components/parent/ParentAccountSettings.vue`、`frontend/src/utils/recordingStore.js`、`frontend/src/components/parent/ParentDiagnosisOverview.vue` |
| P1 | T4 | `ParentDiagnosisOverview` 异步读取录音 Blob 后无序号校验，快切或关闭弹窗后旧录音仍会延迟开播；管理后台 `AudioPanel` 轮询缺少防重入锁与卸载丢弃保护 | `frontend/src/components/parent/ParentDiagnosisOverview.vue`、`frontend/admin/src/components/AudioPanel.vue` |
| P2 | T5 | `MathCalcPractice` 错题抖动 `setTimeout` 未追踪清理（全仓最后一处裸 `setTimeout`），连错时抖动提前中断且离页未清理 | `frontend/src/components/math/MathCalcPractice.vue` |
| P2 | T6 | `App.vue` 护眼倒计时仅在 `eyeSecondsLeft % 5 === 0` 时落盘，若因短暂卡顿/切回导致 `deltaSec > 1` 跨过 5 的倍数会漏写 `localStorage` | `frontend/src/App.vue` |

---

## 二、逐项详细改造规范

### T1（P0）：修复 `playMp3` 被快速切音打断时误把健康 MP3 拉黑 60 秒

#### 现状与根因
- `frontend/src/utils/audio.js:174-198`：
  ```js
  const markFail = () => {
    if (failed) return
    failed = true
    audio.onerror = null
    entry.failedAt = Date.now()
    if (activeAudio === audio) activeAudio = null
    // 若期间已发起新的朗读会话，丢弃过期的失败兜底
    if (sessionId !== activeSpeechSession) return
    onFail()
  }
  ```
- 当孩子快速连点卡片 A → 卡片 B 时，卡片 B 会先调用 `stopSpeaking()` 递增 `activeSpeechSession` 并暂停卡片 A；若卡片 A 的 `audio.play()` Promise 尚未 resolve，浏览器会以 `AbortError` reject 该 Promise，进入 `markFail`。
- 虽然第 182 行阻止了 `onFail()`，但第 179 行**在此之前**已经把 `entry.failedAt = Date.now()` 写入了 LRU 缓存。结果接下来 60 秒（`FAIL_COOLDOWN`）内，孩子再次点击卡片 A 时会在第 156 行直接跳过真实 MP3、退化为浏览器 Web Speech TTS。

#### 改造要求
1. 修改 `frontend/src/utils/audio.js:175-184`，把会话过期、`AbortError` 与静音判断前置到写入 `entry.failedAt` 之前：
   ```js
   const markFail = (err) => {
     if (failed) return
     failed = true
     audio.onerror = null
     if (activeAudio === audio) activeAudio = null
     // 被新一轮播音打断、主动取消或已静音时，绝不污染健康 MP3 的冷却缓存
     if (sessionId !== activeSpeechSession || err?.name === 'AbortError' || audioState.muted) return
     entry.failedAt = Date.now()
     onFail()
   }
   ```
2. 补充单测或逻辑校验：模拟 `play()` 因 `AbortError` 或会话切换 reject 时，再次调用同一 `audioKey` 仍走 MP3 而不是降级 TTS。

---

### T2（P0）：`FocusModule` 同日多次专注累加时长并保留已有复盘心得

#### 现状与根因
- `frontend/src/components/FocusModule.vue:211-226`：
  ```js
  const prev = ... // 当前缺失
  p.focusSessions[dateKey] = {
    minutes: focusMinutes.value,
    reflection: String(reflection.value || '').trim(),
    finishedAt: new Date().toISOString(),
  }
  ```
- 如果孩子同一天完成两次 15 分钟专注（共 30 分钟），第二次会直接覆盖 `minutes: 15`，导致周报海报（`weeklyPoster.js:42`）与家长学情诊断少算一半时长；若第二次点击“跳过复盘”，空字符串还会抹掉当天之前写下的复盘内容。

#### 改造要求
1. 修改 `frontend/src/components/FocusModule.vue:218-222`：
   ```js
   const prev = p.focusSessions[dateKey] || null
   const nextReflection = String(reflection.value || '').trim()
   p.focusSessions[dateKey] = {
     minutes: (Number(prev?.minutes) || 0) + Number(focusMinutes.value || 0),
     count: (Number(prev?.count) || (prev ? 1 : 0)) + 1,
     reflection: nextReflection || String(prev?.reflection || ''),
     finishedAt: new Date().toISOString(),
   }
   ```
2. 核对 `frontend/src/api/pb/mergeState.js` 中 `mergeFocusSessions`：确保多端合并时继续取较大 `minutes` 与较大 `count`（兼容无 `count` 的旧记录），不影响已有 `test_frontend_logic.mjs` 断言。

---

### T3（P1）：修复手工恢复档案串改 `childId` 与讲题录音跨设备导入不可见

#### 现状与根因
1. **手工粘贴恢复档案（`frontend/src/store/parent.js:90-97` & `ParentAccountSettings.vue:184-190`）**：
   - `restoreProfile(data)` 第 92 行校验 `typeof data.stars !== 'number'`，若家长把「一键导出备份」的 V2 JSON（外层包着 `{ schemaVersion: 2, checksum, profile }`）粘贴进弹窗，直接报错“JSON 格式不正确”。
   - 第 94 行 `normalizeProfile(base, { ...data, onboarded: true })` 会用 `data.childId` 覆盖当前孩子的 `store.profile.childId`，与 V2.9.8 修复前的 `backup.js` 同样存在多孩/云端串号风险。
2. **讲题录音跨设备导入（`frontend/src/utils/recordingStore.js:173-196` & `ParentDiagnosisOverview.vue:529`）**：
   - `importRecordingBackup(payload)` 第 195 行写入 `childId: String(clip.childId || payload.childId || 'default')`。
   - 当家长把设备 A 导出的录音导入设备 B（当前孩子 `childId` 为不同 ID，如云端 PocketBase ID 或新建二宝 ID）时，录音被写入旧 `childId` 名下，随后 `refreshRetells()` 按当前 `store.profile.childId` 查询返回 0 条，造成“提示已导入 N 条但列表为空”。

#### 改造要求
1. `frontend/src/store/parent.js:90-97`：
   - 兼容解包 V2 备份壳：`const rawProfile = data && typeof data === 'object' && data.profile && typeof data.profile === 'object' ? data.profile : data`。
   - 恢复前记录当前 `const keepChildId = store.profile?.childId` 与 `const keepUsername = store.session.username`，`normalizeProfile` 后强制保留：
     ```js
     const restored = normalizeProfile(base, { ...rawProfile, onboarded: true })
     if (keepChildId) restored.childId = keepChildId
     restored.username = keepUsername
     store.profile = restored
     ```
2. `frontend/src/utils/recordingStore.js:173-196`：
   - 为 `importRecordingBackup(payload, targetChildId = '')` 增加可选参数 `targetChildId`；写入 IndexedDB 时按 `childId: String(targetChildId || clip.childId || payload.childId || 'default')` 归属。
   - `frontend/src/components/parent/ParentDiagnosisOverview.vue:529` 调用改为：
     ```js
     const added = await importRecordingBackup(JSON.parse(await file.text()), store.profile?.childId || 'default')
     ```

---

### T4（P1）：消除录音异步回放竞态，并给管理后台音频轮询增加防重入锁

#### 现状与根因
1. **`frontend/src/components/parent/ParentDiagnosisOverview.vue:483-503`**：
   - `playRetellClip(r)` 在 `await getRecordingBlob(r.id)` 期间是异步等待的。如果家长连续点击录音 A 再点录音 B，或者在点击录音 A 后立刻关闭家长后台（触发 `onBeforeUnmount(stopRetellClip)`），待 `getRecordingBlob` 返回后仍会创建 `new Audio(url)` 并开始播放，导致叠音或关闭页面后出声。
2. **`frontend/admin/src/components/AudioPanel.vue:348-373`**：
   - `pollJob` 是 `async` 函数，直接以 `setInterval(pollJob, 1200)` 定时触发，缺少防重入锁；若服务端响应超过 1.2 秒，多个 `/admin/audio/job` 请求会并发重叠，乱序返回可能回退日志或重复触发完成提示。

#### 改造要求
1. `ParentDiagnosisOverview.vue`：
   - 声明 `let retellPlaySeq = 0`；在 `stopRetellClip()` 与 `playRetellClip()` 入口递增 `retellPlaySeq`。
   - 在 `const seq = ++retellPlaySeq` 后执行 `await getRecordingBlob(r.id)`，返回后若 `seq !== retellPlaySeq` 立即 `return`，避免过期的异步回调创建并播放音频。
2. `frontend/admin/src/components/AudioPanel.vue:341-373`：
   - 声明 `let pollInFlight = false` 与 `let pollSeq = 0`。
   - `stopPolling()` 中递增 `pollSeq++`；`pollJob()` 开头若 `pollInFlight` 为 `true` 直接返回，否则置 `pollInFlight = true` 并在 `finally` 中复位；响应回来后若 `mySeq !== pollSeq` 直接丢弃。

---

### T5（P2）：追踪并清理 `MathCalcPractice` 最后一处裸 `setTimeout`

#### 现状与根因
- `frontend/src/components/math/MathCalcPractice.vue:445`：`setTimeout(() => (shaking.value = false), 350)` 未记录 timer 句柄；连续答错时前一个定时器会提前终止后一次抖动，且 `onDeactivated` / `onBeforeUnmount`（lines 488–489）未清理它。

#### 改造要求
- 在 `MathCalcPractice.vue:237` 旁新增 `let shakeTimer = null`；第 445 行改为先 `clearTimeout(shakeTimer)` 再赋值 `shakeTimer = setTimeout(() => (shaking.value = false), 350)`；在 `onDeactivated` 与 `onBeforeUnmount` 中一并 `clearTimeout(shakeTimer)`。

---

### T6（P2）：修复 `App.vue` 护眼倒计时按时间间隔持久化，避免 `deltaSec > 1` 漏存

#### 现状与根因
- `frontend/src/App.vue:272-280`：
  ```js
  const deltaSec = Math.floor((now - lastTickMs) / 1000)
  ...
  eyeSecondsLeft.value = Math.max(0, eyeSecondsLeft.value - deltaSec)
  if (eyeSecondsLeft.value === 0) {
    triggerHardLock()
  } else if (eyeSecondsLeft.value % 5 === 0) {
    persistEyeState()
  }
  ```
- 当设备短暂卡顿或切屏恢复导致 `deltaSec >= 2`（例如从 `51s` 直接跳到 `49s`）时，`eyeSecondsLeft.value % 5 === 0` 条件被跨过，漏掉本次持久化。

#### 改造要求
- 在 `frontend/src/App.vue` 新增 `let lastEyePersistMs = Date.now()`（在 `persistEyeState()` 内部同步更新 `lastEyePersistMs = Date.now()`）；将第 278 行改为：
  ```js
  } else if (now - lastEyePersistMs >= 5000) {
    persistEyeState()
  }
  ```

---

## 三、QA 验收与自检清单

1. **命令校验**
   - `npm test` 全部通过（含 `audio.js` `AbortError` 不污染缓存、`parent.js` `restoreProfile` 兼容 V2 壳并保留 `childId`、`recordingStore.js` 指定 `targetChildId` 导入等单测）。
   - `npm run build:verify`（含 `npm run qa`、`npm run build`、`npm run build:admin`）零报错。
   - 全仓检查 `frontend/src/components` 下无未追踪清理的裸 `setTimeout(`。
2. **人工/端到端回归**
   - **T1 音频连点**：在英语或汉字页快速连点 5 张不同卡片后再点回第 1 张，确认第 1 张仍正常播放自托管 MP3，不会退化为机械 TTS。
   - **T2 多次专注**：同日连续完成 2 次短时专注（第一次写复盘、第二次点跳过复盘），确认 `focusSessions[today].minutes` 为两次之和且第一次复盘心得保留。
   - **T3 备份与录音导入**：在家长端手工粘贴 V2 备份 JSON 恢复成功且不改写当前 `childId`；将另一 `childId` 导出的录音备份导入当前孩子后，录音列表立即展示导入条目。
   - **T4 & T5 & T6**：家长端快切多条录音或点击播放后立即关闭弹窗无叠音/续播；管理后台音频任务轮询无并发堆积；口算连错抖动自然；护眼计时器每 5 秒稳定落盘。

---

## 四、执行回填（2026-12-27）

- **代码提交**：`eb2aa16`（`fix(v2.9.9): 修复AbortError误拉黑MP3、同日专注累加、跨设备导入与轮询防重入`），已推送 `origin/main`（9 个文件，`+108 / -18`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:8c7540d7e4918d33d170ac439d9ff1f83f6a2157a0d820d6f429900aa5f2bf57`；公网入口 `/assets/index-BlmCKets.js` 与 `/assets/index-C96uaFgN.css` 均为 `200`；同步接口 `revision: 6` 正常；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** `audio.js` 将会话过期/`AbortError`/静音判断前置，避免污染健康 MP3 60s 冷却缓存 | 已完成 | `eb2aa16` | `node --test --test-name-pattern="V2\.9\.9" scripts/test_frontend_logic.mjs` 通过 |
| **T2** `FocusModule.vue` 同日多次专注累加 `minutes`/`count` 并保留已有 `reflection` | 已完成 | `eb2aa16` | `npm run build:verify` 通过（`mergeFocusSessions` 已按 `Math.max` 兼容） |
| **T3** `parent.js` `restoreProfile` 兼容 V2 壳并保留 `childId`/`username`；`importRecordingBackup` 支持 `targetChildId` | 已完成 | `eb2aa16` | `test_frontend_logic.mjs` V2.9.9 单测通过；`npm run build:verify` 通过 |
| **T4** `ParentDiagnosisOverview` 录音回放加 `retellPlaySeq` 序号守卫；管理后台 `AudioPanel` 轮询加 `pollInFlight` + `pollSeq` | 已完成 | `eb2aa16` | `npm run build:verify`（含学生端 + 管理后台双构建）通过 |
| **T5** `MathCalcPractice.vue` 错题抖动 `shakeTimer` 追踪与失活/卸载清理 | 已完成 | `eb2aa16` | 全仓扫描 `frontend/src/components` 裸 `setTimeout(` **0 处命中** |
| **T6** `App.vue` 护眼倒计时改为 `now - lastEyePersistMs >= 5000` 持久化节流 | 已完成 | `eb2aa16` | `npm run build:verify`（`npm run qa` **10/10** + 双构建）通过 |

- **未验证项**：§三 第 2 条浏览器人工回归（快速连点卡片 MP3、同日 2 次专注、跨设备录音导入界面展示、后台轮询慢响应模拟、护眼计时切屏落盘）未执行。
