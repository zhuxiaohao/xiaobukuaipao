# 小步成长乐园 V2.3 音频全覆盖、运行时容错、无障碍与 CI 门禁 Agent 开发文档

> **审计基准**：`zhuxiaohao/xiaobukuaipao` @ `commit 0146ceffef98ef7eed1d181fa53ffac4fcd86f06`  
> **前置依赖**：请先落地 V2.2 文档（`xiaobukuaipao-v2-2-production-hardening-and-qa-green-agent-spec.md`，当前提交 `0146ceff` 尚未合入 V2.2 的 6 项修复：`lion_stage_5.png` 仍缺失、`explore/index.js` 仍导入 `vue` 导致 `npm run qa` 仅 8/10 通过、`/manage-api/papers` 离线缓存未加、7 处 `stopSpeaking` 与 111 处紧凑按钮及 4 个大文件拆分尚未执行）。本文档与 V2.2 **零重叠**，聚焦在 V2.2 之外新发现的 **6 项深层生产稳定性与体验短板**。

---

## 一、审计发现总览与优先级排期

| 优先级 | 任务编号 | 核心问题（已核实路径与行号） | 改造目标 |
| :--- | :--- | :--- | :--- |
| **P0** | **T1** | `backend/server/lib/term-format.mjs:77-118` 与 `frontend/src/utils/audio.js:265-286` 完全遗漏二下~六下新补齐的 **2,125 个二类字、210 条语文园地、258 条 PEP 核心句型**；`ChineseFunModule.vue:126` 与 `EnglishDialogModule.vue:59` 调用 `speak()` 未传 `audioKey`；`audio.js:139-181` 存在连点 `markFail` 叠音竞态；`audio.js:222-262` 在 iOS/Android 存在 `SpeechSynthesisUtterance` 被 GC 回收导致长读卡死。 | 补齐 3 类新内容离线 MP3 导出、生成与预缓存；修复 `playMp3` 竞态与 `speakParagraphs` GC 强引用。 |
| **P0** | **T2** | `frontend/src/App.vue:87-99` 的 10 个 `defineAsyncComponent` 无 loading/error/timeout/重试；无 `onErrorCaptured` 防白屏错误边界；无 `online`/`offline` 网络监听，弱网恢复后不会自动补同步。 | 封装防白屏异步 Tab 加载器、儿童友好异常恢复页、断网提示与联网自动 `syncNow` + `checkContentSync`。 |
| **P1** | **T3** | 全站 12 个含 `fixed inset-0` 的弹窗组件 **12/12 缺少 `role="dialog"` / `aria-modal="true"` 且不支持 `Escape` 键关闭**（外接键盘 iPad 与桌面家长端体验割裂）。 | 新增 `useDialogA11y.js` 统一接入无障碍语义、焦点恢复与 `Esc` 关闭（护眼硬锁屏 `EyeLockModal` 显式禁止 `Esc` 绕过）。 |
| **P1** | **T4** | `.github/workflows/ci.yml` 未运行 `npm run qa`、`npm run check:bundle` 与 `test_explore_api.mjs`，导致资产缺失与脚本报错能绕过 GitHub Actions。 | 把 `qa`、`check:bundle`、`test_explore_api` 纳入 CI 强门禁与 `package.json` 测试集。 |
| **P2** | **T5** | 管理后台 `OverviewPanel.vue`、`AudioPanel.vue`、`TermEditor.vue` 未展示二类字、语文园地、PEP 核心句型、试卷库、探索馆统计与新音频分类。 | 扩展 `termStats()` 与管理后台总览 KPI、音频中心分类筛选，实现内容与音频可观测。 |
| **P2** | **T6** | `backend/server/lib/http.mjs:11-16` 缺少 `Content-Security-Policy`；`Caddyfile` 缺少 HSTS 安全头（`deploy/nginx/xbkp.21weixiao.com.conf` 已于 V4 内置 HSTS，旧重复文件 `deploy/nginx-xbkp.conf` 已删除）。 | 补充兼容 `hanzi-writer` CDN 与 PWA 的 CSP 策略（支持环境变量开关）与 HTTPS HSTS 头。 |

## 实施状态回填（2026-12-25 · Commit `23d5f7d`）

| 任务 | 状态 | 核心改动与验证结果 | 备注 / 遗留 |
| :--- | :--- | :--- | :--- |
| **T1（P0）音频全覆盖 + 竞态/GC 修复** | **已完成** | 新建 `shared/audio-keys.mjs`；扩展 `term-format.mjs`（`expectedAudioEntries`/`AUDIO_KIND_LABELS`/`termStats`）、`audio.js`（`sessionId` 竞态防抖 + `activeUtterance` 防 GC + `collectTermAudioUrls` 覆盖二类字/园地/核心句型）；接入 `ChineseFunModule.vue`、`EnglishDialogModule.vue`、`EnglishVocabBank.vue`（`ChinesePinyinQuiz.vue` 已有 `hz_${q.answer}`）；`export_wordbank.mjs` 导出 `kind`；`gen_audio.py` 支持 `--kinds`。验证：`npm run gen:wordbank` 导出 **6,543 条**（`dict:2320 / hanzi:2681 / english:855 / phonics:92 / poem:128 / garden:209 / sentence:258`，较 5,607 新增 +936，非法文件名 0）；新增竞态与预缓存单测通过。 | 线上容器后台 `autoFill` 会自动补齐新增音频 MP3。 |
| **T2（P0）异步 Tab 容错 + 错误边界 + 断网同步** | **已完成** | 新建 `TabLoadState.vue`、`asyncTab.js`（`delay: 180`、`timeout: 12000`、网络/Chunk 错误 800ms 自动重试 1 次）；`App.vue` 10 个异步 Tab 全接入、`onErrorCaptured` 写入 `sessionStorage('xiaobu_last_error')` 并展示恢复卡片、`online`/`offline` 离线提示条与 1500ms 防抖同步（含卸载清理）。验证：`npm run build:all` 与 `check:bundle` 通过；Playwright 离线/在线提示条显隐通过。 | 线上已生效；未在实机模拟 Chunk 404 强断测试。 |
| **T3（P1）全站 12 弹窗 A11y & Escape** | **已完成** | 新建 `useDialogA11y.js`（焦点恢复 + `Escape` 关闭 + `allowEscape` 开关）；12 个含 `fixed inset-0` 弹窗组件全部补齐 `role="dialog"`/`aria-modal="true"`（`EyeLockModal.vue` 使用 `role="alertdialog"` 且显式 `allowEscape: false`）；纯图标关闭按钮补齐 `aria-label="关闭"` 与 `min-w-[44px] min-h-[44px]`；`qa-check-all.mjs` 新增弹窗 A11y 静态门禁。验证：QA `7/7` 绿灯；Playwright 实测年级弹窗 `Escape` 关闭、`EyeLockModal` `Escape` 不可绕过。 | `AuthView`/`OnboardingView` 设为 `allowEscape: false` 防误关。 |
| **T4（P1）CI 门禁补齐** | **已完成（随 V2.2 `892652c` 解除阻塞）** | `package.json` `"test"` 追加 `scripts/test_explore_api.mjs`；`.github/workflows/ci.yml` 增加 `npm run qa` 与 `npm run check:bundle`。验证：`lion_stage_5.png` 已于 `892652c` 补齐，`npm run qa` 现已达成 **10 / 10 全绿**；`npm run check:data`、`test_unit.mjs`、全量测试 **47/47**、`build:all`、`check:bundle`、`test:tablet` **24/24** 全部通过。 | 后续 push 至 GitHub Actions 时 CI 全门禁可绿灯通过（待远端实际执行确认）。 |
| **T5（P2）管理后台总览与音频中心** | **已完成** | `backend/server/index.mjs` `/manage-api/admin/curriculum` 返回 `totals.{chars,recognizeChars,garden,poems,words,keySentences,phonics,pinyin}`、`papersCount`、`exploreCount`；`/manage-api/admin/audio/generate` 与 `audio-jobs.mjs` 支持可选 `kinds` 过滤；`OverviewPanel.vue` 补充 KPI 卡片并支持点击跳转 `papers`/`explore`/`audio`；`AudioPanel.vue` 接入 `kindLabels` 分类勾选（含快捷勾「语文园地/核心句型」）及缺失列表分类筛选。验证：API 与 Playwright 后台登录实测通过。 | `totals.recognizeChars=1961`（按全学段全局去重，12 学期单课累加为 2,125）。 |
| **T6（P2）CSP 与 HSTS 安全头** | **已完成（HSTS 待宿主机 Nginx 同步重载）** | `backend/server/lib/http.mjs` 新增 HTML 专属 CSP 生成器（支持 `XIAOBU_CSP_MODE=enforce\|report-only\|off` 与合法 `XIAOBU_PB_ORIGIN` 校验，禁止 `unsafe-eval`）；更新 `Caddyfile` 增加 `Strict-Transport-Security`（`deploy/nginx/xbkp.21weixiao.com.conf` 已于 V4 内置 HSTS，旧重复文件 `deploy/nginx-xbkp.conf` 已移除）。验证：本地 `enforce`/`report-only`/`off` 与 Playwright 零 CSP 报错通过；**线上 `https://xbkp.21weixiao.com/` 与 `/admin/` 已返回 `Content-Security-Policy`（JSON 接口无 CSP）**。 | 宿主机 Nginx `/etc/nginx/conf.d/xbkp.21weixiao.com.conf` 未由 Docker 部署脚本自动同步，需人工同步并 `nginx -t && systemctl reload nginx` 后公网 HSTS 才会生效。 |

### 发布与验证摘要
- **代码提交**：`23d5f7d`（已推送 `origin/main`）
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` → `120.27.157.65` 容器 `xiaobu-backend` 已重建启动
- **线上镜像**：`sha256:b369698df5cd18448ce1c89fc55e6bb086fa5973aef9e256fbe844b7e60fed35`（回滚镜像：`sha256:bd32f8f8f3a979067d9297a382f0d088415386aafadbf7e78e0b97f4589cf22c`）
- **线上健康检查（2026-12-25 18:01:34）**：`/` (`200`, `index-_ILCzziW.js`, 含 CSP)、`/admin/` (`200`, 含 CSP)、`/manage-api/health` (`200`, `revision: 6`)、`/manage-api/papers` (`200`)、`/manage-api/curriculum` (`200`, `12` 学期)。
- **未验证项**：未在真实 iPad Safari/Android WebView 上实测 `SpeechSynthesisUtterance` GC 与断网弱网 Chunk 404 恢复；`deploy_remote.py` 因构建机 `10.1.7.65` SSH 命令超时，直接走生产机 `120.27.157.65` 构建部署。

---

## 二、T1（P0）：全量离线音频管线补齐与 `audio.js` 竞态 / GC 修复

### 2.1 问题定位（逐行实证）

1. **后端音频词库推导遗漏 3 类新内容**：
   - `backend/server/lib/term-format.mjs:77-109` (`expectedAudioEntries`) 仅遍历了 `cur.dictation`、`cur.hanzi`、`TEXTBOOK_TOC`、`cur.pinyin`、`cur.english`、`cur.phonics`、`cur.poems`。
   - 二下至六下深度充实后新增的 **2,125 个 `lessons[].recognizeChars`（二类识字表）**、**210 条 `chineseUnits[].garden[]`（语文园地日积月累）**、**258 条 `englishUnits[].keySentences[]`（人教版 PEP 核心句型）** 全部未进入 `expectedAudioEntries()`，因此 `npm run gen:wordbank`（`scripts/export_wordbank.mjs`）和管理后台「音频中心」（`backend/server/services/audio-jobs.mjs`）都不会为它们生成 MP3。
2. **前端预缓存与朗读调用未接入 `audioKey`**：
   - `frontend/src/utils/audio.js:265-286` (`collectTermAudioUrls`) 未收集 `recognizeChars`、`garden`、`keySentences`，家长端「一键预缓存本学期离线音频」会漏掉这三类音频。
   - `frontend/src/components/ChineseFunModule.vue:126` 写为 `@click="speak(g.text, 'zh-CN', 0.85)"`（未传第 4 参数 `audioKey`）。
   - `frontend/src/components/EnglishDialogModule.vue:59` 写为 `@click="speak(s.en, 'en-US', 0.85)"`（未传第 4 参数 `audioKey`）。
3. **`playMp3()` 异步失败回调竞态**：
   - `frontend/src/utils/audio.js:155-180`：先调用 `stopSpeaking()`（递增 `activeSpeechSession`），随后异步执行 `audio.play()`。若用户在第 1 条 MP3 尚未 `reject` 时快速点击第 2 条按钮，第 1 条的 `markFail()` 延迟触发后会无条件执行 `onFail() -> fallbackTTS(oldText)`，打断第 2 条正常播放并播报旧文本。
4. **`speakParagraphs()` 移动端浏览器 GC 卡死缺陷**：
   - `frontend/src/utils/audio.js:250-256`：`const u = new SpeechSynthesisUtterance(...)` 为局部变量，在 iOS Safari / Android Chrome 下长句朗读中途易被垃圾回收，导致 `u.onend` 永不触发，逐句高亮队列永久停滞。

### 2.2 音频 Key 统一命名规范（前后端共用）

在 `shared/audio-keys.mjs`（新建纯 ESM 工具，零 Vue 依赖）中定义确定性 Key 生成函数，避免前后端命名漂移：

```js
// shared/audio-keys.mjs
/**
 * 计算简短确定性哈希（FNV-1a 32-bit -> 8 位十六进制），
 * 避免中文长句/英文标点直接做文件名导致 URL 过长或文件系统非法字符问题。
 */
export function shortTextHash(text) {
  const s = String(text || '').trim()
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

export const gardenAudioKey = (text) => `garden_${shortTextHash(text)}`
export const sentenceAudioKey = (text) => `sent_${shortTextHash(String(text || '').trim().toLowerCase())}`
```

> **为什么用内容哈希而非下标 `garden_g3_s1_0_1`？**  
> 管理后台允许增删改语文园地条目与核心句型；使用内容哈希后，调整排序或插入新条目不会导致已有 MP3 错位读错，且跨学期重复出现的名言/句型可自动复用同一 MP3 文件，节省存储与生成耗时。

### 2.3 具体改动清单

1. **`backend/server/lib/term-format.mjs`**：
   - 导入 `gardenAudioKey`, `sentenceAudioKey` from `../../../shared/audio-keys.mjs`。
   - 在 `expectedAudioEntries(terms)` 中新增 3 段推导：
     - 遍历 `term.chineseUnits[].lessons[].recognizeChars || []` -> `add(\`hz_${ch}\`, ch, CN_VOICE, 'hanzi', id)`（自动与写字表 `hz_` 去重）。
     - 遍历 `term.chineseUnits[].garden || []` -> 取 `g.text`，`add(gardenAudioKey(g.text), g.text, CN_VOICE, 'garden', id)`。
     - 遍历 `term.englishUnits[].keySentences || []` -> 取 `s.en`，`add(sentenceAudioKey(s.en), s.en, EN_VOICE, 'sentence', id)`。
   - 在 `AUDIO_KIND_LABELS` 中补充：
     ```js
     garden: '语文园地',
     sentence: '核心句型',
     ```
   - 在 `termStats(term)` 中补充统计字段：`recognizeChars`（去重计数）、`garden`（总数）、`keySentences`（总数）。
2. **`frontend/src/utils/audio.js`**：
   - 导入 `gardenAudioKey`, `sentenceAudioKey` from `../../../shared/audio-keys.mjs`（确认 Vite alias 或相对路径 `../../shared/audio-keys.mjs` 可被 Node 与 Vite 双端解析）。
   - **修复 `playMp3()` 竞态**：
     ```js
     function playMp3(url, onFail) {
       // ...
       stopSpeaking()
       const sessionId = activeSpeechSession
       activeAudio = audio

       let failed = false
       const markFail = () => {
         if (failed) return
         failed = true
         audio.onerror = null
         entry.failedAt = Date.now()
         if (activeAudio === audio) activeAudio = null
         // 关键：若期间已发起新的朗读会话，丢弃过期的失败兜底
         if (sessionId !== activeSpeechSession) return
         onFail()
       }
       // ...
     }
     ```
   - **修复 `speakParagraphs()` 与 `fallbackTTS()` GC 强引用**：
     - 模块顶层声明 `let activeUtterance = null`。
     - 在 `fallbackTTS()` 与 `speakParagraphs()` 中将新建的 `SpeechSynthesisUtterance` 赋给 `activeUtterance`；在 `u.onend`/`u.onerror` 及 `stopSpeaking()` 时释放 `activeUtterance = null`。
   - **扩展 `collectTermAudioUrls(termData)`**：
     - 收集 `chineseUnits[].lessons[].recognizeChars` -> `hz_${c}`。
     - 收集 `chineseUnits[].garden[]` -> `gardenAudioKey(g.text)`。
     - 收集 `englishUnits[].keySentences[]` -> `sentenceAudioKey(s.en)`。
3. **前端组件接入 `audioKey`**：
   - `frontend/src/components/ChineseFunModule.vue:126`：改为 `@click="speak(g.text, 'zh-CN', 0.85, gardenAudioKey(g.text))"`。
   - `frontend/src/components/EnglishDialogModule.vue:59`：改为 `@click="speak(s.en, 'en-US', 0.85, sentenceAudioKey(s.en))"`。
   - 检查 `frontend/src/components/chinese/ChinesePinyinQuiz.vue` 或识字卡片中涉及 `recognizeChars` 的朗读调用，确保统一传 `hz_${char}`。

### 2.4 验收标准
- 运行 `npm run gen:wordbank` 后，输出的词条数相比当前显著增加（新增 `garden_*`、`sent_*` 及补齐的二类字 `hz_*`），且无非法文件名字符。
- 在 `scripts/test_frontend_logic.mjs` 中新增单元测试：
  1. 模拟 `playMp3` 第 1 次失败延迟在 `stopSpeaking()` 之后触发，验证不会调用过期的 `fallbackTTS`；
  2. 验证 `collectTermAudioUrls(DEFAULT_CURRICULUM.g3_s1)` 包含 `garden_` 与 `sent_` URL。

---

## 三、T2（P0）：前端防白屏错误边界、异步 Chunk 容错与断网自动重连

### 3.1 问题定位（逐行实证）
- `frontend/src/App.vue:87-99`：10 个核心模块均使用裸 `defineAsyncComponent(() => import(...))`，无加载态、无超时、无失败兜底。PWA 发版后若旧缓存用户首次切换未加载过的 Tab，或者校园/家庭弱网丢包，将触发未捕获的 `Failed to fetch dynamically imported module` 白屏。
- `frontend/src/App.vue` 缺少 `onErrorCaptured`：任何子组件渲染期或事件期抛出未捕获异常时，整个页面无恢复入口。
- `frontend/src/App.vue` 缺少 `online` / `offline` 事件监听：平板断网学习后再恢复 Wi-Fi，本地积压的 `pendingSync` 不会自动触发云端同步。

### 3.2 改造方案

#### 3.2.1 新增 `frontend/src/components/TabLoadState.vue` 与 `frontend/src/utils/asyncTab.js`
- `defineResilientAsyncTab(loader)` 封装规则：
  - `delay: 180`（180ms 内加载完不闪烁骨架屏）；
  - `timeout: 12000`（12 秒超时转错误态）；
  - `loadingComponent`：简洁的暖色调圆角骨架卡片（带「小步正在准备课程...」提示）；
  - `errorComponent`：儿童友好的故障卡片（「网络开了个小差，课本没加载出来」），提供两个 `min-h-[48px]` 按钮：「重新加载模块」（触发 `retry()`）与「刷新页面更新版本」（处理发版后旧 Chunk 哈希失效场景）；
  - `onError(error, retry, fail, attempts)`：对网络错误/Chunk 错误自动指数退避重试 1 次（延迟 800ms），超过后交由 `errorComponent` 呈现。
- 在 `frontend/src/App.vue:87-99` 中将 `TAB_COMPONENTS` 的 10 个 `defineAsyncComponent` 全部替换为 `defineResilientAsyncTab(...)`。

#### 3.2.2 在 `frontend/src/App.vue` 增加全局 `onErrorCaptured` 边界
- 新增响应式状态 `const tabCrash = ref(null)`（包含 `{ tab, message, time }`）。
- 监听 `onErrorCaptured((err, instance, info) => { ... })`：
  - 记录最近错误到 `sessionStorage.setItem('xiaobu_last_error', ...)` 便于家长排查；
  - 设置 `tabCrash.value = { tab: ui.tab, message: err?.message || '未知错误', info }`；
  - 停止正在播放的音频 `stopSpeaking()`；
  - 返回 `false` 阻止异常冒泡导致整个 Vue 应用崩溃。
- 切换 `ui.tab` 时自动重置 `tabCrash.value = null`。
- 在 `<main>` 区域内：`v-if="tabCrash"` 时渲染儿童友好恢复卡片（「哎呀，这一页刚才打了个盹」+ 「重新打开这一页」+ 「回到今日成长」两个 48px+ 按钮），正常时再渲染 `<KeepAlive>`。

#### 3.2.3 在 `frontend/src/App.vue` 增加 `online` / `offline` 监听与自动同步
- 新增 `const isOffline = ref(typeof navigator !== 'undefined' ? !navigator.onLine : false)`。
- 在 `onMounted` 绑定 `window.addEventListener('online', onNetworkOnline)` 与 `window.addEventListener('offline', onNetworkOffline)`，并在 `onBeforeUnmount` 清理（防泄漏）：
  - `onNetworkOffline`：置 `isOffline.value = true`。
  - `onNetworkOnline`：置 `isOffline.value = false`；使用 1500ms 防抖定时器，自动调用 `syncNow(true)`（仅在登录且有待同步队列时）和 `checkContentSync({ silent: true })`，成功后弹轻量 Toast「网络已恢复，学习进度已同步」。
- 在 `AppHeader` 下方或顶部状态区渲染轻量离线提示条（仅当 `isOffline` 为真时显示，不遮挡操作区）：`📡 当前离线模式 · 做题进度已安全保存在本机`。

### 3.3 验收标准
- DevTools 切换 Network -> Offline 后，顶部出现离线提示条；切回 Online 后自动消失并触发同步请求。
- 手动拦截某个异步 Chunk 返回 404 时，切入该 Tab 显示友好错误卡片而非白屏，点击「重新加载」可恢复。
- 子组件主动 `throw new Error('test')` 时，仅触发恢复卡片，侧边栏/底栏与护眼计时器保持存活，可一键回到首页。

---

## 四、T3（P1）：全站 12 处弹窗无障碍（A11y）与 `Escape` 键盘交互规范化

### 4.1 问题定位（全量静态扫描结果）
当前代码库中全部 12 个含 `fixed inset-0` 全屏遮罩的弹窗组件均缺少 `role="dialog"`、`aria-modal="true"` 及 `Escape` 关闭能力：
1. `frontend/src/components/AppModal.vue`
2. `frontend/src/components/AppHeader.vue`（下拉/弹层）
3. `frontend/src/components/AuthView.vue`
4. `frontend/src/components/DailyHub.vue`
5. `frontend/src/components/EnglishVocabBank.vue`
6. `frontend/src/components/EyeLockModal.vue`（**护眼硬锁屏：必须禁止 `Esc` 绕过**）
7. `frontend/src/components/OnboardingView.vue`
8. `frontend/src/components/PrintWorksheetModal.vue`
9. `frontend/src/components/VaultModule.vue`
10. `frontend/src/components/papers/CustomPaperBuilderModal.vue`
11. `frontend/src/components/pet/EvolutionCelebrationModal.vue`
12. `frontend/src/components/pet/EvolutionGalleryModal.vue`

### 4.2 改造方案

1. **新建 `frontend/src/composables/useDialogA11y.js`**：
   ```js
   import { watch, onBeforeUnmount } from 'vue'

   /**
    * 统一弹窗无障碍与键盘体验：
    * - 打开时记录触发元素，关闭时恢复焦点
    * - 支持 Escape 键关闭（可通过 allowEscape: false 显式禁用，如护眼硬锁屏）
    */
   export function useDialogA11y(isOpenRef, onClose, { allowEscape = true } = {}) {
     let prevFocus = null

     const handleKeydown = (e) => {
       if (!isOpenRef.value) return
       if (e.key === 'Escape' && allowEscape && typeof onClose === 'function') {
         e.preventDefault()
         onClose()
       }
     }

     watch(
       isOpenRef,
       (open) => {
         if (typeof window === 'undefined') return
         if (open) {
           prevFocus = document.activeElement
           window.addEventListener('keydown', handleKeydown)
         } else {
           window.removeEventListener('keydown', handleKeydown)
           if (prevFocus && typeof prevFocus.focus === 'function') {
             try { prevFocus.focus() } catch {}
           }
           prevFocus = null
         }
       },
       { immediate: true }
     )

     onBeforeUnmount(() => {
       if (typeof window !== 'undefined') {
         window.removeEventListener('keydown', handleKeydown)
       }
     })
   }
   ```
2. **逐个弹窗补齐 ARIA 语义与键盘支持**：
   - 11 个可关闭弹窗的遮罩/卡片容器统一增加 `role="dialog" aria-modal="true"`，并绑定 `useDialogA11y(openRef, closeFn)`。
   - `EyeLockModal.vue` 增加 `role="alertdialog" aria-modal="true"`，调用 `useDialogA11y(openRef, null, { allowEscape: false })` 确保儿童无法通过蓝牙键盘按 `Esc` 绕过护眼锁屏。
   - 所有纯图标关闭按钮（如 `✕`）统一补齐 `aria-label="关闭"` 且满足 `min-w-[44px] min-h-[44px]`。
3. **加入 `scripts/qa-check-all.mjs` 静态门禁**：
   - 在 QA 静态扫描项中增加规则：凡是包含 `fixed inset-0` 的 `.vue` 文件，必须同时包含 `role="dialog"` 或 `role="alertdialog"`，否则给出明确报错文件名。

---

## 五、T4（P1）：GitHub Actions CI 门禁补齐（杜绝回归漏网）

### 5.1 问题定位
检查 `.github/workflows/ci.yml`（共 37 行）与 `package.json`：
- CI 仅运行 `npm run check:data`、`npm run test`、`npm run build:all`。
- **遗漏项**：
  1. 未执行 `npm run qa`（`scripts/qa-check-all.mjs`，包含编码乱码、20 张宠物图、拼音全集、探索馆 160 篇、数学思维 1,600 题、玩算理 1,400 题、72 套标准卷、12 学期教材同步校验）；
  2. 未执行 `npm run check:bundle`（`scripts/check_bundle_budget.mjs`，防主入口体积膨胀超 85 kB gzip 或数据分包失效）；
  3. `package.json` 的 `"test"` 脚本未包含 `scripts/test_explore_api.mjs`。

### 5.2 改造方案

1. **更新 `package.json` 第 35 行 `"test"`**：
   在末尾追加 `scripts/test_explore_api.mjs`：
   ```json
   "test": "node scripts/test_unit.mjs && node --test scripts/test_frontend_logic.mjs scripts/test_backend.mjs scripts/test_math_engine.mjs scripts/test_challenge_engine.mjs scripts/test_papers_api.mjs scripts/test_explore_api.mjs scripts/test_migrate_terms.mjs"
   ```
2. **更新 `.github/workflows/ci.yml`**：
   在 `Run unit & integration tests` 之后增加：
   ```yaml
      - name: Run full QA gate
        run: npm run qa
   ```
   在 `Build student & admin apps` 之后增加：
   ```yaml
      - name: Check bundle size budget
        run: npm run check:bundle
   ```

### 5.3 验收标准
- 本地依次执行 `npm run check:data && npm run test && npm run qa && npm run build:all && npm run check:bundle` 全部退出码为 `0`。

---

## 六、T5（P2）：管理后台总览与音频中心数据视野补齐

### 6.1 问题定位
检查管理后台组件：
- `frontend/admin/src/components/OverviewPanel.vue` 未展示二下~六下新补齐的 `recognizeChars`、`garden`、`keySentences` 数量，也未汇总试卷库（`/manage-api/admin/papers`）与探索馆（`/manage-api/admin/explore`）的内容总量。
- `frontend/admin/src/components/AudioPanel.vue` 的分类筛选未包含 T1 新增的 `garden`（语文园地）与 `sentence`（核心句型）。

### 6.2 改造方案

1. **后端总览接口数据补齐**：
   - 在 `backend/server/lib/term-format.mjs` 的 `termStats(term)` 中返回：
     `recognizeChars`（本学期二类识字去重总数）、`garden`（语文园地条目数）、`keySentences`（英语核心句型数）。
   - 在 `GET /manage-api/admin/curriculum`（或总览接口）统计汇总对象中附带 `totals.recognizeChars`、`totals.garden`、`totals.keySentences`、`papersCount`、`exploreCount`。
2. **更新 `frontend/admin/src/components/OverviewPanel.vue`**：
   - 在顶部统计卡片区补充展示：
     - **二类识字**：全学段累计字数（12 学期基准约 2,125 字）
     - **语文园地**：全学段累计条数（基准 210 条）
     - **PEP 核心句型**：3–6 年级累计句数（基准 258 句）
     - **自定义试卷库 / 探索馆**：当前后台已入库篇数，点击卡片可直接跳转对应 Tab（`papers` / `explore`）。
3. **更新 `frontend/admin/src/components/AudioPanel.vue`**：
   - 音频分类筛选器自动读取后端返回的 `kindLabels`（含新增的 `garden: '语文园地'` 与 `sentence: '核心句型'`），支持管理员单独勾选「仅生成缺失的 PEP 核心句型 MP3」或「仅生成缺失的语文园地 MP3」，避免全量重跑耗时过长。

---

## 七、T6（P2）：后端 CSP 内容安全策略与反向代理 HSTS 加固

### 7.1 问题定位
- `backend/server/lib/http.mjs:11-16` 的 `BASE_SECURITY_HEADERS` 包含 `X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`，但未下发 `Content-Security-Policy`。
- `Caddyfile` 未配置 `Strict-Transport-Security`（HSTS）；Nginx 主配置已收敛至 `deploy/nginx/xbkp.21weixiao.com.conf`（V4 已内置 HSTS，旧重复文件 `deploy/nginx-xbkp.conf` 已删除）。

### 7.2 改造方案

1. **`backend/server/lib/http.mjs`**：
   - 新增可配置的 HTML CSP 头生成器（仅附加在 `text/html` 响应，不影响 JSON/静态资源）：
     - 环境变量 `XIAOBU_CSP_MODE` 支持 `'enforce'`（默认）、`'report-only'`、`'off'`；
     - 策略白名单严格兼容当前全部业务能力：
       - `default-src 'self'`
       - `script-src 'self' 'unsafe-inline'`（兼容 Vite PWA 注册脚本与内联启动脚本；禁止 `unsafe-eval`）
       - `style-src 'self' 'unsafe-inline'`（兼容 Vue scoped style 与 Tailwind）
       - `img-src 'self' data: blob:`（兼容宠物 PNG、Canvas 导出与头像）
       - `media-src 'self' blob: data:`（兼容 `/audio/*.mp3`）
       - `connect-src 'self' https://cdn.jsdelivr.net`（兼容 `hanzi-writer-data` 笔顺 JSON 与同源 `/manage-api/`、PocketBase `/api/`；若配置了独立 `XIAOBU_PB_ORIGIN` 环境变量则动态追加到 `connect-src`）
       - `worker-src 'self'`（兼容 Service Worker `sw.js`）
       - `frame-ancestors 'self'`
2. **`Caddyfile` 与 `deploy/nginx/xbkp.21weixiao.com.conf`**：
   - 在 `Caddyfile` 的 `header { ... }` 块补充：
     `Strict-Transport-Security "max-age=31536000; includeSubDomains"`
   - 确认 `deploy/nginx/xbkp.21weixiao.com.conf` 的 HTTPS server 块保留：
     `add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`

### 7.3 验收标准
- 启动后端 `npm run server` 并访问 `/` 与 `/admin/`：
  - 响应头包含 `Content-Security-Policy`；
  - 浏览器 Console 零 CSP 拦截报错；
  - 汉字笔顺（`hanzi-writer`）、MP3 朗读、PWA Service Worker 注册、试卷打印预览全部正常。

---

## 八、分阶段执行建议与最终回归命令

建议按以下顺序执行（每完成一阶段即可单独提交一个 commit）：

1. **阶段 0（前置）**：先执行 V2.2 文档完成 10/10 QA 绿灯与基础加固；
2. **阶段 1（P0 核心）**：实施 **T1（全量音频管线 + 竞态/GC 修复）** 与 **T2（异步 Tab 容错 + 全局错误边界 + 断网自动同步）**；
3. **阶段 2（P1 规范与门禁）**：实施 **T3（12 弹窗无障碍与 Esc 交互）** 与 **T4（GitHub Actions CI 门禁补齐）**；
4. **阶段 3（P2 观测与安全）**：实施 **T5（管理后台总览与音频中心补齐）** 与 **T6（CSP + HSTS 安全头）**。

最终全量回归命令（要求全部零报错退出）：

```bash
npm run check:data
npm run gen:wordbank
npm run test
npm run qa
npm run build:all
npm run check:bundle
```
