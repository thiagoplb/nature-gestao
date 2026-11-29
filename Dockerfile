FROM node:22-alpine AS frontend-build
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 FRONTEND_DIST_DIR=/app/frontend/dist
WORKDIR /app/backend
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/* \
  && pip install --no-cache-dir uv
COPY backend/pyproject.toml backend/uv.lock backend/alembic.ini ./
COPY backend/app ./app
COPY backend/migrations ./migrations
RUN uv sync --frozen --no-dev
ENV PATH="/app/backend/.venv/bin:$PATH"
COPY --from=frontend-build /frontend/dist /app/frontend/dist
COPY start.sh /app/start.sh
RUN chmod +x /app/start.sh \
  && useradd -m -u 10001 appuser \
  && chown -R appuser:appuser /app
USER appuser
EXPOSE 8000
CMD ["/app/start.sh"]
