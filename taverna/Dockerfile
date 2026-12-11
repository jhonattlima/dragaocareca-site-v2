# Servidor da Taverna: salas em tempo real (Colyseus). Node roda o TypeScript direto (type stripping, Node 22.18+).
FROM node:22-alpine
ARG RELEASE_SHA=unknown
ENV RELEASE_SHA=$RELEASE_SHA
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY shared ./shared
COPY src ./src

ENV HOST=0.0.0.0 \
    PORT=2567 \
    NODE_ENV=production

EXPOSE 2567
# Where the notes on the boards are kept (TAVERNA_DATA), on a volume of its own.
RUN mkdir -p /data && chown node:node /data
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||2567)+'/saude').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/main.ts"]
