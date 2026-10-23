# Bonecos da Taverna: guia das imagens

Cada boneco da Taverna nasce de **16 imagens**, uma pose por imagem, todas do mesmo personagem:

- **12 de movimento:** 4 direções (frente, costas, direita, esquerda) × 3 poses (parado e um passo com
  cada perna). O jogo alterna passo, parado, outro passo, parado enquanto o boneco anda.
- **4 extras**, para as próximas fases: acenar (2 quadros) e sentado (de frente e de costas, para os
  bancos e o cinema).

As imagens vão para uma pasta com o nome do boneco, por exemplo `taverna/arte/bron/`, com os nomes de
arquivo da tabela abaixo. Depois o comando abaixo recorta o fundo, alinha tudo pelos pés, reduz e monta a
folha de sprites que o jogo usa:

```bash
npm run taverna:sprite -- bron
```

Para experimentar no jogo, abra a Taverna com `?boneco=bron` no endereço (por exemplo
`/membros/taverna?boneco=bron`): o seu avatar troca de boneco, só na sua janela. Para o personagem Bron
andar com ele para todo mundo, acrescente `'bron'` à lista `SHEETS` em `taverna/shared/sprites.ts`. O
nome da pasta é o nome do personagem em minúsculas, sem acentos e com hífen no lugar dos espaços.

Só a folha (`public/taverna/sprites/<nome>.png` e `.json`) vai para o git. As 16 imagens originais pesam
uns 24 MB por boneco e ficam fora do repositório: guarde-as em outro lugar, porque é delas que a folha
sai de novo se um dia o formato mudar.

## Ordem de geração

1. Gere primeiro a **frente parado** (`frente-parado.png`) a partir da imagem original do personagem.
   Ela vira a âncora: confira se ficou do jeito que você quer antes de seguir.
2. Para cada uma das outras 15, anexe **a imagem original e a frente parado** e use o pedido base com a
   pose da tabela. Duas referências seguram melhor o rosto, a roupa e as cores.
3. Se alguma sair diferente demais (roupa trocada, outra cor de cabelo, outra escala), gere de novo só
   aquela.

## Pedido base

Troque `{POSE}` pela linha da tabela. Em inglês os geradores costumam acertar mais.

```text
Use the attached images as the exact character reference: same face, hair, outfit, colors,
proportions and art style. Draw this same character as one single game sprite frame.

Pose: {POSE}

Camera: top-down 3/4 RPG view, the character seen slightly from above, like a classic
top-down RPG. Full body, chibi proportions (big head, about one third of the body height).
Vertical 2:3 canvas (1024x1536). The character is centered, fills about 85% of the canvas
height and has empty margin on every side; the feet are near the bottom of the canvas.
Transparent background. If transparency is not possible, use a flat solid magenta (#FF00FF)
background. No ground shadow, no floor, no scenery, no text, no border, no extra characters.
Keep the scale, lighting, palette and outline thickness identical to the reference.
```

## As 16 poses

| # | Arquivo | `{POSE}` |
|---|---|---|
| 1 | `frente-parado.png` | standing still, facing the viewer, arms relaxed at the sides, feet together |
| 2 | `frente-passo-1.png` | walking toward the viewer, mid-stride: the leg on the left side of the image steps forward (lower in the image), the arm on the right side of the image swings forward |
| 3 | `frente-passo-2.png` | walking toward the viewer, mid-stride: the leg on the right side of the image steps forward (lower in the image), the arm on the left side of the image swings forward |
| 4 | `costas-parado.png` | standing still, seen from behind, facing away from the viewer, arms relaxed at the sides, feet together |
| 5 | `costas-passo-1.png` | walking away from the viewer, seen from behind, mid-stride: the leg on the left side of the image steps forward (higher in the image), the arm on the right side of the image swings forward |
| 6 | `costas-passo-2.png` | walking away from the viewer, seen from behind, mid-stride: the leg on the right side of the image steps forward (higher in the image), the arm on the left side of the image swings forward |
| 7 | `direita-parado.png` | standing still in side profile, facing the right edge of the image, arms relaxed, feet together |
| 8 | `direita-passo-1.png` | walking toward the right edge of the image, side profile, mid-stride: the leg nearest to the viewer steps forward, the far arm swings forward |
| 9 | `direita-passo-2.png` | walking toward the right edge of the image, side profile, mid-stride: the far leg steps forward, the arm nearest to the viewer swings forward |
| 10 | `esquerda-parado.png` | standing still in side profile, facing the left edge of the image, arms relaxed, feet together |
| 11 | `esquerda-passo-1.png` | walking toward the left edge of the image, side profile, mid-stride: the leg nearest to the viewer steps forward, the far arm swings forward |
| 12 | `esquerda-passo-2.png` | walking toward the left edge of the image, side profile, mid-stride: the far leg steps forward, the arm nearest to the viewer swings forward |
| 13 | `acenar-1.png` | standing, facing the viewer, waving hello: one hand raised beside the head, palm open, tilted outward |
| 14 | `acenar-2.png` | standing, facing the viewer, waving hello: the same raised hand, now tilted inward (second frame of the wave) |
| 15 | `sentado-frente.png` | sitting on an invisible bench, facing the viewer, hands resting on the knees; do not draw the bench |
| 16 | `sentado-costas.png` | sitting on an invisible bench, seen from behind, facing away from the viewer; do not draw the bench |

Se o personagem for simétrico (nada que fique sempre do mesmo lado, como um alaúde ou uma espada), dá
para pular as 3 imagens da esquerda: o comando espelha a direita. O contrário também vale.

## O que conferir antes de rodar o comando

- As 16 parecem a mesma pessoa: rosto, cabelo, roupa e cores.
- O tamanho do personagem é parecido em todas (o comando ajusta pequenas diferenças).
- Fundo transparente ou magenta liso, sem sombra no chão.
- Corpo inteiro, sem cortar cabeça nem pés.

A pasta `provisorio/` tem um boneco de exemplo no mesmo formato (sem as 3 da esquerda, que o comando
espelha). É o boneco que a Taverna usa enquanto não há arte de verdade.
