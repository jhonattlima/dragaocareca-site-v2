# Ativação do Portal da Guilda

O código está preparado para Google + Supabase, mantendo a aplicação Astro com servidor Node e a hospedagem Dokploy existente. Não mude para GitHub Pages: a Taverna e o portal usam rotas de servidor.

## Antes de ativar

1. Crie um projeto Supabase da comunidade. Guarde a senha do banco fora do GitHub.
2. Execute `supabase/migrations/202610050001_portal_guilda.sql` no SQL Editor do projeto novo. Não execute repetidamente: esta é uma migração única. Tabelas existentes da Taverna não são alteradas.
3. No Google Cloud Console, crie ou selecione um projeto; configure Google Auth Platform (tela de consentimento) e um cliente OAuth do tipo **Web application**. Configure o nome e contato do Dragão Careca; solicite apenas os escopos básicos de identidade (openid, email, profile). Se o app estiver em teste, adicione os e-mails dos testadores.
4. Copie a **Callback URL** exibida no provedor Google do Supabase e use esse endereço exato em **Authorized redirect URIs** do cliente Google. Normalmente ele é `https://SEU-PROJETO.supabase.co/auth/v1/callback`. Não confunda essa URL com `/auth/callback` do portal.
5. Ative Google em Supabase > Authentication > Sign In / Providers, preenchendo Client ID e Client Secret. O secret fica exclusivamente no Supabase; nunca no repositório, no JavaScript ou neste documento. Configure somente Google para o portal; não use acesso anônimo.
6. Em Supabase > Authentication > URL Configuration, defina **Site URL** como a origem final HTTPS e adicione a URL exata de retorno do portal: `https://dragaocareca.com.br/auth/callback`. Se o site usar `www`, configure também a origem efetivamente usada. Para teste local, adicione `http://localhost:4321/auth/callback`. Evite curingas no ambiente público.
7. Configure as variáveis do servidor/Dokploy:

```dotenv
PORTAL_ENABLED=false
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_PUBLISHABLE_KEY=CHAVE_PUBLICAVEL_DO_PROJETO
```

Use a **publishable key** (ou legacy anon key), nunca `service_role`, `sb_secret_*` nem credenciais administrativas. O servidor também segue RLS; não há bypass de permissões.

## Primeiro administrador

Antes de ativar, execute no SQL Editor, substituindo os campos pelos dados reais do responsável:

```sql
insert into public.dc_profiles (email, display_name, slug, role)
values ('EMAIL_GOOGLE_DO_RESPONSAVEL', 'NOME_PUBLICO', 'administrador', 'admin');
```

O e-mail deve ser o endereço Google real, em letras minúsculas. O pré-cadastro será associado automaticamente ao primeiro login Google confirmado. Não crie uma senha administrativa global nova. Use contas pessoais identificáveis para cada administrador.

Caso a conta já tenha entrado antes, ela terá um perfil `pending`; nesse caso promova o registro existente no SQL Editor:

```sql
update public.dc_profiles set role='admin', status='active'
where lower(email)=lower('EMAIL_GOOGLE_DO_RESPONSAVEL');
```

Depois de configurar o banco, o Google e o administrador, altere `PORTAL_ENABLED=true` e faça o deploy da branch revisada. Com essa flag ativa, o painel Top 5 existente em `/admin` também passa a exigir Google + perfil admin ativo. A senha compartilhada antiga deixa de funcionar, mesmo que ainda exista uma variável `ADMIN_PASSWORD`.

## Validação final com contas reais

- Faça login com o administrador pré-cadastrado; confirme `/admin/portal` e `/admin`.
- Pré-cadastre um Guilder e um Teleouvinte, com e-mails diferentes; faça o primeiro login de cada conta e confirme a associação.
- Entre com outra conta não pré-cadastrada: ela deve ficar em `pending`, sem permissão de administração ou avaliação.
- Cadastre períodos de apoio interrompidos. O apoio soma períodos completos, não o tempo desde a criação da conta.
- Cadastre um filme, abra a sessão com prazo futuro, avalie com o Guilder (0 e 4,5 são válidos), edite a nota e confirme que existe uma avaliação por filme/membro.
- Confirme que Teleouvinte acompanha as notas e comentários, mas não avalia. Feche a sessão e verifique que o Guilder não edita sua nota.
- Bloqueie uma conta de teste: nenhuma edição deve continuar permitida; o perfil deixa de ser público. Remova depois os registros de teste pelo painel.
- Confirme que a página pública não mostra e-mail, auth_user_id, observações privadas ou datas dos períodos de apoio.
- Teste logout, login novamente e renovação de sessão, usando HTTPS. Configure o proxy para repassar a origem correta do site.

Os testes locais executam a migração e RLS em PostgreSQL embarcado (PGlite), mas não substituem essa validação do OAuth e da infraestrutura real.

Referências: [Google no Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google), [clientes SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
