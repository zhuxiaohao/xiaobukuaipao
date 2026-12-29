# 小步成长乐园 V2.9.5 Agent 开发文档：高年级口算/冲刺阶梯升级、实体键盘支持与弱网韧性打磨

**适用基线**：`zhuxiaohao/xiaobukuaipao`（`commit 4e61a74250903b55a8f9eab397cf463ce72796ca`）  
**目标**：解决高年级（4–6 年级）口算与 60 秒冲刺停留在三年级水平的问题，为高频数学做题页补齐电脑/平板外接键盘快捷键，并修复冲刺倒计时漂移、汉字描红 CDN 弱网卡空白与本地存储超限静默丢档等 6 项深度细节。

---

## 1. 问题总览与优先级

| 编号 | 优先级 | 模块 | 实测问题 | 根因定位 |
|---|---|---|---|---|
| **K1** | P0 | 口算练习 & 60 秒冲刺 | 切到 4–6 年级后，「口算」和「冲刺」仍全是九九乘法表、表内除法、千以内加减，与高年级脱节 | `shared/term-meta.mjs:70-71` 对 `g >= 3` 一刀切；`MathCalcPractice.vue:173-182` 与 `MathSprintGame.vue:93-129` 缺少 4–6 年级题型与小数点按键 |
| **K2** | P0 | 口算 / 冲刺 / 互动卷 | 电脑浏览器或 iPad 外接键盘打数字/回车完全没反应，只能逐个点屏幕按钮 | `MathCalcPractice.vue`、`MathSprintGame.vue`、`MathPaperRunner.vue` 均未监听 `keydown` 事件 |
| **K3** | P1 | 60 秒冲刺 | 浏览器节流或切后台时 60 秒倒计时严重变慢/漂移 | `MathSprintGame.vue:141-146` 使用 `setInterval(..., 1000)` 裸减 `sprintTime--`，未按 `Date.now()` 时间戳计算 |
| **K4** | P1 | 汉字描红 | jsDelivr CDN 慢网或被拦截时田字格长期空白无提示，直到网络超时 | `ChineseHanziWriter.vue:245-256` 调用 `HanziWriter.create` 无超时降级与加载中提示 |
| **K5** | P2 | 本地存档可靠性 | `localStorage` 满（5MB 配额）时 `saveProfile` 静默失败，孩子做题记录丢失却无感知 | `store/state.js` / `store/sync.js` 捕获 `QuotaExceededError` 后未给用户可见提示 |
| **K6** | P2 | QA 门禁 | 缺少高年级口算能力阶梯、实体键盘与弱网兜底的回归检查 | `scripts/qa-check-all.mjs` 补充静态断言与逻辑测试 |

---

## 2. 逐项详细改造规格

### K1（P0）：四～六年级「口算练习」与「60 秒冲刺」按 12 学期阶梯升级

1. **细分 `shared/term-meta.mjs:62-75` 的高年级数学能力标签**：
   - `g === 1 && s === 1`：`['add_sub_20', 'fill_blank_20', 'clock', 'rmb']`
   - `g === 1 && s === 2`：`['add_sub_100', 'fill_blank_100', 'clock', 'rmb']`
   - `g === 2 && s === 1`：`['mul_table', 'add_sub_100', 'clock', 'rmb']`
   - `g === 2 && s === 2`：`['mul_table', 'div_table', 'mixed_ops', 'add_sub_100']`
   - `g === 3`：`['within_10000', 'mul_2x1', 'div_table', 'mixed_ops']`
   - `g === 4`：`['mul_2x2', 'div_2d', 'decimal_add_sub', 'mixed_ops']`
   - `g === 5`：`['decimal_mul_div', 'decimal_add_sub', 'simple_eq', 'mul_2x2']`
   - `g === 6`：`['percent_calc', 'decimal_mul_div', 'simple_eq', 'ratio_calc']`
   - **兼容性**：保留已有低段技能 ID 不变，若远程同步配置下发自定义 `capabilities.math`，仍按自定义值优先。

2. **扩展 `frontend/src/components/math/MathCalcPractice.vue`**：
   - 在 `SKILL_MODE_MAP` 中新增 6 个高段口算模式：
     - `mul_2x1`：`两位数×一位数`（如 `24 × 3 = ?`、`18 × 4 = ?`）
     - `mul_2x2`：`两位数×两位数`（如 `15 × 12 = ?`、`25 × 16 = ?`、整十数乘两位数）
     - `div_2d`：`整十数口算除法`（如 `240 ÷ 30 = ?`、`360 ÷ 40 = ?`、`420 ÷ 60 = ?`）
     - `decimal_add_sub`：`小数加减口算`（1–2 位小数，如 `1.8 + 2.5 = ?`、`5.4 - 1.9 = ?`，答案用 `Number(ans.toFixed(2))` 消除 IEEE-754 浮漂）
     - `decimal_mul_div`：`小数乘除口算`（如 `0.4 × 5 = ?`、`2.5 × 4 = ?`、`3.6 ÷ 0.6 = ?`）
     - `simple_eq`：`简易方程求 x`（如 `3x + 5 = 20，x = ?`、`4x - 8 = 12，x = ?`）
     - `percent_calc`：`百分数口算`（如 `200 的 15% = ?`、`80 打八折 = ?`）
     - `ratio_calc`：`比与比例求 x`（如 `x : 4 = 3 : 2，x = ?`、`6 : x = 3 : 5，x = ?`）
   - **小数点按键与判分**：
     - 当当前模式为 `decimal_add_sub` 或 `decimal_mul_div` 时，数字键盘显示小数点 `.` 键（限制最多输入 1 个 `.`）；
     - 判分支持小数等价比对（例如 `2` 与 `2.0` 视为相等，采用 `Math.abs(Number(val) - Number(q.answer)) < 1e-6`）。
   - 新增 `watch(modes, ...)`：当 `modes` 变化且当前 `mode.value` 不在新列表内时，自动切换至 `modes.value[0].id` 并重新出题。

3. **升级 `frontend/src/components/math/MathSprintGame.vue`**：
   - `genSprintQuestion()` 识别上述高段能力标签（`mul_2x1`、`mul_2x2`、`div_2d`、`decimal_add_sub`、`decimal_mul_div`、`simple_eq`、`percent_calc`、`ratio_calc`），确保 4–6 年级 60 秒冲刺自动出现对应年级题目；
   - 干扰项生成器按答案类型自适应：整数题用就近整数干扰项（不重复、非负），小数题保持一致小数位数（如 `±0.1 / ±0.2 / ±0.5 / ±1`），杜绝出现 `2.3000000000000003` 这类浮点尾巴。

---

### K2（P0）：三大高频数学练习页接入实体键盘快捷键

- **新增组合式函数**：`frontend/src/composables/useMathKeyboard.js`
  - 统一处理 `window.addEventListener('keydown', handler)`，并在 `onBeforeUnmount` 与 `onDeactivated` 中自动解绑；
  - 统一防冲突守卫：
    1. 若 `e.ctrlKey || e.metaKey || e.altKey` 忽略；
    2. 若当前焦点在 `INPUT`、`TEXTAREA`、`SELECT` 或 `isContentEditable` 元素上忽略；
    3. 若 `ui.modal.visible || ui.eyeLock.visible`（全局弹窗或护眼锁屏打开时）忽略。
- **三处接入**：
  1. **`MathCalcPractice.vue`**：`0–9` 追加数字，`.`（仅小数模式）追加小数点，`Backspace` 退格，`Delete`/`Escape` 清空，`Enter` 提交答案。
  2. **`MathSprintGame.vue`**：
     - 冲刺进行中（`sprintState === 'running'`）：按数字键 `1`、`2`、`3`、`4` 分别选择第 1–4 个选项；
     - 未开始或结算态：按 `Enter` 或 `Space` 开始 / 再来一局；
     - 在 4 个选项按钮左上角增加 `hidden md:inline-flex` 轻量键位角标（`1` / `2` / `3` / `4`），手机竖屏不占位，电脑/平板键盘一目了然。
  3. **`MathPaperRunner.vue`**：
     - 答题态（`mode === 'quiz'`）：
       - 填空/数字键盘题型：`0–9`、`.`、`-`、`/` 触发 `onKeypadInput(key)`，`Backspace` 触发 `onKeypadBackspace()`，`Enter` 触发 `focusNextSlot()` 或跳转下一题；
       - 单选题型：`1–4` 或 `a–d` / `A–D` 选中对应选项；
       - `ArrowLeft` / `ArrowRight` 切换上一题 / 下一题。

---

### K3（P1）：`MathSprintGame.vue` 倒计时改为时间戳驱动

- **目标文件**：`frontend/src/components/math/MathSprintGame.vue`（第 131–147 行）
- **具体修改**：
  - 增加 `let sprintEndsAt = 0`；
  - `startSprint()` 中设置 `sprintEndsAt = Date.now() + 60 * 1000`，以 `250ms` 间隔轮询：
    ```js
    sprintTimer = setInterval(() => {
      const left = Math.max(0, Math.ceil((sprintEndsAt - Date.now()) / 1000))
      sprintTime.value = left
      if (left <= 0) finishSprint()
    }, 250)
    ```
  - 避免浏览器降频或切标签页导致 60 秒倒计时拖长或漂移。

---

### K4（P1）：`ChineseHanziWriter.vue` 笔顺 CDN 4 秒超时自动降级

- **目标文件**：`frontend/src/components/chinese/ChineseHanziWriter.vue`（第 232–261 行）
- **具体修改**：
  1. 增加 `let loadTimeoutId = null` 并在 `cleanupWriter()` 与 `onBeforeUnmount` / `onDeactivated` 中 `clearTimeout(loadTimeoutId)`；
  2. 调用 `HanziWriter.create(...)` 前将 `hanziStatus.value = '⏳ 正在加载笔顺动画…'`，启动 4000ms 超时兜底：
     - 传入 `onLoadCharDataSuccess: () => { clearTimeout(loadTimeoutId); hanziStatus.value = ... }`；
     - 传入 `onLoadCharDataError: () => { clearTimeout(loadTimeoutId); renderFallbackCanvas() }`；
     - 若 4 秒仍未回调成功，则自动调用 `renderFallbackCanvas()` 切到本机田字格自由描红并提示已切离线手写模式。

---

### K5（P2）：本地存档写入 `QuotaExceededError` 可感知提醒

- **目标文件**：`frontend/src/store/state.js`（`setLocalAccounts` 写入处）
- **具体修改**：
  - 捕获 `localStorage.setItem` 异常时，判断 `err?.name === 'QuotaExceededError' || err?.code === 22`；
  - 增加 30 秒节流标志位，通过事件或 `showToast('⚠️ 浏览器本地存储空间已满，请先到家长后台导出档案备份并清理旧录音')` 给出明确提示，不再静默吞错。

---

### K6（P2）：补充 V2.9.5 防回归 QA 门禁（`scripts/qa-check-all.mjs`）

1. 校验 `defaultCapabilitiesForTerm('g4_s1').math`、`defaultCapabilitiesForTerm('g5_s1').math`、`defaultCapabilitiesForTerm('g6_s1').math` 各自包含高段专属能力且不与 `g3_s1` 完全相同；
2. 校验 `frontend/src/composables/useMathKeyboard.js` 存在并被 `MathCalcPractice.vue`、`MathSprintGame.vue`、`MathPaperRunner.vue` 引入；
3. 校验 `MathSprintGame.vue` 使用 `Date.now()` 驱动倒计时；
4. 校验 `ChineseHanziWriter.vue` 包含 `onLoadCharDataSuccess` 与超时降级清理逻辑。

---

## 3. 验收命令与清单

1. `npm run build:all`（前端 + 管理后台双构建 0 报错）。
2. `npm run qa`（或 `node scripts/qa-check-all.mjs`）全部通过。
3. 浏览器实测：
   - 顶栏切到 `四年级·上册` / `五年级·上册` / `六年级·上册`，进入 `数学 → 口算` 与 `数学 → 冲刺`，确认出现两位数乘法、小数加减乘除、简易方程、百分数/比例等对应年级题型，无浮点精度尾巴；
   - 在电脑端直接用实体键盘完成 5 道口算（数字 + Enter）、1 局 60 秒冲刺（`1–4` 选答案）以及互动卷填空/选择题，确认无需鼠标点数字键盘且弹窗打开时不误触发；
   - 切到 `语文 → 描红`，在 DevTools Network 勾选 Offline 或屏蔽 `cdn.jsdelivr.net`，4 秒内自动切为本机田字格手写模式不卡死。

---

## 4. 执行回填（2026-12-26）

- **代码提交**：`29072d2`（`feat(v2.9.5): 高年级口算/冲刺阶梯升级、实体键盘支持、时间戳倒计时与弱网降级`），已推送 `origin/main`（8 个文件，`+352 / -36`）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:47577d77412fd605d1a51c81a7444fe5ebcc587c40c88c3de1012d6b9ed6b5a1`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-C96uaFgN.css` 与 `/assets/index-DiatwAnk.js` 均为 `200`；16 项音频抽检全 `200`。

| 编号 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **K1** 四～六年级口算与 60 秒冲刺按 12 学期阶梯升级 | 已完成 | `29072d2` | `qa-check-all.mjs` Gate 7/7 校验 `g4_s1`/`g5_s1`/`g6_s1` 专属能力通过；`npm run build:all` 通过 |
| **K2** 新增 `useMathKeyboard.js` 并接入三大数学高频练习页 | 已完成 | `29072d2` | `qa-check-all.mjs` Gate 7/7 与 `npm run build:all` 通过 |
| **K3** `MathSprintGame.vue` 倒计时改为 `Date.now()` 时间戳驱动 | 已完成 | `29072d2` | `qa-check-all.mjs` Gate 7/7 通过 |
| **K4** `ChineseHanziWriter.vue` 笔顺 CDN 4 秒超时自动降级 | 已完成 | `29072d2` | `qa-check-all.mjs` Gate 7/7 通过 |
| **K5** `saveLocalAccounts` 存储超限 `QuotaExceededError` 30s 节流提醒 | 已完成 | `29072d2` | `npm run build:all` 通过 |
| **K6** QA 防回归门禁 | 已完成 | `29072d2` | `npm run qa` **10/10 通过**；`check_bundle_budget.mjs` 通过（主入口 `raw=92.10 kB / gzip=28.73 kB`） |

- **未验证项**：§3 第 3 条浏览器人工走查（高年级口算/冲刺题型实测、实体键盘交互、弱网屏蔽 CDN 4s 降级）未执行。
