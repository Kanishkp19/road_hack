# Web app and API in one container, served on one address. See DEPLOY.md.
FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV NEXT_PUBLIC_API_URL=/api NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
# The same Node that built the app.
COPY --from=web /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY backend/requirements-server.txt backend/
RUN pip install --no-cache-dir -r backend/requirements-server.txt
COPY backend/ backend/
COPY --from=web /web/ frontend/
# Fetch both models now so the first visitor does not wait for them.
RUN python -c "from backend.detector import Detector; from backend.privacy import _face_model; Detector(); _face_model()"
ENV GATI_MAX_MB=500 NEXT_TELEMETRY_DISABLED=1 PORT=3000
EXPOSE 3000
# Run as an ordinary user; only the data folder needs to be writable.
RUN useradd -m app && mkdir -p data/db && chown -R app:app data frontend/.next
USER app
CMD ["bash", "backend/start.sh"]
