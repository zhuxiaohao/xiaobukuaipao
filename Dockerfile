# =========================================================================
# 小步成长乐园 —— 一体化镜像
# 阶段 1（build）  ：构建学生端 frontend/dist 与管理后台 frontend/admin-dist
# 阶段 2（deps）   ：仅安装生产依赖（后端运行时需要 pinyin-pro 生成古诗拼音）
# 阶段 3（runtime）：Node 后端 + Python（音频生成）+ 构建产物 + 生产依赖
# 构建：docker build -t xiaobu-backend:2.0 .
# 说明：backend/data 与 backend/audio 不进镜像，运行时通过 volume 挂载持久化
#
# 国内加速：默认使用 npmmirror / 阿里云 apt 源 / 阿里云 PyPI 源，
# 可在 docker-compose.yml 的 build.args 或 --build-arg 中覆盖：
#   NPM_REGISTRY / APT_MIRROR / PIP_INDEX_URL
# =========================================================================

FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NPM_REGISTRY=https://registry.npmmirror.com

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund --registry="${NPM_REGISTRY}"

COPY shared ./shared
COPY frontend ./frontend
RUN npm run build:all

FROM node:22-bookworm-slim AS deps
WORKDIR /app
ARG NPM_REGISTRY=https://registry.npmmirror.com

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund --registry="${NPM_REGISTRY}"

FROM node:22-bookworm-slim AS runtime
WORKDIR /app

# TZ 必须为东八区：内容流水线按服务器本地日期生成「每日一练 / 每周专题」
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    TZ=Asia/Shanghai \
    XIAOBU_PYTHON=python3

# Python + edge-tts：供管理后台「音频中心」一键生成 MP3（生成时需容器可访问外网）
# 使用国内 apt / pip 源，避免构建时直连 deb.debian.org / pypi.org 过慢
ARG APT_MIRROR=mirrors.aliyun.com
ARG PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple
RUN sed -i "s|deb.debian.org|${APT_MIRROR}|g; s|security.debian.org|${APT_MIRROR}|g" \
      /etc/apt/sources.list /etc/apt/sources.list.d/debian.sources 2>/dev/null || true \
 && apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-pip ca-certificates tzdata \
 && pip3 install --no-cache-dir --break-system-packages -i "${PIP_INDEX_URL}" edge-tts \
 && rm -rf /var/lib/apt/lists/*

COPY package.json ./
COPY --from=deps /app/node_modules ./node_modules
COPY shared ./shared
COPY backend ./backend
COPY scripts ./scripts
COPY --from=build /app/frontend/dist ./frontend/dist
COPY --from=build /app/frontend/admin-dist ./frontend/admin-dist
# 后台种子数据与音频词库导出脚本需要读取内置题库
COPY frontend/src/data ./frontend/src/data

RUN mkdir -p backend/data backend/audio && chown -R node:node /app/backend

USER node

EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8787/manage-api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "backend/server/index.mjs"]
