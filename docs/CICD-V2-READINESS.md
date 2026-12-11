# PR 3 · CI e readiness da V2

Contrato: `IMPLEMENTATION-HANDOFF.md`, decisão do proprietário em 05/12/2026.
Base: main atual. Não habilita deploy, GHCR, dispatch ou operação de produção.

## Plano e arquivos

- `.github/workflows/portal-guilda.yml`: qualidade somente em PR para main e
  execução manual; instala os lockfiles, executa `verify:portal` e a Taverna R02
  uma vez. Três builds de imagem sem push após os checks, com smoke de health/SHA
  dentro de containers sem rede, portas públicas ou mounts do host. Não usa PocketBase,
  providers reais nem secrets de produção. Preserva as suítes ativas da main.
- Healths de site/Guilda e `compartilhado/release.ts`: mantêm corpo `ok`, 200 e
  independência de serviços; retornam somente SHA, papel, início e slot em headers.
- `taverna/src/release.ts`, `server.ts`, `main.ts` e `TavernRoom.ts`: `/saude`
  identifica a imagem; durante shutdown retorna 503, para matchmaking, notifica
  conexões e aguarda drenagem curta antes de desconectar e gravar posições/murais.
- `store.ts`: falha final de persistência não pode virar saída de sucesso.
- Dockerfiles e ignores: recebem `RELEASE_SHA`, sem segredos, volumes ou env de
  produção no build. Contextos preservados: raiz para site/Guilda, `taverna/` para
  servidor realtime. O helper de metadata da Taverna fica nesse contexto próprio.

## Contrato de imagens e smoke

Builds:

```sh
docker build --build-arg RELEASE_SHA=<sha40> -f site/Dockerfile .
docker build --build-arg RELEASE_SHA=<sha40> -f Dockerfile .
docker build --build-arg RELEASE_SHA=<sha40> -f taverna/Dockerfile taverna
```

Site/Guilda `/api/health`: `X-Release-SHA`, `X-Runtime-Role`, `X-Started-At`,
`X-Deployment-Slot`. Taverna `/saude`: `release.{commit,role,startedAt,slot}`.
SHA ausente/inválido aparece como `unknown`; o deploy deve rejeitar isso em vez
de deduzir uma versão. `DEPLOYMENT_SLOT` é somente blue/green ou unassigned.
Não muda `/v1/public`, `/v1/guild`, ownership do feed ou dados de episódios.

`TAVERNA_DRAIN_MS`: 1500 por padrão, ajustável de 0 a 30000. Limite de encerramento
do processo: 45 segundos. Compose deve dar ao container pelo menos 50 segundos.
O deploy deve parar o escritor anterior antes de iniciar outro sobre TAVERNA_DATA.
O candidato de CI/preflight usa exclusivamente diretório efêmero/fixture.

## Verificações

- Checks/builds e testes do portal: `npm run verify:portal`.
- Taverna: instalação e `npm run taverna:test` (R02).
- `release-health.test.mjs`: corpo/headers seguros, health sem fetch, metadata.
- `release-shutdown.test.ts`: WebSocket real, health 503 na drenagem, evento de
  reconexão, persistência em diretório temporário e erro final de gravação.
- Sinal SIGTERM real testado no runtime Linux do CI. No Windows esse caso é
  explicitamente indisponível; teste direto do mesmo encerramento continua ativo.
- Docker não está instalado na máquina local desta entrega: os três builds são
  gates explícitos no PR, não uma validação local presumida.
- Resultado local: checks/builds passaram; portal 96/97 (única falha: expectativa
  POSIX 0700 em diretório temporário no Windows, sem alterar a asserção). Taverna
  84/85, sem falhas; o único skip local é SIGTERM POSIX, exercitado no CI Linux.
  O CI também executa SIGTERM na imagem Docker candidata da Taverna.

## Rollback e dependências

Reverter a imagem por digest anterior. Nenhuma migration/banco é alterado por
este PR; rollback não restaura snapshot de banco. Preservar TAVERNA_DATA.

A reconciliação do deploy (PR 1), slots/scripts (PR 4), publicação/dispatch (PR 5)
e ensaio/ativação (PR 6) são separados. Produção continua manual até esses gates.
Ruleset, aprovação e checks obrigatórios são configuração do mantenedor.

## Checklist

- [x] CI de PR sem execução duplicada por push em main.
- [x] Três imagens distintas, sem push ou secrets no PR.
- [x] Metadata de release segura nos healths existentes.
- [x] Taverna com drenagem e falha de persistência observável.
- [x] Nenhum writer ou volume produtivo usado em testes.
- [ ] Confirmar os três builds Docker no GitHub Actions.
- [ ] Integrar com configuração real reconciliada do deploy.
- [ ] Ensaio de rollback real e ativação pelo proprietário, em outro PR.
