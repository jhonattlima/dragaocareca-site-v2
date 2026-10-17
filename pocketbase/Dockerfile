FROM alpine:3.23 AS download
ARG POCKETBASE_VERSION=0.40.4
ARG TARGETARCH
RUN apk add --no-cache ca-certificates wget unzip
RUN set -eu; \
    case "${TARGETARCH:-$(uname -m)}" in \
      amd64|x86_64) pb_arch=amd64 ;; \
      arm64|aarch64) pb_arch=arm64 ;; \
      *) exit 1 ;; \
    esac; \
    archive="pocketbase_${POCKETBASE_VERSION}_linux_${pb_arch}.zip"; \
    release="https://github.com/pocketbase/pocketbase/releases/download/v${POCKETBASE_VERSION}"; \
    wget -q -O /tmp/pocketbase.zip "$release/$archive"; \
    wget -q -O /tmp/checksums.txt "$release/checksums.txt"; \
    awk -v name="$archive" '$2 == name { print $1 "  /tmp/pocketbase.zip" }' /tmp/checksums.txt | sha256sum -c -; \
    unzip /tmp/pocketbase.zip pocketbase -d /tmp/bin; \
    chmod +x /tmp/bin/pocketbase

FROM alpine:3.23
RUN apk add --no-cache ca-certificates \
    && addgroup -S pocketbase && adduser -S -G pocketbase pocketbase
WORKDIR /pb
COPY --from=download /tmp/bin/pocketbase /usr/local/bin/pocketbase
COPY --chown=pocketbase:pocketbase pocketbase/pb_hooks ./pb_hooks
COPY --chown=pocketbase:pocketbase pocketbase/pb_migrations ./pb_migrations
RUN mkdir -p /pb/pb_data && chown pocketbase:pocketbase /pb/pb_data
USER pocketbase
EXPOSE 8090
VOLUME ["/pb/pb_data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8090/api/health || exit 1
CMD ["pocketbase", "serve", "--http=0.0.0.0:8090", "--dir=/pb/pb_data", "--hooksDir=/pb/pb_hooks", "--migrationsDir=/pb/pb_migrations", "--automigrate=false", "--hooksWatch=false"]
