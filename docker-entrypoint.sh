#!/bin/sh
# Enertech HR OS — Production Container Entrypoint
set -e

echo "[entrypoint] Syncing Prisma schema to database..."
bunx prisma db push --skip-generate

if [ "$SEED_DEMO_DATA" = "true" ]; then
  echo "[entrypoint] Seeding initial demo data (SEED_DEMO_DATA=true)..."
  bun scripts/seed.ts || echo "[entrypoint] Seed skipped"
fi

echo "[entrypoint] Starting Enertech HR OS on port ${PORT:-3000}..."
exec bun server.js
