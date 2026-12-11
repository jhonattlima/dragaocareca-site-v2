FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY pocketbase/pb_hooks/lib ./pocketbase/pb_hooks/lib
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run build

FROM base AS runtime
ARG RELEASE_SHA=unknown
ENV RELEASE_SHA=$RELEASE_SHA
COPY package.json package-lock.json ./
COPY pocketbase/pb_hooks/lib ./pocketbase/pb_hooks/lib
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY scripts ./scripts
RUN mkdir -p /app/legacy-data && chown node:node /app/legacy-data

ENV HOST=0.0.0.0 \
    PORT=4321 \
    LEGACY_DATA_DIR=/app/legacy-data \
    NODE_ENV=production

EXPOSE 4321
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4321)+'/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "./dist/server/entry.mjs"]
