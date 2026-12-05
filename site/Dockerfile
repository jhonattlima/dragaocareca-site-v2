# The public site, deployed apart from the Guild's Compose. Built from the repository root, because it also
# needs compartilhado/:  docker build -f site/Dockerfile .
# (site/Dockerfile.dockerignore keeps the build context to site/ and compartilhado/.)
FROM node:22-alpine AS base
WORKDIR /app

# The site's packages go in /app/node_modules, one level above site/, so compartilhado/ finds them too.
FROM base AS deps
COPY site/package.json site/package-lock.json ./
RUN npm ci

FROM deps AS build
COPY compartilhado ./compartilhado
COPY site ./site
RUN npm run build --prefix site

FROM base AS runtime
ARG RELEASE_SHA=unknown
ENV RELEASE_SHA=$RELEASE_SHA
COPY site/package.json site/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/site/dist ./site/dist

ENV HOST=0.0.0.0 \
    PORT=4321 \
    NODE_ENV=production

EXPOSE 4321
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4321)+'/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "./site/dist/server/entry.mjs"]
