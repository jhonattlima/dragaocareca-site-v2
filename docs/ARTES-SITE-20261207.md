# Artes locais da home e do salão — 07/12/2026

Produzidas com Imagegen nativo no chat de artes solicitado pelo usuário.
Integração local, sem publicação. Nenhuma fotografia pessoal foi incluída no
repositório: as fotos do usuário serviram apenas como referências do rosto.

| Arte | Uso | Variantes WebP |
|---|---|---|
| Galdrim v3 | Home e apresentação do personagem | 480×720, 800×1200; alpha |
| Aurin v6 | Home e apresentação do personagem | 480×720, 800×1200; alpha |
| Quadro de quests | Card do salão | 320×480, 640×960, 1024×1536 |
| Filmão Careca | Card do salão | 320×480, 640×960, 1024×1536 |
| Mesas da Guilda | Card do salão | 320×480, 640×960, 1024×1536 |
| D20 | XP no salão | 128, 256, 512 px; alpha |
| Pergaminho | Feitos no salão | 128, 256, 512 px; alpha |

Galdrim mantém o traje azul rúnico, orelhas de elfo e esfera de gelo; sem cajado,
livro ou óculos. A versão 3 aproxima rosto, olhos e barba das referências do
próprio usuário com acabamento ilustrado, como os colegas do site. Aurin foi
refeito do zero na versão 4 a partir da nova referência. A versão 6 acrescenta
barba curta completa no queixo e nos dois lados do maxilar, unida ao bigode,
conforme a marcação enviada em 08/12. Mantém pele clara, feições de halfling adulto,
óculos redondos e cabelo marrom escuro ondulado. Na home ele continua na metade inferior
do arco, com recorte do torso, sem reduzir a anatomia para caber no quadro.

Os PNGs originais, versões descartadas, prompts, referências e hashes permanecem
no pacote local `D:/CODEX/Trabalhos/20261207-guilda-correcoes/artes-output/dc-artes-20261207-v1/`,
também preservado nos outputs privados do chat de artes no OneDrive. Não é
necessário publicar os masters PNG para servir o site. Os arquivos antigos do
site foram mantidos; os novos cards usam nomes versionados para não reutilizar
o cache das imagens anteriores.

As versões 480/800 dos personagens ficam em `compartilhado/public/site/party/`.
Cards e ícones ficam em `public/guild/art-20261207/`. `srcset` limita o peso no
celular e mantém definição em telas densas. O manifesto original do pacote
registra dimensões, alpha, tamanhos e SHA-256 de cada arquivo gerado.

A pedido do usuário, a exibição de Aurin e Galdrim na home, lista e apresentação
individual usa suavização leve de 0,65 px para combinar com os retratos antigos.
O filtro afeta somente a ilustração; nomes, molduras, outras artes e sprites da
Taverna permanecem nítidos. Os arquivos WebP/PNG de alta definição não foram
regravados, permitindo ajustar ou retirar a suavização pela folha de estilos.

As quinze medalhas de apoio também possuem derivados WebP de 320 e 640 px em
`compartilhado/public/guild/medals/`, preservando os PNGs originais e os critérios
do catálogo. O conjunto de 320 px soma 584.104 bytes, ante 43.184.166 bytes dos
originais (redução de 98,65%). `MedalMark` escolhe a resolução por `srcset`.
