# Prévia da wiki do universo

A versão de teste fica em `/rascunhos/universo`. Ela tem layout próprio, sem cabeçalho e rodapé do site principal, e ocupa a janela inteira. Duas bandeirinhas levam ao site do Dragão Careca e à Guilda. A névoa encobre a geografia fora dos lugares documentados. Ela não aparece no menu do site e usa `noindex` até a equipe revisar o conteúdo. No computador de desenvolvimento, abra `http://127.0.0.1:4321/rascunhos/universo` após iniciar o servidor com `npm run dev -- --background`.

## Material incorporado

- `RPG do DC/Textos.docx`: introdução do mundo e premissa da missão para consertar o telhado da Guilda.
- `RPG do DC/CONTINENTES.docx`: hierarquia de lugares, com Podquest como cidade e a Guilda como local. Os nomes de continente e região e seus parágrafos de preenchimento não entram na wiki.
- As planilhas de personagens e `Sistema.docx` foram examinados como contexto, mas não são histórias de lugares. Seus dados não são publicados nesta prévia.

O mundo em `/rascunhos/universo` mostra Verídia, o continente de Podquest, e Nivária, um continente gelado ao sul. A área à direita permanece sob névoa e livre para continentes futuros. Os nomes e a geografia são propostas visuais. Verídia abre em `/rascunhos/universo/continente`, com Podquest como único ponto que leva a outro mapa. Nivária abre em `/rascunhos/universo/continente-gelado`. Os demais marcadores de floresta, montanha, lago, costa e povoado mostram detalhes de teste com aviso `Em breve`.

Podquest abre em `/rascunhos/universo/podquest`. Os controles `Tirar zoom` retornam da cidade a Verídia e dos continentes ao mundo. A Guilda fica numa chácara periférica dentro da cidade; os outros pontos (praça, mercado, castelo, templo, taverna, ferreiro, biblioteca, estábulos, porto, alquimista e portão) são sugestões genéricas com aviso `Em breve`, sem páginas ou histórias inventadas. A posição dos ícones, o formato do território e as fachadas não são cânone.

A névoa em `public/wiki/fog-loop.gif` é um GIF leve em looping, usado nos mapas. O CSS deixa os marcadores acima da névoa e apresenta uma alternativa estática quando o visitante prefere movimento reduzido.

## Arte em camadas

`public/wiki/world-known-v1.webp` ilustra os dois continentes conhecidos, deixando a extensão do mundo no próprio layout sob névoa. `public/wiki/continent-base-v1.webp` ilustra Verídia e `public/wiki/ice-continent-v1.webp` ilustra Nivária. `public/wiki/podquest-base-v2.webp` é a base da cidade: relevo, rio, ruas, muralhas, casas comuns não clicáveis e lotes para os marcos especiais. Cada marco recebe sua própria imagem com fundo transparente em `public/wiki/landmarks/`, montada por cima da base. As posições percentuais e a largura das imagens ficam em `podquestLandmarks`, em `src/wiki/data.ts`; assim cada arte pode ser trocada sem refazer a cidade. O marcador interativo fica numa camada superior à imagem e à névoa. A chácara da Guilda ocupa um lote grande no quadrante sudoeste. Em telas estreitas, é possível deslizar os mapas continentais e da cidade para ver a arte sem comprimir os marcadores.

## Acrescentar lugares

Os registros estão em `src/wiki/data.ts`: cada lugar tem `slug`, nome, categoria, ícone, posição percentual, imagem, texto, lugar pai opcional e histórias associadas. Só acrescente nomes e fatos que a equipe decidiu publicar. Novas categorias pedem um ícone correspondente em `src/wiki/PlaceIcon.astro` e uma cor/estilo de marcador em `src/wiki/wiki.css`.

A página do mapa e as páginas dos locais leem o mesmo conjunto de registros. O botão `Saiba mais` abre a página do lugar selecionado. Enquanto a wiki estiver em teste, mantenha-a fora da navegação principal.
