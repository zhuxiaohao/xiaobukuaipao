# 小步成长乐园 V3.0 深度质量改造执行文档（提速 · 瘦身 · 属性测试 · 隐式不变量）

- **执行基线**：`3d0ca016577f73c75a7865a39f4ad9ed99f807a8`（2026-12-29）
- **改造原则**：对外接口、DTO、数据 JSON 结构、`localStorage` Key 与全部 K-6 业务功能行为保持兼容；零新增第三方依赖；未验证项如实标记“未验证”；每项前后附实测证据。

---

## 一、实测基线与理论上限评估

### 1.1 代码库构成（实测）
| 分类 | 目录 | 文件数 | 行数 | 占比 |
| --- | --- | ---: | ---: | ---: |
| 静态课程/阅读/探索数据 | `frontend/src/data` | 70 | 52,347 | 50.3%（相对运行时+数据 104,077 行） |
| 核心运行时逻辑 | `store/` + `api/` + `backend/server/` + `utils/` + `composables/` + `shared/` + `src` 根 | 129 | 27,154 | 26.1% |
| UI 组件层 | `frontend/src/components` | 116 | 24,576 | 23.6% |
| 构建/校验/测试/原始语料脚本 | `scripts/`（含 `scripts/data/poemCatalog.js` 19,183 行） | 55 | 31,407 | 独立统计 |

### 1.2 「快 100 倍」理论上限
- **整体端到端 100x 不可行**：受 AI 上游推理（12s 超时）、PocketBase 网络 RTT、浏览器语音播放与 Canvas/FPS 物理约束。
- **局部热路径 10x–100x 可行**：
  - `GET /`（`index.html + CSP + 同步 Brotli`）实测基线 **16.746 ms/op (60 req/s)** → 缓存预压缩 Buffer + 预计算 CSP 后，服务端 CPU 处理可压至 **<0.2 ms**（socket RTT 后整体预期 **5x–15x**，并发 CPU 吞吐提升 **30x–100x**）。
  - `GET /manage-api/curriculum` / `/sync/manifest` / `/sync/terms/:id`：消除每请求 **84 次** `JSON.parse(JSON.stringify)` 深拷贝 + 路由前 304 短路 → 预期 **30x–100x**。
  - `GET /manage-api/explore` / `/seasonal`：内存常驻 + 节气按日缓存 → 预期 **10x–50x**。
  - `pipeline` 12 学段拉取同一 `feedUrl`：提到循环外 1 次请求 → 网络场景 **~12x**。
  - 前端 `saveProfile` / `checkBadges`：消除重复 `localStorage` 全量读写/解析与 3x 宠物/2x 词库重复扫描 → 显著降低平板主线程卡顿。

### 1.3 「删掉一半代码库但别弄坏」理论上限
- **50% 不可行**：`frontend/src/data/`（52,347 行，50.3%）是 K-6 全部 12 学期教材、古诗、分级阅读与科普内容，删掉即变成空壳应用。
- **现实安全上限**：Low 风险可删死代码/废弃配置/重复工具约 **~1,000–1,400 行**；计入 Medium 风险重整（迁测试下线 `lowGradeGen1..4`、21 组件收口 `useManagedTimers`、录音与大厅合并）最高约 **2,600–3,500 行**（占纯逻辑+UI 51,730 行的 **2.7%–6.8%**，占含数据总量 104,077 行的 **1.3%–3.4%**）。

---

## 二、执行清单与验收标准

### 阶段 1：架构级提速（P-01 ~ P-09）
| 编号 | 模块 | 改动说明 | 状态 |
| --- | --- | --- | --- |
| P-01 | `backend/server/lib/http.mjs`、`index.mjs` | HTML `(mtimeMs, size)` 内存缓存 + 预压缩 `raw/br/gzip` + 预计算 CSP 头；消除 `existsSync`+`statSync` 双重系统调用 | 已完成 |
| P-02 | `backend/server/routes/curriculum-routes.mjs` | 按 `state.revision` 缓存公开 `curriculum` / `manifest` / 各 `term` 对象、hash 及预压缩 JSON Buffer，路由入口优先判断 `If-None-Match` 返回 304（消除 84 次深拷贝） | 已完成 |
| P-03 | `backend/server/lib/explore-store.mjs`、`routes/explore-routes.mjs` | `explore.json` 内存常驻缓存 + 写入失效 + `/seasonal` 按日期+revision 缓存与 ETag/304 | 已完成 |
| P-04 | `backend/server/lib/pipeline/index.mjs`、`routes/pipeline-routes.mjs` | `fetchFeedTheme` 提到 12 学段循环外仅拉取 1 次；`GET /manage-api/packs` 增加 ETag/304 | 已完成 |
| P-05 | `frontend/src/store/sync.js`、`auth.js` | 内存缓存 `accounts` 消除每次 `saveProfile` 全量 `getItem+JSON.parse`；移除 `auth.js` 废弃的 `acc.profile` 双写 | 已完成 |
| P-06 | `frontend/src/utils/game.js` | `newlyEarnedBadges()` 入口一次性预计算 `badgeIdSet`、`petView`、`masteredVocabCount` 等，消除 3x/2x 重复全表扫描 | 已完成 |
| P-07 | `frontend/src/utils/srsEngine.js` | `collectDueReviewQueue` 先按轻量字段排序截取 `limit`，最后只对返回项深拷贝 `visual` | 已完成 |
| P-08 | `frontend/src/utils/englishGamePool.js` | 按 `source` 按需构建 `allAggregated`；`pickListenQuestion` 改为随机抽样避免 4 次全数组洗牌 | 已完成 |
| P-09 | `scripts/qa-check-all.mjs` | Gate 1 与 Gate 7 复用单次读盘缓存，减少 5x 重复文件遍历与 `readFileSync` | 已完成 |

*(延期至 V3.1：`math-engine/terms/*` 12 学期按需动态拆分，因影响同步调用签名，保持现状不破坏行为。)*

### 阶段 2：安全瘦身与核心提炼（S-01 ~ S-05）
| 编号 | 模块 | 改动说明 | 状态 |
| --- | --- | --- | --- |
| S-01 | `shared/types.d.ts` | 删除 0 引用且已漂移的孤立类型声明（~98 行） | 已完成 |
| S-02 | `frontend/src/utils/math-paper-gen/` | 删除已被 `math-engine` 100% 接管的 `termConfigsLow.js` / `midGrade.js` / `highGrade.js` 及 `higherEngine.js` 不可达分支（核验全仓 0 外部调用） | 已完成 |
| S-03 | `frontend/src/components/english/WordSpellGame.vue` | 修复未导入的悬空变量 `vocabBankData`/`englishUnits`（潜在 `ReferenceError`），兜底改用 `props.fallbackPool` | 已完成 |
| S-04 | `UnifiedReviewRunner.vue`、`ai-routes.mjs`、`weekly-topic.mjs` | `normalizeAnswer` 复用 `normalizeFill`（保留单行委托兼容 V2.9.12 测试契约）；消除重复 `pickN`/`randInt`/`todayKey` 包装，收口至 `shared/date-rng.mjs` | 已完成 |
| S-05 | 死导出清理 | 删除全仓 0 引用的 `DAILY_QUESTS`、`kvRemove`、`countRecordings`、去除 `normalizeSrsFields`/`scoreToStars` 多余导出 | 已完成 |

*(延期至 V3.1 Medium 风险项：`lowGradeGen1..4.js` 测试迁移、21 组件接入 `useManagedTimers`、`VaultModule` 接入 `useVoiceRecorder`、抽取 `<PaperCatalogGrid>` 与 `createJsonCollectionStore`。)*

### 阶段 3：隐式不变量与边界漏洞修复（V-01 ~ V-11）
| 编号 | 严重度 | 隐式不变量与已证实反例 | 修复方案 | 状态 |
| --- | :---: | --- | --- | --- |
| V-01 | **Critical** | `XIAOBU_ADMIN_PASSWORD=""` + `NODE_ENV=production` 绕过禁默认密码检查并回退 `'admin123'` | `index.mjs` 与 `auth.mjs` 统一以 `(raw || 'admin123')`（`.trim()` 判空）判定 | 已完成 |
| V-02 | **Critical** | `ssrf.mjs` 放行 `::ffff:7f00:1` / 展开 IPv6 映射地址；`ai-routes.mjs` 未禁重定向 | 解析全部 IPv4-mapped IPv6（含十六进制与展开形式）；`ai-routes.mjs` 增加 `redirect: 'error'` | 已完成 |
| V-03 | **Critical** | `TRUST_PROXY=1` 下 `clientIp()` 优先采信 `X-Real-IP` 可被伪造绕过限流 | 核对 `test_backend.mjs:619-622` 确认 `X-Real-IP` 优先为既有 Nginx 反代契约（`proxy_set_header X-Real-IP $remote_addr;`），保持原契约不变以免破坏生产反代与既有安全测试；公网直连仍一律忽略代理头 | 未改动（既有契约） |
| V-04 | **High** | `mergeState.js` 接受数组/字符串且允许 `__proto__` 键写入篡改原型 | 增加 `isPlainObject` 与 `SAFE_KEY` 过滤（拦截 `__proto__`/`constructor`/`prototype`） | 已完成 |
| V-05 | **High** | `rewardEventKeys` `unionArrays(remote, local).slice(-500)` 逆向淘汰最新键；`starLedger` 截断叠加产生幽灵星星 | `unionArrays(other, base).slice(-500)` 保留最新 `base` 键；`otherExtraDelta` 仅叠加未滑出窗口且无同 `refKey`（`migration:initial`）的新条目 | 已完成 |
| V-06 | **High** | `syncQueue.ackQueueOp` 同 ms `ts` 碰撞误删新快照；`syncNow` 并发时误将 `store.syncing` 置 `false` | `enqueueSnapshot` 保证严格递增 `ts`；`syncNow` 加 `try/finally` 且仅非重入调用复位 `store.syncing` | 已完成 |
| V-07 | **High** | 限流 Map FIFO 淘汰可被 2000 个新 IP 挤出活跃封禁记录 | 命中/更新时 `delete+set` 刷新 LRU 顺序，达上限先清理过期窗口再淘汰最久未活跃项 | 已完成 |
| V-08 | **Medium** | `audio-jobs.mjs` 终止过渡期（0~5s）允许 `startJob` 并发拉起双 Python 子进程 | 追踪 `activeChild` 进程退出事件，未完全退出前 `startJob` 返回 409 且不清空旧 `killTimer` | 已完成 |
| V-09 | **Medium** | `masteryEngine` `Infinity/Infinity=NaN`、`petEngine` `Number(NaN??80)=NaN`、`vocabSrs` 斜杠日期永久不到期 | 非有限值钳制归零/默认；`isVocabDue` 标准化日期分隔符 `-` | 已完成 |
| V-10 | **Medium** | `isInside` 未规范化 `base`；`/admin/assets/../index.html` 误获 1 年 `immutable`；`Range: bytes=-` 返 206 | `isInside` 统一 `path.resolve(base)`；`serveAdmin` 先判 `.html`；拦截起止均空 `Range` 返 `416` | 已完成 |
| V-11 | **Medium** | `state.js` `normalizeProfile` 接受非对象/脏键 | 保护 `challengeProgress` 等字典写入跳过危险原型键与数组 | 已完成 |

### 阶段 4：Bug 变属性测试（T-01 ~ T-02）
| 编号 | 模块 | 说明 | 状态 |
| --- | --- | --- | --- |
| T-01 | `scripts/test_properties.mjs` | 基于内置 `node:test` + `node:assert` + `mulberry32`（250 轮随机生成），覆盖：`mergeChildState`、`syncQueue`、`describePbError`、`vocabSrs`/`masteryEngine`/`petEngine`、`ssrf.mjs`、`auth.mjs`、`http.mjs`、`fillNormalize`、勋章预聚合以及 **Vue `<script setup>` 生命周期导入静态契约（防 commit `42ed653` 复发）** | 已完成 |
| T-02 | `package.json` | 将 `scripts/test_properties.mjs` 纳入 `npm test` | 已完成 |

---

## 三、执行回填与前后实测对比（2026-12-29）

- **代码提交**：`97f4d66`（`97f4d669a4c5f67fbec9091ba6ad39753b854c0b`），已推送 `origin/main`。
- **行数精简**：`39 files changed, 1040 insertions(+), 1233 deletions(-)`（含新增 `scripts/test_properties.mjs` 仍**净减 193 行**；仅源码/配置口径为 `38 files, +663 / -1233`，**净减 570 行**）。
- **包体积实测**：`mathPaperHigher` 分包从 **61.23 kB → 28.32 kB（-53.8%）**；`index` chunk 95.84 kB。

### 3.1 性能前后对比（同机实测）
| 指标 | 改造前 | 改造后 | 实测提升 |
| --- | ---: | ---: | ---: |
| `node scripts/qa-check-all.mjs` | 26,943.97 ms | **2,454.44 ms** | **11.0x** |
| `GET /`（HTML+CSP+注入） | 16.746 ms/op (60 req/s) | **1.659 ms/op (603 req/s)** | **10.1x** |
| `GET /`（Accept-Encoding: br） | 13.012 ms/op (77 req/s) | **1.619 ms/op (618 req/s)** | **8.0x** |
| `GET /manage-api/sync/manifest`（200） | 2.487 ms/op (402 req/s) | **1.550 ms/op (645 req/s)** | **1.6x** |
| `GET /manage-api/sync/manifest`（304） | *(前无前置短路)* | **1.147 ms/op (872 req/s)** | 新基线 |
| `GET /manage-api/curriculum`（br） | *(前每次 84 次深拷贝)* | **1.181 ms/op (846 req/s)** | 新基线 |
| `GET /manage-api/curriculum`（304） | *(前每次 84 次深拷贝)* | **1.032 ms/op (969 req/s)** | 新基线 |
| `GET /manage-api/explore` | *(前每次同步读盘)* | **0.722 ms/op (1,384 req/s)** | 新基线 |

### 3.2 验证与线上部署
- **`npm run build:all`**：前台与管理端构建通过（323 modules transformed, 1.95s；admin 567ms）。
- **`npm run qa`**：**10 / 10** 通过（2.45s）。
- **`npm test`**：`test_unit.mjs` 全部通过，`node --test` **88 / 88** 通过、0 失败（含新增 `scripts/test_properties.mjs` 8 条属性/静态契约测试）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 自动判定 `frontend + admin + backend` 并完成部署；镜像 `xiaobu-backend:2.0`（`sha256:92660adc0f0612b3c875f83f534b47bb6e8b6c6c44198a141d5992c47d86c967`），线上基线 SHA `97f4d66`。
- **健康与公网检查**：`/manage-api/health` 返回 `{"ok":true,"service":"xiaobu-admin","revision":6}`；`/assets/index-CiDqkM_x.css`、`/assets/index-CUECDRUi.js`、`/admin/` 均返回 `200`。
- **未验证项**：真实平板/浏览器多娃交互回归、真实外部 AI 代理与 Feed 重定向、以及音频抽检末项 `/audio/hz_游.mp3` 的实时状态输出被日志截断前未打印完（需复查）。
