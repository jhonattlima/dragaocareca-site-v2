# Galdrim na Neve: análise e plano

*12 de novembro de 2026. Base: a versão publicada como artefato em 23/10, agora em `src/arcade/galdrim-na-neve.html`.*

## 1. Como ele está hoje (sem dó)

O loop básico funciona: descer, saltar, segurar para o mortal, pegar cristal, passar marco. O ciclo do dia (tarde,
pôr do sol, noite com aurora, amanhecer) é bonito e fica. Mas é um protótipo de uma tarde: **um jogo de esqui
genérico com o Galdrim colado por cima**. Em dois minutos o jogador viu tudo.

| Área | Nota | Por quê |
|---|---|---|
| Física | 4 | Velocidade presa entre 260 e 860: nunca para, nunca dispara, subida não custa nada. |
| Jogabilidade | 4 | Uma decisão (pular ou não) e um truque (mortal para trás). O jogo completa o mortal por você. |
| Profundidade | 2 | Sem combo, sem missões, sem objetivo além do recorde. Cristal só vale ponto. |
| Personagem | 3 | O Galdrim esquia com a pose de *andar* da Taverna; esquis e cajado são riscos de código por baixo. A magia de gelo, que é ele, não existe. |
| Cenário | 3 | As 7 regiões do atlas são só um nome numa placa. Montanha é onda triangular; árvore são 3 triângulos. |
| Visual | 4 | Sprite em pixel art sobre mundo vetorial liso: dois jogos diferentes na mesma tela. Neve é um degradê com uma linha. |
| Celular | 2 | Em pé, o palco 16:9 ocupa 343×193 px (menos de ¼ da tela). Sem tela cheia, sem paisagem. |
| Som | 3 | Bipes sintetizados corretos; sem música; nada muda por região. |
| Tecnologia | 5 | Canvas 2D em um arquivo de 258 KB (¾ é a folha em base64). Degradês recriados a cada quadro; aurora com ~700 desenhos por quadro. |
| Plataforma | 1 | Recorde só no aparelho. Aleatório puro: impossível a mesma descida para todos. |

### Física, em detalhe

- **Velocidade com trava.** `v` fica entre `MIN_V = 260` e `MAX_V = 860`. A ladeira mal importa
  (`0,55 · g · sen θ − 30 − arrasto`). Não existe gestão de impulso, que é o coração de um jogo de esqui.
- **Pouso sem impacto.** Só a componente da velocidade ao longo da neve sobrevive; cair de 10 m em neve plana custa
  o mesmo que pousar macio numa descida. Pouso perfeito dá só +5%. Não existe "bombear" ganhando velocidade ao pousar
  na descida.
- **Mortal automático.** O giro tem velocidade fixa (7,2 rad/s), sem aceleração. Ao soltar, ele se ajeita sozinho
  para a volta inteira mais próxima, e no ar o Galdrim se alinha ao chão sozinho (3,2 rad/s). Quase não há como
  errar: o jogo faz metade do trabalho.
- **Pulo único.** Altura fixa; nada de pulo curto ou longo.
- **Colisão de caixa.** Obstáculo só se pula; nada se quebra, nada vale "por pouco".
- **Câmera cega.** Fica presa a 24% da largura, sem zoom. Em salto grande o Galdrim encosta no topo e o chão some:
  você pousa sem ver onde.
- **Tremidinha.** A física roda a 120 Hz e o desenho não interpola: em telas de 60, 90 ou 144 Hz o movimento treme.

### Jogabilidade e mundo

- Quatro tipos de trecho (rampa, penhasco, ondulação, ladeira com obstáculo) se repetem até o fim.
- A dificuldade só aumenta o número de obstáculos; nada de eventos, perigo novo ou terreno novo.
- Ele é o **Elfo Mago de Gelo** da Guilda, e o gelo não faz nada no jogo.
- Lago de Vidro, Vila da Tundra, Baía Turquesa: lugares lindos no atlas, iguais no jogo.

### No celular

- O jogo vive dentro da página: título, palco, três quadros de instruções. No celular em pé, o palco é uma faixa.
- Não pede paisagem nem tela cheia; o HUD fica minúsculo.
- O toque só funciona durante a descida.

## 2. Como ele fica espetacular

**Galdrim na Neve: a Descida de Nivária.** Um jogo de esqui de um dedo só, com física de impulso de verdade, onde
o mago de gelo da Guilda desenha pontes de gelo no ar, encadeia manobras e atravessa os oito lugares do atlas de
Nivária, do dia à aurora.

### Pilares

1. **Impulso é tudo.** Velocidade se ganha e se perde de verdade; o pouso bem feito é o acelerador.
2. **O gelo é do Galdrim.** A magia é a segunda mecânica, não um enfeite.
3. **Nivária viva.** Cada região do atlas tem terreno, perigos, trilhos, cores e som próprios.
4. **Cada salto é um espetáculo.** Poses de verdade, poeira, câmera que respira, brilho, câmera lenta.
5. **Feito para o celular da Guilda.** Tela cheia em paisagem, toque com dois polegares, 60 quadros por segundo.
6. **Motivo para voltar.** Combos, missões, Descida do Dia igual para todos e ranking na Guilda.

### 2.1 Física nova

- **Impulso.** Aceleração = gravidade na ladeira − atrito da superfície − arrasto do ar. Sem trava mínima: subida
  longa freia de verdade. Abaixo de um piso o Galdrim empurra com o cajado (pose própria) até voltar a deslizar.
- **Superfícies.** Neve fofa (atrito médio), gelo do Lago (quase sem atrito, faíscas), pedra e telhado (médio, som
  próprio), água (cair nela é queda: precisa saltar ou fazer ponte).
- **Pouso com impacto.** A velocidade se divide em "ao longo da neve" (mantida) e "contra a neve" (impacto):
  - perfeito (esquis alinhados): impulso extra, e ainda mais se pousar numa descida (*pump*);
  - pesado (muito impacto): agacha, a câmera treme, perde um pouco;
  - torto: **desequilíbrio** (perde 40% da velocidade e o combo, mas segue);
  - muito torto (acima de ~65°) ou de cabeça: queda.
- **Giro com inércia.** Segurar acelera o giro até o máximo; soltar desacelera aos poucos. O mortal não se completa
  sozinho: é preciso soltar na hora certa. Uma ajuda pequena só nos últimos graus antes do pouso.
- **No ar, sem piloto automático.** Só uma tendência leve de alinhar com o chão.
- **Trilhos (grind).** Troncos caídos, muros das Ruínas, varais de bandeirinhas da Vila, bandeirolas da Cordilheira
  e as pontes de gelo do Galdrim. Cair por cima prende no trilho; vale ponto por segundo e mantém o combo.
- **Vento** nas alturas da Cordilheira, empurrando no ar.
- **Câmera que respira.** Antecipação pela velocidade, zoom que abre em alta velocidade e em saltos altos para mostrar
  sempre o pouso, tremor proporcional ao impacto, um *punch-in* no mortal triplo.
- **Passo fixo com interpolação.** Simulação a 120 Hz e desenho interpolado: liso em 60, 90, 120 e 144 Hz.
- **Semente.** Gerador determinístico: a mesma semente produz a mesma descida (Descida do Dia, fantasma, reproduzir
  um erro).

### 2.2 A magia do Galdrim

Uma **barra de mana** se enche com cristais, manobras e trilhos.

- **Estilhaço** (toque com o polegar esquerdo, ou `E`/`Shift`): uma lança de gelo sai do orbe e estilhaça o próximo
  obstáculo à frente (pedra, boneco careca, tronco) ou congela o urso. Custa ⅓ da barra.
- **Ponte de Gelo** (segurar o polegar esquerdo no ar): o cajado desenha um trilho de gelo sob os esquis enquanto
  houver mana. Atravessa o buraco do Lago, a água da Baía e as fendas; vira grind.
- **Aura de Inverno** (passiva): ao encadear 4 manobras num combo, o Galdrim brilha por alguns segundos, ganha
  velocidade e estilhaça o que tocar em vez de cair.

### 2.3 Manobras e combo

- Manobras: mortal (1, 2, 3…), grind, estilhaço, pouso perfeito, rasante (passar raspando por um obstáculo no ar),
  salto longo (mais de 1,2 s no ar), ponte de gelo.
- Cada manobra entra no **combo** e aumenta o multiplicador. Ficar mais de 1 s no chão sem nova manobra fecha e soma
  o combo. Desequilíbrio ou queda perde o combo aberto.
- Nomes que dá vontade de repetir: *Mortal triplo*, *Grind lendário*, *Ponte sobre a Baía*, *Rasante*.

### 2.4 Nivária viva: as 8 regiões do atlas

| Região | A partir de | Terreno e mecânica | Perigos e objetos |
|---|---|---|---|
| Encosta de Nivária | 0 m | Ladeiras abertas e rampas suaves; dicas no momento certo (na primeira rampa: "segure para o mortal") | Pedras, boneco careca |
| Floresta Invernal | 200 m | Ondulações entre pinheiros, troncos caídos para grind | Tocos, galhos baixos, troncos |
| Lago de Vidro | 500 m | Gelo liso: velocidade alta e quase sem atrito; o céu reflete no gelo | Buracos de pesca (água), placas soltas |
| Ruínas sob a Neve | 900 m | Escadarias e plataformas de pedra; muros e arcos para grind; runas valem mana | Colunas quebradas, estátuas |
| Vila da Tundra | 1.400 m | De telhado em telhado; varais de bandeirinhas da Guilda para grind; a torcida da Guilda nos marcos | Chaminés, carroças, barris |
| Vale dos Ursos | 2.000 m | Vale fundo e cavernas; **um urso acorda e persegue** por alguns segundos | Ursos dormindo, árvores retorcidas |
| Baía Turquesa | 2.800 m | Penhascos sobre a água e placas de gelo flutuantes: saltar certo ou fazer ponte | Água, icebergs, focas |
| Cordilheira Branca | 3.800 m | Picos íngremes, vento forte e **avalanche** que persegue | Rochas, bandeirolas, o crânio do Dragão Careca no gelo |

Depois da Cordilheira, "Além do mapa de Nivária": as regiões voltam misturadas, mais rápidas, sempre sob a aurora.
Cada região começa com um **portal** temático com o nome dela e troca as camadas de fundo, as cores e a música.

### 2.5 Espetáculo

- Poses novas: deslizar, agachar veloz, impulso com cajado, preparar salto, salto, no ar, mortal encolhido, pouso,
  grind, conjurar, desequilíbrio, comemorar, olhar para trás (perseguição), três tombos e o "sentado tonto".
- Neve que responde: jato dos esquis pela velocidade, poeira proporcional ao impacto, faíscas no gelo, explosão de
  neve na queda, pedaços do boneco careca voando.
- Brilho (*glow*) nos cristais, na magia e na aurora; vinheta leve; camadas distantes com leve desfoque nos aparelhos
  fortes.
- Câmera lenta curta no rasante e no mortal triplo; congelamento de 80 ms na queda; vibração curta no celular.
- As camadas pintadas recebem o tom do horário (dia, pôr do sol, noite, amanhecer) e do clima (céu limpo, nevasca,
  vento).
- HUD grande e limpo: distância, cristais, barra de mana em cristal, combo que cresce, faixa do marco ao chegar numa
  região; resultado com o Galdrim tombado ilustrado.

### 2.6 Celular primeiro

- "Começar descida" põe o jogo em tela cheia e paisagem (no iPhone, onde não dá para travar, aparece "gire o
  celular").
- O mundo se adapta a qualquer proporção, de 4:3 a 21:9.
- Toque: metade direita salta e gira; metade esquerda faz magia. No computador: `Espaço`/`↑` e `E`/`Shift`.
- 60 fps num Android médio: WebGL, atlas de texturas, partículas reaproveitadas, nada criado por quadro, qualidade
  automática que desliga os filtros se a taxa cair.
- Pausa sozinho ao trocar de aplicativo.

### 2.7 Motivo para voltar (na plataforma)

- **Missões** de três em três ("mortal duplo no Lago de Vidro", "atravesse a Baía sem tocar na água", "estilhace 3
  bonecos careca"), que sobem o **nível de esquiador**.
- **Desbloqueios** cosméticos por nível: cor da capa, rastro da magia, esquis.
- **Descida do Dia:** a mesma semente para todos os membros, com ranking diário na Guilda e medalhas.
- Recorde salvo no perfil da Guilda, não só no aparelho.

## 3. A divisão

### 3.1 O que é arte (Codex)

45 imagens, todas em pixel art no estilo do Galdrim da Taverna. Os pedidos completos estão em
[`arte/PROMPTS.md`](arte/PROMPTS.md) e as instruções para o Codex em [`arte/CODEX.md`](arte/CODEX.md).

| Grupo | Itens | Prioridade |
|---|---|---|
| A · Galdrim | 15 poses de esqui; tombos e itens soltos; 6 retratos | P1, P1, P3 |
| B · Magia e efeitos | magia de gelo (estilhaço, ponte, rastro, aura); efeitos de neve; coletáveis | P1 |
| C · Obstáculos e objetos | comuns e floresta (P1); lago, ruínas, vila, vale dos ursos, baía, cordilheira (P2) | P1/P2 |
| D · Cenários de fundo | 8 regiões × 3 camadas (longe, meio, perto) + nuvens | P1 (encosta, floresta, lago), P2 |
| E · Terreno | 4 texturas (neve, gelo, pedra, telhado) e 4 bordas | P1 |
| F · Interface | 12 ícones (P1); portais das regiões (P2); capa paisagem e retrato (P3) | P1/P2/P3 |

### 3.2 O que é código (Claude)

**Etapa 1: motor novo, sem depender de arte** (começa agora)

- Refazer em **Phaser 4** (WebGL, já usado pela Taverna e já instalado no site), em módulos TypeScript em
  `src/arcade/galdrim/`, servido por uma página da plataforma nos bastidores (só administradores, como hoje).
- Física nova inteira (2.1), câmera, passo fixo com interpolação, semente.
- Magia (2.2), combo (2.3), missões básicas.
- As 8 regiões com gramática de terreno, superfícies, perigos, trilhos e eventos (urso, avalanche, vento).
- Arte provisória gerada por código para tudo, com o mesmo nome e tamanho que a arte final vai ter: quando a arte
  chegar, é trocar o arquivo.
- Tela cheia, paisagem, toque com dois polegares, HUD novo, telas de menu, pausa e resultado.
- Som: efeitos novos e música que muda por região e cresce com o combo (sintetizada).
- Qualidade automática e teste no celular (375×812 e paisagem).

**Etapa 2: quando a arte chegar**

- Script de recorte: tira o magenta, alinha pelos pés, reduz à escala do jogo, ajusta à paleta, acerta as emendas
  das camadas e monta os atlas.
- Troca dos provisórios, tons por horário, ajuste fino visual e de colisão.

**Etapa 3: plataforma**

- Recorde e missões no perfil da Guilda (PocketBase), Descida do Dia com ranking e medalhas.
- Depois de testado nos bastidores, liberar para os membros.
