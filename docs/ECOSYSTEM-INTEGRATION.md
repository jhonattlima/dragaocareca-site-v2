# Integração com o ecosystem

## Repositório e atualizações

Pasta local: `/home/jhonatt/repos/dragaocareca-site-v2`. O nome da pasta não modifica o repositório remoto. `origin` continua `git@github.com:rodrigomolina14/site-novo-dc.git`; o histórico original está preservado, sem renomear pacotes ou aplicações. A branch `ecosystem/preview` contém as adaptações locais.

Para receber atualizações do autor, com o working tree limpo:

```sh
git switch ecosystem/preview
git fetch origin
git merge origin/main
npm ci
npm run site:check
npm run site:build
node --experimental-strip-types --test tests/portal/ecosystem-episodes.test.mjs
```

Resolver conflitos preservando a configuração/compatibilidade do ecosystem e executar novamente os testes. Não usar reset ou force-push; não presumir permissão de escrita no repositório do colaborador. Atualizar `origin/main` não publica automaticamente nada na VPS.

## Dois produtos, dois backends

- `site/`: site público Astro SSR (Node standalone), usa `compartilhado/` e a API pública já existente. Inclui catálogo, busca/paginação por quadro, detalhes, player próprio, personagens, campanhas e wiki.
- Raiz (`src/`, PocketBase e `taverna/`): aplicação independente da Guilda, com contas, apoio, Top 5, filmes e comunidade. Não é o admin de episódios e não substitui a admin-api. Não faz parte deste primeiro preview.

O site público lê da Guilda somente roster e pergaminhos. Essas consultas já têm fallback quando a Guilda não responde. Login e outras páginas de comunidade redirecionam para GUILD_URL; não ficam operacionais só por subir o site público. Ativar a Guilda exige um trabalho separado sobre domínio, autenticação, dados e persistência. Wiki/personagens são conteúdo editorial do repositório, não dados cadastrados na admin-api.

## Contrato preservado

`compartilhado/episodes.ts` já usava `/v1/public/episodes` e `/v1/public/episodes/:episodeId`. As adaptações mantêm a API inalterada e acrescentam:

- `EPISODES_API_BASE_URL` em runtime, somente servidor; default `https://api.dragaocareca.com/v1/public`.
- IDs da API preservados, sem confundir com número editorial. Números fracionários dos bônus são mantidos.
- Áudio opcional sem falha de normalização e URL da capa proveniente do `coverUrl` canônico, sem reconstruir nomes/pastas de mídia.
- Origem das capas validada contra `EPISODES_MEDIA_ORIGIN`; imagens não podem redirecionar para outro destino. Cache de dados limitado a 512 entradas, deduplicação de chamadas concorrentes e atualização em 60 segundos, com fallback da última resposta se houver indisponibilidade.
- Compatibilidade no navegador com links históricos `/#/episode/ID`, usados pela API, feed e Telegram, encaminhando para `/podcast/ID`. Fragmentos não chegam ao servidor; não podem ser resolvidos só pelo proxy.

Publicação/pubDate, feed, GUIDs, banco e uploads continuam pertencendo à API. Nenhum token de admin é necessário ou permitido no bundle do site. Catálogo e detalhes são somente leitura. O contrato atual foi conferido em 2026-11-20 com 370 episódios públicos.

## Limites para aceitação e futura troca do domínio

O redesign tem conteúdo editorial, navegação e apresentação diferentes. A adaptação posterior de contrato preserva créditos/convidados com links, URLs dos resumos, referências, capa e download; consome about/contact/social/contacts/supporters/site-config e usa o tamanho de página da API. Comentários usam o shortName configurado e os identificadores históricos, carregados por botão. A configuração de Umami não pertence ao contrato público atual e ainda precisa ser tratada no frontend/deploy antes do cutover. A Guilda autenticada continua sendo produto separado, sem equivalente nesses contratos públicos.

Não substituir dragaocareca.com até o proprietário testar o preview e aceitar essas diferenças ou pedir sua correção. Na troca, preservar `/media/*`, rotas de analytics e host do feed, manter compatibilidade de links e um caminho de rollback para o frontend antigo. Descomissionamento é posterior à aceitação, nunca parte do primeiro preview.

## Build e preview

Node local 24.19.0. O build do container usa o Dockerfile já fornecido pelo autor (`site/Dockerfile`) e apenas o contexto `site/` + `compartilhado/`. A atualização de Astro 7.4.13 e @astrojs/node 11.1.14 corrige advisories conhecidos e mantém root/site com versões compatíveis; auditar o lock do site separadamente do produto Guilda.

Deploy do ecosystem: `../dragaocareca-deploy/docker-compose.site-v2.yml` e `scripts/deploy-site-v2-preview.sh`. Host de teste proposto: `site-v2.76.13.229.58.nip.io`; container sem porta pública, atrás do Caddy existente, header noindex. O domínio principal segue no frontend antigo. Verificação local e autorização do comando remoto precedem a ativação.

Preview publicado em 2026-11-20: https://site-v2.76.13.229.58.nip.io, imagem/ref `e625b7412e3a8d7e0f3eaa0b0926f876a52a1100`. Build da imagem, Compose, Caddy e saúde passaram na VPS. Navegador desktop confirmou link histórico, capa e reprodução do áudio real; HTTPS/noindex e episódios antigos/novos responderam 200. Site antigo e API mantiveram seus containers. O próximo passo é a avaliação manual do proprietário, antes de qualquer cutover.
