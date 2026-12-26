# 小步成长乐园 V2.9.4 Agent 开发文档：深色模式对比度修复、交卷防误触与细节打磨

**适用基线**：`zhuxiaohao/xiaobukuaipao`（`commit 52a5886fd15e767c602950f899ee0bd125885cfe`）  
**目标**：在 V2.9.3 基础上完成第二轮深度细节打磨，彻底解决 **7 项高感知体验与边界缺陷**（深色模式浅色底白字不可读、深色模式打印成黑灰纸、试卷未答完误触交卷直接判分灌错题、静音开关刷新失效、13 处定时器与自然拼读音频泄漏、单词测验弹窗无 Esc 关闭、答题中途切学期无提示丢进度）。

---

## 1. 问题总览与优先级

| 编号 | 优先级 | 模块 | 实测问题 | 根因定位 |
|---|---|---|---|---|
| **G1** | P0 | 深色模式 & A4 打印 | ① 暗色下 `bg-amber-50/stone-100/indigo-50` 等浅色底仍为亮色，但 `.text-stone-800` 已被改为白字 → **白字白底完全看不清**；② 暗色下点打印 A4 卷会把黑灰底印出来 | `frontend/src/style.css:47-69` 仅覆写 `.bg-white` 且未限制 `@media screen`；`ChineseReadingLab.vue` 与 `ChineseWritingCoach.vue` 残留 `bg-[#FFFDF7]` |
| **G2** | P0 | 数学/语英互动卷 | 答题中途误点「交卷」无任何确认，直接判低分并把所有未写空题批量灌进错题本 | `MathPaperRunner.vue:278` 与 `SubjectPaperRunner.vue:380` 的 `submitPaper()` 均缺少未作答题数二次确认 |
| **G3** | P1 | 全局音频 | 晚上开启静音后一刷新页面就恢复出声 | `frontend/src/utils/audio.js:18-20` 的 `audioState.muted` 硬编码 `false`，未持久化至 `localStorage` |
| **G4** | P1 | 算理实验室 & 拼读 | 13 个组件存在未清理的 `setTimeout`，切页后可能触发幽灵回调；`PhonicsLab.vue` 切走不关朗读 | `ScrollPillBar.vue`、10 个 `math-interactive/*.vue` 等缺少 `clearTimeout`；`PhonicsLab.vue` 缺少 `onBeforeUnmount/onDeactivated(stopSpeaking)` |
| **G5** | P1 | 英语单词测验弹窗 | 按 `Esc` 键无法关闭测验弹窗，无焦点管理 | `frontend/src/components/english/vocab/VocabQuizModal.vue` 是全站唯一漏接 `useDialogA11y` 的 `role="dialog"` |
| **G6** | P2 | 顶栏切学期保护 | 试卷做到一半误点顶栏切换学期，当前答题进度直接清空无提示 | `AppHeader.vue:111` 的 `onPickTerm` 未感知答题进行态 |
| **G7** | P2 | QA 门禁 | 缺少针对上述 6 项细节的防回归校验 | `scripts/qa-check-all.mjs` 补充静态断言 |

---

## 2. 逐项详细改造规格

### G1（P0）：彻底修好深色模式对比度 + 隔离 `@media print`

1. **清理最后 2 处硬编码浅米黄底**：
   - 将 `frontend/src/components/chinese/ChineseReadingLab.vue` 与 `frontend/src/components/chinese/ChineseWritingCoach.vue` 中的 `bg-[#FFFDF7]` 替换为 `bg-[var(--xb-surface)]`。
2. **用 `@media screen` 包裹全部 `html[data-theme='dark']` / `html[data-theme='green']` 覆写规则**（`frontend/src/style.css:43-69`）：
   - 这样 `@media print` 触发时浏览器自动忽略暗色覆写，A4 练习纸 100% 保证纯白底黑字，绝不印出黑灰纸。
3. **补全 `html[data-theme='dark']` 下浅色容器、渐变条、表单控件与深色文字阶的完整映射**：
   - 在 `@media screen` 内为 `html[data-theme='dark']` 补充：
     - **中性浅灰底**（`.bg-stone-50`、`.bg-stone-100`）→ `background-color: var(--xb-surface-soft) !important;`
     - **彩色浅色底**（`.bg-amber-50`、`.bg-amber-100`、`.bg-sky-50`、`.bg-sky-100`、`.bg-indigo-50`、`.bg-indigo-100`、`.bg-rose-50`、`.bg-rose-100`、`.bg-emerald-50`、`.bg-emerald-100`、`.bg-violet-50`、`.bg-violet-100`、`.bg-orange-50`、`.bg-red-50`、`.bg-teal-50`、`.bg-purple-50` 及常见带透明度变体 `/60`、`/70`、`/80`、`/50`、`/30`）→ 统一压暗为柔和暗底（如 `#2f2a27` 或对应低饱和暗色 tint，避免与白字撞色）；
     - **浅色渐变头部横幅**（`.from-indigo-50`、`.from-sky-100`、`.from-amber-50`）→ 压暗为柔和深色渐变背景 `background-image: none !important; background-color: var(--xb-surface-soft) !important;`；
     - **深色文字阶提亮**（`.text-indigo-950`、`.text-indigo-900`、`.text-sky-900`、`.text-amber-950`、`.text-amber-900`、`.text-amber-800`、`.text-emerald-900`、`.text-emerald-800`、`.text-rose-900`、`.text-rose-800`、`.text-violet-950`、`.text-red-800`、`.text-stone-600`）→ 提亮为高对比度浅色（如 `#f5f0e8` / `#e7dfd5`），确保所有标题、按钮文字与暗底对比度 ≥ 4.5:1；
     - **彩色边框压暗**（`.border-amber-200`、`.border-sky-200`、`.border-indigo-200`、`.border-rose-200`、`.border-emerald-200`、`.border-red-100`、`.border-red-200`）→ 压暗为低眩光边框色（如 `#57534e` 或对应暗色半透明边框）；
     - **表单控件**（`input`, `select`, `textarea`）→ `background-color: var(--xb-surface-soft); color: var(--xb-fg); border-color: var(--xb-border);`。
   - **验收**：切到深色模式后逐一检查「乐园首页、数学互动卷大厅、错题怪兽战斗弹窗、今日必复习、语文阅读、家长后台、A4 打印预览」，确认零白字白底、零黑字黑底，且打印预览恢复白纸黑字。

---

### G2（P0）：数学互动卷与语文/英语模拟卷「未答完交卷」防误触二次确认

1. **`frontend/src/components/math-paper/MathPaperRunner.vue`**：
   - 在 `submitPaper()`（第 278 行）前拆出 `doSubmitPaper()`，由 `submitPaper()` 先计算未作答题数（遍历 `questions.value`，检查对应 `answers[q.id]` 是否为空字符串 / `undefined` / 全空槽位数组）：
     - 若 `unansweredIndices.length === 0`：直接调用 `doSubmitPaper()`；
     - 若 `unansweredIndices.length > 0`：调用 `showModal` 弹窗提示：
       - 标题：`还有 ${unansweredIndices.length} 道题没写完哦`
       - 内容：`第 ${unansweredIndices.slice(0, 5).map(i => i + 1).join('、')} 题${unansweredIndices.length > 5 ? '等' : ''}还没有填答案，现在交卷空题会算错哦！`
       - 按钮 1（主按钮，翡翠绿）：`🔍 去检查第 ${unansweredIndices[0] + 1} 题` → 关闭弹窗并 `goTo(unansweredIndices[0])`；
       - 按钮 2（次按钮，琥珀色）：`仍然交卷` → 关闭弹窗并调用 `doSubmitPaper()`。
   - 同时确认 `doSubmitPaper()` 开头调用 `stopSpeaking()`。
2. **`frontend/src/components/papers/SubjectPaperRunner.vue`**：
   - 对第 380 行 `submitPaper()` 做同等拆分：统计未作答题（`fill` 类型为 `!String(answers[q.id] || '').trim()`，选择题为 `typeof answers[q.id] !== 'number'`）；有空题时弹出 `showModal` 提供「继续检查」与「仍然交卷」两个选项，全部填完则直接交卷。

---

### G3（P1）：全局静音开关持久化至 `localStorage`

- **目标文件**：`frontend/src/utils/audio.js`（第 8–37 行）
- **具体修改**：
  1. 新增常量 `const AUDIO_MUTED_KEY = 'xiaobu_v2_muted'`；
  2. 初始化 `audioState.muted` 时安全读取：
     ```js
     function loadInitialMuted() {
       try {
         return typeof localStorage !== 'undefined' && localStorage.getItem(AUDIO_MUTED_KEY) === '1'
       } catch {
         return false
       }
     }
     export const audioState = reactive({
       muted: loadInitialMuted(),
     })
     ```
  3. `toggleMute()` 切换后同步持久化：
     ```js
     export function toggleMute() {
       audioState.muted = !audioState.muted
       try {
         if (typeof localStorage !== 'undefined') {
           localStorage.setItem(AUDIO_MUTED_KEY, audioState.muted ? '1' : '0')
         }
       } catch {}
       if (audioState.muted) stopSpeaking()
       return audioState.muted
     }
     ```

---

### G4（P1）：清理 13 个组件残留 `setTimeout` 与 `PhonicsLab` 音频卸载清理

1. **`frontend/src/components/PhonicsLab.vue`**：
   - 从 `vue` 引入 `onDeactivated, onBeforeUnmount`，在 `<script setup>` 末尾添加：
     ```js
     onDeactivated(stopSpeaking)
     onBeforeUnmount(stopSpeaking)
     ```
2. **统一收口并清理定时器**：
   - 检查并修复以下 13 个组件中的裸 `setTimeout(...)`，保存 timer 句柄并在重新触发前及 `onBeforeUnmount`（含 `onDeactivated` 若适用）中调用 `clearTimeout`：
     - `frontend/src/components/common/ScrollPillBar.vue`
     - `frontend/src/components/math-interactive/BundleSticksLab.vue`
     - `frontend/src/components/math-interactive/DecimalShiftLab.vue`
     - `frontend/src/components/math-interactive/EquationBalanceLab.vue`
     - `frontend/src/components/math-interactive/FractionAreaLab.vue`
     - `frontend/src/components/math-interactive/FrogNumberLineLab.vue`
     - `frontend/src/components/math-interactive/GeometryCutLab.vue`
     - `frontend/src/components/math-interactive/NumberBondLab.vue`
     - `frontend/src/components/math-interactive/PercentRatioLab.vue`
     - `frontend/src/components/math-interactive/PizzaFractionLab.vue`
     - `frontend/src/components/math-interactive/SolidVolumeLab.vue`
     - `frontend/src/components/parent/ParentDiagnosisOverview.vue`
     - `frontend/src/components/pet/EvolutionGalleryModal.vue`

---

### G5（P1）：补全 `VocabQuizModal.vue` 弹窗无障碍与 `Esc` 关闭

- **目标文件**：`frontend/src/components/english/vocab/VocabQuizModal.vue`
- **具体修改**：
  - 引入 `computed` 与 `useDialogA11y`（`../../../composables/useDialogA11y.js`），添加：
    ```js
    useDialogA11y(
      computed(() => Boolean(props.quiz)),
      () => emit('close'),
    )
    ```
  - 确保弹窗打开时自动聚焦、按 `Esc` 正常触发 `emit('close')` 并恢复原焦点。

---

### G6（P2）：答题中途切换顶栏学期的防丢进度确认

1. **`frontend/src/store/ui.js`**：
   - 在 `ui` 响应式对象中新增 `busyQuiz: false`（表示当前是否处于未交卷且已有作答内容的试卷中）。
2. **`MathPaperRunner.vue` 与 `SubjectPaperRunner.vue`**：
   - 用 `watchEffect` 或 `watch` 将 `ui.busyQuiz` 同步为：`mode === 'quiz'`（或 `!submitted`）且已填答案题数 `> 0`；在 `onBeforeUnmount` / `onDeactivated` / 交卷 / 返回大厅时强制复位 `ui.busyQuiz = false`。
3. **`frontend/src/components/AppHeader.vue`**：
   - 在 `onPickTerm(t)` 中：若 `t.id !== activeTerm.value && ui.busyQuiz`，先关闭下拉菜单并弹出 `showModal` 确认（“当前试卷正在作答中，切换学期会清空本次答题进度，确定切换到「${t.label}」吗？”），用户确认后再重置 `ui.busyQuiz = false` 并执行原切换逻辑。

---

### G7（P2）：补充 V2.9.4 防回归 QA 门禁（`scripts/qa-check-all.mjs`）

在 `scripts/qa-check-all.mjs` 新增静态检查：
1. `frontend/src/style.css` 的 `html[data-theme='dark']` 规则位于 `@media screen` 内，且覆盖 `.bg-amber-50`、`.bg-stone-100`、`input`；
2. `frontend/src/components/chinese/ChineseReadingLab.vue` 与 `ChineseWritingCoach.vue` 不再硬编码 `bg-[#FFFDF7]`；
3. `frontend/src/utils/audio.js` 包含 `xiaobu_v2_muted` 静音持久化；
4. `MathPaperRunner.vue` 与 `SubjectPaperRunner.vue` 均包含未作答题确认（`showModal`）；
5. `VocabQuizModal.vue` 包含 `useDialogA11y`；`PhonicsLab.vue` 包含 `onBeforeUnmount(stopSpeaking)`。

---

## 3. 验收命令与清单

按顺序执行并全部通过：

1. `npm run build:all`（前端 + 管理后台双构建 0 报错）。
2. `npm run qa`（或 `node scripts/qa-check-all.mjs`）全部通过。
3. 浏览器实测：
   - 切换深色模式后，错题怪兽选项按钮、今日必复习题卡、试卷大厅顶部横幅、语文阅读卡片、输入框全部清晰可读，无白字白底；
   - 深色模式下点击「打印 A4 卷」打开系统打印预览，纸张为纯白底黑字；
   - 进入数学或语文试卷只写 1 题就点「交卷」，弹出未写完提醒，点「去检查」能直接跳到第一道空题；
   - 答题中途点顶栏切换学期弹出二次确认，防止误触清空进度；
   - 点击右上角静音后按 F5 刷新，图标保持 `🔇` 不自动出声；
   - 英语单词听音小测弹窗按 `Esc` 可正常关闭。

---

## 4. 执行回填（2026-12-26）

- **代码提交**：`ebea55f`（`fix(v2.9.4): 深色模式对比度与打印隔离、交卷/切学期防误触、静音持久化与定时器收口`），已推送 `origin/main`（24 个文件，`+325 / -57`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:4c709fc9906f7f5fa85ab176809de5d5c621ab31c991093a2e3304d90a66b32d`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-Bh4F7LRH.js` 与 `/assets/index-CcmhD1sa.css` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **G1** 深色模式对比度修复 + `@media print` 隔离 + 清除 `bg-[#FFFDF7]` | 已完成 | `ebea55f` | `qa-check-all.mjs` Gate 7/7 与 `npm run build:all` 通过 |
| **G2** 数学与语/英互动卷未答完交卷二次确认 | 已完成 | `ebea55f` | `qa-check-all.mjs` Gate 7/7 校验 `showModal` 通过 |
| **G3** 全局静音开关持久化至 `localStorage`（`xiaobu_v2_muted`） | 已完成 | `ebea55f` | `qa-check-all.mjs` Gate 7/7 通过 |
| **G4** `PhonicsLab` 音频卸载清理 + 13 个组件定时器接入 `useManagedTimers` | 已完成 | `ebea55f` | `qa-check-all.mjs` Gate 7/7 与 `npm run build:all` 通过 |
| **G5** `VocabQuizModal.vue` 接入 `useDialogA11y` 与 `Esc` 关闭 | 已完成 | `ebea55f` | `qa-check-all.mjs` Gate 7/7 通过 |
| **G6** 顶栏切学期 `ui.busyQuiz` 防丢进度二次确认 | 已完成 | `ebea55f` | `npm run build:all` 与 `check_bundle_budget.mjs` 通过 |
| **G7** QA 防回归门禁 | 已完成 | `ebea55f` | `npm run qa` **10/10 通过**；`check_bundle_budget.mjs` 通过（主入口 `raw=92.10 kB / gzip=28.72 kB`） |

- **未验证项**：§3 第 3 条浏览器人工走查（暗色对比度与 A4 打印预览白底黑字、交卷/切学期弹窗跳转、静音 F5 持久化、`Esc` 关弹窗）未执行。
