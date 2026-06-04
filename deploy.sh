#!/usr/bin/env bash
# Deploy Cigar Soldier to the remote server.
# Configuration is read from .env.deploy (git-ignored). See .env.deploy.example.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${SCRIPT_DIR}/.env.deploy"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "error: ${ENV_FILE} not found. Copy .env.deploy.example to .env.deploy and fill it in." >&2
  exit 1
fi

# shellcheck disable=SC1090
set -a; . "${ENV_FILE}"; set +a

: "${DEPLOY_HOST:?DEPLOY_HOST not set in .env.deploy}"
: "${DEPLOY_USER:?DEPLOY_USER not set in .env.deploy}"
: "${DEPLOY_PATH:?DEPLOY_PATH not set in .env.deploy}"
: "${SSH_KEY:?SSH_KEY not set in .env.deploy}"
: "${REMOTE_BIND:?REMOTE_BIND not set in .env.deploy}"
: "${REMOTE_PORT:?REMOTE_PORT not set in .env.deploy}"

# Expand ~ / $HOME in SSH_KEY.
SSH_KEY="${SSH_KEY/#\~/$HOME}"
SSH_KEY="$(eval echo "${SSH_KEY}")"

if [[ ! -f "${SSH_KEY}" ]]; then
  echo "error: SSH key not found at ${SSH_KEY}" >&2
  exit 1
fi

SSH_OPTS=(-i "${SSH_KEY}" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new)
REMOTE="${DEPLOY_USER}@${DEPLOY_HOST}"

echo "==> Ensuring ${DEPLOY_PATH} exists on ${REMOTE}"
ssh "${SSH_OPTS[@]}" "${REMOTE}" "mkdir -p '${DEPLOY_PATH}'"

echo "==> Syncing game files to ${REMOTE}:${DEPLOY_PATH}"
rsync -az --delete \
  -e "ssh ${SSH_OPTS[*]}" \
  --exclude='.git/' \
  --exclude='.gitignore' \
  --exclude='.claude/' \
  --exclude='.env.deploy' \
  --exclude='.env.deploy.example' \
  --exclude='deploy.sh' \
  --exclude='docker-compose.yml' \
  "${SCRIPT_DIR}/" "${REMOTE}:${DEPLOY_PATH}/"

echo "==> Writing remote docker-compose.yml (bind ${REMOTE_BIND}:${REMOTE_PORT})"
ssh "${SSH_OPTS[@]}" "${REMOTE}" "cat > '${DEPLOY_PATH}/docker-compose.yml'" <<EOF
services:
  game:
    image: nginx:alpine
    container_name: cigar-soldier
    ports:
      - "${REMOTE_BIND}:${REMOTE_PORT}:80"
    volumes:
      - ./:/usr/share/nginx/html:ro
    restart: unless-stopped
EOF

echo "==> Starting container via docker compose"
ssh "${SSH_OPTS[@]}" "${REMOTE}" "cd '${DEPLOY_PATH}' && docker compose up -d --remove-orphans"

echo "==> Done. Reverse-proxy target: http://${REMOTE_BIND}:${REMOTE_PORT}"
