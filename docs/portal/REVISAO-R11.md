# Guilda R11 — publicação e remoção organizada

## O que muda

- Retira o sinal flutuante no canto inferior direito.
- Feitos: somente o total de conquistas. Apoio: meses totais, incluindo crédito anterior. Apenas XP mantém o calendário.
- Filmão: 0 a 10, em passos de 0,5. A migração 1791331214 dobra os votos existentes uma única vez e guarda `rating_original_five`. Exemplo: 3,5 → 7.
- Missão Uma fruta por dia: foto obrigatória, 5 XP uma vez por dia de Brasília, imagem privada por padrão; galeria opcional para membros aprovados. O site remove EXIF/GPS antes de salvar e permite baixar/compartilhar um cartão.
- Notificações de missões: no site às 10h e 19h de Brasília; o membro pode desligar. Push depende da configuração abaixo e da permissão em cada aparelho. Nenhum novo aplicativo nativo é exigido: usa o app web instalável existente.
- `/tavernav2`: ambientes e personagens da revisão local, roda T e seletor de personagens de teste; sala e murais separados da Taverna atual. Usa o mesmo servidor Colyseus, login e lista de convidados. Não altera a ficha ao trocar visual.

## Antes do deploy

1. No PocketBase, faça um backup nativo de **banco e arquivos** e baixe-o para o disco D. Preserve o backup anterior à migração de notas. Não copie apenas um SQLite em uso.
2. Confira os testes de Node 22 e 24 no pull request.
3. Faça merge e deploy do Compose no Dokploy, reconstruindo **web**, **pocketbase** e **taverna**. Atualizar só o web não registra a nova sala.
4. Mantenha os volumes `pocketbase_data` e `taverna_sede`. Nunca execute `down -v`.

O serviço `taverna` continua precisando de `COMPOSE_PROFILES=taverna`, `TAVERNA_SECRET` e `TAVERNA_URL` já usados na versão atual. O domínio da Guilda deve apontar para web:4321 e o domínio do jogo para taverna:2567, com WebSocket permitido. Nenhum domínio novo é necessário.

## Ativar notificações no celular

1. Em um terminal privado do projeto, execute `node scripts/setup-web-push.mjs`.
2. No ambiente do Compose no Dokploy, salve `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `PUSH_DISPATCH_SECRET` e `WEB_PUSH_SUBJECT` (um `mailto:` de contato válido). Não envie as chaves ao GitHub.
3. Refaça o deploy de web e pocketbase. O Compose repassa a chave interna de despacho e configura a URL interna automaticamente.
4. Na Guilda, entre em **Notificações → Ativar neste aparelho**. Autorize no navegador. No iPhone, adicione o app à Tela de Início e abra por ele.

Sem chaves, os lembretes permanecem disponíveis dentro do site. O servidor verifica o horário a cada cinco minutos: entrega prevista entre 10h–10h05 e 19h–19h05. Cada conta recebe no máximo dois novos lembretes por dia, sem duplicar ao recarregar. Não envia novos lembretes se a pessoa já concluiu todos os desafios diários disponíveis. Desativar lembretes interrompe novas mensagens e envios push. Repetições de rede reutilizam a mesma tag no aparelho.

## Endereços após deploy confirmado

- https://guilda.amostra.site/tavernav2
- https://guilda.amostra.site/quests/fruta
- https://guilda.amostra.site/notificacoes
- https://guilda.amostra.site/rankings

Esses endereços somente terão as alterações depois do deploy. A prévia local existente não é um endereço da internet.

## Como retirar o teste ou voltar atrás

Para ocultar V2, remova `src/pages/membros/tavernav2.astro`, o atalho `src/pages/tavernav2.astro` e o registro `server.define('tavernav2', TavernRoom)` em `taverna/src/server.ts`. O restante da Taverna usa a sala original. Os assets adicionais estão agrupados em `public/taverna/r02` a `r07` e folhas `*-r08`/`*-r09` em `sprites`; só apague depois de retirar as referências e conferir os testes. As bases anteriores foram preservadas.

Novas coleções: `dc_fruit_photos`, `dc_reminder_preferences`, `dc_notifications`, `dc_push_subscriptions`, `dc_push_deliveries`. Não contêm login Google nem substituem os cadastros. As fotos usam armazenamento do PocketBase e são protegidas pelas regras da coleção.

Para reverter apenas a interface, publique a versão anterior sem apagar os volumes. **Não divida todas as notas por dois depois de receber avaliações novas**: isso distorce votos na escala 0–10. A migração bloqueia rollback automático destrutivo. Restauração completa exige o backup anterior e implica descartar os registros posteriores; deve ser uma decisão explícita do responsável.

Referências de implementação: [rotas Astro](https://docs.astro.build/en/guides/routing/), [agendamento PocketBase](https://pocketbase.io/docs/js-jobs-scheduling/), [Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API), [Web Push Node](https://github.com/web-push-libs/web-push).
