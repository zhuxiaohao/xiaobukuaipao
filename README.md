# 小步成长乐园

一键玻璃非源码的其他的素材。

npx repomix --style markdown --output codebase.md --ignore "backend/audio/**,**/*.mp3,**/*.wav,**/*.png,**/*.jpg,**/*.jpeg,**/*.webp,**/*.svg,**/node_modules/**,**/dist/**,**/.git/**"

小学全科互动学习应用：把原型 `doc/v2_0.html` 重构为 **Vue 3 + Vite + Tailwind CSS + PWA** 前端、**PocketBase** 后端、**Caddy** HTTPS 反向代理的可部署全栈工程，同时适配 Web 浏览器、PWA 与 Android WebView（预留 Capacitor 配置）。另附独立的 **Web 数据管理后台**，用于维护整学期题库、古诗拼音与朗读音频。

项目按职责分为两个顶层目录：

- `frontend/` —— **前端**：学生端学习应用（Vue 3 + Vite + PWA，构建到 `frontend/dist/`）+ 管理后台界面 `frontend/admin/`（构建到 `frontend/admin-dist/`）。
- `backend/` —— **后端**：后台 API 服务 `backend/server/` + 数据 `backend/data/` + 朗读音频 `backend/audio/` + PocketBase 集合定义 `backend/pb_schema.json`。
- `scripts/` —— 两端共用的工具脚本（生成题库、生成音频、生成图标、冒烟测试）。

## 线上地址与账号信息

- **学生端前台**：https://xbkp.21weixiao.com/
- **数据管理后台**：https://xbkp.21weixiao.com/admin/
  - 登录密码：通过服务器 `/opt/otherProject/xiaobukuaipao/.env` 中的 `XIAOBU_ADMIN_PASSWORD` 环境变量配置（请勿将明文密码提交到仓库）
- **健康检查 API**：https://xbkp.21weixiao.com/manage-api/health
- **PocketBase 后台（启用云端模式时生效）**：https://xbkp.21weixiao.com/_/
- **修改密码后重启命令**：`docker-compose up -d --no-build --force-recreate backend`

> 提示：生产环境务必使用强随机密码并通过 `.env` 注入 `XIAOBU_ADMIN_PASSWORD`，禁止使用默认密码或将密码写入文档。

## 功能清单（核心能力全部保留）

| 模块 | 能力 |
| --- | --- |
| 闯关乐园 | **按教材目录（章节/单元/课次）生成关卡**（g1_s1 67 关 / g1_s2 61 关，目录条目全部可玩、无占位）：语文课文/园地/认读板块（我上学了、天地人、快乐读书吧）听音摘字 + 14 节汉语拼音课、数学按课本 7/8 章、英语单元 + Revision、古诗接句/补字；**三种玩法皮肤**（数学过河搭桥、语文摘字果园、古诗补卷）+ **手感层**（小步龙目标条、连击升调音效、答错护盾订正、结算宝箱、地图世界化）；按错题数评星、目录顺序解锁、首次通关 +6/+4/+2⭐、错题进错题本；进度存档案随 JSON 备份/云端同步 |
| 数学乐园 | 口算（20/100 以内、填括号、九九乘法）+ **凑十法/破十法图解**；认识钟表（看表选时间、自由拨一拨）；小小超市（人民币凑钱） |
| 语文城堡 | 自动报听写 + 纸面自查 + **错词本闭环**；Hanzi Writer 笔顺演示与描红（CDN 不可用时自动降级 Canvas 手写板）；拼音识字（防瞎蒙锁定）；古诗挖空背诵 + 跟读录音 + **译文/注释/赏析讲解 + 复述提示** |
| 英语岛 | 听音选图（防瞎蒙锁定 + 中文提示开关）；自然拼读 + 跟读录音回放 |
| 成长宝库 | 错题怪兽（答对 +4⭐ 消灭）；**错题「🗣️ 讲思路」录音（+3⭐，家长后台可回放、可导出/导入备份迁移）**；积分商城（兑换 + 记录） |
| 专注时刻 | 5/10/15/20/30 分钟专注计时（切后台不漂移）+ 结束复盘「今天学会了什么」（写复盘 +5⭐ / 跳过 +3⭐） |
| 综合学习中心 | `StudyHub`（学科入口聚合）、`ExploreModule`（探索馆）、`GrowthCenter`（成长中心）、`MathPaperModule` / `MathInteractive` / `MathBrainModule`（数学互动卷与思维训练）、`PinyinLab` / `PhonicsLab` / `ChineseFunModule`（拼读与趣味语文）、`EnglishDialogModule` / `EnglishVocabBank`（情景对话与词库）、全年级 116 首古诗；其中 `MathPaperModule` 与 `ChallengeModule`（闯关乐园 · 数学关卡）均已接入 **参数化数学出题引擎**（`frontend/src/utils/math-engine/`，人教版 2024/2025 审定 1~6 年级上下册全 12 学期 319 个原创模板、8 个全自绘 SVG 组件、单元/期中/期末卷与 6/10/15 题档位、难度徽章、思路锦囊与分步解析、同卷零重复指纹，闯关地图 190 个数学关卡，方案见 `doc/闯关乐园参数化引擎接入与题库统计方案.md`，`npm run test:math` 覆盖 63,800 题次模糊校验） |
| 家长后台 | 乘法锁；学情看板（7 天打卡、各科正确率、薄弱点标签）；去 JSON 化极简题库录入；自定义商城；护眼时长；服务器配置；JSON 备份/恢复；退出登录 |
| 数据管理后台 | 独立 Web 后台（`/admin/`，默认密码 `admin123`）：学段题库编辑（语文单元/古诗/英语词汇/拼读）、重复项校验、保存即发布、音频覆盖率与一键生成、导入导出、恢复初始版本、操作日志 |
| 全局体验 | 账号登录/注册/游客体验；年级学期切换（g1_s1 / g1_s2 / g2_s1）；护眼倒计时硬锁屏；一键静音；三科打卡气泡；离线/同步状态徽章；PWA 离线缓存 |

## 目录结构

```
xiaobukuaipao/
├─ frontend/                    # ① 前端：学生端 + 管理后台界面（Vue 3 + Vite + Tailwind + PWA）
│  ├─ index.html
│  ├─ vite.config.js            # 学生端 Vite + Tailwind v4 + vite-plugin-pwa + 本地 /audio 中间件
│  ├─ public/icons/             # PWA 图标（由 scripts/gen_icons.mjs 生成）
│  ├─ src/                      # 学生端源码
│  │  ├─ main.js / App.vue / style.css
│  │  ├─ api/pb.js              # PocketBase SDK 封装：登录/注册、Token 持久化、档案与记录同步、离线队列
│  │  ├─ utils/audio.js         # 音频引擎：服务器 MP3 -> 缓存 -> Web Speech TTS 兜底 + Web Audio 音效 + 静音
│  │  ├─ utils/challenge.js     # 闯关纯函数：教材目录 → 关卡、各科出题器、星级/奖励（可 node 校验）
│  │  ├─ store/app.js           # 全局业务状态（本地多账号 + 云端同步队列 + 后台远程题库 + 闯关进度）
│  │  ├─ store/ui.js            # 导航、Toast、弹窗、彩带、护眼锁
│  │  ├─ composables/useVoiceRecorder.js
│  │  ├─ data/curriculum.js     # 内置三学期题库（把单元数据展开为兼容旧版的扁平字段）
│  │  ├─ data/textbookToc.js    # 教材目录（闯关地图结构依据：语文分组/拼音课/数学章/英语单元/古诗出处）
│  │  ├─ data/terms/g1_s1.js    # 一年级上册整学期数据（生成产物）
│  │  ├─ data/terms/g1_s2.js    # 一年级下册整学期数据（生成产物）
│  │  └─ components/
│  │     ├─ ChallengeModule.vue     # 闯关乐园：按课本目录地图 / 答题 / 结算
│  │     ├─ MathModule.vue          # 口算 / 钟表 / 超市
│  │     ├─ ChineseModule.vue       # 听写 / 描红 / 拼音识字 / 古诗
│  │     ├─ EnglishModule.vue       # 听音选图 / 自然拼读
│  │     ├─ FocusModule.vue         # 专注时刻（计时 + 复盘）
│  │     ├─ VaultModule.vue         # 错题怪兽 / 积分商城 / 讲思路录音
│  │     ├─ ParentDashboard.vue     # 家长后台
│  │     ├─ AuthView.vue / OnboardingView.vue / AppHeader.vue / AppNav.vue
│  │     └─ AppModal.vue / EyeLockModal.vue / ToastHost.vue
│  ├─ admin/                    # 管理后台界面（独立 Vue 3 + Tailwind 应用，构建到 frontend/admin-dist/）
│  │  ├─ index.html / vite.config.js
│  │  └─ src/
│  │     ├─ App.vue / api.js / utils.js / style.css
│  │     └─ components/
│  │        ├─ LoginView.vue      # 管理密码登录
│  │        ├─ OverviewPanel.vue  # 数据总览
│  │        ├─ TermEditor.vue     # 学段编辑器（语文单元 / 古诗 / 英语词汇 / 自然拼读）
│  │        ├─ ChinesePanel.vue / PoemPanel.vue / EnglishPanel.vue / PhonicsPanel.vue
│  │        ├─ AudioPanel.vue     # 音频覆盖率、试听与批量生成任务
│  │        └─ DataPanel.vue      # 导入导出、恢复初始版本、审计日志
│  ├─ dist/                     # 学生端构建产物（npm run build，已 gitignore）
│  └─ admin-dist/               # 管理后台构建产物（npm run build:admin，已 gitignore）
├─ backend/                     # ② 后端：API 服务 + 数据 + 音频 + PocketBase 定义
│  ├─ server/                   # 后台 API 服务（Node 原生 HTTP，零第三方依赖）
│  │  ├─ index.mjs              # API + 登录会话 + 静态托管（学生端 / 管理后台 / 音频）
│  │  ├─ seed.mjs               # 从内置题库生成初始种子数据
│  │  └─ lib/
│  │     ├─ term-format.mjs     # 单元结构展开、统计、音频词条推导
│  │     └─ validate.mjs        # 保存/导入校验、古诗拼音自动生成
│  ├─ data/                     # 题库数据
│  │  ├─ seed.json              # 内置初始快照（恢复初始版本用）
│  │  ├─ curriculum.json        # 后台当前生效题库（保存时原子写入）
│  │  └─ audit.jsonl            # 操作审计日志（运行时生成，已 gitignore）
│  ├─ audio/                    # 自托管朗读 MP3 + manifest.json（python scripts/gen_audio.py 生成，已 gitignore）
│  └─ pb_schema.json            # PocketBase 集合结构参考
├─ scripts/                     # 公共工具脚本
│  ├─ init_pb.py                # 幂等初始化 PocketBase 集合（标准库，无第三方依赖）
│  ├─ gen_audio.py              # 基于 edge-tts 批量生成 MP3 + manifest.json 到 backend/audio
│  ├─ export_wordbank.mjs       # 导出 wordbank.json（优先取后台数据，775 条音频词条）
│  ├─ build_term_data.mjs       # 生成一年级上/下册整学期数据（frontend/src/data/terms/）
│  ├─ gen_icons.mjs             # 生成 PWA 图标到 frontend/public/icons/
│  ├─ smoke_test.mjs            # 学生端无头浏览器冒烟测试（可选）
│  └─ wordbank.json             # 音频词库导出产物（gen_audio.py 读取）
├─ doc/                         # 原始需求文档与原型
├─ package.json                 # 统一命令入口（dev / build / server / gen:* / build:all 等）
├─ Dockerfile                   # 一体化镜像：构建前端 + Node 后端 + Python（音频生成）
├─ docker-compose.yml           # 一键部署：backend + Caddy HTTPS（+ 可选 PocketBase）
├─ Caddyfile                    # HTTPS 反向代理（全部路径转发到 backend:8787，/api、/_ 到 PocketBase）
├─ .env.example                 # 部署环境变量模板（管理密码、域名）
├─ deploy/                      # 部署脚本与参考：install-centos.sh、nginx/（主站与接口别名分开）、systemd unit、Caddyfile.bare、nginx.conf.example
├─ DEPLOY.md                    # 部署指南（Docker / 裸机 / 纯静态 / 局域网 / 备份与排错）
├─ capacitor.config.json        # Capacitor（Android WebView）预留配置，webDir 指向 frontend/dist
└─ README.md
```

## 数据管理后台（Web 后台）

除学生端外，项目附带独立的题库管理后台：界面在 `frontend/admin/`（Vue 3 + Tailwind），由 `backend/server/index.mjs`（Node 18+ 原生 HTTP，仅运行时依赖 `pinyin-pro`）托管并提供 API，数据在 `backend/data/`、朗读音频在 `backend/audio/`，可维护整学期题库与朗读音频，保存即发布到学生端。

```bash
npm run build:all     # 构建学生端 frontend/dist/ + 管理后台 frontend/admin-dist/
npm run server        # 启动后台服务（默认 http://127.0.0.1:8787）
```

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| 管理后台 | `http://127.0.0.1:8787/admin/` | 默认密码 `admin123`（本地体验用） |
| 学生端 | `http://127.0.0.1:8787/` | 由后台服务托管，自动加载 `/manage-api/curriculum` 最新题库 |
| 健康检查 | `http://127.0.0.1:8787/manage-api/health` | 返回当前数据 revision |

开发调试也可以分开启动（Vite 已配置代理 `/manage-api`、`/audio` 到 8787）：

```bash
npm run server        # 后台 API（8787）
npm run dev           # 学生端 5173
npm run dev:admin     # 管理后台 5174（热更新）
```

### 后台功能

- **数据总览**：在管学段、生字/古诗/单词/拼读总量、三个学段卡片、音频就绪度与最近操作记录。
- **学段编辑器**（一年级上/下、二年级上）：
  - 语文单元：单元 → 课 → 生字树形编辑；支持输入框一次粘贴多个汉字、单课批量编辑、增删课/单元与上移下移；重复生字实时高亮并在保存时拦截。
  - 古诗：每行一句直接编辑，保存时服务端用 `pinyin-pro` 重新生成逐字拼音与朗读全文（内置多音字校正，如「曲项」读 qū）。
  - 英语词汇：单元/单词/中文释义/表情表格化编辑，支持快速添加与整单元批量粘贴（`单词 | 中文 | 表情`）；重复单词（不区分大小写）校验。
  - 自然拼读：维护单词、中文与表情，字母拆分自动生成。
  - 保存前有未保存提示，可放弃修改恢复基线；保存时服务端校验（空单元、重复生字/单词、非单个汉字、非法英文、空诗句等）并用中文列出问题，校验不通过不改动线上数据。
- **音频中心**：按当前题库实时统计应备/已就绪/缺失/文案待更新的 MP3 覆盖率与分类进度，支持试听抽查；可一键触发增量补齐或 `--force` 全量重生成，后台任务日志实时轮询展示。生成前自动按当前后台题库刷新 `scripts/wordbank.json`（需本机 Python + `edge-tts`）。
- **导入导出与日志**：下载/导入完整题库 JSON（导入前展示学段摘要，服务端校验通过才覆盖）、按学段或全部恢复内置初始版本（`backend/data/seed.json`）、操作审计日志。

### 数据流与生效机制

- `backend/data/curriculum.json` 为当前数据，保存时原子写入并递增 `revision`；`backend/data/seed.json` 为内置初始快照；操作写入 `backend/data/audit.jsonl`。
- 后台服务托管学生端页面时会注入 `window.__XIAOBU_REMOTE_API__ = true`，学生端启动时请求 `GET /manage-api/curriculum` 并优先使用（含按单元展开的 `dictation` / `hanzi` / `english` 等扁平字段，兼容现有模块）；请求失败、离线或纯静态托管时静默回退内置 `frontend/src/data/curriculum.js`，PWA 离线能力不受影响。
- 优先级：家长在「家长后台」录入的自定义题库（孩子档案 `customCurriculum`） > 管理后台发布题库 > 内置题库。
- 后台修改后学生端**刷新页面**即生效；`npm run gen:data` 生成的内置数据与后台初始种子内容一致。

### 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `XIAOBU_ADMIN_PASSWORD` | `admin123` | 管理后台登录密码，生产环境务必修改 |
| `PORT` | `8787` | 后台服务端口 |
| `HOST` | `0.0.0.0` | 监听地址；仅本机/反代后访问可改为 `127.0.0.1` |
| `TZ` | 系统时区 | 建议 `Asia/Shanghai`：内容流水线按本地日期生成每日内容 |
| `XIAOBU_PYTHON` | `python`（镜像内为 `python3`） | 生成音频时调用的 Python 命令 |

> 登录令牌保存在服务内存（12 小时滑动过期），重启服务后需重新登录；登录失败 5 分钟内超过 8 次会临时限流。数据文件位于 `backend/data/`（`curriculum.json` 题库、`packs.json` 内容包、`audit.jsonl` 审计日志），迁移或备份时一并拷贝即可。

### 部署建议

完整部署说明见 **[DEPLOY.md](./DEPLOY.md)**，包含 Docker Compose 一键部署、裸机 systemd、纯静态托管、局域网访问、备份与排错。

- **CentOS 一键脚本（最省事）**：`sudo bash deploy/install-centos.sh`（Docker 启动后端，默认监听 `127.0.0.1:8787`，不配置 Nginx 和证书，默认不启动 PocketBase，自动配 Docker 镜像加速与 npm/apt/pip 国内源）。参数：`--bind 0.0.0.0`（直接 IP:8787 访问并放行防火墙）、`--password 强密码`、`--with-cloud`（同时启动 PocketBase）、`--no-mirror`、`--mode bare`（裸机 Node + systemd）。域名与 HTTPS 用你自己的 Nginx 反代 `127.0.0.1:8787`（参考 `deploy/nginx/`）。
- **推荐（Docker Compose）**：`cp .env.example .env` 改好密码和域名后执行 `docker compose up -d --build`。镜像内置学生端与管理后台构建、Node 后端与 Python（音频生成）；Caddy 自动 HTTPS，全部路径反代到 `backend:8787`；`backend/data`、`backend/audio` 通过 volume 持久化。
- **裸机**：`npm ci && npm run build:all` 后，用 `deploy/xiaobu-backend.service`（systemd）常驻 `node backend/server/index.mjs`，反代参考 `deploy/Caddyfile.bare` 或 `deploy/nginx.conf.example`。
- **纯静态**：只上传 `frontend/dist/` 即可，学生端自动使用内置题库与本地模式（无管理后台/内容流水线）。
- **局域网**：`npm run server` + `npm run dev` / `npm run dev:admin`，同网段访问 `http://<内网IP>:5173/`、`:5174/`。
- 修改了已有词条文案后，增量生成会跳过已存在 MP3：在音频中心勾选「强制重新生成全部音频」或在服务器删除对应文件后重新补齐。

## 本地开发（本地模式，无需后端）

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # 产出 frontend/dist/（含 PWA service worker）
npm run preview    # 预览 dist，http://localhost:4173
```

登录页点 **「🚀 一键游客体验」** 即可免注册使用。默认采用 **本地多账号持久化**（localStorage，数据结构与早期原型完全兼容，旧备份 JSON 可直接恢复）。

## 部署 PocketBase 后端（云端模式）

1. 复制 `.env.example` 为 `.env`，修改 `XIAOBU_ADMIN_PASSWORD` 与 `XIAOBU_DOMAIN`（域名 DNS 指向服务器公网 IP，端口 80/443 放行）。
2. 启动（会先构建镜像，包含学生端与管理后台）：

   ```bash
   docker compose up -d --build
   ```

   - PocketBase 数据持久化在 `./pb_data`；题库与内容包在 `./backend/data`、朗读音频在 `./backend/audio`（均挂载到 `backend` 容器）；学生端页面、管理后台与音频统一由后端服务提供。
   - Caddy 自动申请 HTTPS 证书；`/api/*`、`/_/*` 反代到 PocketBase；其余路径全部反代到 `backend:8787`（学生端、`/admin/`、`/manage-api/*`、`/audio/*`）。
   - 不使用云端账号时可不启动 PocketBase：`docker compose up -d --build backend caddy`。
3. 初始化集合（幂等，可重复执行）：

   ```bash
   # 先访问 http://<服务器>:8090/_/ 创建 PocketBase 超级管理员
   PB_URL=http://127.0.0.1:8090 PB_EMAIL=admin@example.com PB_PASSWORD=你的密码 \
     python scripts/init_pb.py
   ```

   脚本会开放 `users` 注册规则，并创建 `children` / `lessons` / `records` / `rewards`（详见 `backend/pb_schema.json`）：

   | 集合 | 字段 |
   | --- | --- |
   | `children` | `parent_id`(relation users) `name` `grade_term` `stars` `daily_limit_min` `state`(JSON 完整档案) |
   | `lessons` | `grade_term` `subject` `module` `unit` `content`(JSON) `audio_files`(File) |
   | `records` | `child_id`(relation children) `date` `subject` `correct_count` `wrong_count` `mistakes`(JSON) |
   | `rewards` | `parent_id`(relation users) `title` `cost` `redeemed_history`(JSON) |

4. 打开前端登录页 → 展开「⚙️ 自建 PocketBase 服务器配置」→ 填 `https://study.yourdomain.com` → 注册/登录（账号需为邮箱格式，密码至少 8 位）。
5. 同步机制：每次学习数据变更会写入本地并进入离线队列（快照合并，只保留最新一份）；在线时 1.5 秒防抖自动回放，断网时保留在队列中，恢复网络或点击顶部同步徽章立即重试。同步内容：孩子档案（`children.state`）、按天各科做题记录（`records`，按 `child_id+date+subject` 幂等 upsert）、商城奖励（`rewards`）。

> 本地开发时 `frontend/vite.config.js` 已把 `/api`、`/_` 代理到 `http://127.0.0.1:8090`，可直接配合 `docker compose up pocketbase` 调试。

## 整学期题库内容与来源（一年级上 / 下册 / 二年级上）

内置题库已由「示例数据」升级为整学期内容，数据文件由 `scripts/build_term_data.mjs`（一上/一下）和 `scripts/build_g2_data.mjs`（二上）生成：

```bash
npm run gen:data          # 重新生成 frontend/src/data/terms/g1_s1.js 与 g1_s2.js
node scripts/build_g2_data.mjs  # 重新生成 frontend/src/data/terms/g2_s1.js
node scripts/sync_g2_admin.mjs  # 同步 g2_s1 到管理后台题库并 bump revision
```

| 学期 | 语文（按教材单元分组，可筛选/分页） | 英语（按单元分组） | 古诗 | 自然拼读 |
| --- | --- | --- | --- | --- |
| 一年级上册 `g1_s1` | 统编版 2024 修订版写字表 **100 字 / 8 单元**（识字 → 汉语拼音 → 阅读） | 人教新起点 1A **7 单元 / 57 词** | 6 首（课内 + 日积月累） | 12 张 CVC 卡 |
| 一年级下册 `g1_s2` | 统编版 2025 春版写字表 **200 字 / 8 单元** | 人教新起点 1B **6 单元 / 45 词** | 7 首 | 12 张 CVC 卡 |
| 二年级上册 `g2_s1` | 统编版 2024 修订版写字表 **250 字 / 8 单元 35 课**（2026-12-21 补全） | 人教新起点 2A **6 单元 / 49 词** | 6 首 | 4 张 |

> 二年级上册数学按**人教版 2025 秋新版**目录生成 8 关（分类与整理 / 1~6 表内乘除法 / 厘米和米 / 校园小导游 / 身体上的尺子 / 7~9 表内乘除法 / 复习关联）；旧版「100 以内加减法 / 角 / 认识时间」已删除。三个学期闯关总数：g1_s1 **67 关**、g1_s2 **61 关**、g2_s1 **56 关**，全部可玩无占位。

- 语文数据按「单元 → 课 → 写字表生字」组织，古诗逐字自动标注拼音（`pinyin-pro`，多音字按诗句语境修正，如“曲项”读 qū）。
- 听力/听写、描红面板均带**单元筛选**：听写每组 10 字可翻组，描红每页 16 字可翻页；拼音识字在题库为空时自动从写字表生成“听音选字”题目。
- 英语听音选图带**单元筛选**，干扰项优先取同单元单词。
- 家长在后台「极简题库录入」追加的词/英语会归入「自定义」单元，原有扁平字段（`dictation` / `hanzi` / `english` / `poems`）继续保留并兼容旧版备份 JSON。
- 数据来源为统编版语文写字表与人教新起点英语单元词汇的公开整理资料，仅供家庭学习参考，具体以孩子所用课本印次为准。
- 古诗讲解（译文/词语注释/名句/赏析/背景）由 `node scripts/import_poem_notes.mjs` 从 [poem-viz](https://github.com/littlejcai/poem-viz) 导入到 `frontend/src/data/poemNotes.js`，按标题匹配；诗词原文属公有领域，结构化讲解数据来自 [PoeMath](https://github.com/hobbyL/PoeMath)（Apache-2.0），经 poem-viz（MIT）整理，再分发请保留署名。学生端古诗 tab 的「📖 看讲解」与「🗣️ 我讲给你听」即使用这份数据；没有匹配讲解的诗不影响朗读、挖空和打卡。

## 生成自托管 MP3 音频

已用 `edge-tts` 为整学期词库预生成 MP3（`backend/audio/`，**775 条音频** + `manifest.json`）。日常新增/修改词条后，推荐直接在管理后台「音频中心」一键补齐；也可命令行执行：

```bash
pip install edge-tts
npm run gen:audio              # 增量生成（已存在且非空的跳过）
python scripts/gen_audio.py --refresh  # 先从题库重新导出 scripts/wordbank.json
python scripts/gen_audio.py --force    # 强制重新生成全部
```

- `scripts/export_wordbank.mjs` 优先从管理后台当前数据 `backend/data/curriculum.json` 导出词条（该文件不存在时回退内置题库），命名规则与前端调用一致：`dict_词`、`hz_字`、`py_答案`、`en_小写单词`、`ph_字母`、`poem_诗名`。
- **开箱即用**：前端默认音频地址为同源 `/audio/`；本地 `npm run dev` / `npm run preview` 由 `frontend/vite.config.js` 的中间件直接托管 `backend/audio/` 下的 MP3，线上由后台服务或 Caddy 的 `/audio/*` 托管，无需手动填写地址。
- 家长后台 → 「自托管 MP3 音频基础 URL」可改为自定义域名（如 `https://study.yourdomain.com/audio/`），**留空则完全使用浏览器 TTS**。音频引擎优先播放 MP3 并缓存（Service Worker `CacheFirst`），请求失败自动降级为系统朗读。
- `backend/audio/` 已加入 `.gitignore`：部署时在服务器执行一次 `python scripts/gen_audio.py` 即可（或把本地生成的 `backend/audio/` 一并上传）。

## Android WebView / Capacitor 适配

已提供 `capacitor.config.json`（`webDir: "frontend/dist"`）。需要打包原生 App 时：

```bash
npm i -D @capacitor/cli
npm i @capacitor/core @capacitor/android
npx cap add android
npm run build && npx cap sync android
```

WebView 端注意点：
- **横屏平板双栏**：界面使用 `md:` 断点，≥768px 自动切换为左侧固定导航 + 双栏学习区；手机竖屏为底部导航单栏。
- **安全区**：`index.html` 使用 `viewport-fit=cover`，`style.css` 的 `.app-root` / `.safe-bottom-nav` 适配刘海与手势条。
- **音频**：首次触摸时 `utils/audio.js` 的 `unlockAudio()` 会解锁 WebView 音频；MP3 走原生 `<audio>`，TTS 走 `speechSynthesis`。若使用自托管音频，请确保为 HTTPS 并配置 `android:usesCleartextTraffic="false"`。
- **录音**：`MediaRecorder` 需要 HTTPS 或 WebView 授权，Android 端需在 `WebChromeClient.onPermissionRequest` 中放行 `RECORD_AUDIO` 权限并在 `AndroidManifest.xml` 声明。
- **离线**：`frontend/dist/` 为完整 PWA，可直接由 Capacitor 本地加载，无需联网即可使用本地模式与内置题库。

## 内容自动同步 · 内容流水线 · 游戏化（P0/P1/P2）

**① 自动增量同步**
- 接口：`GET /manage-api/sync/manifest` 返回题库 `revision`、各学段 `terms[id].hash`、内容包 `packs.hash` 与 `rolloutPercent` 灰度比例；`GET /manage-api/sync/terms/:id` 返回单个学段完整数据。
- 客户端 `frontend/src/api/contentSync.js`：启动时先读 localStorage 缓存立即渲染（离线可用），再比对 manifest，变化学段 ≤2 个时只拉变化的学段，超过 2 个或首次则全量拉取；同时在 `online`、窗口 `focus`、`visibilitychange` 和每 5 分钟定时触发静默检查，灰度未命中的设备不更新。
- 学生端「今日乐园」底部有「内容自动同步」卡片，可查看版本/上次检查时间并手动点「立即检查更新」。

**② 内容流水线（管理后台 → 内容流水线）**
- 后端 `backend/server/lib/content-pipeline.mjs`：按日期 + 学段确定性生成「每日一练」（4 数学 + 3 语文 + 3 英语共 10 题）与「每周专题」（节气 / 节日 / 主题词包，可选远程 `feedUrl` 返回 `{themes:[...]}`，失败自动回退内置主题），草稿写入 `backend/data/packs.json`（`draft` / `published` / `rejected`）。
- 服务启动时及每 30 分钟自动补齐当天草稿；管理后台可「立即生成 / 强制重新生成（不覆盖已发布）/ 预览 / 通过并发布 / 驳回」，并可设置灰度比例与远程内容源。
- 学生端通过 `GET /manage-api/packs?termId=&date=` 拉取已发布内容，缓存到 localStorage；本地题库缺失时仍可回退本地智能组题。
- 管理接口（需 Bearer token）：`GET /manage-api/admin/pipeline`、`POST /manage-api/admin/pipeline/run`、`POST /manage-api/admin/pipeline/settings`、`POST /manage-api/admin/pipeline/packs/:id/approve|reject`。

**③ 游戏化与个性化**
- 新增「🌟 今日乐园」页（`frontend/src/components/DailyHub.vue`，默认首页）：连续打卡、宠物「小步龙」养成（60 经验/级，5 个形态，可喂食）、今日任务（完成一练 / 答对 10 题 / 消灭 1 只怪兽，各 +5⭐）、每日一练、错题变式练、本周专题、9 个徽章、家庭排行榜。
- 错题间隔重复：错题带 `review = { stage, interval, dueDate, mastered }`，答对按 1→3→7→15 天延后，`stage >= 4` 标记已掌握；「错题变式练」按原题自动生成同类新题（数学换数字、英语换干扰项、语文变式）。
- 家长后台新增「本周学习报告（最近 7 天）」：学习天数、正确率、每日一练天数、徽章数、宠物等级、待复习错题、连续打卡。

## 冒烟测试（可选）

```bash
npm run build
npm run preview -- --port 4173 --strictPort   # 另开终端
npm run test:smoke                            # 使用本机 Chrome/Edge 无头模式跑核心流程并截图到 smoke-shots/
```

覆盖：登录 → 引导 → 口算答题 → 钟表/超市 → 语文听写单元筛选与分组翻页 → 描红分页/筛选 → 拼音自动出题 → 古诗 → 自托管 MP3 请求返回 200/206 → 英语单元筛选/自然拼读 → 消灭错题怪兽 → 积分商城 → 家长乘法锁 → 切换到一年级下册校验 200 字数据 → 护眼硬锁 → 手机竖屏布局，并断言控制台零错误。设置环境变量 `PREVIEW_URL=http://127.0.0.1:8787/` 可对后台服务托管的学生端同样运行。
