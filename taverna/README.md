# Taverna (fase 0)

A sede da Guilda como mapa compartilhado: cada membro vira um avatar e anda pela sede junto com quem
estiver online, no estilo do Gather. Esta fase é a prova técnica. Por enquanto não tem chat, áudio,
vídeo nem proximidade, e a página fica fora do menu: `/membros/taverna` (ou `/taverna` no domínio da
Guilda).

## Como as peças conversam

1. A página da Guilda (`src/pages/membros/taverna.astro`) só abre para membros logados.
2. O navegador pede um ingresso em `/api/taverna/ticket`. O site assina, com `TAVERNA_SECRET`, quem é o
   membro (nome do personagem, espécie, classe, emblema, nível). O ingresso vale por 60 segundos e só
   pode ser usado uma vez.
3. O navegador entra na sala `taverna` deste servidor (Colyseus) levando o ingresso. O servidor confere a
   assinatura e coloca o avatar num ponto livre do portão.
4. Cada passo é um pedido (`step`, com direção e número). O servidor aplica as mesmas regras do
   navegador (`shared/movement.ts`): paredes, portas e um ritmo máximo de um ladrilho a cada 160 ms.
   O navegador anda na hora e corrige a posição se o servidor recusar um passo.
5. Quem abre a Taverna numa segunda janela tira a primeira, para o avatar não aparecer duplicado.

O mapa provisório (`shared/map.ts`) é uma grade de 48×32 ladrilhos de 32 px desenhada por cima da arte da
sede (`public/wiki/landmarks/guilda-v2.png`): `#` é bloqueado, as letras dizem a área. As portas ligam a
entrada ao pátio fechado e o gramado ao cinema. O teste `tests/rules.test.ts` garante que todo ladrilho
livre é alcançável a partir do portão.

## Rodar no computador

O servidor usa Node 22.18 ou mais novo (roda o TypeScript direto, sem build).

```bash
npm run taverna:install
```

### Demonstração com dois membros

O jeito mais rápido de ver a Taverna funcionando, sem mexer nos seus dados nem no `.env`:

```bash
npm run taverna:demo
```

O comando compila o site e sobe um PocketBase temporário com dois membros de teste (Galdrim e Lusa), o
site e a Taverna. No fim ele mostra dois links: abra cada um numa janela própria, lado a lado (numa aba
escondida o navegador pausa o jogo). `Ctrl+C` desliga tudo e apaga o banco temporário.

### Com a sua conta

Coloque no `.env` da raiz um `TAVERNA_SECRET` com pelo menos 32 caracteres (veja `.env.example`). Depois,
com o PocketBase e o site rodando como de costume:

```bash
npm run taverna:dev
```

Abra `http://localhost:4321/membros/taverna` logado. Para ver dois membros andando juntos, use uma janela
anônima ou outro navegador com outro membro.

Testes do servidor (regras do mapa, ingresso e dois clientes reais na sala):

```bash
npm run taverna:test
```

## Produção (Dokploy)

- Defina `TAVERNA_SECRET` (o mesmo valor para o site e para a Taverna) e `COMPOSE_PROFILES=taverna`.
- Aponte um domínio, por exemplo `taverna.dragaocareca.com`, para o serviço `taverna`, porta 2567. O
  Traefik já passa WebSocket.
- Defina `TAVERNA_URL` com esse endereço (`https://taverna.dragaocareca.com`).

Sem `TAVERNA_SECRET` ou `TAVERNA_URL`, a página mostra que a Taverna ainda não foi aberta, e o resto do
site não muda.

## Limites desta fase

- Uma sala só, com até 60 pessoas, guardada na memória: reiniciar o servidor tira todo mundo (o navegador
  mostra o aviso e um botão para voltar).
- Todo mundo usa o mesmo boneco provisório. Os de verdade saem de 16 imagens por personagem, como explica
  `arte/README.md`; por enquanto `?boneco=<nome>` no endereço troca o boneco só para quem abriu o link.
- Uma janela por membro.
