# 小步成长乐园 V3.1 核心工具提炼与 Medium 安全瘦身执行文档

- **执行基线**：`0394239de75d137ab928ecb75cde1c6b139f1df1`（2026-12-29）
- **前置已核验**：线上 `/audio/hz_游.mp3` 已直接请求确认返回 **`200`**（补齐 V3.0 日志截断项）。
- **本版边界**：不破坏任何同步导出签名与现有测试断言；`math-engine/terms/*` 异步懒加载与 `lowGradeGen1..4` 测试迁移因影响同步调用签名/现有测试，明确留待 V3.2 单独决策。

---

## 一、执行清单

| 编号 | 模块 | 改动说明 | 状态 |
| --- | --- | --- | --- |
| L-01 | 线上音频复查 | 验证 `https://xbkp.21weixiao.com/audio/hz_游.mp3` 返回 HTTP 状态码 | 已完成（`200`） |
| S-11 | `useVoiceRecorder.js` + `VaultModule.vue` | 导出并复用 `pickSupportedAudioMimeType`（完整录音合并因既有 `test_frontend_logic.mjs:1668-1687` 断言 `retellRec`/`retellUrl`/`retellBlob` 源码字面量契约，遵循不改弱测试原则延期至 V3.2） | 部分完成（MIME 探测已收口；整块合并延期） |
| S-12 | `backend/server/lib/json-store-helpers.mjs` + `explore-store.mjs` + `papers-store.mjs` | 抽离 `cleanStr`、`checkNoXssDeep`、`atomicWriteJson`、`createJsonFileCache`，消除两处后端 JSON 存储层的重复校验与持久化样板，并为 `papers-store.mjs` 补齐 `(mtimeMs, size)` 缓存与 PID 临时文件 | 已完成 |
| S-13 | `EnglishDialogModule.vue`、`PhonicsQuiz.vue`、`englishGamePool.js`、`useExploreChallenge.js`、`useVocabQuiz.js`、`ChineseFunModule.vue` | 删除 6 处重复 `shuffle()` 实现（含 `useVocabQuiz.js` 与 `ChineseFunModule.vue` 的有偏 `.sort(() => Math.random() - 0.5)`），统一复用 `shared/date-rng.mjs` 的 Fisher-Yates `shuffle` | 已完成 |

## 二、执行回填（2026-12-29）
- **代码提交**：`de2e834`（`de2e8347be7f14e2bc4393942b03f905a5fbe70d`），已推送 `origin/main`（`11 files changed, 104 insertions(+), 160 deletions(-)`，净减 **56 行**）。
- **验证结果**：
  - `npm run build:verify`：QA **10 / 10** 通过，前台与管理端生产构建通过。
  - `npm test`：`test_unit.mjs` 全部通过，`node --test` **88 / 88** 通过、0 失败。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio --no-local-build` 自动判定 `0394239..de2e834` 为 `frontend + backend`（跳过 `admin-dist`）；镜像 `xiaobu-backend:2.0`（`sha256:54925e79f8fccdc386e213d065420561e5f02e3ea6654bca5b28b62b7c781656`），基线 SHA `de2e834`。
- **线上健康与抽检**：`/manage-api/health` 返回 `{"ok":true,"service":"xiaobu-admin","revision":6}`；`/assets/index-CiDqkM_x.css`、`/assets/index-CvF-HT_x.js`、`/admin/` 及全部 **16 项音频抽检（含 `hz_游.mp3`）**均返回 `200`。
- **延期至 V3.2 项**：`VaultModule.vue` 录音整体合并（需同步评估既有 `test_frontend_logic.mjs:1668-1687` 源码字面量断言）、`math-engine/terms/*` 12 学期动态懒加载（涉及同步调用签名改为异步）、`lowGradeGen1..4.js` 下线（需迁移 `test_frontend_logic.mjs:233-265,674` 测试）及 21 组件统一接入 `useManagedTimers`。
- **人工浏览器回归**：未验证。
