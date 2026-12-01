#!/bin/sh
set -eu

cd /opt/yanglao

WEB_PORT="${WEB_PORT:-8080}"
PUBLIC_ORIGIN="${PUBLIC_ORIGIN:-https://yanglao.pegamob.com,http://yanglao.pegamob.com}"

install_docker() {
  echo "未找到 docker，正在安装..."
  if command -v apt-get >/dev/null 2>&1; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update
    apt-get install -y docker.io
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y docker
  elif command -v yum >/dev/null 2>&1; then
    yum install -y docker
  else
    echo "无法识别系统包管理器，请先安装 docker" >&2
    exit 1
  fi
}

install_compose() {
  echo "未找到 docker compose，正在安装插件..."
  if command -v apt-get >/dev/null 2>&1; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update
    apt-get install -y docker-compose-plugin || true
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y docker-compose-plugin || true
  elif command -v yum >/dev/null 2>&1; then
    yum install -y docker-compose-plugin || true
  fi
  if docker compose version >/dev/null 2>&1; then
    return 0
  fi
  if ! command -v curl >/dev/null 2>&1; then
    if command -v apt-get >/dev/null 2>&1; then
      apt-get install -y curl
    elif command -v dnf >/dev/null 2>&1; then
      dnf install -y curl
    elif command -v yum >/dev/null 2>&1; then
      yum install -y curl
    else
      echo "需要 curl 才能下载 Compose 插件" >&2
      exit 1
    fi
  fi
  arch=$(uname -m)
  case "$arch" in
    x86_64) asset=x86_64 ;;
    aarch64|arm64) asset=aarch64 ;;
    *)
      echo "不支持的架构: $arch" >&2
      exit 1
      ;;
  esac
  dest=/usr/local/lib/docker/cli-plugins
  mkdir -p "$dest"
  url="https://github.com/docker/compose/releases/download/v2.32.4/docker-compose-linux-${asset}"
  if ! curl -fL --retry 3 -o "$dest/docker-compose" "$url"; then
    echo "下载 Compose 插件失败" >&2
    exit 1
  fi
  chmod +x "$dest/docker-compose"
  if ! docker compose version >/dev/null 2>&1; then
    echo "Compose 插件安装后仍不可用" >&2
    exit 1
  fi
}

ensure_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    install_docker
  fi
  if ! docker info >/dev/null 2>&1; then
    if command -v systemctl >/dev/null 2>&1; then
      systemctl enable --now docker || true
    fi
    if command -v service >/dev/null 2>&1; then
      service docker start || true
    fi
  fi
  if ! docker info >/dev/null 2>&1; then
    echo "docker 守护进程未运行" >&2
    exit 1
  fi
  if ! docker compose version >/dev/null 2>&1; then
    install_compose
  fi
  docker compose version
}

ensure_env() {
  if [ -f .env ]; then
    echo "保留已有 .env"
    return 0
  fi
  if ! command -v openssl >/dev/null 2>&1; then
    if command -v apt-get >/dev/null 2>&1; then
      export DEBIAN_FRONTEND=noninteractive
      apt-get update
      apt-get install -y openssl
    elif command -v dnf >/dev/null 2>&1; then
      dnf install -y openssl
    elif command -v yum >/dev/null 2>&1; then
      yum install -y openssl
    else
      echo "需要 openssl 才能生成密钥" >&2
      exit 1
    fi
  fi
  echo "生成服务器 .env"
  postgres_password=$(openssl rand -hex 24)
  jwt_secret=$(openssl rand -hex 32)
  jwt_refresh=$(openssl rand -hex 32)
  umask 077
  cat > .env <<EOF
POSTGRES_PASSWORD=${postgres_password}
DATABASE_URL=postgresql://postgres:${postgres_password}@postgres:5432/yanglao
JWT_SECRET=${jwt_secret}
JWT_REFRESH_SECRET=${jwt_refresh}
PORT=4000
UPLOAD_DIR=/app/uploads
WEB_PORT=${WEB_PORT}
CORS_ORIGIN=${PUBLIC_ORIGIN}
ENABLE_SCHEDULER=true
STORAGE_DRIVER=local
EOF
  chmod 600 .env
}

sync_public_env() {
  if grep -q '^CORS_ORIGIN=' .env; then
    sed -i "s|^CORS_ORIGIN=.*|CORS_ORIGIN=${PUBLIC_ORIGIN}|" .env
  else
    echo "CORS_ORIGIN=${PUBLIC_ORIGIN}" >> .env
  fi
  if grep -q '^WEB_PORT=' .env; then
    sed -i "s|^WEB_PORT=.*|WEB_PORT=${WEB_PORT}|" .env
  else
    echo "WEB_PORT=${WEB_PORT}" >> .env
  fi
}

wait_for_postgres() {
  echo "启动数据库..."
  docker compose up -d postgres
  ready=0
  i=0
  while [ "$i" -lt 30 ]; do
    if docker compose exec -T postgres pg_isready -U postgres -d yanglao >/dev/null 2>&1; then
      ready=1
      break
    fi
    i=$((i + 1))
    sleep 2
  done
  if [ "$ready" -ne 1 ]; then
    echo "数据库未就绪" >&2
    docker compose logs --tail 50 postgres
    exit 1
  fi
}

wait_for_health() {
  echo "检查接口健康状态..."
  if ! command -v curl >/dev/null 2>&1; then
    if command -v apt-get >/dev/null 2>&1; then
      export DEBIAN_FRONTEND=noninteractive
      apt-get update
      apt-get install -y curl
    elif command -v dnf >/dev/null 2>&1; then
      dnf install -y curl
    elif command -v yum >/dev/null 2>&1; then
      yum install -y curl
    fi
  fi
  ok=0
  i=0
  while [ "$i" -lt 30 ]; do
    if curl -fsS "http://127.0.0.1:${WEB_PORT}/api/health" | grep -q '"code":0'; then
      ok=1
      break
    fi
    i=$((i + 1))
    sleep 2
  done
  if [ "$ok" -ne 1 ]; then
    echo "健康检查失败" >&2
    docker compose ps
    docker compose logs --tail 80 api web
    exit 1
  fi
  echo "健康检查通过"
}

ensure_domain_gateway() {
  conf=/root/code/pegashop/docker/nginx/gateway.conf
  snippet=/opt/yanglao/deploy/yanglao.pegamob.com.conf
  if [ ! -f "$conf" ] || [ ! -f "$snippet" ]; then
    echo "未找到共享网关配置，跳过域名转发"
    return 0
  fi
  if ! docker network inspect pegashop_pegashop >/dev/null 2>&1; then
    echo "未找到 pegashop 网络，跳过域名转发"
    return 0
  fi
  if ! grep -q 'server_name yanglao.pegamob.com;' "$conf"; then
    printf '\n' >> "$conf"
    cat "$snippet" >> "$conf"
  fi
  if docker ps --format '{{.Names}}' | grep -qx 'pegashop-gateway-1'; then
    docker exec pegashop-gateway-1 nginx -t
    docker exec pegashop-gateway-1 nginx -s reload
    echo "已接入域名 yanglao.pegamob.com"
  fi
}

ensure_docker
ensure_env
sync_public_env

echo "构建镜像..."
docker compose build

wait_for_postgres

echo "执行数据库迁移..."
docker compose run --rm migrate

if [ ! -f .seeded ]; then
  echo "写入初始种子数据..."
  docker compose run --rm --no-deps api pnpm --filter @yanglao/prisma seed
  touch .seeded
else
  echo "已有种子标记，跳过 seed"
fi

echo "启动服务..."
docker compose up -d
wait_for_health
ensure_domain_gateway
docker compose ps
