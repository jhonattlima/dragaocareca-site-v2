# Integração com o ecossistema

## Aplicação e fronteiras

Site público e Guilda são seções de uma única aplicação Astro deste repositório. O Site V2 mantém as páginas públicas; a Guilda mantém login, perfil, comunidade, jogos e páginas de membros. As duas áreas usam a mesma origem, processo SSR, imagem, build e pipeline. `site/src/pages/` é fonte de componentes públicos importados pelos adaptadores em `src/pages/`.

A integração preserva os contratos existentes da admin-api. Feed, IDs, publicação, mídia, dados da Guilda e autenticação continuam sob responsabilidade do backend. Este frontend consome os contratos publicados, sem duplicar regras ou credenciais administrativas.

A Taverna tem páginas servidas pelo mesmo Astro, mas seu servidor Colyseus permanece um serviço separado, com imagem, volume de estado, health check e pipeline próprios. A conexão de jogo passa pelo contrato de URL/segredo já configurado; o processo Colyseus não é importado pelo Astro.

`feed.dragaocareca.com` continua pertencendo à admin-api. A configuração Caddy também é mantida pela admin-api; o workflow deste repo solicita uma troca atômica das rotas Site e Guilda para o mesmo slot.

## Rotas e autenticação

- Site: `/`, `/podcast`, `/personagens`, `/wiki` e `/apoio`.
- Guilda: `/login`, `/membros/*`, `/auth/*` e `/t/*`.
- Alias de compatibilidade: `/guilda` redireciona para `/membros/`; `/taverna` abre a página da Taverna.
- Google e Telegram continuam usando callbacks no host canônico `https://dragaocareca.com`.
- Links entre as áreas usam caminhos no mesmo host. Não configure um subdomínio exclusivo da Guilda nem links absolutos para esse host.
- O app da Guilda mantém escopo PWA em `/membros/` e não deve controlar as páginas públicas.

## Deploy e compatibilidade

`.github/workflows/public-site-release.yml` valida o app todo, publica uma imagem imutável, inicia o slot candidato, executa smoke tests para Site, login, páginas de membros, callbacks e assets, e então chama a admin-api para trocar juntas as rotas do Site e da Guilda. Uma falha deve deixar as rotas anteriores ativas ou restaurá-las. O workflow não consulta nem altera `dragaocareca-deploy`.

O antigo runtime da Guilda permanece disponível durante a janela de rollback. Só deve ser removido após confirmar a versão unificada em produção e preservar o estado necessário. O servidor Colyseus da Taverna não muda nessa promoção.

Os contratos de episódios permanecem em `compartilhado/episodes.ts` e `docs/PUBLIC-API-CONTRACT.md`. Os contratos da Guilda ficam em `compartilhado/guild-api.ts` e `docs/GUILD-ADMIN-API.md`. As regras de visibilidade e publicação pertencem sempre à admin-api.
