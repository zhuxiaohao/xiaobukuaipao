# 小步成长乐园（xiaobukuaipao）V2.9.13 细节打磨 Agent 开发文档

- **基线快照**：`commit c7a7374df353780797cab9767c4215de321f7cb1`
- **适用范围**：`frontend/src/components/VaultModule.vue`、`frontend/src/store/gamification.js`、`frontend/src/store/learning.js`、`frontend/src/utils/learningDiagnosis.js`、`frontend/src/utils/papers/paperHistory.js` 及对应单元测试（`scripts/test_frontend_logic.mjs`）
- **验证命令**：
  - `npm test`
  - `npm run build:verify`

---

## 任务清单与回填状态表

| 编号 | 优先级 | 目标模块 | 核心问题 | 状态 | Commit | 验证结果 |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | P0 | `VaultModule.vue` | 讲题录音保存缺防重入与 `refKey` 幂等保护；中途关闭/失活时 `MediaRecorder.onstop` 触发幽灵提示与孤儿 Blob URL 泄漏 | 已完成 | `2847137` | 新增 V2.9.13 T1 单测通过（`savingRetell` 锁与按钮禁用、`refKey: retell:${q.id}` 幂等、`stopRetellStream(true)` 清空 `onstop`/`ondataavailable`、四处收口调用与 `URL.revokeObjectURL`）；`npm test` 77/77；`npm run build:verify` 通过（QA 10/10 + 双构建） |
| T2 | P0 | `gamification.js` / `learning.js` | `feedPet()` 失败时仍累加 `petFeedCount`；`recordChallengeResult()` 闯关 0 星失败时仍累加 `challengeCount` | 已完成 | `2847137` | 新增 V2.9.13 T2 单测通过（真实调用 `feedPet` 验证库存为 0/免费已用完失败时计数不变、成功 +1；`recordChallengeResult` 历史 3 星本次 0 星不加计数、本次 1 星 +1）；`npm test` 77/77；`npm run build:verify` 通过 |
| T3 | P1 | `learningDiagnosis.js` / `paperHistory.js` | 试卷薄弱项诊断丢弃 `paperHistory` 键名导致 `id` 撞车与 `paperId` 丢失；`savePaperRecord()` 缺 `extra` 时清空原元字段 | 已完成 | `2847137` | 新增 V2.9.13 T3 单测通过（无 `extra` 二次写入保留 `subject/termId/title`；同科两套低分卷生成唯一 `paper_hist:<paperId>` 且 `payload.paperId` 正确）；`npm test` 77/77；`npm run build:verify` 通过 |

---

## T1（P0）：`VaultModule.vue` 讲题录音幂等防刷、防重入与孤儿回调清理

### 现状与根因

1. **无限刷星 + 并发双写（`frontend/src/components/VaultModule.vue:367-373, 646-672`）**
   - `saveRetell()` 是异步函数（需 `await saveRecording(...)` 写 IndexedDB），但未加提交锁，双击“保存 (+3⭐)”会并发写入两条重复录音并触发两次 `rewardStars(3)`。
   - 第 665 行直接调用 `rewardStars(3)`，既未传学科 `subject`（导致不归属学科宠物经验/果蔬），也未传 `refKey`，对同一道错题反复录 1 秒即可无限领取 `+3⭐`。
2. **中途关闭或切 Tab 产生孤儿 Blob URL 与幽灵 Toast（`frontend/src/components/VaultModule.vue:562-590, 612-620, 674-685`）**
   - `openRetell(q)`（562–570 行）清空 `retellUrl.value = ''` 前未调用 `URL.revokeObjectURL(retellUrl.value)`。
   - `closeRetell()`、`onDeactivated()`、`onBeforeUnmount()` 在录音进行中调用 `stopRetellStream()`，而 `stopRetellStream()` 调用 `retellRec.stop()` 后会异步触发 `retellRec.onstop`（612–620 行）：此时弹窗已关闭（`retelling.value === null`），回调却仍执行 `URL.createObjectURL(retellBlob)`（泄漏且不再释放）并弹出 `showToast('🎙️ 录好啦，点“听我讲的”检查一下')`。

### 改动方案

1. 在 `frontend/src/components/VaultModule.vue` 中新增 `const savingRetell = ref(false)`，并在模板第 367–373 行的保存按钮上绑定 `:disabled="savingRetell"` 与加载态文案（如 `{{ savingRetell ? '保存中…' : '✅ 保存 (+3⭐)' }}`）。
2. 修改 `stopRetellStream(discard = false)`（583–590 行）：
   - 当 `discard === true` 时，在调用 `retellRec.stop()` 之前先置空 `retellRec.ondataavailable = null` 与 `retellRec.onstop = null`，并将 `retellChunks = []`；随后再停止 recorder 与所有 MediaStream tracks。
   - 在 `openRetell(q)`、`closeRetell()`、`onDeactivated()`、`onBeforeUnmount()` 中统一调用 `stopRetellStream(true)`；同时在 `openRetell(q)` 开头若 `retellUrl.value` 非空先 `URL.revokeObjectURL(retellUrl.value)`。
   - 在 `toggleRetellRecord()` 主动点“停止录音”时调用 `stopRetellStream(false)`（保持正常触发 `onstop` 生成试听音频）。
3. 修改 `saveRetell()`（646–672 行）：
   - 开头增加 `if (savingRetell.value || !retellBlob || !retelling.value) return`，置 `savingRetell.value = true`，在 `finally` 中恢复 `savingRetell.value = false`。
   - 将 `rewardStars(3)` 改为：
     ```js
     const granted = rewardStars(3, q.subject || null, {
       refKey: `retell:${q.id}`,
       reason: '错题讲题录音',
     })
     ```
   - 根据 `granted` 区分提示文案：
     - `granted === true`：`'🎉 讲题录音已保存，+3⭐ 爸爸妈妈可以在家长后台听到'`
     - `granted === false`：`'🎉 讲题录音已保存，爸爸妈妈可以在家长后台听到（本题讲题奖励已领过）'`

### 验收标准

- 同一道错题首次保存讲题录音获得 `+3⭐`；再次录音并保存仍可正常更新录音记录，但不再重复发星，且 Toast 文案准确反映“已领过”。
- 连点“保存”按钮期间按钮禁用，只生成 1 条录音记录。
- 正在录音时直接点击“关闭”、按 `Esc` 或切换底部 Tab，不弹出“录好啦”提示，且无残留 Blob URL 泄漏。

---

## T2（P0）：每日任务计数污染修复（喂食失败 / 闯关 0 星失败）

### 现状与根因

1. **`feedPet()` 失败仍累加 `petFeedCount`（`frontend/src/store/gamification.js:311-339`）**
   - 第 316–317 行在校验目标食物库存（318–330 行）以及当日免费喂食是否已用完（331–333 行）**之前**，就无条件执行了 `extra.petFeedCount = (extra.petFeedCount || 0) + 1`。
   - 结果：当食物库存为 0 或今日免费喂食已用完，函数虽然返回 `{ ok: false, reason: ... }`，但 `extra.petFeedCount` 已被递增，直接刷满每日“喂养宠物”任务。
2. **`recordChallengeResult()` 闯关失败仍累加 `challengeCount`（`frontend/src/store/learning.js:75-92`）**
   - 第 80–83 行先计算历史最高星数 `nextStars = Math.max(prevStars, curStars)`，随后写 `if (nextStars >= 1) extra.challengeCount = (extra.challengeCount || 0) + 1`。
   - 结果：对于历史已通关（`prevStars >= 1`）的关卡，今天重玩但本次 0 星失败（`stars = 0`）时，因为 `nextStars` 取了历史值 `prevStars >= 1`，仍会被误计为今日完成一次闯关。

### 改动方案

1. **`frontend/src/store/gamification.js:311-339`**
   - 删除第 316–317 行前置的 `ensureDailyExtra` 与 `extra.petFeedCount++`。
   - 仅在真正喂食成功的两条分支中递增 `petFeedCount`：
     - `if (avail)` 分支（扣减库存后、调用 `saveProfile()` 前）执行：
       ```js
       const extra = ensureDailyExtra(p)
       extra.petFeedCount = (extra.petFeedCount || 0) + 1
       ```
     - 免费喂食分支（确认 `p.pet.lastFedDate !== today` 并赋值 `p.pet.lastFedDate = today` 后）执行同样的递增逻辑。
2. **`frontend/src/store/learning.js:75-92`**
   - 将本次星数单独提取为常量：
     ```js
     const curStars = Math.max(0, Math.min(3, Number(stars) || 0))
     const nextStars = Math.max(prevStars, curStars)
     const extra = ensureDailyExtra(p)
     if (curStars >= 1) extra.challengeCount = (extra.challengeCount || 0) + 1
     ```

### 验收标准

- 调用 `feedPet('math_fruit')` 且库存为 0，或同日第二次调用无参 `feedPet()`（无库存食物）返回 `{ ok: false }` 时，`dailyExtra.petFeedCount` 保持不变；成功喂食时 +1。
- 已通关关卡（`prevStars = 3`）本次以 `stars = 0` 结算时，`dailyExtra.challengeCount` 不增加；以 `stars >= 1` 结算时 +1。

---

## T3（P1）：`learningDiagnosis.js` 试卷诊断键名保留与 `paperHistory.js` 元字段防覆盖

### 现状与根因

1. **`learningDiagnosis.js` 丢弃 `paperHistory` 键名（`frontend/src/utils/learningDiagnosis.js:101-127`）**
   - `savePaperRecord()` 将每套卷成绩以 `profile.paperHistory[paperId] = { bestScore, bestStars, attempts, perfect, subject, termId, title, lastAt }` 写入字典，值对象内不含 `id` 字段。
   - `buildLearningDiagnosis()` 第 103–105 行使用 `Object.values(p.paperHistory)` 展平，直接丢弃了键名 `paperId`：
     - 第 116 行 `id: \`paper_hist:${rec?.id || subj}\`` 退化为 `paper_hist:chinese` / `paper_hist:english` / `paper_hist:math`，同一学科有多套低于 85 分的试卷时产生重复 `id`（导致家长端诊断列表 `v-for :key` 冲突）。
     - 第 125 行 `payload.paperId` 恒为 `undefined`。
2. **`paperHistory.js` 更新成绩时丢失元字段（`frontend/src/utils/papers/paperHistory.js:6-18, 37-49`）**
   - `savePaperRecord()` 第 37 行通过 `const prev = getPaperRecord(profile, paperId)` 读取旧记录，但 `getPaperRecord()` 返回对象仅包含 `bestScore / bestStars / attempts / perfect / lastAt`，不包含 `subject / termId / title`。
   - 因此第 45–47 行 `subject: extra.subject || prev.subject || ''` 中的 `prev.subject`、`prev.termId`、`prev.title` 永远是 `undefined`；若后续某处调用 `savePaperRecord(profile, paperId, score)` 未重复传入 `extra`，原有 `subject / termId / title` 会被静默清空。

### 改动方案

1. **`frontend/src/utils/learningDiagnosis.js:101-106`**
   - 将对象转数组改为保留键名：
     ```js
     const paperHistory = Array.isArray(p.paperHistory)
       ? p.paperHistory
       : p.paperHistory && typeof p.paperHistory === 'object'
         ? Object.entries(p.paperHistory)
             .filter(([, rec]) => rec && typeof rec === 'object')
             .map(([id, rec]) => ({ id, ...rec }))
         : []
     ```
2. **`frontend/src/utils/papers/paperHistory.js:37-50`**
   - 在 `savePaperRecord()` 中同时读取原始记录 `const rawPrev = profile.paperHistory[paperId] || {}`，第 45–47 行改为：
     ```js
     subject: extra.subject || rawPrev.subject || '',
     termId: extra.termId || rawPrev.termId || '',
     title: extra.title || rawPrev.title || '',
     ```

### 验收标准

- 同一学科（如语文）有两套低于 85 分的 `paperHistory` 记录时，`buildLearningDiagnosis()` 生成的两条 `weakItems` 拥有各自唯一的 `id`（`paper_hist:<paperId>`）和正确的 `payload.paperId`。
- 对已有 `subject / termId / title` 的记录再次调用 `savePaperRecord(profile, paperId, 92)`（不传 `extra`）时，原有 `subject / termId / title` 完整保留。

---

## 单元测试补充与最终验收

在 `scripts/test_frontend_logic.mjs` 中补充针对性回归用例：

1. `savePaperRecord` 无 `extra` 二次写入保留 `subject / termId / title`。
2. `buildLearningDiagnosis` 面对同科多条 `paperHistory` 对象条目时，产出不重复的 `paper_hist:<paperId>` 与正确的 `payload.paperId`。
3. 源码静态断言或逻辑单测覆盖：`gamification.js` 的 `feedPet` 失败分支不递增 `petFeedCount`；`learning.js` 的 `recordChallengeResult` 按 `curStars >= 1` 判定 `challengeCount`；`VaultModule.vue` 的 `saveRetell` 带 `refKey: \`retell:${q.id}\`` 与 `savingRetell` 锁。

全部完成后执行并确认全部通过：

```bash
npm test
npm run build:verify
```

---

## 执行回填（2026-12-27）

- **代码提交**：`2847137`（`fix(v2.9.13): 修复讲题录音防刷与孤儿回调、每日任务计数污染及试卷诊断键名丢失`），已推送 `origin/main`（6 个文件，`+231 / -19`）。
- **线上部署**：`npm run publish`（两段式发布）成功；镜像 `xiaobu-backend:2.0` `sha256:d530626e20532bfdd18f983526402e573863347b79a8ad58f1b6cce9157eb480`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-DpEYIT9o.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** `VaultModule.vue` 讲题录音保存防重入、`refKey` 幂等与孤儿回调/Blob URL 清理 | 已完成 | `2847137` | 新增 V2.9.13 T1 单测通过：`savingRetell` 锁与按钮 `:disabled`、`rewardStars(3, q.subject \|\| null, { refKey: retell:${q.id} })`、按 `granted` 区分“已领过”文案、`stopRetellStream(discard)` 置空 `ondataavailable/onstop` 并清空 `retellChunks`、`openRetell/closeRetell/onDeactivated/onBeforeUnmount` 均走 `stopRetellStream(true)`、`openRetell` 释放旧 URL；`npm test` 77/77；`npm run build:verify` 通过（QA 10/10 + 双构建） |
| **T2** `feedPet()` 仅成功分支累加 `petFeedCount`；`recordChallengeResult()` 按本次 `curStars >= 1` 累加 `challengeCount` | 已完成 | `2847137` | 新增 V2.9.13 T2 单测通过：真实调用 `feedPet`（库存为 0、免费喂食已用完、成功喂食、跨天重置各分支计数正确）、`recordChallengeResult`（历史 3 星本次 0 星不加计数、本次 1 星 +1）及源码断言仅两条成功分支递增；`npm test` 77/77；`npm run build:verify` 通过 |
| **T3** `buildLearningDiagnosis()` 保留 `paperHistory` 键名；`savePaperRecord()` 从原始记录保留 `subject/termId/title` | 已完成 | `2847137` | 新增 V2.9.13 T3 单测通过：无 `extra` 二次写入保留 `subject/termId/title`；同科两套低于 85 分卷生成唯一 `paper_hist:<paperId>` 且 `payload.paperId` 正确；`npm test` 77/77；`npm run build:verify` 通过 |

- **未验证项**：浏览器人工回归（讲题录音弹窗连点保存、录音中关闭/Esc/切 Tab 的界面表现、喂食失败与闯关 0 星后的每日任务面板、家长端诊断列表 `v-for` 渲染）未在本机浏览器执行，仅完成单测、构建与线上资源/健康检查验证。
