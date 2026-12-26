# 小步成长乐园 V2.9.2 Agent 开发文档：移除 PWA Service Worker 缓存（确保每次发版实时加载最新 JS）

**适用基线**：`zhuxiaohao/xiaobukuaipao`（`commit d2481895ced56524c29656bee37bea5f198c54c8`）  
**目标**：移除前端 `vite-plugin-pwa` 与 Workbox Service Worker 预缓存，改为纯 HTTP `index.html` 禁缓存 + Vite 内容 Hash 资源 + 历史客户端 SW 自动注销自毁脚本，确保每次发版后所有电脑/平板浏览器刷新即 100% 加载最新 JS，彻底消除旧包白屏与缓存滞后问题；同时保留「添加到主屏幕」图标与全屏外观。

---

## 1. 现状根因分析

1. `backend/server/index.mjs:184-190` 后端 HTTP 缓存头本身已区分入口 HTML（`no-cache`）与带内容 Hash 的静态资源（`assets/*` → `public, max-age=31536000, immutable`）。
2. 问题出在 `frontend/vite.config.js:48-146` 启用了 `VitePWA({ registerType: 'prompt' })`，将所有 `**/*.{js,css,html,svg,png,ico,woff2}` 写入 Workbox 预缓存：
   - 发版后新 SW 卡在 `waiting` 状态，旧 SW 持续拦截导航与脚本请求，普通刷新（F5）仍返回旧版 JS。
   - 仅依靠客户端手动注销 SW 或点击底部提示条才能切到新包。

---

## 2. 改造任务清单（T1–T6）

### T1. 移除 `vite-plugin-pwa` 插件配置

- **目标文件**：`frontend/vite.config.js`
- **具体修改**：
  1. 删除第 4 行 `import { VitePWA } from 'vite-plugin-pwa'`。
  2. 删除第 48–146 行整个 `VitePWA({ ... })` 插件块，仅保留 `vue()`、`tailwindcss()`、`pbAudioPlugin()`。
  3. 其余 `build.rollupOptions.output.manualChunks`、`server.proxy`、`preview.proxy` 保持不变。

### T2. 保留静态 Web Manifest（不依赖 SW 即可添加到主屏幕）

- **新增文件**：`frontend/public/manifest.webmanifest`
- **内容**：从原 `vite.config.js:51-68` 迁出纯静态清单（无需 SW 也能保持主屏幕图标与全屏体验）：
  ```json
  {
    "name": "小步成长乐园",
    "short_name": "小步成长乐园",
    "description": "小学全科互动学习：口算、钟表、人民币、听写、描红、古诗、英语、错题怪兽与积分商城",
    "lang": "zh-CN",
    "theme_color": "#FAF6ED",
    "background_color": "#FAF6ED",
    "display": "standalone",
    "orientation": "any",
    "start_url": "/",
    "scope": "/",
    "icons": [
      { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
      { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
      { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" },
      { "src": "/icons/icon.svg", "sizes": "any", "type": "image/svg+xml" }
    ]
  }
  ```
- **目标文件**：`frontend/index.html`
  - 在 `<head>` 中 `<link rel="apple-touch-icon" ...>` 下方新增一行：
    ```html
    <link rel="manifest" href="/manifest.webmanifest">
    ```

### T3. 新增历史客户端 SW 自毁脚本（零人工干预清旧缓存）

已安装过旧版 PWA 的平板/电脑在下次打开页面时，旧 SW 会先接管页面并后台比对 `/sw.js`。提供一个最小自毁版 `sw.js`，可让所有历史设备自动清理旧 Workbox 缓存、注销 SW 并刷新到最新页面。

- **新增文件**：`frontend/public/sw.js`
  ```js
  // 历史 PWA Service Worker 清理脚本：自动清空旧缓存并注销自身
  self.addEventListener('install', () => {
    self.skipWaiting()
  })

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        try {
          const keys = await caches.keys()
          await Promise.all(keys.map((key) => caches.delete(key)))
        } catch {}
        try {
          await self.registration.unregister()
        } catch {}
        try {
          const clients = await self.clients.matchAll({ type: 'window' })
          for (const client of clients) {
            client.navigate(client.url)
          }
        } catch {}
      })(),
    )
  })
  ```
- **注意**：`frontend/public/sw.js` 构建时会被 Vite 自动原样复制到 `frontend/dist/sw.js`，不会触发任何新缓存。

### T4. 清理 `App.vue` 中的 PWA 注册代码，并在 `main.js` 增加双保险

- **目标文件**：`frontend/src/App.vue`
  1. 删除第 71–80 行 `v-if="needRefresh"` 更新提示条模板。
  2. 删除第 89 行 `import { registerSW } from 'virtual:pwa-register'`。
  3. 删除第 105–120 行 `needRefresh`、`updateSW`、`registerSW(...)` 与 `applyPwaUpdate()`。
  4. 保留 `isOffline` 监听（断网时仍提示「当前离线模式 · 做题进度已安全保存在本机」，不影响 `localStorage` 本地存档）。

- **目标文件**：`frontend/src/main.js`
  - 在 `createApp(App).mount('#app')` 之前加入两段轻量保护逻辑：
    1. **前端侧主动注销残留 SW 与旧 Cache Storage**（与 `public/sw.js` 形成双保险，仅清 `caches`，**绝对不触碰 `localStorage` / `IndexedDB` 保护孩子学习存档**）。
    2. **Vite 懒加载 Chunk 失效自愈（`vite:preloadError`）**：如果浏览器标签页跨发版长时间未刷新、点击子模块时旧 hash chunk 已被新构建替换，自动刷新一次拉取最新 `index.html`（用 `sessionStorage` 限制 15 秒内最多自动刷新 1 次，防止异常死循环）。
  ```js
  import { createApp } from 'vue'
  import App from './App.vue'
  import './style.css'

  // 1. 清理历史版本遗留的 PWA Service Worker 与 Cache Storage（不触碰 localStorage 存档）
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {})
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {})
    }
  }

  // 2. 发版后旧标签页加载已失效懒加载 chunk 时自动刷新一次拿最新入口
  if (typeof window !== 'undefined') {
    window.addEventListener('vite:preloadError', (event) => {
      event.preventDefault()
      const KEY = 'xiaobu_preload_reload_at'
      const now = Date.now()
      let last = 0
      try {
        last = Number(sessionStorage.getItem(KEY) || 0)
      } catch {}
      if (now - last > 15000) {
        try {
          sessionStorage.setItem(KEY, String(now))
        } catch {}
        window.location.reload()
      }
    })
  }

  createApp(App).mount('#app')
  ```

### T5. 后端强化入口 HTML 与 `sw.js` 禁缓存头

- **目标文件**：`backend/server/index.mjs`（第 183–191 行 `serveApp` 与第 169–171 行 `serveAdmin`）
- **具体修改**：
  - 将 `index.html`、`sw.js`、`registerSW.js`、`manifest.webmanifest` 的 `cacheControl` 明确收紧为 `'no-cache, no-store, must-revalidate'`，避免个别浏览器或中间代理做启发式缓存；
  - `assets/*`（Vite 自动带内容 Hash）继续保持 `'public, max-age=31536000, immutable'`，保证加载速度不受影响。
  ```js
  const NO_STORE_CACHE = 'no-cache, no-store, must-revalidate'
  const isAsset = rel.startsWith('assets/')
  const isHtml = target.endsWith('index.html') || path.extname(target) === '.html'
  if (isHtml) {
    if (serveStaticFile(req, res, target, { cacheControl: NO_STORE_CACHE, transformHtml: injectRemoteFlag })) return
  } else if (serveStaticFile(req, res, target, { cacheControl: isAsset ? 'public, max-age=31536000, immutable' : NO_STORE_CACHE })) {
    return
  }
  if (!path.extname(rel) && serveStaticFile(req, res, path.join(DIST_DIR, 'index.html'), { cacheControl: NO_STORE_CACHE, transformHtml: injectRemoteFlag })) return
  ```
  （`serveAdmin` 中的 `index.html` 与非 `assets/` 路径同步使用 `NO_STORE_CACHE`。）

### T6. 清理依赖与补充防回归校验

- **目标文件**：`package.json`（第 62 行）
  - 从 `devDependencies` 中移除 `"vite-plugin-pwa"`，并执行 `npm install --package-lock-only` 或 `npm uninstall vite-plugin-pwa` 同步更新 `package-lock.json`（若沙箱断网无法更新 lockfile，则确保 `vite.config.js` 与 `App.vue` 均无任何引用，并在本机发版前同步 lockfile）。
- **目标文件**：`scripts/qa-check-all.mjs`
  - 增加静态防回归检查：
    1. 校验 `frontend/vite.config.js` 不再导入或调用 `VitePWA`；
    2. 校验 `frontend/src/App.vue` 不再引用 `virtual:pwa-register`；
    3. 校验 `frontend/public/sw.js` 存在且包含 `unregister()`；
    4. 校验 `frontend/src/main.js` 包含 `vite:preloadError` 处理。

---

## 3. 验收标准与回归命令

按顺序执行并全部通过：

1. `npm run build:all`
   - 构建成功，无 `virtual:pwa-register` 缺失报错；
   - 检查 `frontend/dist/`：不再生成 `workbox-*.js` 与 `registerSW.js`，保留 `sw.js`（自毁脚本）、`manifest.webmanifest` 与带 Hash 的 `assets/*.js`。
2. `npm run qa`（或 `node scripts/qa-check-all.mjs`）全部通过。
3. 浏览器实测验收：
   - 打开旧版已装过 SW 的浏览器访问新部署站点，DevTools → **Application → Service Workers** 自动清空（不再出现运行中的 SW），**Cache Storage** 中旧 `workbox-precache-*` 与 `xiaobu-*` 自动清除；
   - DevTools → **Network** 查看 `/`（`index.html`）响应头为 `Cache-Control: no-cache, no-store, must-revalidate`，且请求列表不再出现 `⚙️` Service Worker 齿轮图标；
   - `localStorage` 中孩子档案、星星、错题记录完整保留；
   - `数学 → 互动卷` 与 `语文 → 卷` 刷新后立即正常渲染。

---

## 4. 执行回填（2026-12-26）

- **代码提交**：`001f452`（`chore(v2.9.2): 移除PWA Service Worker预缓存，改用HTTP禁缓存+自毁sw.js+chunk失效自愈`），已推送 `origin/main`（10 个文件，`+1370 / -6484`，移除 306 个依赖包）。
- **线上部署**：`python scripts/deploy_remote.py --skip-audio` 成功；镜像 `xiaobu-backend:2.0` `sha256:12b2a5402b1d3f75398c46b119e3b3e20f2640da952940dec55ca6d3acaa2374`；健康检查 `{"ok":true,"service":"xiaobu-admin","revision":6}`；公网入口 `/assets/index-BdInqpWe.css` 与 `/assets/index-rdegxQ-y.js` 均为 `200`；16 项音频抽检全 `200`。
- **线上响应头实测**：
  - `/` → `Cache-Control: no-cache, no-store, must-revalidate`
  - `/sw.js` → `Cache-Control: no-cache, no-store, must-revalidate`
  - `/manifest.webmanifest` → `Cache-Control: no-cache, no-store, must-revalidate`

| 任务 | 状态 | 提交号 | 验证结果 |
| :--- | :--- | :--- | :--- |
| **T1** 移除 `frontend/vite.config.js` 的 `VitePWA` 插件 | 已完成 | `001f452` | `npm run build:all` 成功，产物无 `workbox-*.js` / `registerSW.js` |
| **T2** 新增 `frontend/public/manifest.webmanifest` 并在 `index.html` 引入 | 已完成 | `001f452` | 产物已包含 `manifest.webmanifest`，线上 `HEAD` 200 |
| **T3** 新增 `frontend/public/sw.js` 自毁清理脚本 | 已完成 | `001f452` | 产物已包含 `sw.js`，线上 `HEAD` 200 且禁缓存 |
| **T4** 清理 `App.vue` 注册逻辑，在 `main.js` 增加 SW 清理与 `vite:preloadError` 自愈 | 已完成 | `001f452` | `qa-check-all.mjs` Gate 7/7 防回归通过 |
| **T5** 后端 `serveApp` / `serveAdmin` 收紧为 `no-cache, no-store, must-revalidate` | 已完成 | `001f452` | 线上 `/`、`/sw.js`、`/manifest.webmanifest` 响应头实测通过 |
| **T6** 卸载 `vite-plugin-pwa` 并同步 `package-lock.json` + QA 防回归门禁 | 已完成 | `001f452` | `npm uninstall vite-plugin-pwa` 移除 306 包（0 漏洞）；`npm run qa` 10/10 通过 |

- **未验证项**：历史已安装旧版 SW 的真机浏览器 DevTools（Application → Service Workers / Cache Storage 自动清空与 `localStorage` 保留）人工实测未执行。
