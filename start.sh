#!/bin/sh
set -e
cd /app/backend
if [ "${RUN_MIGRATIONS_ON_START:-true}" = "true" ]; then
  alembic upgrade head
fi
exec uvicorn app.main:app --host 0.0.0.0 --port "${APP_PORT:-8000}"
