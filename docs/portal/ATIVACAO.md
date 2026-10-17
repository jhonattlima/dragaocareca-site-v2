# Ativação com PocketBase

O projeto usa uma única instância do PocketBase para Top 5, perfis, apoios, feitos, filmes, avaliações e imagens. A aplicação continua em Astro com servidor Node.

## Instância local

```bash
npm ci
cp .env.example .env
npm run pb:start
npm run dev -- --background
```

As migrações em `pocketbase/pb_migrations/` são aplicadas na inicialização. O backend local escuta somente em `127.0.0.1:8090`; o site fica em `http://localhost:4321`.

Abra o [painel do PocketBase](http://127.0.0.1:8090/_/). No primeiro uso, crie seu superusuário. Se o painel pedir um link de instalação, abra a URL `/_/#/pbinstall/...` no arquivo local `pocketbase/pocketbase.log`. Esse link contém um token de configuração; não o publique. O comando `pb:logs` oculta esse token.

O superusuário gerencia a infraestrutura. Os administradores do site são registros separados na coleção de autenticação `dc_profiles`.

## Google

1. No Google Cloud Console, configure a tela de consentimento e um cliente OAuth do tipo **Web application**, com os escopos básicos `openid`, `email` e `profile`. Se o aplicativo estiver em teste, inclua as contas que entrarão no site.
2. Em **Authorized redirect URIs**, cadastre `http://guilda.localhost:4321/auth/callback` (e `http://localhost:4321/auth/callback`, usado pelos testes). Para produção, cadastre `https://guilda.dragaocareca.com/auth/callback`: o login acontece no endereço da Guilda.
3. No PocketBase, abra `dc_profiles` > **Options** > **OAuth2**, habilite Google e preencha Client ID e Client Secret. O secret fica no banco do PocketBase; a aplicação não precisa de uma chave administrativa.
4. Mantenha a autenticação por senha de `dc_profiles` desabilitada. O site usa Google. A autenticação do superusuário do painel é independente.

O código usa a troca manual de código OAuth pelo servidor Astro. Por isso a URI autorizada no Google é `/auth/callback` do **site**. Cookies temporários com estado e PKCE protegem esse retorno; a sessão é gravada em cookie HttpOnly.

No `.env` do desenvolvimento:

```dotenv
POCKETBASE_URL=http://127.0.0.1:8090
PORTAL_ENABLED=true
```

No Compose, `POCKETBASE_URL` já aponta para `http://pocketbase:8090`. O navegador recebe URLs de imagens em `/api/media/…`, no domínio do site.

## Subdomínio da Guilda

O Salão da Guilda (área dos membros) é o mesmo projeto do site, respondendo em outro endereço. No código as páginas ficam em `src/pages/membros`; o middleware faz `guilda.dragaocareca.com/ficha` mostrar `/membros/ficha` e manda para lá quem abrir `dragaocareca.com/membros/...` ou `/login`.

1. **DNS:** crie um registro `guilda` (A ou CNAME) apontando para o mesmo servidor do site.
2. **Dokploy:** no serviço `web`, adicione o domínio `guilda.dragaocareca.com` (porta 4321, HTTPS), ao lado do domínio do site.
3. **Variável:** defina `GUILD_URL=https://guilda.dragaocareca.com` no ambiente do serviço e reimplante.
4. **Google:** cadastre `https://guilda.dragaocareca.com/auth/callback` nas URIs de retorno (seção acima).

Enquanto `GUILD_URL` não estiver definida, tudo continua funcionando em `dragaocareca.com/membros`. A sessão fica só no endereço da Guilda: o site principal não sabe quem está logado e o botão **Entrar** sempre leva ao Salão, que abre direto para quem já tem sessão.

## Primeiro administrador

Entre pelo Google em `/login` (no endereço da Guilda). Seu registro será criado como `pending`. No painel do PocketBase, abra esse registro em `dc_profiles`, altere `role` para `admin` e confirme `status=active`. Depois entre novamente no site para acessar `/admin` e `/admin/portal`.

Também é possível pré-cadastrar o responsável no painel: use o e-mail Google real, um `display_name`, um `slug` único com letras minúsculas/números/hífens, `role=admin` e `status=active`. O formulário de criação da coleção exige uma senha; use um valor aleatório, pois o login por senha fica desabilitado. O primeiro login Google com esse e-mail confirmado associa a conta ao pré-cadastro.

Os próximos membros podem ser cadastrados e aprovados pelo próprio `/admin/portal`. Novas contas Google não podem escolher o próprio papel. Um administrador não altera o próprio papel ou bloqueia a própria conta pelos formulários/API comuns.

## Importar listas antigas

O banco começa vazio. Para migrar o JSON anterior, forneça as credenciais do superusuário somente durante a execução do importador. Exemplo no Bash, sem colocar a senha no histórico:

```bash
read -r -p 'E-mail do superusuário: ' POCKETBASE_ADMIN_EMAIL
read -r -s -p 'Senha do superusuário: ' POCKETBASE_ADMIN_PASSWORD
export POCKETBASE_ADMIN_EMAIL POCKETBASE_ADMIN_PASSWORD
npm run pb:import
unset POCKETBASE_ADMIN_EMAIL POCKETBASE_ADMIN_PASSWORD
```

É possível fornecer outro arquivo: `npm run pb:import -- /caminho/entries.json`. O caminho padrão é `data/entries.json`, ou a pasta de `LEGACY_DATA_DIR`/`DATA_DIR`. A importação mantém o identificador antigo em `legacy_id`, a data em `legacy_created_at` e transforma fotos base64 em arquivos do PocketBase. O JSON original permanece intacto. Execute novamente se houver interrupção: registros já importados são ignorados.

No Docker, com as duas variáveis exportadas acima, use `docker compose exec -e POCKETBASE_ADMIN_EMAIL -e POCKETBASE_ADMIN_PASSWORD web npm run pb:import`. O volume antigo fica em `/app/legacy-data`. Credenciais de superusuário não são necessárias para executar o site.

## Validar com contas reais

- Confirme os painéis com o administrador e a associação de um membro pré-cadastrado.
- Entre com uma conta nova e confirme que aguarda aprovação.
- Publique um Top 5 com cinco jogos e um retrato; confirme lista pública e edição administrativa.
- Cadastre períodos de apoio e confira o tempo agregado e as medalhas.
- Abra uma sessão de filme e avalie com um Guilder; Teleouvinte apenas acompanha. Sessão encerrada ou prazo expirado impedem editar notas.
- Bloqueie uma conta de teste e confira que seu perfil deixa de ser público e suas edições são recusadas.

Os testes automáticos validam a troca OAuth com um provedor simulado; a configuração do cliente Google real e do domínio precisa dessa conferência.

Referências: [autenticação PocketBase](https://pocketbase.io/docs/authentication/), [OAuth Google para aplicações web](https://developers.google.com/identity/protocols/oauth2/web-server).
