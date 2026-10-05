# Artes do portal

O logo em `public/portal/logo-dragao-careca.png` é uma cópia do arquivo fornecido `DC/LOGO NOVO - DC PODCAST.PNG`. O original permanece intacto.

`public/portal/provisorias/taverna-dragao.png` foi gerada com a ferramenta integrada ImageGen, usando o logo como referência de paleta e `DC/estilo arte dc/341 - casa do dragão.jpeg` como referência de desenho. É uma arte provisória; a identidade oficial não foi redesenhada.

Prompt utilizado: ilustração larga de uma taverna medieval acolhedora ao anoitecer, pequeno dragão careca âmbar com chifres escuros junto a mesa de madeira, pergaminho em branco, medalhões dourados e rolo de filme; contornos escuros, sombreado de desenho animado, dourado, marrom, creme e verde; dragão à direita e área calma à esquerda para texto HTML; sem letras, números, marcas d'água ou novo logo.

Para substituir pela arte oficial, use uma nova imagem em `public/portal/` e ajuste a URL de `.dc-hero` em `src/portal/portal.css`. Depois remova a provisória se não houver outras referências. Logo e textos são elementos separados da ilustração.

As medalhas usam ícones Unicode provisórios com nomes e tempo em HTML, evitando depender de textos embutidos nas imagens. Quando houver artes oficiais, substitua o elemento visual em `src/portal/Medals.astro`; mantenha as regras em `src/portal/domain.ts`.
