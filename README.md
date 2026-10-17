# A Guilda dos Cinco

Site em Astro e React para registrar o **Top 5 jogos de todos os tempos** e organizar a comunidade do Dragão Careca. Além das listas, tem perfis, medalhas por tempo de apoio, feitos e o Filmão Careca, com catálogo, sessões e avaliações.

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
npm run pb:install
npm run verify:portal
```

Esse comando verifica tipos, compila o site e testa regras de apoio, permissões, autenticação Google com um provedor simulado, imagens, importação e persistência usando PocketBase e Astro reais em instâncias temporárias. Os dados de desenvolvimento não são usados pelos testes.

## Docker e Dokploy

```bash
docker compose up --build -d
```

O Compose executa `web` na porta 4321 e `pocketbase` na porta 8090. O site usa a URL interna `http://pocketbase:8090`; imagens públicas são servidas pelo próprio site, sem precisar expor a API do backend. O painel do PocketBase é publicado apenas em `127.0.0.1`.

No Dokploy, use **Docker Compose**, aponte o domínio HTTPS para `web:4321` e mantenha o volume nomeado `pocketbase_data`, que guarda banco e imagens em `/pb/pb_data`. O volume antigo `taverna_data` fica montado somente para leitura em `/app/legacy-data`, permitindo a importação. Os dados locais em `pocketbase/pb_data` não são copiados para os containers: cada ambiente tem sua própria instância.

Para acessar o painel na VPS, use um túnel SSH: `ssh -L 8090:127.0.0.1:8090 USUARIO@VPS`. Depois abra o painel local. Configure no Google a URL HTTPS de retorno do domínio, conforme o guia.

Backups e atualizações: [manutenção](docs/portal/MANUTENCAO.md). Artes: [guia de artes provisórias](docs/portal/ARTES.md).
