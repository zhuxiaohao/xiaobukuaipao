# 小步成长乐园（xiaobukuaipao）第五轮深挖：XSS/富文本消除、发布链路安全与遗漏模块收尾 Agent 开发文档

- **适用仓库**：`zhuxiaohao/xiaobukuaipao`（基线 commit `2dd4699`，V2.0.0）
- **文档定位**：针对前四轮未覆盖的 **弹窗 `v-html` DOM XSS / 数学不等号吞字 Bug、CI/发布脚本安全、剩余 4 个子组件定时器收尾、管理后台防误关拦截**，以及面向家庭与学校场景的 **V5 生态演进方向**，输出可直接交给编程 Agent 执行的独立任务书。
- **编制日期**：2026-12-24（仅分析与写文档，未修改源码）

---

## 0. 本轮新核实的问题清单（全部经源码实读确认）

| 优先级 | 类别 | 文件与位置 | 现状、影响与依据 | 收益 | 成本 |
| --- | --- | --- | --- | --- | --- |
| **P0** | 安全/Bug | `frontend/src/components/AppModal.vue:11`、`VaultModule.vue:447`、`ParentDashboard.vue:523` | `AppModal.vue` 使用 `v-html="ui.modal.bodyHtml"` 渲染弹窗正文，调用方直接将未转义的 `item.name`（可自定义商城商品名）与 `r.prompt`（题干）拼接进 HTML 字符串。**双重风险**：1) 导入恶意备份 JSON 或自定义商品名含 HTML 标签时触发 **DOM XSS**；2) 数学比大小题干含 `<` / `>`（如 `3 < 5`）时会被浏览器误解析为 HTML 标签导致文字截断错乱。 | 高 | 低 |
| **P0** | 安全 | `scripts/publish.py:10,41,66,115`、`scripts/pipeline_deploy.py:280` | 1) `publish.py` 硬编码线上服务器公网 IP（`120.27.157.65`）与线上域名，且使用 `subprocess.run(..., shell=True)`；2) `pipeline_deploy.py:280` 自动执行 `ssh-keyscan -H {prod['host']} >> ~/.ssh/known_hosts`（无指纹钉扎的 TOFU 模式，首次连接存在 MITM 风险）。 | 高 | 低 |
| **P1** | Bug/稳定性 | `MathInteractive.vue:580,722,809,847,870`、`EnglishVocabBank.vue:189,274,323`、`PinyinLab.vue:373`、`PhonicsLab.vue:401` | 此前未统计到的 **4 个学科子组件** 同样存在 `<KeepAlive>` 切页定时器泄漏：`MathInteractive` 有 3 处未保存句柄的匿名 `setTimeout`（含 L809 延迟 900ms 调用 `speakCurrentPrompt()`）且缺 `onDeactivated`；`EnglishVocabBank` 缺 `onDeactivated`；`PinyinLab` 与 `PhonicsLab` 的 `setTimeout` 无句柄保存也无卸载清理。 | 中 | 低 |
| **P1** | 体验/防丢数据 | `frontend/admin/src/App.vue` | 管理后台编辑整单元语文生字或英语词汇时，未监听 `window.addEventListener('beforeunload', ...)`。管理员误触刷新或关闭标签页会直接丢失全部未保存编辑内容。 | 中 | 低 |
| **P2** | 体验一致性 | `frontend/admin/src/components/DataPanel.vue:278` | 使用原生阻塞式 `window.confirm(message)`，与后台其他自定义 UI 风格割裂，且在部分嵌入 WebView 或 iframe 预览场景下可能被静默拦截返回 `false`。 | 低 | 低 |

---

## 1. Agent 执行总规约

1. 每次仅执行 1 个 Task，严禁顺手修改无关文件。
2. 必须保持全项目零 `v-html`、零明文公网 IP/密码。
3. 每个 Task 完成后必须通过以下验收门禁：
   ```bash
   npm run check:data && npm run test && npm run build:all
   ```

---

## 2. 详细开发任务（按执行顺序）

### Task 1：彻底移除 `AppModal.vue` 的 `v-html`，根治 DOM XSS 与不等号吞字（P0）
- **目标**：消除前端最后一处 `v-html`，改用纯文本/安全分段渲染。
- **涉及文件**：`frontend/src/store/ui.js`、`frontend/src/components/AppModal.vue`、`frontend/src/components/VaultModule.vue`、`frontend/src/components/ParentDashboard.vue`
- **实现步骤**：
  1. 修改 `store/ui.js` 中 `showModal` 参数契约：新增安全字段 `bodyParts`（数组，每项为 `{ text: string, bold?: boolean }`）或纯文本 `bodyText`，移除 `bodyHtml`（若需过渡兼容则对纯文本自动转义，严禁再绑定 `v-html`）。
  2. 修改 `AppModal.vue:11`：移除 `v-html`，使用 `v-for` 渲染 `bodyParts`（`<b>{{ part.text }}</b>` / `<span>{{ part.text }}</span>`）或直接渲染 `{{ ui.modal.bodyText }}`。
  3. 更新全仓 3 处 `showModal` 调用（`VaultModule.vue:444`、`ParentDashboard.vue:520`、`ParentDashboard.vue:836`）改用 `bodyParts` / `bodyText`。
- **验收标准**：
  - `grep -rn "v-html" frontend/src frontend/admin/src` 返回空；
  - 商城自定义商品名设为 `<img src=x onerror=alert(1)>` 或数学题干为 `3 < 5` 时，弹窗按字面文本安全显示且不执行脚本、不吞字。
- **验证命令**：
  ```bash
  grep -rn "v-html" frontend/src frontend/admin/src || echo "OK: zero v-html"
  npm run test && npm run build
  ```

### Task 2：清理发布脚本硬编码公网 IP、消除 `shell=True` 与加固 SSH 校验（P0）
- **目标**：让仓库可安全开源/多人协作，消除发布脚本的命令注入与弱 SSH 校验隐患。
- **涉及文件**：`scripts/publish.py`、`scripts/pipeline_deploy.py`、`scripts/deploy_remote.py`、`.gitignore`
- **实现步骤**：
  1. 在 `scripts/publish.py` 中移除注释与打印里的硬编码 IP `120.27.157.65` 和具体域名 `https://xbkp.21weixiao.com/`，改为从 `.deploy.json` 或环境变量 `XIAOBU_DEPLOY_URL` 动态读取。
  2. 将 `scripts/publish.py:41,66` 的 `subprocess.run(cmd, ..., shell=True)` 与 `Popen(..., shell=True)` 改为参数列表形式（`shell=False`），杜绝命令拼接注入风险。
  3. 在 `scripts/pipeline_deploy.py:280` 中，将自动 `ssh-keyscan >> known_hosts` 改为默认严格校验已预置的 `known_hosts`（仅当显式传入 `--trust-new-host` 标志时才允许首次写入指纹，并打印指纹摘要供人工核对）。
  4. 核对 `.gitignore` 确保 `.deploy.json` 与 `.workbuddy/` 永不误提交。
- **验收标准**：`git grep "120.27.157.65"` 返回空；`python3 -m py_compile scripts/publish.py scripts/pipeline_deploy.py` 通过。
- **验证命令**：
  ```bash
  git grep "120.27.157.65" || echo "OK: no hardcoded IP"
  python3 -m py_compile scripts/publish.py scripts/pipeline_deploy.py
  ```

### Task 3：补齐剩余 4 个学科子组件的定时器清理与 `<KeepAlive>` 生命周期（P1）
- **目标**：实现全前端 100% 子组件在切 Tab / 卸载时零幽灵定时器和零延迟语音残留。
- **涉及文件**：`frontend/src/components/MathInteractive.vue`、`frontend/src/components/EnglishVocabBank.vue`、`frontend/src/components/PinyinLab.vue`、`frontend/src/components/PhonicsLab.vue`
- **实现步骤**：
  1. 复用（或在本任务内创建）`frontend/src/composables/useManagedTimers.js`，统一托管 `setTimeout` / `setInterval` 并在 `onDeactivated` 与 `onBeforeUnmount` 自动清理。
  2. 将 `MathInteractive.vue`（L580, L722, L809, L847）、`EnglishVocabBank.vue`（L189, L274）、`PinyinLab.vue`（L373）、`PhonicsLab.vue`（L401）全部切换为托管定时器，并在 `onDeactivated` 调用 `stopSpeaking()`。
- **验收标准**：在「玩算理」播放引导语音或「词卡小测」中途切换 Tab，无延迟自动发声或状态错乱。
- **验证命令**：`npm run test && npm run build`

### Task 4：管理后台 `beforeunload` 离开拦截与自定义确认弹窗（P1 / P2）
- **目标**：防止管理员误关浏览器丢失整单元题库修改，并消除原生 `window.confirm`。
- **涉及文件**：`frontend/admin/src/App.vue`、`frontend/admin/src/components/DataPanel.vue`、新增 `frontend/admin/src/components/ConfirmDialog.vue`
- **实现步骤**：
  1. 在 `frontend/admin/src/App.vue` 维护响应式 `hasUnsavedChanges`（由 `TermEditor` 同步状态），在 `onMounted` 注册 `window.addEventListener('beforeunload', handler)`：当 `hasUnsavedChanges.value === true` 时触发浏览器原生离开确认，在 `onBeforeUnmount` 解绑。
  2. 新增 `ConfirmDialog.vue` 替换 `DataPanel.vue:278` 的 `window.confirm(message)`，提供清晰的危险操作高亮按钮（如「确认恢复初始版本」）。
- **验收标准**：编辑生字未保存时刷新页面弹出离开警告；保存后刷新直接放行；管理后台全仓零 `window.confirm` / `window.alert`。
- **验证命令**：`npm run build:admin`

---

## 3. V5 长期产品与生态自由演进方向

完成上述安全与稳定性收口后，可结合实际家庭使用场景向以下 3 个高杠杆方向延伸：

1. **「离线局域网家庭课堂」扫码互联（QR Sync / 零服务器多设备传档）**：
   - 许多家庭没有公网服务器也不想折腾 PocketBase，但有“手机 + 平板”两台设备。可利用轻量压缩（`CompressionStream('gzip')` + Base64）或局域网后端临时短码（`/manage-api/sync/share-code`，10 分钟过期一次性 6 位码），实现**手机家长端扫一下平板二维码，秒级同步档案或下发今日自定义听写单**。
2. **「错题拍照/手写批改」轻量纸面回录流**：
   - 配合 V4 的「A4 听写纸/口算卷印刷工坊」，孩子在纸上写完后，家长可在手机端快速点选「✅ 全对 / 点错题号」一键回录到错题怪兽与艾宾浩斯复习队列，把线下作业本和线上错题闭环彻底打通。
3. **「听觉优先」无屏磨耳朵模式（Audio-Only Commute Mode）**：
   - 上下学路上/睡前不适合看屏幕。新增一个「🎧 磨耳朵电台」播放列表模式（支持锁屏 Media Session API `navigator.mediaSession` 切歌/暂停），按当前学段连续自动轮播「古诗朗诵 + 讲解」「英语单元磨耳朵」「听写词汇连播」，把已生成的 775+ 条高质量 MP3 资产价值最大化。

---

## 4. 给编程 Agent 的派单提示词模板

```text
请阅读仓库中的 `xiaobukuaipao-v5-xss-pipeline-and-ux-spec.md`。
本次请仅执行 **Task 1**（彻底移除 `AppModal.vue` 的 `v-html`）：
1. 先查看 `AppModal.vue`、`store/ui.js` 及全部 `showModal` 调用方；
2. 改用安全的 `bodyParts` / `bodyText` 渲染方案，彻底删除 `v-html`；
3. 运行 `grep -rn "v-html" frontend/src frontend/admin/src` 确认返回空，并执行 `npm run check:data && npm run test && npm run build:all` 验证全绿。
```
