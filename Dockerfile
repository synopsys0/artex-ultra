# Local source build. Network access is needed while building dependencies and
# browser binaries. The finished service uses only locally configured models.
FROM node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070 AS frontend
WORKDIR /src/web
ENV NEXT_TELEMETRY_DISABLED=1 npm_config_audit=false npm_config_fund=false npm_config_update_notifier=false
COPY web/package.json web/package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund
COPY web/ ./
RUN npm run build:static

FROM golang:1.27.4-bookworm@sha256:ce59b41415e2524ae99926fe1f37ce48ba8c194dcbd2a56a65436cdcefa2bd34 AS backend
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . ./
COPY --from=frontend /src/web/out/ ./server/webui/dist/
RUN CGO_ENABLED=0 go build -tags embedui -trimpath -o /src/artex ./cmd/artex

FROM node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070
ENV HOME=/tmp NEXT_TELEMETRY_DISABLED=1 npm_config_audit=false npm_config_fund=false npm_config_update_notifier=false NO_UPDATE_NOTIFIER=1 PLAYWRIGHT_BROWSERS_PATH=/opt/playwright
ENV PATH=/opt/artex-browser/node_modules/.bin:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 ca-certificates ripgrep curl wget vim git jq unzip dnsutils \
    iputils-ping netcat-openbsd whois nmap bubblewrap \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/artex-browser
COPY docker/package.json docker/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund \
    && playwright install --with-deps chromium
RUN groupadd -g 10001 artex && useradd -u 10001 -g 10001 -d /app artex \
    && mkdir -p /app/data /app/private /app/skills \
    && chown -R artex:artex /app /opt/playwright
WORKDIR /app
COPY --from=backend --chown=artex:artex /src/artex /app/artex
COPY --chown=artex:artex start.sh /app/start.sh
COPY --chown=artex:artex skills/ /app/skills/
RUN cd /app/skills/api-recon/scripts \
    && npm ci --ignore-scripts --no-audit --no-fund \
    && chown -R artex:artex /app/skills
USER artex
EXPOSE 8787 8788
ENTRYPOINT ["/app/start.sh"]
CMD ["-addr", ":8787", "-proxy", ":8788"]
