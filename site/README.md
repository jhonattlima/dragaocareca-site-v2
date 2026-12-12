# Site V2 — runtime público unificado

Este repositório contém um único app Astro SSR para o site público e a Guilda. As páginas públicas vivem em `site/src/pages`; adaptadores em `src/pages` as montam na aplicação principal junto das páginas, APIs e autenticação da Guilda. Os dois conjuntos compartilham a mesma origem, imagem, processo Node, build, pipeline e promoção blue/green.

```text
src/                 aplicação Astro SSR unificada, Guilda e adaptadores públicos
site/src/pages/      componentes das páginas públicas do Site
compartilhado/       componentes e contratos compartilhados
public/              assets públicos do Site e da Guilda
taverna/             servidor Colyseus independente (runtime separado)
```

A integração não altera contratos da admin-api. Feed, IDs, publicação, mídia e autenticação continuam sob os contratos existentes. O servidor Colyseus da Taverna continua separado; somente suas páginas e assets servem pelo app unificado.

## Desenvolvimento e validação

Na raiz deste repositório:

```bash
npm ci
npm run dev
npm run check
npm run build
npm run test:portal
npm run test:arcade
npm run taverna:test
```

`npm run verify:site-release` executa verificação Astro, build, testes do Site/Guilda e teste do workflow unificado. `site/` é código-fonte das páginas públicas, não um app Astro/deploy separado.

## Endereços

O domínio canônico é `https://dragaocareca.com`. O Site usa `/`, `/podcast`, `/personagens`, `/wiki` e `/apoio`. A Guilda usa `/login`, `/membros/*`, `/auth/*` e `/t/*`; `/guilda` redireciona para `/membros/`. As sessões e callbacks Google/Telegram permanecem no mesmo host.

`feed.dragaocareca.com` continua roteado diretamente para a admin-api. `/taverna-ws/*` continua chegando ao servidor Colyseus independente.

## Deploy e rollback

O workflow `.github/workflows/public-site-release.yml` valida e publica uma imagem imutável única, sobe o slot Site/Guilda inativo, roda smoke tests e pede ao Caddy mantido pela admin-api para trocar atomicamente as rotas do Site e da Guilda. O antigo runtime da Guilda fica disponível durante a janela de rollback; não remova seus containers/arquivos até confirmar a estabilidade operacional.

Build local da mesma imagem de produção:

```bash
docker build --build-arg RELEASE_SHA=<sha40> -t dragaocareca-site-v2 .
```

A Taverna tem pipeline e runtime próprios (`taverna/`, `ops/docker-compose.taverna.yml`). Mudanças no Site/Guilda não iniciam nem publicam o servidor da Taverna.
