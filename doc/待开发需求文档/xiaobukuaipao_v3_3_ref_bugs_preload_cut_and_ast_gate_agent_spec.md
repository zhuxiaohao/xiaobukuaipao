# 小步成长乐园 V3.3 全仓缺陷清零与首屏解耦执行文档

- **执行基线**：`917d383`（2026-12-29）
- **代码提交**：`206bc788594d07a59db652f7654b6e0208188080`（`206bc78`，8 个文件，+219 / -8）
- **触发方式**：全仓 315 文件 Acorn AST 未声明引用扫描 + `main.js` 静态依赖图 BFS 追踪 + Playwright Chromium 实机回归。

---

## 一、执行清单与回填状态

| 编号 | 模块 | 根因与修复方案 | 状态 | Commit | 验证与实测 |
| --- | --- | --- | --- | --- | --- |
| R-01 | `frontend/src/api/pb/client.js` | 补齐未导入的 `mergeChildState`（来自 `./mergeState.js`），导出 `lastRewardsHashByUser` 供 `records.js` 共享，清理未使用的 `derivePetFromTotalExp` / `normalizePetState` | 已完成 | `206bc78` | AST 扫描 **0 缺失**、`npm test` **90 / 90** 通过（含 `lastRewardsHashByUser instanceof Map` 契约） |
| R-02 | `frontend/src/api/pb/records.js` | 从 `./client.js` 导入 `lastRewardsHashByUser`（消除 `pushRewards()` 必抛 `ReferenceError`） | 已完成 | `206bc78` | AST 扫描 **0 缺失**、`npm test` **90 / 90** 通过 |
| R-03 | `frontend/src/components/english/vocab/useVocabQuiz.js` + `EnglishVocabBank.vue` | 显式传入并解构 `activeSource` / `activeCat`（消除点击「本主题小测」必抛 `ReferenceError`） | 已完成 | `206bc78` | Playwright Chromium 实机点击「本主题小测」验证 `VOCAB_QUIZ_OPENED: true`，零 `pageerror` |
| R-04 | `frontend/src/utils/challenge-engine/mathGenPart2.js` | 从 `./helpers.js` 导入 `nearbyNumbers`（消除 `mul16()` 第三分支 `ReferenceError`） | 已完成 | `206bc78` | 新增 `MATH_GENS_PART2.mul16()` 200 轮随机压测通过 |
| R-05 | `frontend/src/store/learning.js` | 将 `levelReward` 改为直连纯函数模块 `../utils/challenge-engine/scoring.js`，彻底切断 `main.js -> App.vue -> store/app.js -> store/learning.js -> challenge.js -> math-engine/index.js` 首屏静态依赖链 | 已完成 | `206bc78` | `index.html` 从 **3.02 kB / 18 个 `modulepreload`** 降至 **1.52 kB / 9 个 `modulepreload`**（**0 个 `math-engine-*`**）；合并后主入口 `index-B7IFK_0l.js` 为 **229.00 kB / gzip 74.29 kB**（优于此前 `index + app` 合计 `249.30 kB / gzip 82.29 kB`）；Playwright 实测首页 `HOME_LOADED_MATH_ENGINE: []` |
| R-06 | `frontend/vite.config.js` | 新增 `math-engine-core` 分包规则 | 已完成（行为说明见下） | `206bc78` | `math-engine-core-BRgzS-5r.js`（**263.93 kB / gzip 87.44 kB**）已按需懒加载：进入数学试卷页时 Playwright 实测 `MATH_ENGINE_AFTER_PAPER: [ 'math-engine-core-BRgzS-5r.js' ]`（1 个请求替代原 12 个首屏预加载；因 `math-engine/index.js` 静态导入 12 学期，Rolldown 将其合并进该按需单包） |
| R-07 | `scripts/test_properties.mjs` | 将全仓 315 文件 Acorn AST 未声明变量扫描（`TOTAL_ISSUES === 0`）与 `mul16` 200 轮 / `lastRewardsHashByUser` Map 契约固化为常驻回归测试 | 已完成 | `206bc78` | `npm test` **90 / 90 通过**（AST 扫描耗时 1085.9 ms，0 未声明引用） |
| R-08 | Playwright Chromium 实机回归 | 用本机 Chrome 对生产构建 `frontend/dist` 执行登录引导跳过 → 乐园 → 英语单词图卡「本主题小测」→ 数学互动试卷 → 冒险 → 导航切换 | 已完成 | `206bc78` | `HOME_LOADED_MATH_ENGINE: []`、`VOCAB_QUIZ_OPENED: true`、`MATH_ENGINE_AFTER_PAPER: ['math-engine-core-BRgzS-5r.js']`、`CHALLENGE_OK: true`、`CONSOLE_ERRORS: []`、`PAGE_ERRORS: []`、`FAILED_ASSETS: []` |

---

## 二、全量验证结果

- **`npm run build:verify`**：
  - `qa-check-all.mjs`：**10 / 10 通过**。
  - 前台与管理端 Vite 构建：**通过**（`index-B7IFK_0l.js`、`index-CiDqkM_x.css`）。
- **`npm test`**：**90 / 90 通过**（0 失败，6393.1 ms）。
- **`npm run typecheck`**：**0 错误**（退出码 0）。
- **`npm run check:bundle`**：**通过**（`index-B7IFK_0l.js` raw `229.00 kB` / gzip `74.29 kB`，预算 `260 kB / 85 kB`）。
- **内容与专项校验**（全部通过）：
  - `check:vocab`（20 主题 / 635 条 / 音频 627/627 = 100%）
  - `check:explore`（内置 160 篇 + 时令 30 篇）
  - `check:en-readers`（48 篇）
  - `check:pinyin`（声母 23 / 韵母 24 / 整体认读 16 / 三拼 78 / 例字 357）
  - `check:cn-reading`（阅读 60 篇 + 写话 24 个）
  - `test:math-brain`（3000 题零异常）
  - `test:gamification`（4 物种 / 8 食物 / 6 主题 / 8 配饰 / 18 任务池 / 29 勋章）
- **线上部署**：`python scripts/deploy_remote.py --skip-audio --no-local-build`（自动判定 `frontend + backend`，耗时 28 s，退出码 0）：
  - `frontend/dist` 原子更新完成（2136 KB）。
  - 后端容器镜像：`xiaobu-backend:2.0`（ID `0493859d99b2`，`sha256:0493859d99b2c5e8d55f4dbb8b1961979c35c5fc0c64d0d392e13df6cb95fe72`）。
  - 公网 `/assets/index-B7IFK_0l.js` → **200**、`/assets/index-CiDqkM_x.css` → **200**、`/admin/` → **200**。
  - 健康检查：`{"ok":true,"service":"xiaobu-admin","revision":6,"time":"2026-12-29T02:00:06.373Z"}`。
  - 音频抽检：**16 / 16 → 200**（含 `/audio/hz_%E6%B8%B8.mp3`）。
  - 线上基线 SHA 已更新为 `206bc78`。

---

## 三、未验证项与说明
- **未验证**：真实 PocketBase 云端账号登录态下的多端并发冲突合并（`saveChildState`）与 `pushRewards` 实际网络写库（静态 AST + 导出契约已通过，未在公网写入测试用户数据）；`VaultModule` 真实麦克风录音硬件权限路径。
- **可选后续优化（非缺陷）**：当前 `math-engine-core-BRgzS-5r.js` 已移出首屏并按需单包懒加载；若后续希望进一步把 263.93 kB 拆回 12 学期异步加载，可将 `higherEngine.js` / `lowGrade.js` / `engineChallengeAdapter.js` 与 `math-engine/runtime.js` 做异步接口改造（另 `package.json` 可显式声明 `acorn` devDependency，目前复用 Vite 依赖树中的 `acorn`）。
