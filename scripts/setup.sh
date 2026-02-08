#!/usr/bin/env bash
set -euo pipefail

BOLD='\033[1m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BOLD}OpenClaw Shopping — Setup Wizard${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ── Node version check ─────────────────────────────────────────────────────────
NODE_VERSION=$(node --version 2>/dev/null | sed 's/v//' | cut -d'.' -f1 || echo "0")
if (( NODE_VERSION < 22 )); then
  echo -e "${RED}✗ Node.js ≥22 required (found ${NODE_VERSION}). Install it from https://nodejs.org${NC}"
  exit 1
fi
echo -e "${GREEN}✓ Node.js v${NODE_VERSION}${NC}"

# ── pnpm check ─────────────────────────────────────────────────────────────────
if ! command -v pnpm &>/dev/null; then
  echo -e "${YELLOW}⚠  pnpm not found — installing via npm...${NC}"
  npm install -g pnpm@9
fi
echo -e "${GREEN}✓ pnpm $(pnpm --version)${NC}"

# ── Install dependencies ───────────────────────────────────────────────────────
echo -e "\n${BOLD}Installing dependencies...${NC}"
pnpm install

# ── Environment file ──────────────────────────────────────────────────────────
if [[ ! -f .env ]]; then
  echo -e "\n${BOLD}Creating .env from template...${NC}"
  cp .env.example .env
  echo -e "${YELLOW}⚠  Edit .env and add your API keys before running the agent.${NC}"
else
  echo -e "${GREEN}✓ .env already exists${NC}"
fi

# ── Build ─────────────────────────────────────────────────────────────────────
echo -e "\n${BOLD}Building TypeScript...${NC}"
pnpm build

echo -e "\n${GREEN}${BOLD}Setup complete! 🦞${NC}"
echo -e "Run ${BOLD}pnpm dev${NC} to start the agent."
echo -e "See ${BOLD}README.md${NC} for full configuration options."
