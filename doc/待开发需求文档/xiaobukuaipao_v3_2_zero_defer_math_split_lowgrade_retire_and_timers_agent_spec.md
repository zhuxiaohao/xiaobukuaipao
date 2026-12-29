# 小步成长乐园 V3.2 全量清零执行文档（12 学期分包 · 下线低段遗留生成器 · 录音彻底收口 · 定时器收口）

- **执行基线**：`f9c4dc6eabff167e3551294ffd5915d75863d398`（2026-12-29）
- **代码提交**：`203f7b949ed9d70d55be5400cf6bec83f30a9707`（`203f7b9`，32 个文件，+418 / -1452，净减 **1034 行**）
- **目标**：将 V3.0 / V3.1 全部延期项落地清零，保证零破坏性回归、零新增第三方依赖。

---

## 一、执行清单与回填状态

| 编号 | 模块 | 改动说明 | 状态 | Commit | 验证与实测 |
| --- | --- | --- | --- | --- | --- |
| M-01 | `frontend/vite.config.js` + `math-engine/runtime.js` + `math-engine/index.js` | 新增 `runtime.js`（163 行，零静态学期导入，提供 `ensureTermEngine(termId)` 动态加载器），`index.js` 保留 12 学期同步注册兼容 Node 单测与工具脚本；`vite.config.js` 将原单一 264.8 kB `math-engine-terms` 拆分为 12 个独立学期 chunk（**14.68 kB ~ 26.26 kB**，合计 **259.68 kB**） | 已完成（拆包与运行时已上线；全量异步化见下方说明） | `203f7b9` | `npm run build:verify` 产物已验证 12 个独立 `math-engine-g*_s*.js` 分包（详见第二节）。**未完成项说明**：由于 `higherEngine.js`、`lowGrade.js`、`engineChallengeAdapter.js` 仍同步导入 `math-engine/index.js` 且 `g1_s2..g6_s2` 共用落入 `g1_s1` 的公共辅助函数，`index.html` 目前仍 `modulepreload` 这 12 个 chunk；若要彻底移出首屏预加载，需另开异步契约改造（同步拆出 `math-engine-core` 并把调用方迁为 `await ensureTermEngine(termId)`），避免静默破坏同步单测与调用方 |
| M-02 | `math-paper-gen/lowGrade.js` + 删除 `lowGradeGen1..4.js` / `lowGradeGenBundle.js` | `lowGrade.js` 的 `generatePaper` 统一委托至 `generateEnginePaper('g1_s1', mappedMode, { rng, count })`，物理删除 5 个遗留文件（**-955 行**） | 已完成 | `203f7b9` | QA **10 / 10**（含 1~6 年级 72 套套卷与 `g1_s1` 兼容性）、`npm test` **88 / 88** 通过 |
| M-03 | `useVoiceRecorder.js` + `VaultModule.vue` + `test_frontend_logic.mjs` | 扩展 `useVoiceRecorder` 支持 `trackSeconds`、`toastText`、`state.seconds`、`state.blob`、`clearSecTimer()`、`revokeUrl()`、`reset()`；`VaultModule.vue` 移除重复 MediaRecorder/stream/audio 实现（净减 97 行）；`scripts/test_frontend_logic.mjs:1668-1695` 同步升级为 `useVoiceRecorder` + `VaultModule` 契约断言 | 已完成 | `203f7b9` | `npm test` **88 / 88** 通过（含更新后的 `VaultModule` 生命周期与竞态保护断言） |
| M-04 | 全部 20 个练习/交互组件与 composable 迁移 `useManagedTimers` | 将 `MathClockLab`、`MathMarketGame`、`MathCalcPractice`、`ChinesePinyinQuiz`、`WordListenGame`、`WordSpellGame`、`MathSprintGame`、`WordMatchGame`、`PhonicsQuiz`、`PinyinLab`、`ChallengeModule`、`EnglishDialogModule`、`EnglishVocabBank`、`FocusModule`、`MathInteractive`、`PetStatusCard`、`ChineseDictation`、`ChineseHanziWriter`、`useExploreChallenge`、`useVocabQuiz` 全部迁至 `useManagedTimers`；同步将 `test_frontend_logic.mjs` 对 `MathClockLab` / `MathMarketGame` 的防连点清定时器断言更新为 `clearTimeoutSafe`（保持等价语义强度） | 已完成（超额覆盖：原计划 9 个，实际清零组件目录全部 20 个） | `203f7b9` | 静态扫描 `frontend/src/components` 残留原生 `setTimeout(` / `setInterval(` 为 **0 处**；`npm test` **88 / 88** 通过 |

---

## 二、12 个 `math-engine` 独立分包实测体积

| 分包文件 | 体积 |
| --- | --- |
| `math-engine-g1_s1-DVVINcJV.js` | 23.06 kB（含公共辅助函数） |
| `math-engine-g1_s2-CAaLHpJa.js` | 24.94 kB |
| `math-engine-g2_s1-BKy5adcf.js` | 14.68 kB |
| `math-engine-g2_s2-DnXedZAU.js` | 23.71 kB |
| `math-engine-g3_s1-BVO1aTb_.js` | 18.12 kB |
| `math-engine-g3_s2-BntOHt9F.js` | 25.68 kB |
| `math-engine-g4_s1-C8K9lTlP.js` | 17.46 kB |
| `math-engine-g4_s2-WXPms5B_.js` | 26.21 kB |
| `math-engine-g5_s1-Dp_tfTx2.js` | 17.87 kB |
| `math-engine-g5_s2-C2HA04_G.js` | 25.42 kB |
| `math-engine-g6_s1-CZlZkLp0.js` | 16.29 kB |
| `math-engine-g6_s2-Dj8a67ag.js` | 26.26 kB |

---

## 三、验证与线上部署结果

- **代码改动量**：`32 files changed, 418 insertions(+), 1452 deletions(-)`（净减 **1034 行**）。
- **组件残留原生定时器**：`frontend/src/components/` 内 `setTimeout(` / `setInterval(` = **0 处**。
- **`npm run build:verify`**：
  - `qa-check-all.mjs`：**10 / 10 通过**（UTF-8 321 文件、宠物 20 张、拼音、阅读/探索馆、数学思维 1600 题、游戏化旧档、触控与安全、玩算理 2200 题、三科 72 套卷、12 学期教材同步）。
  - 前台与管理端 Vite 生产构建：**通过**（`index-CiDqkM_x.css`、`index-DjSHcJ6S.js`）。
- **`npm test`**：`test_unit.mjs` + `node --test`：**88 / 88 通过**（0 失败，5606.2 ms）。
- **自动部署**：`python scripts/deploy_remote.py --skip-audio --no-local-build`（自动判定 `frontend + backend`，耗时 29 s，退出码 0）：
  - `frontend/dist` 原子更新完成（2142 KB）。
  - 后端容器镜像：`xiaobu-backend:2.0`（ID `2aa90d70c0db`，`sha256:2aa90d70c0db52742ea66fc95c2a7ac427d5274c0d04a747051dbdbbf3ee18f8`）。
  - 健康检查：`{"ok":true,"service":"xiaobu-admin","revision":6,"time":"2026-12-29T01:41:18.280Z"}`。
  - 公网资源：`/assets/index-CiDqkM_x.css` → **200**、`/assets/index-DjSHcJ6S.js` → **200**、`/admin/` → **200**。
  - 音频抽检：**16 / 16 → 200**（含 `/audio/hz_%E6%B8%B8.mp3`）。
  - 线上基线 SHA 已更新为 `203f7b9`。

---

## 四、审查新发现问题与未验证项

1. **新发现既有隐患（未在本轮静默修改）**：`frontend/src/components/english/vocab/useVocabQuiz.js:15` 的 `quizScopeKey = computed(() => (activeSource.value === 'current_term' ? 'current_term' : activeCat.value))` 引用了未传入也未导入的 `activeSource` / `activeCat`，调用 `startQuiz()` 时可能触发 `ReferenceError`。建议在下一轮修复并补充对应测试。
2. **首屏 `modulepreload` 跟进项**：见 M-01 说明，12 个 `math-engine` 分包已拆分但因同步调用链仍被 `index.html` 预加载；后续可立项 `math-engine-core` 拆分 + `ensureTermEngine` 异步化真正剔除首屏 260 kB 预加载。
3. **未验证**：真实浏览器手工点击回归（`VaultModule` 录音倒计时/回放/切页清理、各练习页 `<KeepAlive>` 切页后定时器回收与 `FocusModule` 恢复计时）及 `useVocabQuiz` `startQuiz()` 实机点击路径。
