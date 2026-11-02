# Próxima revisão — Pântano dos Sussurros

Branch local: codex/pr14-wiki-pantano, baseado em origin/main d7dfbc5 (PR13 já integrado). Não abre PR nem publica automaticamente.

## O que está preparado
- Ícone do Pântano dos Sussurros a noroeste de Podquest, junto à margem sudoeste do lago, conforme a marcação do usuário (48,6%;37,4% no mapa de Verídia).
- Mapa detalhado em /wiki/pantano-dos-sussurros, com arraste/pinça/zoom e índice dos lugares.
- Cemitério dos Esquecidos dentro do pântano, destino /wiki/lugares/cemiterio-sombrio, com retorno ao mapa do pântano. Sem inventar a história do Zores.
- Destinos cadastrados no catálogo compartilhado do site/PocketBase. O Cemitério está disponível na seleção de local da wiki do gerenciador de pergaminhos.
- Névoa densa e véu translúcido em camadas separadas, clareiras com bordas irregulares, máscara WebP nas bordas das pinturas para não revelar recortes retos. Movimento reduzido continua respeitado.

## Artes e tamanho
Todos os novos assets servidos são WebP. PNGs nativos, prompts e cópias WebP estão em D:/OneDrive/Codex-Compartilhado/Projetos/Dragao-Careca/Wiki/Pantano-dos-Sussurros-R01-20261102. Documento técnico e prompts: WIKI-PANTANO-20261102.json. Mapa1254px~611KB; névoas512px~80/85KB. Máscara técnica512px e recorte do cemitério também em WebP. Fontes originais preservadas.

## Quando chegar a história
1. Administração → Eventos/pergaminhos → banco de pergaminhos: criar ou editar o pergaminho do Zores.
2. Selecionar Cemitério dos Esquecidos como local na wiki. Preencher título, texto e autoria reais.
3. Vincular a um evento e a um móvel interativo da Taverna; definir início, duração e XP/bônus desejados.
4. Publicar o evento quando autorizado. Encontrar registra a descoberta, revela o texto na página do Cemitério e mostra os créditos de autor/primeiro descobridor. Guardar no arquivo adiciona a cópia pessoal.
Não é preciso outro PR para inserir esse texto/agendamento após o código desta revisão ser publicado. Nenhum evento ou descoberta foi criado em produção durante esta preparação.

## Publicação futura
Atualizar site e hooks do PocketBase para que ambos recebam o catálogo atualizado. Não acrescenta migração de banco nem altera o protocolo do Colyseus. Não renomear IDs dos locais já utilizados por pergaminhos.

## Verificação
Astro check e build aprovados, 121 testes do portal aprovados. O teste dos gerenciadores agora exercita o sigilo, descoberta e liberação em /wiki/lugares/cemiterio-sombrio. A revisão não altera movimento/personagens/servidor da Taverna.

## Cooper — incluído na mesma revisão
Entrega final instalada:32folhas97poses-chave151entradas, expressões de elmo fechado, combate/dano/nocaute, escala média1,2×. Atlas PNG/WebP, retrato frontal e catálogo. Migração nova1791331240_cooper_character.js associa somente a conta existente de Vinícius Matos (nome completo ou chave vinicius-matos), recusa duplicatas/vínculo ocupado e preserva fotos personalizadas, papel, apoio eXP. Conta conferida em produção somente para leitura como Aguardando personagem. Não inventa ação especial. Aplicar1240 ao publicar. Fontes/hashes: COOPER-INTEGRACAO.json.

O usuário autorizou, após os testes, abrir a PR e fazer merge; deploy continua a cargo do responsável pelo servidor. As referências à preparação local acima descrevem a etapa inicial.
## Revisão de atmosfera e zoom

Pântano refeito em terror ambiental: água escura, árvores mortas, névoa fria e caminhos legíveis. Cemitério dos Esquecidos ganha mapa próprio detalhado, com o mesmo estilo, e deixa de usar somente um recorte ampliado. A região do pântano aparece escurecida em Verídia por um sombreado orgânico ancorado na posição real do mapa. Novas artes WebP371KB/408KB, PNGs nativos e prompts preservados no D em Wiki/Pantano-dos-Sussurros-R02-Terror-20261102. Detalhes em WIKI-TERROR-R2-20261102.json.

Os dois mapas usam abertura enquadrada, zoom máximo controlado e pan/pinça/teclado. O centro é preservado ao mudar orientação/tamanho de tela. Retorno do cemitério leva ao marcador correspondente no pântano. Links/ID antigo cemiterio-sombrio mantidos para preservar pergaminhos; o nome público é Cemitério dos Esquecidos. Histórias descobertas continuam no mesmo destino, com atalho a partir do mapa quando já houver conteúdo liberado. Não cria evento nem inventa o texto do Zores.
