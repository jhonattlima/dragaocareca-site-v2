# Taverna R12 — personagens e portas

Esta revisão corrige o material usado em `/tavernav2`. A Taverna original mantém o mapa e as transições anteriores. Não altera cadastros, missões, avaliações ou o banco de produção.

## Personagens

Foram reconstruídos17personagens a partir das14folhas aceitas do pacote artístico: Galdrim, ARE, Astatine, Bron, Darini, Edgar, Frederik, Gus, Junna, Misty, Nuggets, Ória, Rodoy, Tiamat, Troah, Wal Killer e Zores. Astatine, Wal e Edgar são as três adições deste lote. A Filha de Jaci tem10das14folhas e continua aguardando aceno de perfil, assento traseiro e duas folhas de expressões. Não foram utilizadas candidatas rejeitadas nem pedidos ainda sem imagem.

As novas células têm256×256pixels. A arte em pé usa168pixels de altura, aproximadamente o dobro da base anterior, com a densidade compensada pelo cliente. Isso melhora o detalhe sem ampliar os sprites duas vezes. As fontes são as artes originais, sem redesenho ou criação artificial de detalhes.

O fator de porte agora é1,2para humanos, elfos, owlianos, tieflings e outros portes similares. As pequenas Ória/gnoma, Junna/halfling, Zores/halfling e Misty/fada usam1,0. Gus/anão fica intermediário em1,1. O visual de um personagem no seletor segue o porte da própria arte; a espécie da conta só é usada como alternativa quando não há porte catalogado.

Expressões usam uma âncora da cabeça neutra, sem apagar um retângulo da imagem. A silhueta e os pixels abaixo da cabeça permanecem iguais em todos os33quadros de expressão de cada personagem. A amostragem dos quadros também é fixa, evitando uma tremida por arredondamento ao trocar o rosto. A Ória teve o encaixe e a escala da cabeça refeitos. O perfil esquerdo ainda é espelhado, podendo inverter armas e acessórios. Gestos especiais como música do Troah e marionetes de FPMilk continuam dependendo de novas artes.

Os atlas HD carregam sob demanda, com cache curto de visuais fora de uso para evitar carregar todo o elenco em memória no celular. `*-r12.png/.json` identifica o novo material. As bases r08/r09 e os originais continuam preservados. O montador reproduzível está em `scripts/taverna-hd/`.

## Portas

As bolinhas douradas das portas foram removidas. Na V2, a aproximação ativa a troca até um ladrilho (32pixels do mapa, menos na tela reduzida) antes da antiga linha. A regra é compartilhada entre cliente e servidor e considera a direção de aproximação: andar para longe da porta após chegar não manda o personagem de volta. Paredes e móveis continuam bloqueando passagem. O caminho por clique reconhece a entrada ampliada.

## Validação e publicação

Verificadas561expressões dos17personagens: alfa idêntico à pose neutra e corpo abaixo da cabeça sem alterações. Foram conferidas visualmente as folhas de repouso, risada, raiva, perfil e caminhada traseira. Tipos, build e testes de circulação, colisões, teleporte e sincronização são executados no projeto e no CI.

O navegador local estava desativado nas configurações do aplicativo durante esta revisão. Não declarar teste interativo completo em celular físico. Prévia separada: `http://127.0.0.1:4344/membros/tavernav2`; as prévias anteriores não foram reiniciadas. A planilha entregue ao usuário registra38personagens para conferência,17integrados e21pendentes, além do histórico e do NPC separados; vínculo atual não foi auditado no banco de produção.

Para publicar: fazer merge deste PR e reconstruir **web e taverna** no Dokploy, preservando os volumes. Não há migração nova de banco. Testar em `https://guilda.amostra.site/tavernav2`. O upload ao GitHub não é o deploy.

Para retirar somente a revisão, publique o commit anterior e mantenha os volumes. Os novos arquivos ficam agrupados por sufixo r12. Não apague as bases anteriores; o seletor conserva Galdrim e Molina antigos para comparação. Vico e os demais membros removidos não foram adicionados.
