#!/usr/bin/env bash
# =========================================================================
# 小步成长乐园 —— CentOS 系服务器一键部署脚本
# 支持：CentOS 7/8/9、CentOS Stream、Rocky Linux、AlmaLinux、Anolis、OpenCloudOS
#
# 只负责把项目跑起来，不安装/配置 Nginx，也不申请证书（域名与 HTTPS 由你自行处理）：
#   1) 默认（Docker）：自动装 Docker，构建并启动 backend（+ PocketBase），监听 8787
#        sudo bash deploy/install-centos.sh
#        sudo bash deploy/install-centos.sh --bind 0.0.0.0      # 直接用 IP:8787 访问
#   2) 裸机 Node + systemd（不依赖 Docker，仅 CentOS 8+）
#        sudo bash deploy/install-centos.sh --mode bare
#
# 常用选项见 --help
# =========================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

MODE="docker"
BIND="127.0.0.1"
PASSWORD=""
NO_CLOUD=0
WITH_CLOUD=0
NO_MIRROR=0
SKIP_FIREWALL=0
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmmirror.com}"
APT_MIRROR="${APT_MIRROR:-mirrors.aliyun.com}"
PIP_INDEX_URL="${PIP_INDEX_URL:-https://mirrors.aliyun.com/pypi/simple}"
PKG=""
COMPOSE=()
PASS_NOTE=""

if [ -t 1 ]; then
  C_INFO=$'\033[36m'; C_OK=$'\033[32m'; C_WARN=$'\033[33m'; C_ERR=$'\033[31m'; C_END=$'\033[0m'
else
  C_INFO=''; C_OK=''; C_WARN=''; C_ERR=''; C_END=''
fi
info() { printf '%s[信息]%s %s\n' "$C_INFO" "$C_END" "$*"; }
ok()   { printf '%s[完成]%s %s\n' "$C_OK" "$C_END" "$*"; }
warn() { printf '%s[警告]%s %s\n' "$C_WARN" "$C_END" "$*" >&2; }
die()  { printf '%s[失败]%s %s\n' "$C_ERR" "$C_END" "$*" >&2; exit 1; }

usage() {
  cat <<'EOF'
小步成长乐园 · CentOS 一键部署脚本

用法：sudo bash deploy/install-centos.sh [选项]

部署方式：
  （默认）               Docker：自动安装 Docker，构建并启动 backend（端口 8787）
  --mode bare            裸机：Node 22 + systemd（不依赖 Docker，仅 CentOS 8+）

选项：
  --password <密码>      管理后台密码（不传则自动生成 16 位随机密码并写入 .env）
  --bind <地址>          8787 监听地址，默认 127.0.0.1（供宿主机 Nginx 反代）
                         传 0.0.0.0 可直接用 http://服务器IP:8787/ 访问
  --with-cloud           同时启动 PocketBase（云端账号同步用，需额外拉取镜像；默认不启动）
  --no-cloud             兼容旧参数（默认就不启动 PocketBase）
  --no-mirror            不自动配置 Docker 镜像加速（默认写入 daocloud 等公共加速）
  --skip-firewall        不修改 firewalld
  --npm-registry <url>   bare 模式 npm 源（默认 https://registry.npmmirror.com）
  -h, --help             显示本帮助

示例：
  sudo bash deploy/install-centos.sh
  sudo bash deploy/install-centos.sh --password 'YourStrongPass'
  sudo bash deploy/install-centos.sh --bind 0.0.0.0
  sudo bash deploy/install-centos.sh --with-cloud
  sudo bash deploy/install-centos.sh --mode bare
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --password) PASSWORD="${2:-}"; [ -n "$PASSWORD" ] || die "--password 缺少参数"; shift 2 ;;
    --password=*) PASSWORD="${1#*=}"; shift ;;
    --bind) BIND="${2:-}"; [ -n "$BIND" ] || die "--bind 缺少参数"; shift 2 ;;
    --bind=*) BIND="${1#*=}"; shift ;;
    --mode) MODE="${2:-}"; shift 2 ;;
    --mode=*) MODE="${1#*=}"; shift ;;
    --no-cloud) NO_CLOUD=1; shift ;;
    --with-cloud) WITH_CLOUD=1; shift ;;
    --no-mirror) NO_MIRROR=1; shift ;;
    --skip-firewall) SKIP_FIREWALL=1; shift ;;
    --npm-registry) NPM_REGISTRY="${2:-}"; shift 2 ;;
    --npm-registry=*) NPM_REGISTRY="${1#*=}"; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数：$1（--help 查看用法）" ;;
  esac
done
case "$MODE" in docker|bare) ;; *) die "--mode 只能是 docker 或 bare" ;; esac

is_loopback_bind() {
  case "$BIND" in 127.0.0.1|localhost|::1) return 0 ;; *) return 1 ;; esac
}

# -------------------------------------------------------------------------
# 基础工具
# -------------------------------------------------------------------------
ensure_root() {
  if [ "$(id -u)" -ne 0 ]; then
    if command -v sudo >/dev/null 2>&1; then
      info "需要 root 权限，自动使用 sudo 重新执行..."
      exec sudo -E bash "${SCRIPT_DIR}/$(basename "${BASH_SOURCE[0]}")" "$@"
    fi
    die "请使用 root 用户或 sudo 执行本脚本"
  fi
}

detect_os() {
  [ -f /etc/os-release ] || die "无法识别系统（缺少 /etc/os-release），本脚本仅支持 CentOS / RHEL 系发行版"
  # shellcheck disable=SC1091
  . /etc/os-release
  OS_ID="${ID:-unknown}"
  OS_VER="${VERSION_ID:-0}"
  OS_MAJOR="${OS_VER%%.*}"
  OS_NAME="${PRETTY_NAME:-$OS_ID $OS_VER}"
  ARCH="$(uname -m)"
  info "系统：$OS_NAME（$ARCH）"
  case "$OS_ID" in
    centos|rhel|rocky|almalinux|anolis|opencloudos|openeuler|fedora|tencentos) ;;
    *) warn "未验证的发行版 $OS_ID，脚本按 RHEL 系流程继续尝试" ;;
  esac
  if command -v dnf >/dev/null 2>&1; then PKG=dnf; elif command -v yum >/dev/null 2>&1; then PKG=yum; else die "找不到 dnf/yum，无法安装依赖"; fi
}

ensure_curl() {
  if ! command -v curl >/dev/null 2>&1; then
    info "安装 curl..."
    $PKG install -y curl >/dev/null
  fi
}

gen_password() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 8
  else
    date +%s%N | sha256sum | cut -c1-16
  fi
}

set_env() {
  local key="$1" val="$2" file="$ROOT/.env"
  touch "$file"
  KEY="$key" VAL="$val" awk 'BEGIN{k=ENVIRON["KEY"];v=ENVIRON["VAL"]} index($0,k"=")==1{print k"="v;next} {print}' "$file" > "$file.tmp"
  mv "$file.tmp" "$file"
}

get_env() {
  local key="$1" file="$ROOT/.env"
  [ -f "$file" ] || return 0
  grep -E "^${key}=" "$file" | tail -n 1 | cut -d= -f2- || true
}

prepare_env() {
  local env_file="$ROOT/.env"
  if [ ! -f "$env_file" ]; then
    if [ -f "$ROOT/.env.example" ]; then
      cp "$ROOT/.env.example" "$env_file"
      info "已从 .env.example 创建 .env"
    else
      touch "$env_file"
    fi
  fi

  local cur_pass
  cur_pass="$(get_env XIAOBU_ADMIN_PASSWORD)"
  PASS_NOTE=""
  if [ -n "$PASSWORD" ]; then
    set_env XIAOBU_ADMIN_PASSWORD "$PASSWORD"
  elif [ -z "$cur_pass" ] || [ "$cur_pass" = "change-me-to-a-strong-password" ] || [ "$cur_pass" = "admin123" ]; then
    PASSWORD="$(gen_password)"
    set_env XIAOBU_ADMIN_PASSWORD "$PASSWORD"
    PASS_NOTE="  （随机生成，已写入 .env）"
  else
    PASSWORD="$cur_pass"
  fi

  mkdir -p "$ROOT/backend/data" "$ROOT/backend/audio"
}

detect_ip() {
  local ip=""
  ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  if [ -z "$ip" ] && command -v ip >/dev/null 2>&1; then
    ip="$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src"){print $(i+1); exit}}' || true)"
  fi
  echo "${ip:-服务器IP}"
}

open_firewall() {
  if is_loopback_bind; then
    info "后端只监听 ${BIND}:8787，无需放行防火墙端口（由本机 Nginx/反代访问）"
    return 0
  fi
  if [ "$SKIP_FIREWALL" = "1" ]; then
    info "已跳过 firewalld 配置（请自行确认云安全组放行端口：$*）"
    return 0
  fi
  if command -v firewall-cmd >/dev/null 2>&1 && systemctl is-active --quiet firewalld; then
    info "firewalld 放行端口：$*"
    local p
    for p in "$@"; do
      firewall-cmd --permanent --add-port="${p}/tcp" >/dev/null 2>&1 || true
    done
    firewall-cmd --reload >/dev/null 2>&1 || true
  else
    warn "未检测到运行中的 firewalld；如使用云服务器，请在安全组放行端口：$*"
  fi
}

# -------------------------------------------------------------------------
# Docker 相关
# -------------------------------------------------------------------------
install_docker() {
  info "安装 Docker CE（优先阿里云镜像源）..."
  $PKG install -y yum-utils >/dev/null 2>&1 || true
  if [ "$PKG" = "dnf" ]; then
    $PKG install -y dnf-plugins-core >/dev/null 2>&1 || true
  fi

  add_repo() {
    local url="$1"
    rm -f /etc/yum.repos.d/docker-ce.repo
    if [ "$PKG" = "yum" ]; then
      yum-config-manager --add-repo "$url" >/dev/null 2>&1 || return 1
    else
      dnf config-manager --add-repo "$url" >/dev/null 2>&1 || return 1
    fi
  }

  if ! add_repo "https://mirrors.aliyun.com/docker-ce/linux/centos/docker-ce.repo"; then
    warn "阿里云 Docker 源添加失败，改用官方源"
    add_repo "https://download.docker.com/linux/centos/docker-ce.repo" || die "Docker 源添加失败，请检查网络/DNS"
  fi

  if ! $PKG install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin; then
    warn "安装失败，尝试切换官方源重试..."
    add_repo "https://download.docker.com/linux/centos/docker-ce.repo" || die "Docker 官方源添加失败"
    $PKG install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin || \
      die "Docker 安装失败。CentOS 7 已停止维护，如无法安装请升级到 CentOS 8+/Rocky/Alma，或手动安装 Docker 后重跑本脚本"
  fi
  ok "Docker 安装完成"
}

ensure_docker() {
  if command -v docker >/dev/null 2>&1 && docker --version 2>/dev/null | grep -qi podman; then
    warn "检测到 podman-docker 提供的伪 docker，移除后安装 Docker CE..."
    $PKG remove -y podman-docker podman >/dev/null 2>&1 || true
  fi

  if ! command -v docker >/dev/null 2>&1; then
    if [ "$OS_ID" = "centos" ] && [ "$OS_MAJOR" = "7" ]; then
      warn "CentOS 7 已 EOL，将尝试安装最后可用的 Docker CE；若失败请升级系统"
    fi
    install_docker
  else
    info "已检测到 Docker：$(docker --version)"
  fi

  systemctl enable --now docker >/dev/null 2>&1 || systemctl start docker || die "Docker 服务启动失败"
  local i
  for i in $(seq 1 15); do
    docker info >/dev/null 2>&1 && break
    sleep 2
  done
  docker info >/dev/null 2>&1 || die "Docker 服务未就绪，请检查：systemctl status docker"

  if docker compose version >/dev/null 2>&1; then
    COMPOSE=(docker compose)
  elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE=(docker-compose)
  else
    info "安装 docker compose 插件..."
    $PKG install -y docker-compose-plugin >/dev/null 2>&1 || true
    if docker compose version >/dev/null 2>&1; then
      COMPOSE=(docker compose)
    else
      die "缺少 docker compose 插件，请手动安装 docker-compose-plugin 后重试"
    fi
  fi
  info "Compose：$("${COMPOSE[@]}" version 2>/dev/null | head -n 1)"
  configure_docker_mirror
}

configure_docker_mirror() {
  [ "$NO_MIRROR" = "1" ] && { info "已跳过 Docker 镜像加速配置"; return 0; }
  local f=/etc/docker/daemon.json
  if [ -f "$f" ]; then
    if grep -q 'registry-mirrors' "$f" 2>/dev/null; then
      info "Docker 已配置 registry-mirrors，沿用现有配置"
      return 0
    fi
    warn "已存在 ${f} 且未配置 registry-mirrors，跳过自动配置（可手动加入镜像加速后 systemctl restart docker）"
    return 0
  fi
  info "配置 Docker 镜像加速（国内拉取基础镜像更快）..."
  mkdir -p /etc/docker
  cat > "$f" <<'EOF'
{
  "registry-mirrors": [
    "https://docker.m.daocloud.io",
    "https://docker.1ms.run",
    "https://docker.xuanyuan.me"
  ]
}
EOF
  if ! systemctl restart docker >/dev/null 2>&1; then
    warn "重启 Docker 失败，已保留 ${f}，可手动执行 systemctl restart docker"
    return 0
  fi
  local i
  for i in $(seq 1 15); do
    docker info >/dev/null 2>&1 && break
    sleep 2
  done
  ok "已配置 Docker 镜像加速（${f}，可用 --no-mirror 跳过）"
}

wait_backend_healthy() {
  local cid status i
  cid="$("${COMPOSE[@]}" ps -q backend 2>/dev/null || true)"
  [ -n "$cid" ] || { warn "未找到 backend 容器"; return 1; }
  info "等待后端健康检查通过（首次构建/启动约 10~30 秒）..."
  for i in $(seq 1 60); do
    status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$cid" 2>/dev/null || echo unknown)"
    if [ "$status" = "healthy" ]; then return 0; fi
    if [ "$status" = "exited" ] || [ "$status" = "dead" ]; then break; fi
    sleep 2
  done
  warn "后端健康检查未通过，最近 40 行日志："
  "${COMPOSE[@]}" logs --tail=40 backend || true
  return 1
}

# -------------------------------------------------------------------------
# 方式一：Docker 启动后端（默认）
# -------------------------------------------------------------------------
deploy_docker() {
  ensure_docker
  prepare_env
  set_env XIAOBU_BIND "$BIND"

  info "构建镜像并启动后端服务（首次构建需要几分钟，请耐心等待）..."
  cd "$ROOT"
  # 把国内源参数传给 docker compose build args
  export NPM_REGISTRY APT_MIRROR PIP_INDEX_URL
  # 不启动 caddy：80/443 与 HTTPS 由宿主机已有的 Nginx 处理
  # 默认只起 backend（不拉取 PocketBase 镜像，启动最快）；--with-cloud 才启动 PocketBase
  if [ "$WITH_CLOUD" = "1" ]; then
    "${COMPOSE[@]}" up -d --build backend pocketbase
  else
    "${COMPOSE[@]}" up -d --build backend
  fi

  wait_backend_healthy || die "后端启动失败，请查看上方日志：docker compose logs backend"
  open_firewall 8787

  local ip base
  ip="$(detect_ip)"
  if is_loopback_bind; then
    base="http://127.0.0.1:8787"
  else
    base="http://${ip}:8787"
  fi

  echo
  ok "部署完成！"
  echo "  后端地址    ：${base}/"
  echo "  学生端      ：${base}/"
  echo "  管理后台    ：${base}/admin/"
  echo "  健康检查    ：${base}/manage-api/health"
  echo "  管理密码    ：${PASSWORD}${PASS_NOTE}"
  echo "  监听地址    ：${BIND}:8787"
  echo "  数据目录    ：${ROOT}/backend/data（题库 curriculum.json、内容包 packs.json）"
  echo "  音频目录    ：${ROOT}/backend/audio"
  echo
  if is_loopback_bind; then
    echo "后端只监听本机 127.0.0.1:8787：请用你的 Nginx 把域名整站反代到 http://127.0.0.1:8787"
    echo "（学生端、/admin/、/manage-api/*、/audio/* 都走同一后端；不要用 Nginx root 直接托管 frontend/dist）。"
    echo "如需直接用 IP:8787 访问，可执行：sudo bash deploy/install-centos.sh --bind 0.0.0.0"
    echo
  fi
  echo "常用命令："
  echo "  查看状态  cd ${ROOT} && docker compose ps"
  echo "  查看日志  cd ${ROOT} && docker compose logs -f backend"
  echo "  更新发布  cd ${ROOT} && docker compose up -d --build backend"
  if [ "$WITH_CLOUD" = "1" ]; then
    echo "  云端账号  ：已启动 PocketBase（8090 端口）"
  else
    echo "  云端账号  ：未启动 PocketBase（本地模式即可正常使用；需要云端账号执行 sudo bash deploy/install-centos.sh --with-cloud）"
  fi
}

# -------------------------------------------------------------------------
# 方式二：裸机 Node + systemd
# -------------------------------------------------------------------------
install_node() {
  if command -v node >/dev/null 2>&1 && node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>20||(a===20&&b>=19)?0:1)" 2>/dev/null; then
    info "已安装 Node $(node -v)"
    return 0
  fi
  info "安装 Node.js 22（NodeSource 源）..."
  ensure_curl
  curl -fsSL https://rpm.nodesource.com/setup_22.x | bash - >/dev/null
  $PKG install -y nodejs || die "Node.js 安装失败，请检查网络"
  ok "Node $(node -v) 安装完成"
}

install_python_audio() {
  if ! command -v python3 >/dev/null 2>&1; then
    info "安装 python3..."
    $PKG install -y python3 >/dev/null 2>&1 || true
  fi
  if command -v python3 >/dev/null 2>&1; then
    if python3 -c "import edge_tts" >/dev/null 2>&1; then
      info "edge-tts 已就绪"
    else
      info "安装 edge-tts（用于后台生成朗读音频，失败不影响主功能）..."
      if ! python3 -m pip install --quiet edge-tts >/dev/null 2>&1; then
        $PKG install -y python3-pip >/dev/null 2>&1 || true
        python3 -m pip install --quiet edge-tts >/dev/null 2>&1 || \
          warn "edge-tts 安装失败：管理后台音频生成不可用，可在本地 npm run gen:audio 后上传 backend/audio/"
      fi
    fi
  else
    warn "未安装 python3：管理后台音频生成不可用（其余功能正常）"
  fi
}

write_systemd_unit() {
  local node_bin
  node_bin="$(command -v node)"
  cat > /etc/systemd/system/xiaobu-backend.service <<EOF
[Unit]
Description=Xiaobu Learning Backend (node backend/server/index.mjs)
After=network.target

[Service]
Type=simple
WorkingDirectory=${ROOT}
EnvironmentFile=-${ROOT}/.env
Environment=NODE_ENV=production
Environment=HOST=${BIND}
Environment=PORT=8787
Environment=TZ=Asia/Shanghai
Environment=XIAOBU_PYTHON=python3
ExecStart=${node_bin} backend/server/index.mjs
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable --now xiaobu-backend
}

build_bare() {
  ensure_curl
  install_node
  install_python_audio
  prepare_env

  info "安装依赖并构建前端（npm ci + build:all）..."
  cd "$ROOT"
  npm ci --no-audit --no-fund --registry="$NPM_REGISTRY" || die "npm ci 失败，可尝试 --npm-registry https://registry.npmjs.org"
  npm run build:all || die "前端构建失败"

  info "写入并启动 systemd 服务..."
  write_systemd_unit
  sleep 2
  systemctl is-active --quiet xiaobu-backend || { journalctl -u xiaobu-backend -n 40 --no-pager || true; die "服务启动失败"; }
}

deploy_bare() {
  if [ "$OS_ID" = "centos" ] && [ "$OS_MAJOR" = "7" ]; then
    die "CentOS 7 的 glibc 2.17 无法运行 Node 18+，裸机模式不支持；请使用默认 Docker 模式（sudo bash deploy/install-centos.sh）或升级系统"
  fi
  build_bare
  open_firewall 8787

  local ip base
  ip="$(detect_ip)"
  if is_loopback_bind; then
    base="http://127.0.0.1:8787"
  else
    base="http://${ip}:8787"
  fi

  echo
  ok "部署完成（裸机模式）！"
  echo "  后端地址    ：${base}/"
  echo "  学生端      ：${base}/"
  echo "  管理后台    ：${base}/admin/"
  echo "  健康检查    ：${base}/manage-api/health"
  echo "  管理密码    ：${PASSWORD}${PASS_NOTE}"
  echo "  监听地址    ：${BIND}:8787"
  echo "  数据目录    ：${ROOT}/backend/data"
  echo
  if is_loopback_bind; then
    echo "后端只监听本机 127.0.0.1:8787：请用你的 Nginx 把域名整站反代到 http://127.0.0.1:8787。"
    echo "如需直接用 IP:8787 访问，可执行：sudo bash deploy/install-centos.sh --mode bare --bind 0.0.0.0"
    echo
  fi
  echo "常用命令："
  echo "  查看状态  systemctl status xiaobu-backend"
  echo "  查看日志  journalctl -u xiaobu-backend -f"
  echo "  更新发布  cd ${ROOT} && npm ci && npm run build:all && systemctl restart xiaobu-backend"
}

# -------------------------------------------------------------------------
# 入口
# -------------------------------------------------------------------------
ensure_root "$@"
detect_os

case "$MODE" in
  docker) deploy_docker ;;
  bare)   deploy_bare ;;
esac
