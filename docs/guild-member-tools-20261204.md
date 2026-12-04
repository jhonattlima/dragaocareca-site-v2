# Integração: contas vinculadas, Papaco/Odac e XP

Esta entrega parte da `main` `9a5e6d9`. O código de autenticação da Guilda nessa
base ainda contém PocketBase, enquanto a API `workspace/guilda-v09` já usa sessões
opacas. Integrar os commits com o fonte atual da Guilda antes de publicar; não
substituir a aplicação atual por uma compilação da base antiga sem essa integração.

## Contas

Nova tela `/admin/vincular-contas` no host da Guilda, ou
`/membros/admin/vincular-contas` quando a Guilda roda com prefixo. O editor do
membro tem atalho com a conta principal pré-selecionada. A tela carrega membros,
confere as duas contas e solicita confirmação explícita antes da vinculação.

O adaptador novo usa exclusivamente o cookie `dc_auth` com sessão opaca `guild_…`
da nova API. Não envia JWT do PocketBase nem credenciais do podcast. Configurar
`GUILD_API_BASE_URL` no servidor (por padrão `https://api.dragaocareca.com/v1/guild`).
Integração depende do commit da API com migração 009 e dos endpoints de preview e
merge. A rota de escrita verifica origem, sessão e administrador. Respostas privadas
não são cacheadas. Dados alterados entre conferência e confirmação exigem nova prévia.

Selecionar Cereza como conta antiga e Amanayara Francis como duplicada, depois
conferir e confirmar. Esta entrega não alterou o banco de produção.

## Artes e personagens

Papaco (Eliel) e Odac entram no elenco, retratos e ações R18, porte médio conforme
`taverna/arte/ALTURAS-ELENCO.md`. Atlas 512×384 lógicos, densidade 2, linha de pés
340 e bodyHeight 84; lado esquerdo próprio de Odac preserva o monóculo.
PNG original, WebP e JSON entregues juntos; nada gerado substitui as fontes do
OneDrive. A migração principal de vínculo está na API. Para o ambiente local antigo
com PocketBase, `1791331244_papaco_odac_characters.js` oferece a mesma associação,
preservando fotos personalizadas e recusando vínculos ambíguos/conflitantes.

As quatro medalhas WebP sem texto estão em `public/guild/achievements` e no conjunto
compartilhado do site. A API concede os marcos e o campeão anual; o site só exibe.

## Conferência

- `npm run check` e `npm run build`.
- `npm run taverna:test`: atlas, escala, ações e elenco completo.
- `node --experimental-strip-types --test tests/portal/character-portraits.test.mjs tests/portal/tavern-identity.test.mjs`.
- Fluxo autenticado completo em Chrome a 1366px e 390px, com API e SQLite sintéticos:
  preview, confirmação e repetição sem duplicar.

Nenhum deploy, migração de produção ou vinculação de conta real foi executado.
