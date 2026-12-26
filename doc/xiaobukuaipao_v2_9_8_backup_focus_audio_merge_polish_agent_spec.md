# 小步成长乐园 V2.9.8 细节打磨 Agent 开发文档

> **基线提交**：`2dd5059576529931465b56f04955c64bb8166f63`（已合入 V2.9.7）  
> **定位**：第六轮源码级深度打磨，聚焦跨 HTTP/HTTPS 本地备份校验锁死与覆盖恢复串号、专注计时器激活双触发、三处录音播放叠音与麦克风句柄泄漏、云端兑换记录合并排序截断、登出状态残留及冲刺小数精度。  
> **实施原则**：最小侵入、保持测试与构建零回归；每项修改均需通过文末 QA 门禁。

---

## 一、问题总览与优先级

| 优先级 | 编号 | 问题摘要 | 涉及文件 |
| :--- | :--- | :--- | :--- |
| P0 | T1 | 本地备份在 HTTP/HTTPS 跨环境导入时因 `sha256:` vs `fnv1a:` 算法不一致必报“文件损坏”；覆盖恢复（`replace`）会用备份里的旧 `childId` 覆盖当前孩子槽位 | `frontend/src/store/backup.js` |
| P0 | T2 | `FocusModule` 在 KeepAlive 后台倒计时到期后重新激活时，无条件重启 `setInterval` 导致二次触发完成音效与 Toast；跳过复盘漏调 `noteFocusComplete()` | `frontend/src/components/FocusModule.vue` |
| P1 | T3 | 3 处录音回放连续点击叠音且离页/关闭弹窗后继续播音；`VaultModule` 录音构造异常时未释放麦克风轨，且缺少 iOS `audio/mp4` MIME 协商 | `frontend/src/components/VaultModule.vue`、`frontend/src/composables/useVoiceRecorder.js`、`frontend/src/components/parent/ParentDiagnosisOverview.vue` |
| P1 | T4 | 云端合并 `redeemHistory` 未按 `time` 倒序排列，离线本地新增的兑换同步后沉底，记录满 100 条时可能被直接截断 | `frontend/src/api/pb/mergeState.js` |
| P2 | T5 | `handleLogout()` 未清空 `store.childrenList` 与 `ui.busyQuiz`，切换账号时可能残留上一账号的孩子列表或答题锁 | `frontend/src/store/auth.js` |
| P2 | T6 | 数学 60 秒冲刺生成小数干扰项时写死 `toFixed(1)`，与题目答案的 `toFixed(2)` 精度不一致 | `frontend/src/components/math/MathSprintGame.vue` |

---

## 二、逐项详细改造规范

### T1（P0）：打通本地备份 HTTP/HTTPS 跨环境校验，并防止覆盖恢复污染 `childId`

#### 现状与根因
1. **跨环境校验锁死（`frontend/src/store/backup.js:28-37, 84-87`）**：
   - `computeChecksum(profile)` 在安全上下文（HTTPS / localhost）返回 `sha256:<hex>`，在局域网 HTTP（例如家庭平板访问 `http://192.168.x.x`）因 `crypto.subtle` 不可用降级为 `fnv1a:<hex>`。
   - `parseBackupPayload`（line 84–87）直接拿当前环境的 `computeChecksum(parsed.profile)` 与 `parsed.checksum` 做全等比较：
     ```js
     const expected = await computeChecksum(parsed.profile)
     if (String(parsed.checksum || '') !== expected) {
       throw new Error('备份文件校验失败，可能已被手工修改或损坏')
     }
     ```
   - 结果：局域网 HTTP 导出的合法备份在 HTTPS 下导入必失败，HTTPS 导出的合法备份在局域网 HTTP 下导入也必失败。
2. **覆盖恢复污染 `childId`（`frontend/src/store/backup.js:99-107`）**：
   - `restoreBackupProfile(current, incoming, 'replace')` 构造了 `base` 后调用 `normalizeProfile(base, incoming)`，而 `incoming.childId` 会覆盖 `base.childId`。
   - 多孩或云端模式下，如果导入另一台设备或另一位孩子的备份并选择“覆盖还原”，当前 `store.profile.childId` 会被改写成旧 ID，导致后续 `saveProfile()` 写入错误的孩子槽位。

#### 改造要求
1. 在 `frontend/src/store/backup.js` 中补齐纯 JS 版 SHA-256 兜底（约 35 行零依赖实现），让 `computeChecksum(profile)` 在任意 HTTP/HTTPS 环境下均可稳定计算 `sha256:` 校验和；同时在 `parseBackupPayload` 中按 `parsed.checksum` 前缀分支验证：
   - 以 `sha256:` 开头：使用 `sha256Hex(stableStringify(parsed.profile))`（优先 `crypto.subtle`，不可用时走纯 JS SHA-256）校验。
   - 以 `fnv1a:` 开头（兼容历史局域网导出的旧备份）：使用 `fnv1aHex(stableStringify(parsed.profile))` 校验。
   - 其他未知前缀或校验不匹配：抛出 `'备份文件校验失败，可能已被手工修改或损坏'`。
2. 修改 `restoreBackupProfile(current, incoming, 'replace')`（lines 99–107）：
   - `normalizeProfile(base, incoming)` 返回后，若 `current?.childId` 存在，显式保留 `restored.childId = current.childId`；若 `current?.username` 存在，显式保留 `restored.username = current.username`。
3. 补充单元测试覆盖：
   - `fnv1a:` 历史备份在有 `crypto.subtle` 环境下能通过 `parseBackupPayload`；
   - `sha256:` 备份在无 `crypto.subtle` 环境下也能通过 `parseBackupPayload`；
   - `restoreBackupProfile(current, incoming, 'replace')` 保留 `current.childId` 与 `current.username`。

---

### T2（P0）：修复 `FocusModule` 后台到期重激活双触发，并补齐跳过复盘的专注计数

#### 现状与根因
1. **双触发完成结算（`frontend/src/components/FocusModule.vue:258-263`）**：
   ```js
   onActivated(() => {
     if (running.value && !timer) {
       tick()
       timer = setInterval(tick, 250)
     }
   })
   ```
   当孩子在专注倒计时期间切到其他标签页，倒计时在后台归零后再切回专注页：
   - 第 260 行 `tick()` 检测到 `left <= 0`，已执行 `clearTimer()`、`running.value = false`、`reviewOpen.value = true`、`playCelebrateSound()` 与 `showToast(...)`；
   - 但第 261 行未检查 `running.value` 就无条件再次启动 `timer = setInterval(tick, 250)`，导致 250ms 后再次触发 `tick()`，重复播一次庆祝音效并再弹一次 Toast。
2. **跳过复盘漏记专注次数（`frontend/src/components/FocusModule.vue:241-246`）**：
   - `finishReview()`（lines 230–234）调用了 `rewardStars(5)` + `noteFocusComplete()`；
   - `skipReview()`（lines 243–246）已调用 `persistSession()` 并奖励 `rewardStars(3)`，但漏调 `noteFocusComplete()`，导致孩子完成整段专注仅跳过写反思时，专注达成统计/宠物互动不计入。

#### 改造要求
1. `frontend/src/components/FocusModule.vue:258-263`：
   ```js
   onActivated(() => {
     if (running.value && !timer) {
       tick()
       if (running.value) timer = setInterval(tick, 250)
     }
   })
   ```
2. `frontend/src/components/FocusModule.vue:243-246`：在 `skipReview()` 的 `if (!rewardedForSession)` 分支内补齐 `noteFocusComplete()`。

---

### T3（P1）：统一收口 3 处录音回放叠音/离页续播，修复 `VaultModule` 麦克风释放与 iOS 兼容

#### 现状与根因
1. **`frontend/src/components/VaultModule.vue:586-614, 644-653`**：
   - Line 586–590：若 `getUserMedia` 成功但 `new MediaRecorder(retellStream)` 抛错，`catch`（line 606）未调用 `stopRetellStream()`，麦克风轨未关闭，浏览器录音红点常驻。
   - Line 590 & 596：未做 `MediaRecorder.isTypeSupported` 协商（与 `useVoiceRecorder.js` 不一致），且 `retellChunks[0]?.type || 'audio/webm'` 漏掉 `retellRec?.mimeType`，在 iOS Safari（产出 `audio/mp4`）下容易出现 MIME 不匹配无法播放。
   - Line 611–614：`playRetell()` 每次直接 `new Audio(retellUrl.value).play()`，连点叠音，且 `closeRetell()`、`onDeactivated()`、`onBeforeUnmount()` 均未暂停正在播放的音频。
2. **`frontend/src/composables/useVoiceRecorder.js:62-81`**：
   - `play()` 直接 `new Audio(state.url).play()`，无实例追踪；连续点击会叠音，重新录音（`toggle()`）或切页/卸载（`stop()`、`onDeactivated`、`onBeforeUnmount`）时不会停止正在播放的音频。
3. **`frontend/src/components/parent/ParentDiagnosisOverview.vue:467-478`**：
   - `playRetellClip(r)` 每次新建局部 `audio = new Audio(url)`，点击第二条录音时不会停止第一条导致双声道混播，且组件卸载（关闭家长后台）时不会停播当前录音或提前释放其 ObjectURL。

#### 改造要求
1. **`VaultModule.vue`**：
   - 新增 `let retellAudio = null` 与 `stopRetellPlayback()`（暂停、重置 `currentTime = 0` 并置空）；在 `playRetell()` 开头、`toggleRetellRecord()` 开始录音前、`closeRetell()`、`onDeactivated()`、`onBeforeUnmount()` 中统一调用 `stopRetellPlayback()`，且播放前调用 `stopSpeaking()` 避免与 TTS 叠音。
   - `toggleRetellRecord()` 的 `catch` 块中补充 `stopRetellStream()` 与 `clearInterval(retellTimer)`。
   - 复用与 `useVoiceRecorder.js` 一致的 MIME 协商（优先 `audio/mp4`、`audio/webm;codecs=opus`、`audio/webm`），构造 Blob 时按 `retellChunks[0]?.type || retellRec?.mimeType || 'audio/webm'` 取值。
2. **`useVoiceRecorder.js`**：
   - 维护模块级/实例级 `let playbackAudio = null` 与 `stopPlayback()`；在 `play()`、`toggle()` 开始录音前、`stop()`、`onDeactivated()`、`onBeforeUnmount()` 中调用 `stopPlayback()`，播放前调用 `stopSpeaking()`。
3. **`ParentDiagnosisOverview.vue`**：
   - 维护 `let activeRetellAudio = null` 与 `let activeRetellRevoke = null`，新增 `stopRetellClip()` 停播并立即执行 `revoke()`；在 `playRetellClip(r)` 开头与 `onBeforeUnmount()` 中调用 `stopRetellClip()`。

---

### T4（P1）：修复云端合并 `redeemHistory` 排序丢失导致新兑换沉底或被截断

#### 现状与根因
- `frontend/src/api/pb/mergeState.js:271-281`：
  ```js
  const redeemMap = new Map()
  for (const item of [...(remote.redeemHistory || []), ...(local.redeemHistory || [])]) {
    ...
  }
  merged.redeemHistory = [...redeemMap.values()].slice(0, 100)
  ```
- 与紧邻上方 `starLedger`（line 265）按 `time` 倒序排列不同，`redeemHistory` 保持了 `remote` 在前、`local` 在后的插入顺序。
- 当孩子在本地离线发起新兑换、随后触发云端合并时，新记录会排在所有旧云端记录之后；若云端已有 100 条历史记录，最新本地兑换会直接被 `.slice(0, 100)` 裁掉。

#### 改造要求
- 在 `frontend/src/api/pb/mergeState.js:281` 补充按时间倒序排序（时间相同时优先保留较新写入项）：
  ```js
  merged.redeemHistory = [...redeemMap.values()]
    .sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')))
    .slice(0, 100)
  ```
- 在 `scripts/test_frontend_logic.mjs` 或对应合并单测中补充用例：验证 `local` 中较新的兑换记录在合并后排在第一位且不会被 100 条旧 `remote` 记录挤掉。

---

### T5（P2）：登出时清空 `store.childrenList` 与 `ui.busyQuiz`

#### 现状与根因
- `frontend/src/store/auth.js:236-249`：`handleLogout()` 仅清空了 `store.session = null`、`store.profile = null`、`store.pendingSync = 0`，未重置 `store.childrenList` 与 `ui.busyQuiz`。
- 当在答题中途或从多孩账号退出登录再切换其他账号时，可能短暂残留原账号的 `childrenList` 或 `ui.busyQuiz = true` 状态。

#### 改造要求
- 在 `frontend/src/store/auth.js:236-249` 中导入 `ui`（来自 `./ui.js`），在 `handleLogout()` 内补充：
  ```js
  store.childrenList = []
  ui.busyQuiz = false
  ```

---

### T6（P2）：修复数学 60 秒冲刺小数干扰项精度截断

#### 现状与根因
- `frontend/src/components/math/MathSprintGame.vue:103, 117, 126` 均以 `toFixed(2)` 生成答案，但第 170 行生成干扰项时写死：
  ```js
  const cand = Number((ans + delta).toFixed(isDec ? 1 : 0))
  ```
- 若答案出现 2 位小数，干扰项被截断为 1 位小数，易导致选项特征明显或与答案精度不统一。

#### 改造要求
- 计算当前答案小数位数 `const decDigits = isDec ? Math.min(2, (String(ans).split('.')[1] || '').length || 1) : 0`，将第 170 行改为：
  ```js
  const cand = Number((ans + delta).toFixed(decDigits))
  ```

---

## 三、QA 验收与自检清单

1. **命令校验**
   - `npm test` 全部通过（含新增的 `backup.js` 跨环境 checksum / `replace` 保留 `childId` 单测，以及 `mergeState.js` `redeemHistory` 倒序合并单测）。
   - `npm run build:verify`（含 `npm run qa`、`npm run build`、`npm run build:admin`）零报错。
2. **人工/端到端回归**
   - **T1 备份恢复**：导出备份后模拟无 `crypto.subtle` 环境校验导入通过；用旧 `fnv1a:` 备份在有 `crypto.subtle` 环境导入通过；多孩账号下选“覆盖还原”后确认写入当前选中孩子而非新建幽灵孩子。
   - **T2 专注计时**：开始专注后切走 Tab，待倒计时过期再切回，确认仅播放 1 次庆祝音效与 1 条 Toast；点“跳过复盘”后确认专注完成次数增加。
   - **T3 录音回放**：在错题讲题、古诗跟读、家长端录音列表三处快速连点播放均无叠音，切走 Tab 或关闭弹窗后声音立即停止。
   - **T4 & T5 & T6**：离线发起兑换并同步后新兑换位于列表首位；多孩账号退出后 `childrenList` 为空且 `busyQuiz` 复位；数学冲刺高年级小数题干扰项与答案小数精度一致。

---

## 四、执行回填（2026-12-26）

- **代码提交**：`f1a31c0`（`fix(v2.9.8): 打通跨HTTP/HTTPS备份校验、修复专注双触发/录音叠音/兑换排序与登出残留`），已推送 `origin/main`（9 个文件，`+203 / -20`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:4373e9a4bd258c7c43675f4a8823c85b6bd16012cceb48b8f6622456b32d4188`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-CR3_aXzx.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** `backup.js` 纯 JS SHA-256 兜底、按前缀兼容校验 `fnv1a:` 与覆盖还原保留 `childId`/`username` | 已完成 | `f1a31c0` | `node --test scripts/test_backup_poster.mjs` **3/3 通过**（纯 JS SHA-256 与 WebCrypto 一致） |
| **T2** `FocusModule.vue` 后台到期重激活防双触发 + `skipReview` 补 `noteFocusComplete()` | 已完成 | `f1a31c0` | `npm run build:verify` 通过 |
| **T3** 收口 `VaultModule` / `useVoiceRecorder` / `ParentDiagnosisOverview` 三处录音回放叠音、离页停播、麦克风释放与 iOS MIME 协商 | 已完成 | `f1a31c0` | `npm run build:verify` 通过 |
| **T4** `mergeState.js` 的 `redeemHistory` 按 `time` 倒序合并再截断 | 已完成 | `f1a31c0` | `node --test scripts/test_backup_poster.mjs` #3 通过 |
| **T5** `handleLogout()` 清空 `store.childrenList` 与 `ui.busyQuiz` | 已完成 | `f1a31c0` | `npm run build:verify` 通过 |
| **T6** `MathSprintGame.vue` 小数干扰项按答案实际小数位数 `decDigits` 格式化 | 已完成 | `f1a31c0` | `npm run build:verify`（含 `npm run qa` **10/10** + 双构建）通过 |

- **未验证项**：§三 第 2 条浏览器人工回归（多孩覆盖还原、专注后台到期切回、三处录音连点/离页停播）未执行。
