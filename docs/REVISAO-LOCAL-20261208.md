# Conteúdo preparado para o próximo PR — 08/12/2026

Revisão preparada para PR e deploy coordenado pelo mantenedor. Nenhum banco real
ou serviço de produção foi alterado durante o desenvolvimento.

- Galdrim v3 ilustrado e Aurin v6 com barba curta completa, com a suavização
  solicitada na exibição do site; masters de alta definição preservados.
- Seyffert e Kandrik com atlas completos, retratos e portes médio/baixo. Vínculos
  por IDs imutáveis preparados na API; nenhum vínculo real aplicado neste trabalho.
- Ativação de notificações corrigida para o DTO do Chrome, gesto direto,
  recuperação ao voltar das configurações, mensagens únicas e erros reais.
- Vinculação de cadastros duplicados conserva o cadastro antigo; falta de
  provisionamento009 continua sendo erro explícito, sem DDL automática.
- Medalhas preenchendo seus círculos, derivados WebP leves e novas artes do salão.
- Guilda pública aponta para apoio e login permanece no domínio atual.
- Catálogo de episódios carrega mais sem navegar, preserva filtros, permite
  retry e restaura lista/posição ao voltar; paginação sem JS continua disponível.

## Coordenação operacional futura

API, site e servidor Colyseus devem receber o catálogo dos dois novos personagens.
Ensaiar as migrações explícitas009/010 em cópia e revisar backups e resultados
antes da aplicação no banco correto. Não usar migrações históricas do PocketBase.
Push real no Android depende da configuração VAPID, dispatcher, worker e permissão
do aparelho. Inscrição aceita em uma API sintética não comprova entrega real.

## Validação local e limites

- API typecheck/build e verificadores de member-tools/HTTP, migração010 e tickets
  passaram com dados sintéticos, incluindo rollback e fotos customizadas.
- Root e site Astro check: zero erros/avisos; 41 hints existentes somente no root.
  Ambos os builds passaram. Taverna typecheck passou; 84 testes passaram, 1 skip.
- Portal: 114/115. Única falha conhecida de plataforma: teste de modo POSIX0700
  observa0666 no Windows. Não se alterou essa asserção. Testes de snapshots antigos
  do PocketBase foram mantidos no elenco histórico, sem retroagir as migrações.
- A primeira execução do CI detectou a conversão CRLF/LF do Git nos JSONs dos
  dois atlas novos. Os checksums agora declaram UTF-8/LF explicitamente e mantêm
  também o hash bruto da fonte; as duas convenções foram testadas, sem mudar
  coordenadas, imagens ou enfraquecer a comparação dos demais bytes.
- Na preparação para publicação, `ws` foi atualizado de 8.22.0 para 8.23.1 nos
  locks da raiz e da Taverna, dentro da faixa compatível, corrigindo
  [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr).
  A auditoria das dependências de produção ficou sem alertas na raiz, site e
  Taverna; nenhuma atualização forçada ou mudança de versão principal foi feita.
- A revisão anterior do site teve PC/mobile e nove grupos de navegação/contratos
  verificados; nesta etapa, novas artes foram inspecionadas e os atlas passaram
  pelos testes de pixels/registro/porte. Não se afirma novo teste manual dentro
  da Taverna em aparelho real nem teste de entrega push real.
