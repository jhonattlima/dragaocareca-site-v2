# Site público do Dragão Careca

O site público (início, episódios, personagens, a vitrine da Guilda e a wiki) é um app Astro separado da Guilda, com deploy próprio. A Guilda continua na raiz do repositório (login, Salão, Top 5, arcade, admin, APIs) e é publicada pelo Compose de sempre.

```
taverna-top5/
├─ site/            este app: páginas públicas, wiki e as artes da wiki
├─ compartilhado/   o que os dois apps usam (ícones, player, episódios, medalhas, site.css, logo e artes)
└─ src/ ...         a Guilda
```

O código compartilhado é importado como `@compartilhado/...`. Os arquivos de `compartilhado/public` são servidos pelos dois apps.

## O que o site lê da Guilda

O site não acessa o PocketBase. Ele lê duas rotas públicas da Guilda, servidor a servidor:

- `/api/public/members`: os aventureiros da vitrine `/guilda`, guardados por 1 minuto.
- `/api/wiki-scrolls`: os pergaminhos encontrados em cada lugar da wiki, guardados por 15 segundos.

Se a Guilda estiver fora do ar, a vitrine esconde a lista e a wiki não mostra os pergaminhos. O resto do site continua funcionando.

Endereços da Guilda, como `/login`, `/t/ID` (Top 5 compartilhado), `/membros`, `/admin` e os endereços antigos (`/perfil`, `/top5`...), são redirecionados para a Guilda.

## Desenvolvimento

Na raiz do repositório:

```bash
npm run dev        # a Guilda, em guilda.localhost:4321
npm run site:dev   # o site, em localhost:4322
```

O site não tem `node_modules` próprio na máquina local. Ele usa o da raiz, então não rode `npm install` dentro de `site/`.

Para mudar uma dependência do site, edite `site/package.json` com a mesma versão da raiz e atualize o lockfile:

```bash
npm install --package-lock-only --ignore-scripts --prefix site
```

Outros comandos: `npm run site:build`, `npm run site:start` e `npm run site:check`.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `GUILD_URL` | Endereço público da Guilda, por exemplo `https://guilda.dragaocareca.com`. Sem ela, o site usa `guilda.` + o próprio domínio. |
| `GUILD_INTERNAL_URL` | Opcional. Endereço interno para as chamadas servidor a servidor, se os dois containers estiverem na mesma rede Docker. |

Na Guilda, `SITE_URL` precisa apontar para o site, por exemplo `https://dragaocareca.com`.

## Deploy no Dokploy

O build é feito a partir da raiz do repositório, porque o site também precisa de `compartilhado/`:

```bash
docker build -f site/Dockerfile .
```

O arquivo `site/Dockerfile.dockerignore` limita o contexto do build a `site/` e `compartilhado/`. Ele precisa de BuildKit, que é o padrão do Docker atual. O build da Guilda ignora a pasta `site/`.

O container escuta na porta 4321. O healthcheck usa `/api/health`, que não depende da API de episódios nem da Guilda.
