# 小步成长乐园 V2.9.17 命名规范、配色对比度、间距节奏与云同步接口精修指南

- **审计基线**：基于已校验代码快照 `9bf8097f`（注：本次上传的 `xiaobukuaipao` 压缩包仍超过 45 MiB 未同步至沙盒，建议下次仅打包 `frontend/src`、`backend/server`、`shared` 与 `package.json` 控制在 5 MiB 以内）。
- **与 V2.9.15 / V2.9.16 零重叠**：本版聚焦用户重点关注的 **功能命名与信息架构、品牌配色与 WCAG 对比度、二级导航统一样式/间距/圆角/触控高度、导航微动效** 以及 **PocketBase 云同步队列与后端 Chunked 请求体接口缺陷**。

---

## 一、问题总览与优先级矩阵

| 编号 | 维度 | 级别 | 涉及文件 | 核心问题摘要 |
| :--- | :---: | :---: | :--- | :--- |
| **I-06** | 云同步接口 | **P0** | `frontend/src/api/pb/syncQueue.js` | 队头单条 `400/404` 毒丸快照会永久阻塞整个离线同步队列，导致后续其他孩子的数据永远无法上传 |
| **N-01** | 功能命名 | **P1** | `frontend/src/utils/gradeNavConfig.js` | 语文 8 步单字简称（`认/读/写/拼/练/拓/阅/卷`）晦涩且“读/阅”语义重叠，“练”实际是听写、“拓”实际是趣学 |
| **N-02** | 功能命名 | **P1** | `gradeNavConfig.js`、`EnglishModule.vue` | 英语存在成人术语 `CVC 拼词台` 且三科标签字数风格割裂（1 字 vs 2~3 字 vs 5 字冗余前缀） |
| **N-03** | 信息架构 | **P1** | `VaultModule.vue`、`GrowthCenter.vue` | `宝库` 混入 `⏱️ 专注`（心智不符）与财务术语 `📜 流水`；`成长中心` 出现游戏术语 `技能树` |
| **C-01** | 颜色系统 | **P1** | `StudyHub.vue`、`MathModule.vue`、`EnglishModule.vue` | 英语主色在 `indigo` 与 `violet`、甚至 `emerald` 间反复横跳；数学同一导航条混用 `amber` 与 `sky` 双激活色 |
| **C-02** | 对比度/字号 | **P1** | `AppNav.vue`、`GrowthCenter.vue` 等 | 未选中导航与辅助文案大量使用 `text-stone-400`（白底对比度仅 2.56:1，低于 WCAG AA 4.5:1）与 `text-[10px]` |
| **L-01** | 样式/间距/触控 | **P1** | `MathModule.vue`、`ChineseModule.vue`、`EnglishModule.vue`、`VaultModule.vue` | 语数英二级导航容器圆角/边框/padding 各写各的；多处子 Tab 按钮高度仅 28~34px（低于儿童触控最小 44px） |
| **L-02** | 边框/微动效 | **P2** | `GrowthCenter.vue`、`AppNav.vue` | 同屏相邻卡片混用 `border-4` 与 `border-2`；主导航切换缺少图标轻弹与激活指示条微动效 |
| **I-07** | 接口报错 | **P1** | `frontend/src/api/pb/client.js` | `describePbError` 将所有 `401/403` 一律翻译为“账号或密码错误”，导致已登录态 Token 过期同步时弹窗文案误导 |
| **I-08** | 后端接口 | **P1** | `backend/server/routes/audio-routes.mjs` | 仅在 `content-length > 0` 时读取 POST 请求体，经反代或 HTTP/2 使用 `Transfer-Encoding: chunked` 时静默丢弃 `force/kinds` 参数 |

---

## 二、逐项深度剖析与代码级修复方案

### 1. 功能名称与信息架构命名（N-01 ~ N-03）

#### N-01（P1）：语文 8 步导航去单字化，消除“读/阅”重叠与“练/拓”歧义
- **定位**：`frontend/src/utils/gradeNavConfig.js:43-52`
- **现状问题**：`认 / 读 / 写 / 拼 / 练 / 拓 / 阅 / 卷` 对小学低年级孩子极不直观——“读”是古诗、“阅”是阅读写话、“练”其实是听写、“拓”其实是语文趣味题。
- **建议命名映射（统一为 2~3 字儿童直觉短名）**：

| 原名称 | 实际功能 | 建议新名称 | 改进说明 |
| :--- | :--- | :--- | :--- |
| `认` | 听音选字 | `识字` | 一眼看懂是认生字 |
| `读` | 古诗宝库 | `古诗` | 彻底消除与“阅”的语义冲突 |
| `写` | 田字格描红 | `描红` | 突出动手写笔顺的乐趣 |
| `拼` | 拼音实验室 | `拼音` | 清晰准确 |
| `练` | 自动报听写 | `听写` | 家长与孩子高频刚需词 |
| `拓` | 语文趣味题 | `趣学` | 比“拓”更亲切，降低畏难感 |
| `阅` | 阅读与写话 | `读写` | 兼顾阅读理解与看图写话 |
| `卷` | 语文模拟卷 | `模拟卷` | 与英语、数学测评命名统一 |

#### N-02（P1）：消除英语“CVC”术语，统一三科子 Tab 命名风格
- **定位**：`frontend/src/components/EnglishModule.vue:37`、`frontend/src/utils/gradeNavConfig.js:6-18, 63-75`
- **修复建议**：
  1. `EnglishModule.vue:37`：`🧩 CVC 拼词台` → `🧩 拼读工坊`（进入页面后的副标题再补充“CVC / 自然拼读”说明）。
  2. `gradeNavConfig.js:74`：`📝 英语模拟卷` → `📝 模拟卷`（已在英语板块下，去除冗余学科前缀，与语文对齐）。
  3. `gradeNavConfig.js:17`：`⚡ 冲刺` → `⚡ 闪电算`（或 `⚡ 60秒冲刺`，让孩子一眼知道是限时口算挑战）。

#### N-03（P1）：优化“宝库”与“成长”的儿童化命名
- **定位**：`frontend/src/components/VaultModule.vue:15-48`、`frontend/src/components/GrowthCenter.vue:57`
- **修复建议**：
  - `VaultModule.vue:15`：`👾 错题` → `👾 错题怪兽`（与站内消灭怪兽文案保持一致）。
  - `VaultModule.vue:23`：`🎁 商城` → `🎁 心愿屋`（家庭星星兑换非商业购物，更有温度）。
  - `VaultModule.vue:39`：`📜 流水` → `📜 星星账本`（替换成人财务词汇“流水”）。
  - `VaultModule.vue:47`：保留入口兼容的同时，建议在「乐园」或「成长」增加「⏱️ 专注时刻」快捷入口，避免孩子找不到番茄钟。
  - `GrowthCenter.vue:57`：`🌳 成长路线（技能树）` → `🌳 成长路线`。

---

### 2. 颜色系统与可读性对比度（C-01 ~ C-02）

#### C-01（P1）：收口三科主色系，消除同栏混色
- **定位**：`StudyHub.vue:47-51`、`MathModule.vue:4-41`、`EnglishModule.vue:3-72`
- **现状冲突**：
  - 英语在 `StudyHub.vue:50` 为 `indigo-500`，进入 `EnglishModule.vue:3` 变为 `violet-100`，子按钮又回 `indigo-500`，而“拼读闯关”（L50）突兀跳成 `emerald-600`。
  - 数学在 `MathModule.vue:4` 主色为 `sky`，但同一条导航内 `playTabs` 激活态用 `amber-500`、`drillTabs` 激活态用 `sky-500`。
- **统一色板规范**：
  - **数学**：主色 `sky-500`，浅底 `sky-50/100`，边框 `sky-200`（`playTabs` 与 `drillTabs` 统一用 `bg-sky-500 text-white` 作为激活态，仅用分隔线或分组容器区分“动手学”与“练口算”）。
  - **语文**：主色 `rose-500`，浅底 `rose-50/100`，边框 `rose-200`。
  - **英语**：统一收口为 `indigo-500`（将 `EnglishModule.vue:3, 6, 14` 的 `violet-*` 改为 `indigo-*`，将 L50 的 `emerald-600` 改为 `indigo-600`）。

#### C-02（P1）：提升低对比度灰字与极小字号可读性
- **定位**：`AppNav.vue:15`、`GrowthCenter.vue:29-58`
- **修复方案**：
  - `AppNav.vue:15`：未选中态 `text-stone-400` → `text-stone-500 hover:text-amber-700`（白底对比度从 2.56:1 提升至 4.8:1）。
  - `GrowthCenter.vue:35, 41, 45, 49, 58`：将 `text-[10px]` / `text-[11px] text-stone-400` 统一提升为 `text-xs text-stone-500`，减轻儿童视疲劳。

---

### 3. 间距、圆角、边框与导航微动效（L-01 ~ L-02）

#### L-01（P1）：统一三科二级导航容器样式与 44px 儿童触控底线
- **定位**：`MathModule.vue:18-41`、`ChineseModule.vue:4-28`、`EnglishModule.vue:3-20, 33-66`、`VaultModule.vue:3-50`
- **修复方案**：
  1. 统一二级导航栏外壳：`bg-white border-2 border-{subject}-200 rounded-2xl p-1.5 shadow-2xs`（与 `StudyHub.vue:4` 保持完全一致的几何语言）。
  2. 统一所有横向胶囊 Tab 按钮最小高度：`min-h-[44px] py-2 px-3 rounded-xl`（补齐 `MathModule.vue:23, 35`、`ChineseModule.vue:15`、`EnglishModule.vue:33, 41, 49, 66`、`VaultModule.vue:11-47` 的 44px 触控底线）。
  3. 统一模块纵向间距：页面根 `<section>` 统一 `space-y-4`，卡片内部统一 `p-4 sm:p-5 space-y-3`，消除 `p-3.5 / p-5 / p-6 / p-7` 随意漂移。

#### L-02（P2）：统一卡片边框粗细 + 主导航激活微动效
- **定位**：`GrowthCenter.vue:4, 55`、`AppNav.vue:10-28`
- **修复方案**：
  - `GrowthCenter.vue:4` 将 `border-4 border-emerald-200` 统一为 `border-2 border-emerald-200`（与下方 L55 的 `border-2 border-sky-200` 视觉平衡）。
  - `AppNav.vue:13-26` 为激活态添加轻微图标放大（`isActiveTab(t.id) ? 'scale-110' : ''` 配 `transition-transform duration-150`）以及底部/左侧 3px 圆角指示条（`bg-amber-500 rounded-full`），让每次切换主板块更有灵动反馈。

---

### 4. 云同步队列与后端接口健壮性（I-06 ~ I-08）

#### I-06（P0）：`syncQueue.js` 隔离毒丸任务，防止单条 400/404 永久阻塞队列
- **定位**：`frontend/src/api/pb/syncQueue.js:75-98`
- **根因**：`flushQueue()` 始终只取 `queue[0]`，若该条快照因服务端字段校验失败（`400`）或记录已被删除（`404`）报错，它会永远卡在队头，阻塞其他孩子的同步。
- **修复方案**：
```js
// 在 flushQueue 的 catch 分支中区分不可恢复的客户端错误与可重试的网络/服务端错误
const status = Number(err?.status || 0)
const isPermanent = status === 400 || status === 404 || status === 422
if (isPermanent && current) {
  // 丢弃/隔离毒丸条目，避免永久卡死其他孩子档案同步
  ackQueueOp(current)
  continue
}
```
（将 `try/catch` 下沉到 `while` 循环单条处理内部，遇到 `400/404/422` 记录告警并移除该条继续处理下一条；遇到 `0/401/429/5xx` 立即中止并保留队列等待下次重试。）

#### I-07（P1）：`client.js` 区分登录态与认证错误文案
- **定位**：`frontend/src/api/pb/client.js:102-115`
- **修复方案**：
```js
export function describePbError(err, { isAuthAction = false } = {}) {
  // ...
  if (err.status === 401) return isAuthAction ? '账号或密码错误' : '云端登录已过期，请重新登录'
  if (err.status === 403) return isAuthAction ? '账号或密码错误' : '没有权限执行该操作'
  return err?.response?.message || err?.message || '请求失败'
}
```
在登录表单处传 `{ isAuthAction: true }`，在同步队列与后台读写处使用默认参数，消除“同步失败：账号或密码错误”的错位提示。

#### I-08（P1）：`audio-routes.mjs` 兼容 `Transfer-Encoding: chunked` 请求体
- **定位**：`backend/server/routes/audio-routes.mjs:13-16`
- **修复方案**：
```js
let body = {}
const hasBody = Number(req.headers['content-length'] || 0) > 0 || Boolean(req.headers['transfer-encoding'])
if (hasBody) {
  try {
    body = (await readJsonBody(req)) || {}
  } catch (err) {
    return sendJson(req, res, err.status || 400, { error: err.message }), true
  }
}
```

---

## 三、分波次（Wave）可执行 Agent 提示词

### Wave 1：P0 同步队列防毒丸 + 错误文案与后端 Chunked 兼容（I-06 + I-07 + I-08）

> 请严格按照 `xiaobukuaipao-v2-9-17` 规范执行 **I-06、I-07、I-08**：
> 1. 在 `frontend/src/api/pb/syncQueue.js` 的 `flushQueue()` 中将单条执行包裹 `try/catch`：遇到 `400/404/422` 不可恢复错误时隔离移除毒丸条目并继续消费后续条目；遇到网络/401/429/5xx 错误时保留队列并退出。
> 2. 在 `frontend/src/api/pb/client.js` 更新 `describePbError(err, { isAuthAction = false })`，区分登录失败与已登录态 Token 过期/无权限文案。
> 3. 在 `backend/server/routes/audio-routes.mjs:14` 兼容 `Transfer-Encoding: chunked` 请求体读取。
> 4. 运行 `npm run build` 与前后端单测验证。

### Wave 2：全站功能命名儿童化与语义统一（N-01 + N-02 + N-03）

> 请严格按照 `xiaobukuaipao-v2-9-17` 规范执行 **N-01、N-02、N-03**：
> 1. 更新 `frontend/src/utils/gradeNavConfig.js`：将语文 8 步标签改为 `识字/古诗/描红/拼音/听写/趣学/读写/模拟卷`；英语 `英语模拟卷` 改为 `模拟卷`；数学 `冲刺` 改为 `闪电算`（同步检查对应单测断言是否需要更新）。
> 2. 将 `EnglishModule.vue:37` 的 `CVC 拼词台` 改为 `拼读工坊`；将 `VaultModule.vue` 的 `错题/商城/流水` 分别改为 `错题怪兽/心愿屋/星星账本`；将 `GrowthCenter.vue:57` 的 `成长路线（技能树）` 精简为 `成长路线`。
> 3. 运行 `npm run build` 与前端单测确认全部通过。

### Wave 3：品牌配色收口、WCAG 对比度、44px 触控与导航微动效（C-01 + C-02 + L-01 + L-02）

> 请严格按照 `xiaobukuaipao-v2-9-17` 规范执行 **C-01、C-02、L-01、L-02**：
> 1. 收口学科配色：`EnglishModule.vue` 统一使用 `indigo` 色系替换零散 `violet`/`emerald`；`MathModule.vue` 同一导航条统一使用 `sky-500` 激活态。
> 2. 提升 `AppNav.vue` 未选中态为 `text-stone-500`，提升 `GrowthCenter.vue` 内 `text-[10px] text-stone-400` 至 `text-xs text-stone-500`。
> 3. 统一语数英及宝库二级导航容器为 `rounded-2xl p-1.5 border-2` 且子按钮均满足 `min-h-[44px]`；统一 `GrowthCenter.vue` 顶卡为 `border-2`；为 `AppNav.vue` 激活 Tab 增加图标 `scale-110` 与激活指示条。
> 4. 运行 `npm run build` 验证。

---

## 四、验收检查清单

- [ ] **命名清晰度**：语文导航 8 项不再出现“读/阅”混淆；英语无“CVC”晦涩缩写；宝库内“星星账本/心愿屋/错题怪兽”贴合小学生语境。
- [ ] **配色一致性**：数学全天蓝、语文全珊瑚红、英语全靛蓝，无同栏混色；主导航未选中图标在亮屏下清晰可辨。
- [ ] **触控与间距**：手机与平板下所有学科子 Tab 按钮高度均 `>= 44px`，无误触；主导航切换有图标轻弹与激活条反馈。
- [ ] **接口稳定性**：模拟单条 `400` 失败快照不会卡死其他孩子的离线同步；Token 过期时提示“登录已过期”而非“账号或密码错误”；Chunked POST 音频生成参数正常生效。

---

## 五、执行回填（2026-12-28）

- **代码提交**：`da6d98b`（`da6d98b41d3ff8373f5d49be8c1cc1b9049250ab`），已推送 `origin/main`（11 files changed, +91 / -68）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 已生效（`xiaobu-backend:2.0`，`sha256:a341139a9c76ea4a48d70281f86b3e086c8d969d2d60881b514bc6cecbd89620`）。
- **自动化验证**：
  - `npm run build:verify`：QA **10 / 10** 通过，前台与管理端 Vite 生产构建通过。
  - `npm test`：`test_unit.mjs` 全部通过，`node --test` **80 / 80** 通过、0 失败。
  - 线上健康检查：`{"ok":true,"service":"xiaobu-admin","revision":6}`；公网资源 `/assets/index-CiDqkM_x.css`、`/assets/index-MTg6Oxne.js` 及 16 项音频抽检均返回 `200`。
- **人工浏览器回归**：未验证（视觉配色对比度、44px 触控手感、导航微动效及真实 Token 过期/Chunked 请求需在真实环境复核）。

| 编号 | 状态 | 说明 |
| --- | --- | --- |
| I-06 | 已完成 | `syncQueue.js` 单条执行包裹 `try/catch`，遇到 `400/404/422` 隔离丢弃并继续消费后续条目 |
| I-07 | 已完成 | `client.js` `describePbError(err, { isAuthAction })` 区分登录与已登录态 401/403 文案；`auth.js` 登录处传 `{ isAuthAction: true }` |
| I-08 | 已完成 | `audio-routes.mjs` 兼容 `Transfer-Encoding: chunked` 请求体读取 |
| N-01 | 已完成 | `gradeNavConfig.js` 语文 8 步更新为 `识字/古诗/描红/拼音/听写/趣学/读写/模拟卷` |
| N-02 | 已完成 | `EnglishModule.vue` 改为 `拼读工坊`；`gradeNavConfig.js` 改为 `模拟卷` 与 `闪电算` |
| N-03 | 已完成 | `VaultModule.vue` 改为 `错题怪兽/心愿屋/星星账本`；`GrowthCenter.vue` 改为 `成长路线`（暂未在「乐园/成长」额外新增专注快捷入口） |
| C-01 | 已完成 | `EnglishModule.vue` 统一为 `indigo` 色系；`MathModule.vue` 导航激活态统一为 `sky-500` |
| C-02 | 已完成 | `AppNav.vue` 未选中态改为 `text-stone-500`；`GrowthCenter.vue` 多处 `text-[10px]/text-[11px] text-stone-400` 提升至 `text-xs text-stone-500` |
| L-01 | 已完成 | 语/数/英/宝库二级导航统一为 `rounded-2xl p-1.5 border-2` 且子按钮补齐 `min-h-[44px]` |
| L-02 | 已完成 | `GrowthCenter.vue` 顶卡改为 `border-2 p-4 sm:p-5`；`AppNav.vue` 激活态增加图标 `scale-110` 与 3px 圆角指示条 |
