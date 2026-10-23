# Taverna (fase 0)

A sede da Guilda como mapa compartilhado: cada membro vira um avatar e anda pela sede junto com quem
estiver online, no estilo do Gather, conversando por texto, voz e vídeo. Esta fase é a prova técnica, e
a página fica fora do menu: `/membros/taverna` (ou `/taverna` no domínio da Guilda).

## Como as peças conversam

1. A página da Guilda (`src/pages/membros/taverna.astro`) só abre para membros logados.
2. O navegador pede um ingresso em `/api/taverna/ticket`. O site assina, com `TAVERNA_SECRET`, quem é o
   membro (nome do personagem, espécie, classe, emblema, nível). O ingresso vale por 60 segundos e só
   pode ser usado uma vez.
3. O navegador entra na sala `taverna` deste servidor (Colyseus) levando o ingresso. O servidor confere a
   assinatura e coloca o avatar num ponto livre do portão, no mapa de chegada.
4. Cada passo é um pedido (`step`, com direção e número). O servidor aplica as mesmas regras do
   navegador (`shared/movement.ts`): paredes, portas e um ritmo máximo de um ladrilho a cada 160 ms
   andando, ou 100 ms correndo (Shift, ou o botão Correr no celular). O navegador anda na hora e corrige
   a posição se o servidor recusar um passo.
5. Quem abre a Taverna numa segunda janela tira a primeira, para o avatar não aparecer duplicado. A janela
   nova, ou a página recarregada, continua de onde o avatar estava.

## Mapas

A sede tem 20 mapas: a chegada, do lado de fora, e 19 ambientes internos (hall, galeria, taverna,
biblioteca, quartos e os outros). Cada um é uma pintura de 1536 × 1024 px em
`public/taverna/mapas/<id>.webp` e uma grade de 48 × 32 ladrilhos de 32 px em `shared/maps/<id>.ts`: `#` é
bloqueado e qualquer outro caractere é chão. Na chegada as letras dizem a área (horta, cinema,
estábulos); nos ambientes internos o chão é `.` e a área é o próprio ambiente. As pinturas originais, em
PNG de uns 3 MB cada, ficam fora do repositório; o WebP sai delas com qualidade 85.

Um ladrilho só bloqueia quando o móvel ocupa a parte de baixo dele, onde ficam os pés do boneco: assim dá
para encostar no balcão, na mesa ou na parede. `v` e `^` são assentos (bancos, cadeiras, poltronas): andam
como chão e, parado num deles, o boneco senta, de frente para quem olha (`v`) ou de costas (`^`). Dentro
da sede os bonecos aparecem no tamanho da folha (64 × 96 px), na escala dos móveis; a chegada, pintada
de mais longe, diz `scale: 0.6` no módulo.

As portas (`portals`) ficam na grade de cada mapa: pisar num dos ladrilhos de `from` leva a `to`, que diz o
mapa, o ladrilho e para onde o avatar fica virado. Quem sai por uma porta à esquerda entra pela porta da
direita do outro mapa, dois ladrilhos para dentro, ainda andando para a esquerda; dando meia-volta, sai
por onde entrou. O navegador escurece a tela, troca a pintura e clareia
de novo, e só mostra quem está no mesmo mapa. Enquanto o jogador está num mapa, as pinturas dos ambientes
vizinhos já vão carregando. Para acrescentar um ambiente, crie a pintura e o módulo da grade, registre o
módulo em `shared/map.ts` e ponha uma porta de ida e uma de volta.

O teste `tests/rules.test.ts` confere que toda porta leva a chão livre de um mapa com porta de volta, que
entrada e saída combinam desse jeito e que, a partir do portão, dá para chegar a todo ladrilho livre (e a
todo assento) de todos os mapas.

## O que dá para fazer na sede

- **Andar e correr:** setas ou WASD, ou clique no mapa; Shift (ou o botão Correr) corre.
- **Conversar:** Enter abre a conversa. A fala vai para a sede inteira, aparece num balão em cima de
  quem falou para quem está no mesmo ambiente e entra no histórico ao lado, que guarda as últimas 40
  linhas para quem chega. `/rolar 2d6+3` (ou `/r`, ou só `/rolar` para um d20) rola dados: quem sorteia
  é o servidor. O servidor limpa o texto, corta em 200 caracteres e segura quem manda muitas linhas
  seguidas (5 de uma vez, depois uma a cada 1,2 s). As mensagens ficam só na memória do servidor.
- **Gestos:** as teclas 1 a 8 ou o botão Gestos: acenar, brindar, rir, aplaudir, amei, dançar, pensar e
  susto (`shared/gestures.ts`). Quem está no mesmo ambiente vê o emoji subir sobre a cabeça; parado, o
  boneco acena com a pose da folha, gira dançando ou dá um pulinho.
- **Usar as coisas da sede:** um ✦ piscando marca o que dá para usar. Ao lado dele, o nome acende e
  Espaço (ou E, ou o botão que aparece) usa:
  - **Livro de recados**, no balcão do hall: abre os recados da Guilda. Quem está ao lado deixa um
    (até 280 caracteres) e só o autor tira o seu. O livro guarda os 40 mais novos.
  - **Mesa de dados**, na sala de jogos: rola um d20, ou o dado escolhido no botão (d4 a d100).
  - **Alvo de dardos**, na sala de jogos: o dardo voa até o alvo e o servidor diz quantos pontos fez.
  - **Tela do cinema:** cole um link do YouTube e o filme passa na tela pintada para todo mundo que
    estiver no cinema, no mesmo ponto, com as luzes da sala baixando. Ao lado da tela dá para pausar,
    voltar ou avançar 15 s e desligar; quem chega depois entra no ponto em que o filme está. O botão
    Tela grande amplia o filme só na sua tela. O som e o volume são os do player do YouTube.

  As coisas ficam em `things`, no módulo de cada mapa (`shared/map.ts` explica). Com `TAVERNA_DATA`
  apontando para uma pasta, os recados sobrevivem a um reinício do servidor (`murais.json`); sem ela,
  ficam só na memória.
- **Voz e vídeo por proximidade:** os botões Microfone e Câmera começam desligados. Chegando a até 4
  ladrilhos de alguém no mesmo ambiente, a conversa liga sozinha: a pessoa aparece num quadro à direita
  (o vídeo, ou a inicial quando só o microfone está ligado), o volume cai com a distância e a chamada
  acaba passando de 6 ladrilhos. O nome de quem está com microfone ou câmera ligada ganha 🎙 ou 📷. A
  conversa vai direto de navegador para navegador (WebRTC); o servidor da Taverna só passa os sinais
  entre quem está no mesmo mapa (`shared/calls.ts`). Para achar o caminho entre os navegadores o site
  indica um servidor STUN público; em redes mais fechadas é preciso um TURN, configurado em
  `TAVERNA_ICE` (uma lista JSON de servidores ICE, no site). Cada um conversa com cada um, o que vai
  bem para rodinhas de até umas 5 ou 6 pessoas.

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

O comando compila o site e sobe um PocketBase temporário com dois membros de teste (Galdrim e Molina), o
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
- Os recados ficam no volume `taverna_sede` (`TAVERNA_DATA=/data`, já no `docker-compose.yml`). O
  volume `taverna_data`, mais antigo, é de outra coisa e continua intocado.
- Para um teste fechado, defina `TAVERNA_ALLOW` com os códigos dos membros convidados, separados por
  vírgula. O código é o fim do endereço do membro em Admin → Membros, e quem fica de fora vê o próprio
  código na página. Vazia, a Taverna abre para toda a Guilda.

Sem `TAVERNA_SECRET` ou `TAVERNA_URL`, a página mostra que a Taverna ainda não foi aberta, e o resto do
site não muda.

## Limites desta fase

- Uma sala só para os 20 mapas, com até 60 pessoas, guardada na memória: reiniciar o servidor tira todo
  mundo (o navegador mostra o aviso e um botão para voltar).
- As grades foram marcadas por cima das pinturas e ainda podem deixar passar por um móvel ou bloquear um
  canto que parece livre; é só trocar o caractere na grade do mapa.
- Só Galdrim e Molina têm boneco próprio; o resto da Guilda anda com o provisório. Cada boneco sai de 16
  imagens, como explica `arte/README.md`, e vale para o personagem cujo nome está em
  `shared/sprites.ts` (sem diferença de maiúsculas nem acentos). `?boneco=<nome>` no endereço experimenta
  outro boneco no seu próprio avatar, só na sua janela.
- Uma janela por membro.
