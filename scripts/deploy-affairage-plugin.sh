#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
PLUGIN_SRC="${ROOT_DIR}/backend/wordpress/plugins/affairage-api/"

ENV_FILE="${SCRIPT_DIR}/deploy-affairage-plugin.env"
if [[ -f "${ENV_FILE}" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "${ENV_FILE}"
  set +a
fi

if [[ ! -d "${PLUGIN_SRC}" ]]; then
  echo "Plugin source not found: ${PLUGIN_SRC}"
  exit 1
fi

if [[ -z "${WP_DEPLOY_TARGET:-}" ]]; then
  echo "Missing WP_DEPLOY_TARGET."
  echo "Example: export WP_DEPLOY_TARGET='user@host:/home/user/public_html/wp-content/plugins/affairage-api/'"
  exit 1
fi

SSH_PORT="${WP_DEPLOY_PORT:-22}"
IS_DRY_RUN="0"
if [[ "${1:-}" == "--dry-run" ]]; then
  IS_DRY_RUN="1"
  echo "Running in dry-run mode."
fi

echo "Deploying affairage-api plugin to ${WP_DEPLOY_TARGET}"

if [[ "${IS_DRY_RUN}" == "1" ]]; then
  rsync -az --delete --dry-run \
    --exclude ".DS_Store" \
    --exclude ".git" \
    --exclude ".gitignore" \
    --exclude "node_modules" \
    -e "ssh -p ${SSH_PORT}" \
    "${PLUGIN_SRC}" \
    "${WP_DEPLOY_TARGET}"
else
  rsync -az --delete \
    --exclude ".DS_Store" \
    --exclude ".git" \
    --exclude ".gitignore" \
    --exclude "node_modules" \
    -e "ssh -p ${SSH_PORT}" \
    "${PLUGIN_SRC}" \
    "${WP_DEPLOY_TARGET}"
fi

echo "Deployment completed."
