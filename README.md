# Dragão Careca — Site v2

Plataforma web da comunidade Dragão Careca, desenvolvida como uma aplicação independente para reunir conteúdo público, participação dos membros e experiências interativas.

O projeto combina o **Top 5 jogos de todos os tempos**, perfis da Guilda, medalhas por tempo de apoio, feitos, rankings, missões, notificações, o Filmão Careca e uma Taverna multiplayer. O repositório possui ciclo de desenvolvimento, infraestrutura e histórico próprios.

## Principais recursos

- Listas Top 5 públicas, compartilháveis e vinculadas aos perfis dos membros.
- Portal autenticado com aprovação de contas e controle de acesso por função.
- Gestão de membros, períodos de apoio, medalhas, feitos e rankings.
- Filmão da Guilda com catálogo, sessões, elenco, streaming e avaliações.
- Taverna multiplayer com mapa compartilhado, chat, chamadas e atividades.
- Busca de jogos com catálogo local e integrações externas opcionais.
- Migrações, testes de permissões e importação segura de dados legados.
- Deploy reproduzível com Docker Compose e suporte a Dokploy.

## Stack

- Astro, React e TypeScript.
- PocketBase para persistência, autenticação, arquivos e regras de acesso.
- Phaser e Colyseus para as experiências multiplayer.
- Docker Compose para execução e deploy.
- Node.js 22.12 ou superior.

O backend é **PocketBase**: banco SQLite, contas e armazenamento das imagens. Todas as listas e os dados do portal usam a mesma instância. O login do site usa Google através do PocketBase; os painéis `/admin` e `/admin/portal` exigem um membro administrador ativo.

## Rodar localmente

Requer Node 22.12+ e `unzip`. O instalador baixa o PocketBase oficial na versão fixa 0.40.4 e verifica o checksum.

```bash
npm ci
cp .env.example .env
npm run pb:start
npm run dev -- --background
```

Site: [localhost:4321](http://localhost:4321). Painel do PocketBase: [127.0.0.1:8090/_/](http://127.0.0.1:8090/_/).

As coleções são criadas automaticamente pelas migrações. Para entrar no site, configure Google e o primeiro administrador conforme o [guia de ativação](docs/portal/ATIVACAO.md). O site público pode ser acessado antes dessa configuração.

Comandos para gerenciar os processos:

```bash
npm run pb:status
npm run pb:logs
npm run pb:stop
npm run astro -- dev status
npm run astro -- dev logs
npm run astro -- dev stop
```

O banco e os arquivos locais ficam em `pocketbase/pb_data/`, fora do Git. As variáveis do servidor ficam no `.env`; basta `POCKETBASE_URL=http://127.0.0.1:8090` e `PORTAL_ENABLED=true` para ligar o portal ao backend local.

## Acesso e permissões

- Visitantes consultam listas, perfis aprovados, medalhas, feitos e filmes.
- Uma conta Google nova entra como `pending`, aguardando aprovação.
- Teleouvintes e Guilders aprovados podem publicar Top 5 e editar a própria ficha.
- Guilders e administradores avaliam filmes durante uma sessão aberta.
- Administradores cadastram membros e apoios, concedem feitos e moderam listas e avaliações.

As permissões também são aplicadas na API do PocketBase. E-mails e períodos de apoio individuais ficam privados. Avatares, retratos, imagens de feitos e cartazes aceitam JPEG, PNG e WebP de até 2 MB.

## Listas antigas

Se houver um `data/entries.json` anterior, importe com `npm run pb:import`, fornecendo as credenciais de um superusuário **apenas ao comando**, como explicado no [guia de ativação](docs/portal/ATIVACAO.md#importar-listas-antigas). A importação mantém links `/t/ID`, datas e fotos, pode ser repetida sem duplicar registros e preserva o JSON original. Não há escrita nova nesse arquivo.

## Busca de jogos

A busca reúne o catálogo local e a Steam sem chave. GameBrain, Giant Bomb, IGDB e RAWG são fontes opcionais; configure suas chaves no `.env`. As chaves são usadas apenas nas rotas do servidor `/api/games`. Também é possível informar manualmente um jogo.

## Validação e build

```bash
npm ci
npx playwright install --with-deps --only-shell chromium
npm run pb:install
npm run verify:portal
npm run verify:site-release
```

Instale o Chromium headless do Playwright uma vez antes da validação. O verificador de release também cobre os layouts móveis do jogo, login, podcast e Guilda em viewports de telefone. A etapa de validação do GitHub Actions instala o mesmo navegador automaticamente. Em Linux antigo não suportado pelo navegador empacotado, defina `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` para um Chromium compatível.

`verify:portal` verifica tipos, compila o site e testa regras de apoio, permissões, autenticação Google com um provedor simulado, imagens, importação e persistência usando PocketBase e Astro reais em instâncias temporárias. `verify:site-release` também roda arcade, workflow público e regressões móveis. Os dados de desenvolvimento não são usados pelos testes.

## Docker e Dokploy

```bash
docker compose up --build -d
```

O Compose executa `web` na porta 4321 e `pocketbase` na porta 8090. O site usa a URL interna `http://pocketbase:8090`; imagens públicas são servidas pelo próprio site, sem precisar expor a API do backend. O painel do PocketBase é publicado apenas em `127.0.0.1`.

No Dokploy, use **Docker Compose**, aponte o domínio HTTPS para `web:4321` e mantenha o volume nomeado `pocketbase_data`, que guarda banco e imagens em `/pb/pb_data`. O volume antigo `taverna_data` fica montado somente para leitura em `/app/legacy-data`, permitindo a importação. Os dados locais em `pocketbase/pb_data` não são copiados para os containers: cada ambiente tem sua própria instância.

Para acessar o painel na VPS, use um túnel SSH: `ssh -L 8090:127.0.0.1:8090 USUARIO@VPS`. Depois abra o painel local. Configure no Google a URL HTTPS de retorno do domínio, conforme o guia.

Backups e atualizações: [manutenção](docs/portal/MANUTENCAO.md). Artes: [guia de artes provisórias](docs/portal/ARTES.md).

## Estrutura do repositório

- `src/pages/`: páginas e endpoints Astro.
- `src/components/`: componentes React do site público e da administração.
- `src/guild/` e `src/portal/`: domínio da Guilda e serviços do portal.
- `src/taverna/` e `taverna/`: cliente e servidor da experiência multiplayer.
- `pocketbase/`: hooks, migrações e regras do backend.
- `tests/`: testes do portal, permissões e arcade.
- `docs/portal/`: ativação, operação, manutenção e materiais do portal.

## Segurança

Nunca versione `.env`, chaves de APIs, cookies, tokens de autenticação, credenciais do PocketBase ou chaves de Web Push. Use somente placeholders no `.env.example` e configure valores reais diretamente no ambiente de desenvolvimento ou na plataforma de deploy.
