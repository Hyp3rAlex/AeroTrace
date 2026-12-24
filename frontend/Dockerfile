FROM node:24-slim AS build
WORKDIR /src
ENV NG_CLI_ANALYTICS=false
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npx ng build

# The official image gets nginx fixes first (nginxinc/nginx-unprivileged lagged behind, docs/SECURITY.md).
# It runs without root here, as the unprivileged image does: no user directive, pid file and cache writable by uid 101.
FROM nginx:stable-alpine
# security fixes of Alpine that are newer than the base image (scripts/scan_dependencies.py)
RUN apk upgrade --no-cache \
 && sed -i '/^user /d; s,^pid .*,pid /tmp/nginx.pid;,' /etc/nginx/nginx.conf \
 && chown -R 101:0 /var/cache/nginx && chmod -R g+w /var/cache/nginx
USER 101
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist/aerotrace-web/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=5s --timeout=3s --retries=10 CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
