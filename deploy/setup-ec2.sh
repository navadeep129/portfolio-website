#!/usr/bin/env bash
# One-time setup for an Amazon Linux 2023 EC2 instance: Docker + Compose plugin + swap.
# Safe to run more than once.   Usage:  sudo bash deploy/setup-ec2.sh
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then echo "Run with sudo: sudo bash $0"; exit 1; fi

# 1. Docker
if ! command -v docker >/dev/null 2>&1; then
  dnf install -y docker
fi
systemctl enable --now docker

# 2. Docker Compose plugin (from the official GitHub releases)
PLUGIN_DIR=/usr/local/lib/docker/cli-plugins
if ! docker compose version >/dev/null 2>&1; then
  ARCH=$(uname -m)   # x86_64 or aarch64
  mkdir -p "$PLUGIN_DIR"
  curl -fsSL "https://github.com/docker/compose/releases/latest/download/docker-compose-linux-${ARCH}" \
    -o "$PLUGIN_DIR/docker-compose"
  chmod +x "$PLUGIN_DIR/docker-compose"
fi

# Docker Buildx (compose uses it to build images); install if missing or too old
if ! docker buildx version >/dev/null 2>&1; then
  ARCH=$(uname -m); case "$ARCH" in x86_64) BARCH=amd64 ;; aarch64) BARCH=arm64 ;; *) BARCH=$ARCH ;; esac
  BX_VER=$(curl -fsSL https://api.github.com/repos/docker/buildx/releases/latest | grep -m1 '"tag_name"' | cut -d'"' -f4)
  mkdir -p "$PLUGIN_DIR"
  curl -fsSL "https://github.com/docker/buildx/releases/download/${BX_VER}/buildx-${BX_VER}.linux-${BARCH}" \
    -o "$PLUGIN_DIR/docker-buildx"
  chmod +x "$PLUGIN_DIR/docker-buildx"
fi

# 3. Let ec2-user run docker without sudo (takes effect after logging out and back in)
if id ec2-user >/dev/null 2>&1 && ! id -nG ec2-user | grep -qw docker; then
  usermod -aG docker ec2-user
fi

# 4. 1 GB swapfile so MySQL + the app fit comfortably in 1 GB of RAM
if [ "$(swapon --show --noheadings | wc -l)" -eq 0 ]; then
  if [ ! -f /swapfile ]; then
    dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
  fi
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

docker --version
docker compose version
swapon --show
echo "Done. Log out and back in so ec2-user can use docker without sudo."
