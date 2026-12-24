#!/usr/bin/env bash
set -euo pipefail

# 小步成长乐园生产数据自动备份与滚动清理脚本
# 用法：bash deploy/backup.sh
# 可选环境变量：
#   APP_DIR         应用根目录（默认当前目录）
#   BACKUP_DIR      备份输出目录（默认 $APP_DIR/backups）
#   RETENTION_DAYS  保留天数（默认 14）

APP_DIR="${APP_DIR:-$(pwd)}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

DATA_ARCHIVE="$BACKUP_DIR/xiaobu-data-$STAMP.tar.gz"
if [ -d "$APP_DIR/backend/data" ]; then
  tar -czf "$DATA_ARCHIVE" -C "$APP_DIR/backend" data
  echo "[backup] 题库与日志已备份: $DATA_ARCHIVE ($(du -h "$DATA_ARCHIVE" | cut -f1))"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$DATA_ARCHIVE" > "$DATA_ARCHIVE.sha256"
  fi
else
  echo "[backup] 未找到 $APP_DIR/backend/data，跳过题库备份"
fi

PB_DB="$APP_DIR/pb_data/data.db"
if [ -f "$PB_DB" ]; then
  PB_OUT="$BACKUP_DIR/pb-data-$STAMP.db"
  if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 "$PB_DB" ".backup '$PB_OUT'"
    echo "[backup] PocketBase SQLite 热备份完成: $PB_OUT"
  else
    cp "$PB_DB" "$PB_OUT"
    echo "[backup] 警告: 未安装 sqlite3，已使用 cp 回退拷贝 PocketBase 数据库: $PB_OUT"
  fi
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$PB_OUT" > "$PB_OUT.sha256"
  fi
fi

find "$BACKUP_DIR" -type f \( -name 'xiaobu-data-*.tar.gz*' -o -name 'pb-data-*.db*' \) -mtime +"$RETENTION_DAYS" -delete
echo "[backup] 已清理超过 ${RETENTION_DAYS} 天的历史备份"
