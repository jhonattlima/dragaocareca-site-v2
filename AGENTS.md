# AGENTS.md — Dragão Careca Site V2

Este repositório é independente e contém um único app Astro SSR que serve o Site público e as páginas da Guilda. `site/src/pages/` guarda páginas/componentes públicos usados por adaptadores em `src/pages/`; `src/` também contém Guilda, login, APIs e middleware. Eles compartilham imagem, origem, build e pipeline.

## Regras

- Preserve os contratos atuais da admin-api. Feed, publicação, mídia, dados e autenticação pertencem ao backend.
- Google e Telegram usam callbacks no mesmo domínio; preserve os caminhos `/auth/*` e o escopo seguro dos cookies.
- `/guilda` é alias de `/membros/`; links entre Site e Guilda são caminhos relativos ao mesmo host.
- A Taverna tem páginas neste runtime, mas seu servidor Colyseus é independente e continua com sua pipeline/runtime próprios.
- Não reintroduza deploy/imagem/workflow separado para a Guilda ou para `site/`.
- Preserve mudanças locais não relacionadas. Nunca versione `.env`, tokens, banco real ou mídia operacional.
- Use a raiz do repo para `npm ci`, `npm run check`, `npm run build`, `npm run test:portal`, `npm run test:arcade` e `npm run verify:site-release`.

## Deploy

`.github/workflows/public-site-release.yml` valida a aplicação inteira, publica uma imagem imutável, sobe o slot candidato, executa o smoke test e promove as rotas Site/Guilda juntas via Caddy da admin-api. Mantenha o runtime antigo disponível para rollback durante a estabilização. Não altere a rota do feed.

## Identificação de implementações e entrega

- Antes de cada pacote de implementação, obtenha o próximo ID global (`Feat-NN`) do registro `/home/jhonatt/repos/dragaocareca-ecosystem/.planning/FEATURE-REGISTER.md`. Use um único ID nos repositórios envolvidos no mesmo pacote; nunca invente nem reutilize IDs.
- Use `Feat-NN-titulo-curto` no nome da branch e repita o ID/título nos artefatos GSD, commits e título/corpo do PR.
- Crie a branch deste repositório a partir do `main` remoto protegido e atualizado, nunca de outra feature branch ou de uma cópia local desatualizada.
- Mantenha uma branch e um PR independentes por repositório, com destino ao default branch correspondente. Faça merge após os checks/revisões exigidos e remova a feature branch local/remota depois do merge, quando seguro.
