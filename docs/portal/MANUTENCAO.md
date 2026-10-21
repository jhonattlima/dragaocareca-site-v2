# Organização e manutenção

## Mapa do projeto

| Caminho | Conteúdo |
| --- | --- |
| `src/lib/pocketbase.ts` | Clientes isolados por requisição e URLs de imagens |
| `src/lib/store.ts` | Listas Top 5 no PocketBase e compatibilidade com links antigos |
| `src/portal/` | Layout, repositório, sessão e regras de medalhas |
| `src/pages/auth/` | Login Google, retorno com PKCE/estado e logout |
| `src/pages/api/portal/` | Formulários de perfil, apoio, feitos e filmes |
| `src/pages/api/media/` | Proxy público dos arquivos de imagem |
| `pocketbase/pb_migrations/` | Coleções, índices, views públicas e permissões |
| `pocketbase/pb_hooks/` | Validações, associação OAuth, cálculo de apoio e auditoria |
| `scripts/pocketbase.mjs` | Instalação verificada e processos locais |
| `scripts/import-top5.mjs` | Importação idempotente do JSON antigo |
| `tests/portal/` | Testes de domínio e integração com backend e site reais |

## Regras adotadas

- `pending` aguarda aprovação. Teleouvinte acompanha o Filmão; Guilder avalia; admin cadastra e modera. Membros aprovados podem publicar Top 5.
- Apoios somam períodos completos, com fim inclusivo. Meses usam aniversários de calendário; dias restantes somam em blocos de 30 dias. Sobreposições são unidas e datas futuras não contam.
- O tempo agregado é recalculado ao criar, editar ou remover apoios, ao alterar o crédito histórico e diariamente às 00:05 no fuso do processo PocketBase. O crédito `support_months_prior` representa meses antigos sem período cadastrado e só o administrador pode alterá-lo.
- Medalhas: 1, 2, 3 e 6 meses; 1, 2, 3, 4, 5, 6, 8 e 10 anos. A primeira só aparece depois de um mês completo. O maior marco é “Dragão Ancião Lendário”. Feitos são concedidos manualmente.
- O pré-cadastro exige celular e permite e-mail em branco na interface. Como a coleção de autenticação exige um endereço internamente, o servidor grava um endereço aleatório `@noemail.invalid`, que não é contato do membro. Após entrar pelo Telegram, o membro pode acrescentar um `contact_email` privado na própria ficha. Isso não muda a identidade de login nem vincula uma conta Google. O endereço nunca aparece nas views públicas.
- A sessão é renovada a cada visita. O token usa o limite máximo aceito pelo PocketBase (94.670.856 segundos) e o cookie dura até 400 dias por renovação; navegadores podem impor um limite menor. “Sair” invalida o cookie no navegador, e bloquear o membro impede o próximo acesso.
- Notas de 0 a 5, em passos de 0,5, com uma avaliação por filme/membro. Sessão fechada ou prazo expirado impedem criação e edição; administradores podem remover avaliações.
- Views públicas excluem contas pendentes/bloqueadas, e-mails e observações privadas. O site usa o token do membro; credenciais de superusuário ficam reservadas ao painel e ao importador.
- Imagens ficam em campos de arquivo do PocketBase. URLs HTTPS/locais anteriores continuam aceitas como alternativa; um arquivo enviado tem prioridade.

## Testes

```bash
npm ci
npm run pb:install
npm run verify:portal
```

O teste de integração cria banco, usuários, imagens, provedor OAuth simulado e servidor Astro temporários; depois remove tudo. Inclui aprovação, isolamento de sessão, bloqueio, tentativa de promoção indevida, CSRF, privacidade, prazo de avaliações, auditoria, importação e reinício com persistência.

Para iniciar o site, use `npm run dev -- --background`, conforme `AGENTS.md`. Gerencie-o com `npm run astro -- dev status`, `logs` e `stop`. O PocketBase tem `pb:start`, `pb:status`, `pb:logs` e `pb:stop`.

## Dados e backups

`pocketbase/pb_data/` contém o banco e as imagens do ambiente local. No Docker, os mesmos dados ficam em `/pb/pb_data`, no volume `pocketbase_data`. Faça backups pelo painel **Settings > Backups**, que inclui os arquivos locais, ou pare o backend antes de copiar a pasta/volume inteiro. Teste a restauração em outra instância antes de depender do backup.

O volume anterior `taverna_data` e o JSON importado devem ser preservados durante a migração. Não use `docker compose down -v` em um ambiente com dados a manter. Código, migrações e hooks vão para o Git; banco, binários baixados, logs, tokens e `.env` estão ignorados.

Backups do projeto anteriores à migração podem existir fora deste repositório. O ZIP do código não substitui um backup do banco e das imagens.

## Atualizações e reversão

O backend está fixado em 0.40.4 e o SDK em 0.28.1. Para atualizar, confira o changelog do PocketBase, faça backup e altere a versão no instalador e no Dockerfile juntos. O PocketBase ainda está antes da versão 1.0; confira migrações de compatibilidade nas atualizações. Execute os testes antes de atualizar a instância com dados reais.

Novas alterações de esquema devem gerar uma nova migração. Arquivos já aplicados não são executados novamente. `--automigrate=false` evita gerar alterações de esquema pelo uso do painel; configuração de Google e administração dos registros continuam disponíveis.

Para reverter código, use o histórico Git e preserve os volumes. `PORTAL_ENABLED=false` fecha o login do portal; os dados públicos do Top 5 continuam usando PocketBase. Essa flag não reativa senha compartilhada nem persistência em JSON. Uma reversão completa ao backend anterior deve restaurar uma versão compatível do código e seu backup correspondente, sem excluir o banco novo.

Referência: [operação, Docker e backups do PocketBase](https://pocketbase.io/docs/going-to-production/).
