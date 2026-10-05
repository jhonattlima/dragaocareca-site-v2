# Organização, manutenção e reversão

## Mapa das adições

| Caminho | Conteúdo |
| --- | --- |
| `src/portal/` | Layout, estilos, autenticação no servidor e regras de medalhas |
| `src/pages/guilda/`, `perfil/`, `filmaocareca/` | Páginas públicas e perfil pessoal |
| `src/pages/login.astro`, `auth/` | Login Google, retorno e logout |
| `src/pages/medalhas.astro`, `feitos.astro` | Catálogos públicos |
| `src/pages/admin/portal.astro` | Administração do portal |
| `src/pages/api/portal/` | Formulários com validação de sessão, origem e permissão |
| `src/middleware.ts` | Proteção de origem nas mutações e cache privado |
| `public/portal/` | Logo selecionado da pasta DC e ilustração provisória |
| `supabase/migrations/` | Migração única com tabelas `dc_`, RLS e auditoria |
| `tests/portal/` | Regras de apoio/medalhas e testes reais de SQL/RLS |
| `docs/portal/` | Guias de ativação, manutenção e artes |

Os poucos pontos de integração da Taverna são o link em `src/pages/index.astro`, o login dos administradores em `src/lib/admin.ts` e nas rotas administrativas existentes, as variáveis no compose/.env.example, as dependências e scripts no package.json e a exclusão de `.env.*` no .gitignore. O pacote original de código fica em D; não há backups ou arquivos editáveis de arte dentro do GitHub.

## Regras adotadas

- `pending` aguarda aprovação; Teleouvinte acompanha o Filmão sem entrar na média; Guilder avalia; admin cadastra e modera.
- Apoio: datas finais são inclusivas. Meses completos usam aniversários de calendário (fim de mês ajustado); dias restantes dos períodos somam em blocos de 30 dias. Intervalos sobrepostos são unidos e datas futuras não somam tempo. Banco e interface usam a mesma regra.
- Medalhas: 1, 2, 3, 6, 9, 12 meses e depois a cada 6 meses; medalhas anteriores permanecem.
- Feitos são concedidos manualmente; dados reais começam vazios. Não há usuários, notas ou medalhas fictícios em produção.
- Notas: 0 a 5 em passos de 0,5, com uma avaliação por filme/membro. Sessão fechada ou prazo expirado impedem criação e edição. Administradores podem remover avaliações e abrir sessões novamente.
- E-mails e períodos individuais são privados. Perfis publicados contêm apenas campos públicos e tempo agregado.

## Testes

```powershell
$env:ASTRO_TELEMETRY_DISABLED='1'
npm ci
npm run verify:portal
```

Para desenvolvimento, siga AGENTS.md: `npm run dev -- --background`, depois `npm run astro -- dev stop`.

## Backups no D

O backup original desta intervenção foi salvo em `D:\Codex\Backups\dc-taverna-top5\2026-10-05\main-antes-portal.zip`. O pacote final e o manifesto ficam no mesmo diretório.

Backups futuros de código, banco e imagens devem ir para `D:\Codex\Backups\dc-taverna-top5\AAAA-MM-DD\`; não versionar dumps, `.env`, `node_modules`, builds ou projetos Krita/GIMP. O ZIP do GitHub cobre o código, mas **não** cobre o volume de produção `taverna_data` nem o banco Supabase. Antes de uma alteração no banco real, exporte um dump dele para D e faça o backup do volume da Taverna. Esses dados de produção não foram acessados nesta intervenção.

## Como reverter

Antes de merge, basta fechar o pull request e excluir a branch `codex/portal-guilda`; a main não foi modificada por esta intervenção.

Depois de merge, prefira **reverter o commit do portal** (git revert ou Revert no GitHub), instalar novamente pelo lockfile e fazer deploy. Isso remove os pontos de integração de forma consistente. Somente `PORTAL_ENABLED=false` fecha o login do portal e reativa o comportamento anterior da Taverna; não remove as páginas públicas. Para retirada completa, reverta a alteração.

Não exclua tabelas Supabase para uma reversão de código: deixe os dados preservados. Se quiser remover definitivamente o banco do portal, exporte antes um backup para D e faça isso separadamente, com revisão dos dados e dependências. A exclusão destrói perfis, períodos e avaliações.
