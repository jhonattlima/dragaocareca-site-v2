# Para o Codex: as artes do Galdrim na Neve

Você vai gerar as **45 imagens** do jogo *Galdrim na Neve* (esqui 2D em pixel art da Guilda do Dragão Careca).
O código está sendo refeito em paralelo pelo Claude, que depois recorta, alinha e monta tudo o que você entregar.
Por isso **não pós-processe nada**: entregue a imagem do jeito que o gerador produzir.

## O que há nesta pasta

| Caminho | O que é |
|---|---|
| `PROMPTS.md` | Os 45 pedidos, cada um completo, em inglês, com a lista do que anexar. |
| `manifesto.json` | A mesma lista em formato de dados: arquivo, tamanho, prioridade, referências e guia de cada item. |
| `referencias/` | O Galdrim como ele é (folha da Taverna, lado, frente, retrato com o orbe, poses de magia), o exemplo de efeitos de gelo, os mapas de Nivária, o Tiamat (para a piada do boneco de neve), uma captura do jogo atual e a paleta. |
| `guias/` | Para cada folha, a grade esperada (células, ordem, linha de base). Os guias **não** são arte: linhas, números e textos não podem aparecer no resultado. |
| `entregas/` | Onde você salva cada imagem pronta. |

## Como trabalhar

1. Siga a ordem de prioridade do `manifesto.json`: primeiro todos os **P1**, depois **P2**, por fim **P3**.
2. Para cada item: use o bloco de texto do `PROMPTS.md` **inteiro**, anexe as referências e o guia listados e gere
   no tamanho pedido (1536×1024, 1024×1024 ou 1024×1536).
3. Salve em `entregas/<arquivo>` com o nome **exato** do manifesto, em PNG.
4. Confira antes de seguir; gere de novo se:
   - o Galdrim saiu diferente das referências (outra roupa, outra cor de cabelo, sem barba, sem orelhas de elfo);
   - aparecem textos, números, linhas de grade, molduras ou marca-d'água;
   - a quantidade de células ou a ordem não bate com o guia;
   - o fundo não é magenta liso `#FF00FF` (nos itens que pedem magenta);
   - os desenhos se encostam ou passam da célula;
   - numa camada de fundo, a parte de baixo ficou magenta ou o céu não ficou magenta.
5. Anote em `entregas/LOG.md` uma linha por item: o arquivo, quantas tentativas e qualquer ressalva
   (por exemplo, "A1: a pose 8 saiu sem os esquis; aceitável?").

## Regras

- Não mude nenhum outro arquivo do repositório; trabalhe só em `entregas/`.
- Não redimensione, não recorte, não remova o fundo e não junte imagens.
- Se o gerador aceitar fundo transparente, **mesmo assim use o magenta** pedido: o recorte do Claude conta com ele.
- Nas camadas de fundo (grupo D), o bloco base + o complemento da camada + o tema da região formam um pedido só.
  São 24 imagens: 8 regiões × 3 camadas (longe, meio, perto).
