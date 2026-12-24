# 部署指南（小步成长乐园）

本项目是「**一个后端服务托管全部内容**」的结构：`backend/server/index.mjs`（Node 18+，运行时仅依赖 `pinyin-pro`）同时提供

- 学生端 PWA 静态站点（`frontend/dist/`）
- 管理后台界面（`frontend/admin-dist/`，路径 `/admin/`）
- 公开与管理 API（`/manage-api/*`，含增量同步 `/manage-api/sync/*` 与内容包 `/manage-api/packs`）
- 自托管朗读音频（`/audio/*`，`backend/audio/`）
- 内容流水线定时任务（启动时 + 每 30 分钟补齐当天「每日一练 / 每周专题」草稿）

数据全部在 `backend/data/`：`curriculum.json`（题库）、`packs.json`（内容包草稿/发布记录）、`seed.json`、`audit.jsonl`。

## 部署方式一览

| 方式 | 适用场景 | 需要的组件 |
| --- | --- | --- |
| ⓪ CentOS 一键脚本 | **CentOS / Rocky / Alma / Anolis 服务器，一条命令全自动** | 脚本自动安装 Docker 并部署（见下） |
| ① Docker Compose（推荐） | 云服务器 / NAS / 家庭服务器，要 HTTPS + 自动更新 | Docker + Compose，一条命令起后端 + Caddy（+ 可选 PocketBase） |
| ② 裸机部署 | 已有服务器环境，不想用 Docker | Node 22、Caddy 或 Nginx、systemd |
| ③ 纯静态托管 | 只用学生端本地模式，不需要管理后台/内容流水线 | 任意静态托管（Nginx / OSS / Pages） |
| ④ 局域网访问 | 家里平板/手机访问（当前开发机就是这样跑的） | 后端 + Vite dev（或方式 ①② 直连 8787） |

---

## 开发者：做完自动推送（本地只做跳板，打包在构建机）

**每次改完代码，只需一条命令**：

```bash
npm run publish                  # 语法校验 → 本机跳板上传源码 → 构建机(10.1.7.65)打包 → 线上(120.27.157.65)切换 → 线上验证
npm run publish -- --skip-audio  # 音频没变时跳过增量上传，加速
npm run publish -- --verify-only # 只检查线上版本
npm run publish -- --local-build # 可选：额外在本地 build + 冒烟（旧行为，本机 C 盘紧张一般不用）
npm run publish -- --direct      # 旧方式：本机直接同步到线上并在线上构建（不走构建机）
```

**本地环境只作为跳板**：默认 `publish` 不在本地跑 `vite build`、不跑本地 preview 冒烟，只做 `node --check` 静态语法校验，然后把改动文件/题库/音频传到构建机，打包与产物生成全部在构建机完成。单独控制可用：

```bash
npm run pipeline                  # 两段式全流程（= python scripts/pipeline_deploy.py）
npm run pipeline -- --dry-run     # 只看要同步哪些源码文件
npm run pipeline -- --only sync   # 只做到「本机 → 构建机」
npm run pipeline -- --only build  # 只做到「构建机 docker build」
npm run pipeline -- --only ship   # 复用构建机已有镜像：传镜像 + 同步 + 切换 + 验证
npm run pipeline -- --skip-build  # 跳过构建（复用构建机已有镜像）
npm run pipeline -- --skip-audio  # 音频没变时跳过，加速
npm run pipeline -- --verify-only # 只检查线上版本
npm run deploy                    # 旧直连方式：本机直接同步+线上重建+验证
```

**两段式流程**（`scripts/pipeline_deploy.py`）：

1. **本机 → 构建机** `10.1.7.65:/opt/otherProject/xiaobukuaipao`：源码 tar（排除 `node_modules`、`frontend/dist`、`backend/data`、`backend/audio`、`.env`）上传解压；`backend/data/curriculum.json` 每次覆盖；音频按文件名增量只传缺失的 mp3 + `manifest.json`。
2. **构建机打包**：在 `/opt/otherProject/xiaobukuaipao` 执行 `docker build --network host -t xiaobu-backend:2.0 .`（构建机 bridge 网络无法解析域名，必须 `--network host`；Dockerfile 国内源参数照常传入）。
3. **镜像传输**：构建机 `docker save xiaobu-backend:2.0 | gzip | ssh root@120.27.157.65 'gunzip | docker load'`（构建机用 `/root/.ssh/xiaobu_build` 免密登录线上）。
4. **源码/题库/音频同步**：构建机 `rsync -azc` 到线上 `/opt/otherProject/xiaobukuaipao`（构建机 → 线上也免密）。
5. **线上切换**：`cd /opt/otherProject/xiaobukuaipao && docker-compose up -d --no-build --force-recreate backend`（CentOS 7 只有 `docker-compose` 独立版，没有 `docker compose` 子命令；`--no-build` 直接用传过来的镜像）。若当前容器在别的目录运行，先停旧容器改名暂存，失败自动回滚旧容器，成功后删除暂存。
6. **线上验证**：健康检查 `/manage-api/health`、公网首页资源 200、后台同步 revision、功能标记、音频抽检，并核对线上运行镜像 ID == 构建机镜像 ID。

**目录约定（用户指定）**：构建机与线上统一为 `/opt/otherProject/xiaobukuaipao`（`/opt/otherProject` 下只放这一个项目目录）。线上 `.env`（含 `XIAOBU_ADMIN_PASSWORD`）、`backend/data`、`backend/audio` 已迁入该目录；旧目录 `/opt/xiaobukuaipao` 保留作回滚备份，确认稳定后可手动删除。

- 配置文件：
  - `.deploy.pipeline.json`：构建机 `10.1.7.65`、`remoteDir` `/opt/otherProject/xiaobukuaipao`、镜像名、npm/apt/pip 国内源（root，SSH 密钥 `.workbuddy/deploy_ssh/id_ed25519` 已装到构建机；构建机→线上用 `/root/.ssh/xiaobu_build`）。
  - `.deploy.json`：线上 `120.27.157.65`、`remoteDir` `/opt/otherProject/xiaobukuaipao`、`legacyDir` `/opt/otherProject`（首次迁移时自动探测旧目录 `.env`）、健康检查与公网地址。
- 登录用 SSH 密钥（`.workbuddy/deploy_ssh/id_ed25519`，已加入 `.gitignore`，不进仓库），**配置里不存密码**。构建机 root 密码仅用于首次安装公钥，之后全部密钥登录。
- 依赖：本机 Python 3 + `paramiko`（脚本自动加载 `.workbuddy/pytools`）；本机 C 盘紧张，`publish.py` 会把 TMP/TEMP 指到 `.workbuddy/tmp`。
- 为什么两段式：本机 C 盘空间紧张、`npm ci`/docker build 吃资源；构建机 16 核 48G，打包镜像后传到线上只需 `docker load`，线上不跑 `npm ci`/前端构建。

---

## 方式零：CentOS 服务器一键脚本

脚本：`deploy/install-centos.sh`。适用于 CentOS 7/8/9、CentOS Stream、Rocky Linux、AlmaLinux、Anolis、OpenCloudOS（x86_64/arm64）。把项目上传到服务器后，在项目根目录执行：

脚本只负责**把项目跑起来**：安装 Docker / Node、生成 `.env`、构建并启动后端。**不安装和配置 Nginx，也不申请证书**（域名与 HTTPS 由你自行处理，例如直接使用 `deploy/nginx/` 下的配置）。

```bash
# 最简：自动安装 Docker、生成随机管理密码、构建并启动后端（监听 127.0.0.1:8787）
sudo bash deploy/install-centos.sh

# 直接暴露 8787，用 http://服务器IP:8787/ 访问（不经过 Nginx 时用）
sudo bash deploy/install-centos.sh --bind 0.0.0.0

# 指定管理密码
sudo bash deploy/install-centos.sh --password 'YourStrongPass'

# 需要云端账号同步时再启动 PocketBase（默认不启动，避免多拉一个大镜像）
sudo bash deploy/install-centos.sh --with-cloud

# 不用 Docker（裸机 Node 22 + systemd，仅 CentOS 8+）
sudo bash deploy/install-centos.sh --mode bare
```

脚本会依次完成：

1. 检测系统与包管理器（dnf/yum），若已有 `podman-docker` 伪 docker 会先移除；
2. 未安装 Docker 时，用**阿里云 Docker CE 源**安装 `docker-ce + docker-compose-plugin`（失败自动回退官方源），并 `systemctl enable --now docker`；
3. 若 `/etc/docker/daemon.json` 不存在，自动写入国内镜像加速（daocloud / 1ms / xuanyuan；`--no-mirror` 可跳过），拉基础镜像更快；
4. 生成/更新 `.env`（未指定密码时生成 16 位随机密码；从 `.env.example` 复制模板），写入 `XIAOBU_BIND`（默认 `127.0.0.1`）；
5. `docker compose up -d --build backend`（**不启动 caddy**，80/443 留给你的 Nginx；默认不启动 PocketBase，加 `--with-cloud` 才会起 `backend pocketbase`）。构建时自动传入国内源：`NPM_REGISTRY=https://registry.npmmirror.com`、`APT_MIRROR=mirrors.aliyun.com`、`PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple`（可在 `.env` 覆盖）；
6. 轮询容器健康检查直到 `healthy`，失败自动打印后端日志；
7. 仅当 `--bind 0.0.0.0` 时用 `firewalld` 放行 8787（`--skip-firewall` 可跳过；云服务器还需在控制台安全组放行）；默认 `127.0.0.1` 时不改防火墙；
8. 打印后端 / 学生端 / 管理后台 / 健康检查地址与管理密码。

默认监听 `127.0.0.1:8787`，配好你的 Nginx 后把 `https://xbkp.21weixiao.com` 整站反代到 `http://127.0.0.1:8787` 即可（见「方式一补充」）。脚本重复执行是幂等的：已有 `.env` 密码与数据不会被覆盖，只会重新构建并启动。

**CentOS 7 注意**：CentOS 7 已停止维护（yum 官方源失效、glibc 2.17 无法跑 Node 18+）。脚本的 Docker 模式会尝试安装最后可用的 Docker CE，若失败请先更换阿里云 yum 源 / 升级到 CentOS Stream、Rocky 或 Alma 后重跑；`--mode bare` 不支持 CentOS 7。

**首次构建慢？** 首次需要拉基础镜像 + `npm ci` + 构建前端 + 安装 Python 依赖，通常 2~5 分钟。脚本已默认配好 Docker 镜像加速和 npm/apt/pip 国内源；如果之前用旧版脚本拉过 `caddy` / `pocketbase`，更新文件后重跑即可，不再拉这两个镜像。`--help` 查看全部参数；bare 模式 npm 源默认 `https://registry.npmmirror.com`，可用 `--npm-registry` 覆盖。

---

## 方式一：Docker Compose 一键部署（推荐）

### 1. 服务器准备

- Linux 服务器（1 核 1G 起步即可），安装 Docker 24+ 与 Compose 插件。
- 放行端口：`80`、`443`（HTTPS）、`8787`（直连备用，可按需关闭）、`8090`（仅云端账号模式需要）。
- 域名 `study.yourdomain.com` 的 A 记录指向服务器公网 IP（仅内网使用可跳过域名，直接用 `http://服务器IP:8787/`）。

### 2. 拉取代码并配置

```bash
git clone <你的仓库地址> xiaobukuaipao
cd xiaobukuaipao
cp .env.example .env
# 编辑 .env：XIAOBU_ADMIN_PASSWORD 改为强密码；XIAOBU_DOMAIN 改为你的域名
```

### 3. 准备数据与音频

- **题库数据**：首次启动若 `backend/data/curriculum.json` 不存在，后端会自动从内置题库生成种子数据，无需手动处理。
- **朗读音频（可选）**：`backend/audio/` 默认不进仓库，有两种准备方式：
  1. 启动后在管理后台「音频中心」点「一键补齐」（容器内已装 Python + edge-tts，需容器可访问外网）；
  2. 或在本地执行 `npm run gen:audio` 生成后，把整个 `backend/audio/` 目录上传到服务器（服务器无法访问微软 TTS 时用这个办法）。

### 4. 构建并启动

```bash
docker compose up -d --build
```

首次会构建镜像（安装 npm 依赖并编译学生端与管理后台，约 2~5 分钟）。启动后：

| 入口 | 地址 |
| --- | --- |
| 学生端 | `https://你的域名/` 或 `http://服务器IP:8787/` |
| 管理后台 | `https://你的域名/admin/` 或 `http://服务器IP:8787/admin/` |
| 健康检查 | `https://你的域名/manage-api/health` |
| 内容同步清单 | `https://你的域名/manage-api/sync/manifest` |

不使用云端账号（PocketBase）时，可以只起后端与 Caddy：

```bash
docker compose up -d --build backend caddy
```

> 容器时区已在镜像和 compose 中固定为 `TZ=Asia/Shanghai`：内容流水线按服务器**本地日期**生成每日一练，时区不对会导致草稿日期错位 8 小时。

### 5. 验证

```bash
docker compose ps                                   # backend 应为 healthy
curl -s http://127.0.0.1:8787/manage-api/health     # {"ok":true,...}
curl -s http://127.0.0.1:8787/manage-api/sync/manifest
docker compose logs -f backend                      # 应看到「[pipeline] 已自动生成今日内容草稿 N 个」
```

### 6. 更新发布

```bash
git pull
docker compose up -d --build
```

- 数据目录（`backend/data`、`backend/audio`）通过 volume 挂载，重建镜像不丢数据。
- 学生端是 PWA（`registerType: 'autoUpdate'`），刷新页面会自动拉取新版静态资源；题库与内容包则由客户端增量同步自动更新。

### 7. 备份与恢复

必须备份 `backend/data/`（题库 + 内容包 + 审计日志）；`backend/audio/` 可重建，建议一并备份。

```bash
# 备份
tar -czf xiaobu-data-$(date +%Y%m%d).tgz backend/data backend/audio

# 恢复：解压覆盖后重启
tar -xzf xiaobu-data-YYYYMMDD.tgz
docker compose restart backend
```

---

## 方式一补充：宿主机 Nginx 反代（实际域名 xbkp.21weixiao.com）

已按你的域名写好配置，**拆成两个文件**（放在 `deploy/nginx/`），对应关系：

| 文件 | 作用 |
| --- | --- |
| `deploy/nginx/xbkp.21weixiao.com.conf` | 主站：学生端 + 管理后台 + 同源接口，整站反代到 `127.0.0.1:8787` |
| `deploy/nginx/api.21weixiao.com.conf` | 接口别名独立配置：`api.21weixiao.com/xbkp/` 去掉前缀转发到后端（仅当该域名没有其他项目配置时使用） |
| `deploy/nginx/api-xbkp.location.snippet` | 合并片段：`api.21weixiao.com` 已有其他项目 server 块时，把这两个 location 贴进去即可 |

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| 学生端 | `https://xbkp.21weixiao.com/` | 同源反代到 `127.0.0.1:8787` |
| 管理后台 | `https://xbkp.21weixiao.com/admin/` | 同上，由后端托管 `admin-dist` |
| 前端调用的接口 | `https://xbkp.21weixiao.com/manage-api/...` | 同源，无跨域，PWA 离线最稳 |
| 外部接口别名 | `https://api.21weixiao.com/xbkp/...` | nginx 去掉 `/xbkp` 前缀后转发到后端，如 `/xbkp/manage-api/health` → `/manage-api/health` |

**为什么拆成两个文件**：两个域名的职责和上线方式不同。主站是必需的；`api.21weixiao.com` 往往已有其他项目的 server 块，此时**不能**再放一个完整 server 块（重复 `listen 443` 会冲突），只能用 location 片段合并。另外 `api.21weixiao.com.conf` 里直接写 `127.0.0.1:8787`、不重复定义 `upstream xiaobu_backend`，避免两个文件同时 include 时 `nginx -t` 报 upstream 重名。

**为什么推荐同源而不是让前端直接请求 `api.21weixiao.com/xbkp`**：前端代码固定请求同源 `/manage-api`，且后端会给学生端 `index.html` 注入 `window.__XIAOBU_REMOTE_API__ = true`（自动同步、每日一练、后台内容包都依赖它）。所以 nginx 要**整站反代**到后端，不要用 `root` 直接静态托管 `frontend/dist`，否则会退化成纯本地模式。`api.21weixiao.com/xbkp` 作为外部接口别名可选配，前端无需改动、也没有 CORS 问题。

**先启动后端**：执行 `sudo bash deploy/install-centos.sh`（默认只监听 `127.0.0.1:8787`，不启动 Caddy、不改 Nginx），再按下面步骤手动配置 Nginx：

**启用步骤**

1. 启动后端（两种任选其一）：
   - Docker：直接执行 `sudo bash deploy/install-centos.sh`（默认 `XIAOBU_BIND=127.0.0.1`，只起 `backend + pocketbase`，不启动 caddy）；不用云端账号加 `--no-cloud`。
   - 裸机：`sudo bash deploy/install-centos.sh --mode bare`，或按「方式二」手动注册 systemd 服务。
2. 复制主站配置并改证书路径：

   ```bash
   cp deploy/nginx/xbkp.21weixiao.com.conf /etc/nginx/conf.d/xbkp.21weixiao.com.conf
   # 编辑 ssl_certificate / ssl_certificate_key 为实际证书路径
   # （Let's Encrypt 或已有 *.21weixiao.com 泛域名证书均可）
   nginx -t && systemctl reload nginx
   ```

3. 按 `api.21weixiao.com` 的实际情况二选一：
   - 该域名没有其他项目：`cp deploy/nginx/api.21weixiao.com.conf /etc/nginx/conf.d/api.21weixiao.com.conf`，改证书路径后 `nginx -t && systemctl reload nginx`；
   - 该域名已有其他项目的 443 server 块：把 `deploy/nginx/api-xbkp.location.snippet` 里的两个 `location` 贴进那个 server 块，**不要**再复制 `api.21weixiao.com.conf`（避免重复 listen/证书冲突），然后 `nginx -t && systemctl reload nginx`；
   - 暂时不需要外部别名：跳过这一步，主站完全不受影响。
4. 放行安全组/防火墙 80、443；**不要对外放行 8787**（`XIAOBU_BIND=127.0.0.1` 后也无需放行）。
5. 验证：

   ```bash
   curl -I https://xbkp.21weixiao.com/
   curl -I https://xbkp.21weixiao.com/admin/
   curl -s https://xbkp.21weixiao.com/manage-api/health
   curl -s https://xbkp.21weixiao.com/manage-api/sync/manifest
   curl -s https://api.21weixiao.com/xbkp/manage-api/health
   ```

   全部返回 200/正常 JSON 即完成。学生端首次打开若之前访问过旧地址，建议强制刷新一次让 PWA 更新到新版。

> 注意：不要给 `/manage-api/` 配置 `proxy_cache`，`/manage-api/sync/manifest` 必须实时；`/audio/*` 与静态资源后端已自带缓存头。

---

## 方式二：裸机部署（Node + systemd + Caddy/Nginx）

### 1. 构建前端

```bash
# 本地或服务器上执行，需要 Node 22（Vite 8 要求 Node ^20.19 或 >=22.12）
npm ci
npm run build:all      # 生成 frontend/dist/ 与 frontend/admin-dist/
```

把项目目录上传到服务器 `/opt/xiaobukuaipao`（至少包含 `backend/`、`frontend/dist/`、`frontend/admin-dist/`、`frontend/src/data/`、`scripts/`、`package.json`）。后端运行**不需要** `node_modules`。

### 2. 配置环境变量

```bash
cd /opt/xiaobukuaipao
cp .env.example .env
# 编辑 .env
```

```ini
HOST=127.0.0.1
PORT=8787
TZ=Asia/Shanghai
XIAOBU_ADMIN_PASSWORD=你的强密码
XIAOBU_PYTHON=python3
```

音频生成需要：`apt install python3 python3-pip && pip3 install edge-tts`（不使用后台生成音频可跳过）。

### 3. 注册 systemd 服务

```bash
# 创建非 root 专用运行用户并授权数据/音频目录
useradd -r -s /sbin/nologin xiaobu || true
chown -R xiaobu:xiaobu /opt/xiaobukuaipao/backend/data /opt/xiaobukuaipao/backend/audio

cp deploy/xiaobu-backend.service /etc/systemd/system/
# 如部署目录不是 /opt/xiaobukuaipao，先修改 unit 里的 WorkingDirectory / EnvironmentFile / ReadWritePaths
systemctl daemon-reload
systemctl enable --now xiaobu-backend
systemctl status xiaobu-backend
journalctl -u xiaobu-backend -f
```

### 定时自动备份（推荐）

使用仓库自带的 `deploy/backup.sh` 每日自动备份 `backend/data/` 与 `pb_data/data.db`（自动清理超过 14 天的旧备份并生成 SHA-256 校验）：

```bash
# 添加到 root crontab（每天凌晨 3:00 执行）
0 3 * * * APP_DIR=/opt/xiaobukuaipao RETENTION_DAYS=14 bash /opt/xiaobukuaipao/deploy/backup.sh >> /var/log/xiaobu-backup.log 2>&1
```

### 4. 反向代理 + HTTPS

任选其一，配置里的域名换成你的域名：

- Caddy：`cp deploy/Caddyfile.bare /etc/caddy/Caddyfile && systemctl reload caddy`（自动申请证书）。
- Nginx：参考 `deploy/nginx.conf.example`，证书用 certbot 申请。

反代只需把**所有路径**转发到 `127.0.0.1:8787`（`/manage-api/*`、`/admin/*`、`/audio/*` 与页面都在这个端口上）。

---

## 方式三：纯静态托管（仅学生端本地模式）

不需要管理后台、内容同步和内容流水线时：

```bash
npm ci && npm run build
```

把 `frontend/dist/` 上传到任意静态托管（Nginx / 对象存储 / Pages），SPA 回退到 `index.html` 即可。学生端会自动使用内置题库与本地 localStorage，离线可用；但「今日乐园」的每日一练会回退为本地智能组题，管理后台、后台发布的内容包、跨设备同步不可用。

---

## 方式四：局域网访问（家里平板 / 手机）

```bash
npm ci
npm run server        # 后端 8787（默认 HOST=0.0.0.0）
npm run dev           # 学生端 5173
npm run dev:admin     # 管理后台 5174
```

同网段设备访问 `http://<本机内网IP>:5173/`、`http://<本机内网IP>:5174/`。注意：**非 HTTPS 且非 localhost 时浏览器不启用 Service Worker**，PWA 离线缓存与安装到桌面不可用，其余功能正常；需要 PWA 请用方式一/二的 HTTPS 访问。

---

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `XIAOBU_ADMIN_PASSWORD` | `admin123` | 管理后台登录密码，**生产环境必须修改**（默认密码时后台会提示警告） |
| `HOST` | `0.0.0.0` | 后端监听地址；用反代时可改为 `127.0.0.1` |
| `PORT` | `8787` | 后端监听端口 |
| `TZ` | 系统时区 | **建议 `Asia/Shanghai`**，影响每日一练/每周专题的日期与周起始 |
| `XIAOBU_PYTHON` | `python`（镜像内为 `python3`） | 音频中心调用 `scripts/gen_audio.py` 的 Python 命令 |
| `XIAOBU_DOMAIN` | `study.yourdomain.com` | 仅 `docker-compose.yml` 使用，注入 Caddyfile 的站点域名 |
| `XIAOBU_BIND` | `0.0.0.0` | `docker-compose.yml` 中 8787 的宿主机绑定地址；用宿主机 Nginx 反代时设为 `127.0.0.1` |

---

## 新功能部署要点

- **自动增量同步**：客户端请求 `/manage-api/sync/manifest`、`/manage-api/sync/terms/:id`、`/manage-api/packs`。反代必须放行 `/manage-api/*` 且不要缓存（后端已设 `Cache-Control: no-store`）；不要对 `/manage-api/*` 开启 CDN 缓存，否则客户端拿不到最新版本号。
- **内容流水线**：草稿与发布状态在 `backend/data/packs.json`，必须持久化；定时任务跑在**后端进程内**（启动时 + 每 30 分钟），请保持**单实例**部署，不要同时起多个后端进程或副本。管理后台「内容流水线」可手动生成、审核发布、设置灰度比例与远程内容源。
- **灰度发布**：后台设置的 `rolloutPercent` 会写入 manifest，客户端按设备 ID 哈希决定是否更新；紧急回滚可把比例调低或驳回内容包。
- **朗读音频**：由后端直接托管（支持 Range 与长缓存），反代无需单独配静态目录；容器内生成音频需要外网访问微软 TTS，内网受限时本地生成后上传 `backend/audio/`。
- **PWA**：需 HTTPS（或 localhost）才会注册 Service Worker；HTTPS 由 Caddy 自动处理。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 启动日志提示「正在使用默认密码 admin123 c39054e28f4c1b21」 | 设置 `XIAOBU_ADMIN_PASSWORD` 后重启 |
| `docker compose up` 后访问域名证书失败 | 检查域名 A 记录、80/443 是否放行；Caddy 日志 `docker compose logs caddy` |
| 8787 端口被占用 | 修改 `docker-compose.yml` 的端口映射或 `.env` 中的 `PORT`（同时改反代目标） |
| 每日一练日期不对 / 凌晨才生成 | 确认 `TZ=Asia/Shanghai` 已生效：`docker compose exec backend date` |
| 学生端内容包一直显示「准备中」 | 管理后台「内容流水线」里草稿需点「通过并发布」，学生端联网后 5 分钟内或手动点「立即检查更新」 |
| 管理后台音频生成失败 | 容器/服务器需能访问外网，或本地 `npm run gen:audio` 后上传 `backend/audio/` |
| 修改了已有词条但音频还是旧的 | 音频中心勾选「强制重新生成全部音频」，或删除 `backend/audio/` 中对应 MP3 后重新补齐 |
| 学生端通过 HTTP + 内网 IP 访问无法离线 | 浏览器限制：Service Worker 仅 HTTPS/localhost 可用，属正常现象 |
