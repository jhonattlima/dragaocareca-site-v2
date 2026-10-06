# A Guilda dos Cinco

## Portal da Guilda

O portal da comunidade está em `/guilda`, com perfis, medalhas, feitos e Filmão Careca. A integração Google/Supabase fica desativada até a configuração do projeto. Veja [ativação](docs/portal/ATIVACAO.md), [organização e reversão](docs/portal/MANUTENCAO.md) e [artes provisórias](docs/portal/ARTES.md). Valide com `npm run verify:portal`.

Site em Astro para um grupo de amigos registrar o **Top 5 jogos de todos os tempos**. Cada aventureiro escolhe cinco jogos, deixa o nome e, se quiser, um retrato. A taverna mostra os cards, busca por jogo ou membro e monta o ranking dos que mais apareceram.

A estética segue o clima de pergaminho, madeira e banner de guilda.

## Como rodar

```bash
npm install
npm run dev
```

Abra `http://localhost:4321`.

## Busca de jogos

A seleção consulta estas fontes ao mesmo tempo:

1. Catálogo local com clássicos (incluindo Nintendo)
2. [Steam Store Search](https://store.steampowered.com/) — capa e nome, sem chave
3. [GameBrain](https://gamebrain.co/api) — nome, capa, ano e gênero, com uma chave só
4. [Giant Bomb](https://www.giantbomb.com/api/) — outra chave só, se quiser
5. IGDB e RAWG — opcionais; o cadastro dos dois anda travado

Sem chave nenhuma a taverna ainda busca no catálogo, na Steam e pelo nome digitado na mão.

### GameBrain (recomendado)

Cadastro direto, sem Twitch e sem cartão:

1. Abra [gamebrain.co/api](https://gamebrain.co/api) e crie a conta
2. Copie a chave para o `.env`:

```bash
GAMEBRAIN_API_KEY=
```

O plano gratuito dá 50 tokens por dia. A taverna usa o endpoint de sugestões (0,1 token por busca), então cabem umas 500 buscas no dia. No site aparece um link para o GameBrain, exigência do plano free.

### Giant Bomb

Se preferir outra fonte com uma chave só: [giantbomb.com/api](https://www.giantbomb.com/api/).

```bash
GIANTBOMB_API_KEY=
```

As chaves ficam só no servidor, nas rotas `/api/games`.

## Persistência

As listas ficam em `data/entries.json` (ou no caminho de `DATA_DIR`). O site começa vazio; cada Top 5 publicado permanece no volume.

## Painel interno

A URL `/admin` não aparece no site público. Lá dá para ver detalhes extras, editar e excluir listas. A “autenticação” é só uma senha compartilhada:

```bash
ADMIN_PASSWORD=
```

Mínimo de 4 caracteres. Sem essa variável o painel avisa que não está configurado. Excluir e editar só funcionam com o cookie que o login grava no servidor.

## Build

```bash
npm run build
npm run preview
```

## Deploy no Dokploy (VPS)

Use **Compose**, não Stack (Stack não faz `build` da imagem). O volume precisa ser **nomeado** ou `../files/...`: o Dokploy reclona o repositório a cada deploy e apaga bind mounts do tipo `./data`.

1. Crie um serviço **Docker Compose** apontando para este repositório e o arquivo `docker-compose.yml`.
2. Em **Environment**, cole as variáveis (a UI grava um `.env` ao lado do compose):

```bash
GAMEBRAIN_API_KEY=
GIANTBOMB_API_KEY=
ADMIN_PASSWORD=
```

3. Em **Domains**, aponte o domínio para o serviço `web` na porta `4321`.
4. Faça o deploy. As listas ficam no volume `taverna_data` (`/app/data` no container) e sobrevivem a novos deploys.

Backups automáticos (S3) no Dokploy: **Volume Backups** no volume `taverna_data`.

### Aplicação com Dockerfile

Se preferir o tipo **Application**:

- Build: Dockerfile
- Porta: `4321`
- Variáveis: `HOST=0.0.0.0`, `PORT=4321`, `DATA_DIR=/app/data`, `GAMEBRAIN_API_KEY`, `ADMIN_PASSWORD`
- Advanced → Mounts → **Volume Mount**: nome `taverna_data`, caminho `/app/data`

Sem esse volume, cada redeploy zera as listas da guilda.

### Docker local

```bash
cp .env.example .env
docker compose up --build
```

Abra `http://localhost:4321`.
