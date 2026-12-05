# Integração: contas vinculadas, Papaco/Odac e XP

Esta entrega foi atualizada sobre a `main` `ba1b976`, consolidada pelo mantenedor
em 04/12/2026, e usa os adaptadores e a autenticação da Guilda migrada. A atualização
entrou por merge, preservando as mudanças do mantenedor e o histórico do PR.

## Contas

Nova tela `/admin/vincular-contas` no host da Guilda, ou
`/membros/admin/vincular-contas` quando a Guilda roda com prefixo. O editor do
membro tem atalho com a conta principal pré-selecionada. A tela carrega membros,
confere as duas contas e solicita confirmação explícita antes da vinculação.

Reutiliza `adminGate`, `contextSession` e `portalClient` da aplicação atual, com
`__Host-dc_guild_session` em HTTPS e `dc_guild_session` no teste HTTP. Não aceita
o cookie legado `dc_auth` nem cria um transporte paralelo. Configurar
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
OneDrive. Os vínculos são feitos exclusivamente pela migração 009 da API,
preservando fotos personalizadas e recusando vínculos conflitantes. Retratos são
compartilhados entre os builds público e da Guilda. Os helpers PB remanescentes
continuam somente como referência/caracterização; não são ativados pela aplicação.

As quatro medalhas WebP sem texto estão em `public/guild/achievements` e no conjunto
compartilhado do site. A API concede os marcos e o campeão anual; o site só exibe.

## Conferência

- `npm run check` e `npm run build`.
- `npm run taverna:test`: atlas, escala, ações e elenco completo.
- `node --experimental-strip-types --test tests/portal/character-portraits.test.mjs tests/portal/tavern-identity.test.mjs`.
- Fluxo autenticado completo em Chrome a 1366px e 390px, com API e SQLite sintéticos:
  preview, confirmação e repetição sem duplicar.

Nenhum deploy, migração de produção ou vinculação de conta real foi executado.

### Atualização sobre main em 04/12/2026

Checks e builds das duas aplicações passaram. Os 32 testes focados de autenticação
atual, adaptadores, retratos e vínculos passaram com a Guilda habilitada; o fluxo
integrado em 1366px/390px também rejeitou cookie legado, ausência de login e
tentativa de membro comum. Taverna: 71 passaram, 11 skips R02 existentes.

`verify:portal` com o ambiente do workflow (`PORTAL_ENABLED=false`) não passou:
131 testes passaram e 30 falharam. A execução inclui testes antigos de integração
PocketBase nas rotas migradas, testes de autenticação atual com o portal desligado,
permissões POSIX verificadas no Windows, além de uma fixture de jardim ausente na
cópia local esparsa e uma expectativa do catálogo legado. Não se alteraram essas
asserções ou a autenticação atual para contornar as falhas; revisar o comando e as
fixtures da suíte geral antes de considerar o CI aprovado. Evidências no PR.
