FROM node:22.24.0-bookworm-slim AS build
WORKDIR /app
RUN npm install --global pnpm@10.34.9
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN pnpm install --frozen-lockfile
COPY client ./client
COPY server ./server
COPY packages ./packages
COPY infra/check-runtime.mjs ./infra/check-runtime.mjs
RUN pnpm build \
    && pnpm --filter @graphwise/server deploy --legacy --prod --no-optional /runtime \
    && node infra/check-runtime.mjs /runtime

FROM node:22.24.0-alpine3.25@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS alpine

# Install into a separate root so Trivy sees exactly the runtime packages.
RUN mkdir -p /rootfs/etc/apk \
    && cp -r /etc/apk/keys /etc/apk/repositories /rootfs/etc/apk/ \
    && apk --root /rootfs --initdb --no-cache add \
       alpine-release ca-certificates-bundle libstdc++

FROM scratch AS runtime
COPY --from=alpine /rootfs/ /
COPY --from=alpine /usr/local/bin/node /nodejs/bin/node
ENTRYPOINT ["/nodejs/bin/node"]
ENV NODE_ENV=production PORT=3001
LABEL org.opencontainers.image.source="https://github.com/GeorgeBtrss/graphwise-ai"
WORKDIR /app
COPY --from=build --chown=65532:65532 /runtime ./
COPY --from=build --chown=65532:65532 /app/client/dist ./public
USER 65532:65532
RUN ["/nodejs/bin/node", "-e", "const assert = require('node:assert/strict'); assert.equal(process.getuid(), 65532); assert.equal(process.report.getReport().header.glibcVersionRuntime, undefined); require('node:fs').accessSync('/lib/apk/db/installed')"]
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3001/health').then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"]
CMD ["dist/index.js"]
