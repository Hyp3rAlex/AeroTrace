FROM postgres:17-alpine
# security fixes of Alpine that are newer than the base image (scripts/scan_dependencies.py). PostgreSQL itself is not an
# Alpine package in this image, so its version stays as published.
RUN apk upgrade --no-cache
