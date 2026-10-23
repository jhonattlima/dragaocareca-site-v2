# Prévia da wiki do universo

A versão de teste abre em `/wiki`; as páginas ficam em `src/pages/rascunhos/universo` e são reaproveitadas pelas rotas de `src/pages/wiki`. Ela tem layout próprio, sem cabeçalho e rodapé do site principal, e ocupa a janela inteira. Duas bandeirinhas levam ao site do Dragão Careca e à Guilda. Ela não aparece no menu do site e usa `noindex` até a equipe revisar o conteúdo. No computador de desenvolvimento, abra `http://127.0.0.1:4321/wiki` após iniciar o servidor com `npm run dev -- --background`.

## Material incorporado

- `RPG do DC/Textos.docx`: introdução do mundo e premissa da missão para consertar o telhado da Guilda.
- `RPG do DC/CONTINENTES.docx`: hierarquia de lugares, com Podquest como cidade e a Guilda como local. Os nomes de continente e região e seus parágrafos de preenchimento não entram na wiki.
- As planilhas de personagens e `Sistema.docx` foram examinados como contexto, mas não são histórias de lugares. Seus dados não são publicados nesta prévia.
- Correção do Troah (22/10/2026): a Guilda fica fora de Podquest, à beira da estrada que chega à cidade, com uma floresta atrás.

O mapa-múndi mostra Verídia (o continente de Podquest), Nivária (gelada, ao sul), Dourávia, Brumária e o Arquipélago das Velas Negras num mar cercado de névoa. Tudo o que ainda não foi explorado fica sob a névoa, que se estende além da borda do mapa. Os nomes e a geografia são propostas visuais. Verídia abre em `/wiki/continente`, com Podquest como único ponto que leva a outro mapa. Os demais marcadores de floresta, montanha, lago, costa e povoado mostram detalhes de teste com aviso `Em breve`.

Podquest abre em `/wiki/podquest`. A Guilda fica fora das muralhas, à beira da estrada que sai do portão sul, com a floresta atrás; quem chega à cidade passa por ela. Os outros pontos (praça, mercado, castelo, templo, taverna, ferreiro, biblioteca, estábulos, porto, alquimista e portão) são sugestões genéricas com aviso `Em breve`, sem páginas ou histórias inventadas. A posição dos ícones, o formato do território e as fachadas não são cânone. A sede da Guilda abre como mapa próprio em `/wiki/lugares/guilda-do-dragao-careca`.

## Navegação dos mapas

Os quatro níveis (mundo, continente, cidade e sede) usam o mesmo visualizador: `src/wiki/MapViewer.astro` com `src/wiki/viewer.ts`. Em todos dá para arrastar, aproximar com pinça, roda do mouse, toque duplo, botões `+`/`−`/`Enquadrar` e teclado (setas, `+`, `−` e `0`). A trilha "você está aqui" (`src/wiki/MapTrail.astro`) mostra os níveis acima, cada um clicável; o `−` dela sobe um nível.

Links para um ponto: `?local=Nome` centraliza o mapa no marcador e abre seus detalhes; `?foco=Nome` só centraliza. O índice "Explorar lugares" e as páginas de contos usam `?local=`; a volta da sede para Podquest usa `?foco=`.

## Névoa

A névoa é desenhada pelo visualizador, entre a arte e os marcadores. Duas texturas que se repetem sem emenda (`public/wiki/nevoa/nevoa-bancos.webp` e `nevoa-veus.webp`) passam devagar em sentidos opostos e acompanham o mapa quando ele é arrastado. Cada mapa recebe uma lista de clareiras (`fog`, em % da arte) onde a névoa se abre. No mapa-múndi, cada terra conhecida abre a sua clareira; revelar um continente novo é acrescentar uma entrada em `worldContinents`, em `src/wiki/data.ts`. Quem prefere menos movimento vê a névoa parada. `public/wiki/fog-loop.gif` não é mais usado.

## Arte em camadas

As terras do mapa-múndi são imagens transparentes em `public/wiki/continents/`, posicionadas sobre o oceano em `worldContinents` e `pirateArchipelago` (posições em % do palco `WORLD`, de 4000 × 2600). Os mapas de continente usam as mesmas imagens, cada um com seu mar; o arquipélago tem proporção própria (1774 × 887), passada a `ContinentMap`.

`public/wiki/podquest-arredores-v3.webp` é a base da cidade: a arte original de Podquest com uma faixa nova ao sul, montada com pedaços da própria arte (campos, árvores e a estrada), onde a estrada desce do portão sul e passa pela Guilda antes de seguir. Cada marco recebe sua própria imagem com fundo transparente em `public/wiki/landmarks/`, montada por cima da base. As posições percentuais e a largura das imagens ficam em `podquestLandmarks`, em `src/wiki/data.ts`; assim cada arte pode ser trocada sem refazer a cidade. A ilustração da sede (`landmarks/guilda-v2.png`) ainda não mostra a floresta atrás; uma versão nova dessa arte pode substituí-la sem mudar o código.

## Acrescentar lugares

Os registros estão em `src/wiki/data.ts`: cada lugar tem `slug`, nome, categoria, ícone, posição percentual, imagem, texto, lugar pai opcional e histórias associadas. Só acrescente nomes e fatos que a equipe decidiu publicar. Novas categorias pedem um ícone correspondente em `src/wiki/PlaceIcon.astro` e uma cor/estilo de marcador em `src/wiki/wiki.css`.

A página do mapa e as páginas dos locais leem o mesmo conjunto de registros. O botão `Saiba mais` abre a página do lugar selecionado. Enquanto a wiki estiver em teste, mantenha-a fora da navegação principal.
