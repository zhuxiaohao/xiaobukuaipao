# 小步成长乐园 V2.9.12 细节打磨 Agent 开发文档

> **基线提交**：`f52e2c890685219a8478404d5c6478056ce3e237`（已合入 V2.9.11）  
> **定位**：第十轮源码级深度打磨，聚焦古诗与汉字描红打卡缺幂等 `refKey` 可无限连点刷星、跨学科艾宾浩斯复习结算虚假显示星星与征服反馈错判，以及看图写话/作文一键永久删除缺少二次确认。  
> **实施原则**：零猜测、最小侵入、全部变更附对应单测并走完构建验证。

---

## 一、问题总览与优先级

| 优先级 | 编号 | 问题摘要 | 涉及文件 |
| :--- | :--- | :--- | :--- |
| P0 | T1 | 古诗打卡（`ChinesePoemVault`）与汉字描红打卡（`ChineseHanziWriter`）均缺少按日幂等 `refKey`，孩子可反复点击同一首诗或同一个字无限刷 `+2⭐`、刷满今日语文打卡和宠物嫩叶 | `frontend/src/components/chinese/ChinesePoemVault.vue`、`frontend/src/components/chinese/ChineseHanziWriter.vue` |
| P0 | T2 | `UnifiedReviewRunner` 存在 3 处逻辑缺陷：① 0 题答对仍发 `+1⭐` 且同日二刷被 `refKey` 拦截后仍展示虚假星星数；② 反馈判断 `current.value.srsStage >= 5` 读旧快照导致 4→5 阶征服永不提示“已征服归档”；③ 填空判分缺全角/撇号归一化且未调用 `recordStat` | `frontend/src/components/review/UnifiedReviewRunner.vue` |
| P1 | T3 | `ChineseWritingCoach` 作品列表的“删除”按钮紧邻“编辑”且单击直接永久删除孩子写好的作文，无确认弹窗；删除当前正在编辑的作品时也未重置 `editingId`，且保存时直接传入响应式 `parts` 对象 | `frontend/src/components/chinese/ChineseWritingCoach.vue` |

---

## 二、逐项详细改造规范

### T1（P0）：为古诗打卡与汉字描红补齐按日幂等 `refKey`，防止无限连点刷星

#### 现状与根因
1. **`frontend/src/components/chinese/ChinesePoemVault.vue:302-308`**：
   ```js
   function completePoemCheckin() {
     playCelebrateSound()
     launchConfetti()
     recordStat('chinese', true, 'poem')
     rewardStars(2, 'chinese')
     showToast('🎉 古诗打卡成功！+2⭐')
   }
   ```
   连点 20 次按钮就会直接发放 `+40⭐`、增加 20 次今日语文打卡并掉落多份宠物嫩叶。
2. **`frontend/src/components/chinese/ChineseHanziWriter.vue:299-301, 318-321`**：
   - `onComplete`（line 300）与降级画板 `checkinFallbackHanzi`（line 319）均直接调用 `rewardStars(2, 'chinese')`，无任何 `refKey` 去重；尤其降级画板只需画 2 笔即可重复打卡刷星。

#### 改造要求
1. **`ChinesePoemVault.vue:302-308`**：
   - 导入 `todayStr`（来自 `../../store/app.js`）。
   - 生成按日+古诗标题的幂等键：`const title = poem.value?.title || 'unknown'`，`const refKey = \`poem_checkin:\${todayStr()}:\${title}\``。
   - 调用 `const granted = rewardStars(2, 'chinese', { refKey, reason: \`古诗打卡：\${title}\`, skillTrack: 'language' })`：
     - 若 `granted` 为 `true`：执行 `recordStat('chinese', true, 'poem')`、`playCelebrateSound()`、`launchConfetti()`、`showToast('🎉 古诗打卡成功！+2⭐')`；
     - 若 `granted` 为 `false`：仅提示 `showToast('🌟 这首诗今天已经打过卡啦，多读几遍更熟练！')`，不重复发星与刷统计。
2. **`ChineseHanziWriter.vue:296-302, 311-322`**：
   - 导入 `todayStr`，封装共享方法 `grantHanziCheckin(char, successMsg)`：
     - 使用 `refKey: \`hanzi_checkin:\${todayStr()}:\${char}\``、`reason: \`汉字描红：\${char}\``、`skillTrack: 'language'`；
     - 首次达成发放 `+2⭐` 并记 `recordStat('chinese', true)`；当日同字再次完成仅播放鼓励提示（如 `🌟 “${char}”今天已经拿过描红奖励啦，多练一遍字更漂亮！`），不重复发星。

---

### T2（P0）：修复 `UnifiedReviewRunner` 零分给星、二刷虚假星星数与征服阶数判断错位

#### 现状与根因
- `frontend/src/components/review/UnifiedReviewRunner.vue:156-202`：
  1. **零分给星 & 二刷虚假展示（lines 194–198）**：
     ```js
     earnedStars.value = Math.max(1, Math.min(6, Math.ceil(correct.value / 2)))
     rewardStars(earnedStars.value, null, {
       refKey: `srs-review:${todayStr()}`,
       reason: '跨学科艾宾浩斯复习奖励',
     })
     ```
     - 当 `correct.value === 0`（一题没对）时，`Math.max(1, 0)` 依然奖励 `+1⭐`；
     - 当天第 2 次复习时，`rewardStars` 因 `refKey` 返回 `false` 未发星，但 `earnedStars.value` 仍保留正整数，结算卡片误显示“获得 +N⭐”。
  2. **征服提示永不触发（line 168）**：
     - `applyReviewResult(store.profile, current.value, ok, todayStr())` 更新的是 `store.profile` 里的记录，不会改写 `current.value.srsStage`（仍是答前阶段 `4`），导致第 168 行 `current.value.srsStage >= 5` 在 4→5 阶征服时恒为 `false`。
  3. **文本判分与学情统计（lines 161, 164）**：
     - 第 161 行仅 `.trim().toLowerCase()`，缺少全角空格与全角撇号 `’` 归一化；且答题未调用 `recordStat(current.value.subject, ok)`。

#### 改造要求
1. 新增 `normalizeAnswer(s)`（全角空格转半角、全角引号/撇号转半角、压缩多余空白、`trim().toLowerCase()`），用于第 161 行判分。
2. 在 `submit()`（line 164 旁）补充 `if (current.value.subject) recordStat(current.value.subject, ok)`。
3. 第 168 行改为按升级后阶数判断：
   ```js
   const nextStage = Math.min(5, (Number(current.value.srsStage) || 0) + 1)
   feedback.value = `🎉 答对啦！下次复习：${nextStage >= 5 ? '已征服归档' : '按艾宾浩斯节律安排'}`
   ```
4. 修改 `finish()`（lines 192–202）：
   ```js
   const rawStars = correct.value > 0 ? Math.min(6, Math.ceil(correct.value / 2)) : 0
   let granted = false
   if (rawStars > 0) {
     granted = rewardStars(rawStars, null, {
       refKey: `srs-review:${todayStr()}`,
       reason: '跨学科艾宾浩斯复习奖励',
     })
   }
   earnedStars.value = granted ? rawStars : 0
   alreadyClaimed.value = rawStars > 0 && !granted
   ```
   结果页当 `alreadyClaimed` 为 `true` 时显示“今日复习奖励已领取，多复习一遍记得更牢！”，当 `correct === 0` 时不显示奖励星星。

---

### T3（P1）：为看图写话/作文删除增加二次确认弹窗并修复编辑态残留

#### 现状与根因
- `frontend/src/components/chinese/ChineseWritingCoach.vue:156`：
  ```html
  <button type="button" ... @click="deleteWritingWork(w.id)">删除</button>
  ```
  紧挨着“编辑”按钮，误触即刻永久删除整篇作文且无撤销机会；若删掉的正好是当前编辑中的作品（`editingId.value === w.id`），`editingId` 未清空；同时第 230 行 `saveWritingWork({ ..., parts })` 直接传入了响应式 `parts` 引用。

#### 改造要求
1. 从 `../../store/ui.js` 导入 `showModal`，新增 `confirmDeleteWork(w)`：
   - 弹出 `showModal` 确认框（展示作品标题与字数），点击“确认删除”后才调用 `deleteWritingWork(w.id)`；
   - 若 `editingId.value === w.id`，同步清空 `editingId.value = ''` 并提示 `showToast('已删除该篇作品')`。
2. 第 156 行模板改为 `@click="confirmDeleteWork(w)"`。
3. 第 230 行 `saveWritingWork` 调用改为 `parts: { ...parts }`，切断与表单响应式对象的引用共享。

---

## 三、QA 验收与自检清单

1. **命令校验**
   - `npm test` 全部通过（含新增的古诗/汉字 `refKey` 幂等单测及复习结算边界校验）。
   - `npm run build:verify`（含 `npm run qa`、`npm run build`、`npm run build:admin`）零报错。
2. **功能回归用例**
   - **T1 古诗与汉字幂等**：同一天对同一首古诗连点 3 次“打卡”、对同一个汉字在描红画板完成 2 次打卡，均仅第 1 次发 `+2⭐`，后续提示已打卡；换一首诗或换一个字仍正常发 `+2⭐`。
   - **T2 艾宾浩斯复习**：① 全部答错 0 题交卷不发星；② 同日第 2 次复习结束不显示虚假星星数并提示已领取；③ 4 阶条目答对后反馈文案正确显示“已征服归档”。
   - **T3 作文删除确认**：点击作文“删除”弹出确认框，点取消不删除；确认删除当前编辑中的作品后 `editingId` 清空，继续保存会新建作品而非覆写已删 ID。

---

## 四、执行回填（2026-12-27）

- **代码提交**：`f878a39`（`fix(v2.9.12): 补齐古诗汉字打卡幂等、复习结算边界与作文删除确认`），已推送 `origin/main`（5 个文件，`+243 / -29`）。
- **线上部署**：`npm run publish`（两段式发布）成功；镜像 `xiaobu-backend:2.0` `sha256:314348f9b5a8648af43e7da1a3b7cd162d5361aff06dba8d66cd3c31f3050c59`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-ZYB9iU1J.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** `ChinesePoemVault` 与 `ChineseHanziWriter` 增加按日 + 标题/字的 `refKey` 幂等，重复打卡仅提示不发星、不重复记统计 | 已完成 | `f878a39` | `node --test --test-name-pattern="V2\.9\.12" scripts/test_frontend_logic.mjs` 通过（含同诗连点 3 次仅发一次星、换诗/换字可再发星、同字重复描红不发星、组件接线校验）；`npm test` 74/74 通过；`npm run build:verify` 通过 |
| **T2** `UnifiedReviewRunner` 补 `normalizeAnswer` 与 `recordStat`、按升级后阶数判断征服提示、零分不发星并修正二刷虚假星星展示 | 已完成 | `f878a39` | 新增 V2.9.12 T2 单测验证同日二刷 `refKey` 拦截、4 阶答对推进 5 阶并 `mastered=true`、组件结算/归一化/提示接线；`npm test` 74/74 与 `npm run build:verify` 通过 |
| **T3** `ChineseWritingCoach` 删除增加 `showModal` 二次确认、删除当前编辑作品清空 `editingId` 并提示、保存 `parts` 浅拷贝 | 已完成 | `f878a39` | 新增 V2.9.12 T3 单测校验确认弹窗、取消不删、编辑态清空、`parts: { ...parts }`；`npm test` 74/74 与 `npm run build:verify` 通过（`npm run qa` 10/10 + 双构建） |

- **未验证项**：§三 第 2 条浏览器人工回归（古诗/汉字重复打卡 UI、复习三边界结算界面、作文删除确认弹窗与取消/确认操作）未执行，仅完成单测与构建验证。
