# Kavartu, Rodoy natalino e revisão de animações — integrados localmente

Entrega de 01/11/2026, branch codex/pr12-recados-interacoes. Sem publicação.

- Kavartu: kavartu-r18, 151 entradas, combate/dano/nocaute liberados, porte baixo (0.9, 75% do médio). Identidade própria kavartu; não reativar Vico por inferência.
- Migração 1791331232_kavartu_character.js: associa somente a conta ativa com nome de personagem ou nome de exibição exatamente Kavartu; permite substituir o provisório are, preservando o dono do ARE. Recusa nomes duplicados, outro personagem já atribuído ou Kavartu vinculado a terceiro. Sem alteração de telefone, apoio ou papel. Conta real não foi consultada no banco de produção: GitHub fornece código, não registros de membros.
- Rodoy: variante rodoy-natal-v2-r18 com a mesma cobertura de 151 frames do normal. Aplicação apenas na origem de textura do Rodoy, sem mudar identidade/nomes das animações. Desativar removendo a entrada de TEMPORARY_COSTUMES em taverna/shared/costumes.ts. Atlas normal preservado; SHA256 PNG 618f3a4d94013a091802970b5073bb03054f26c9b1dddc25fed0bb74dba93461.
- Lote revisao-animacoes-20261101: 31 atlas (29 membros e 2 pets), canvas lógico512x384, baseline340/density2. Inclui ajuste de escala por pose, limpeza de magenta e nocaute+5%; ações de Anya, Sr.Composto, Olziro, Mr.Flowers, Pramex, Ultra Mesmo e Mana liberadas. Pequenas variações nativas de desenho permanecem.
- Autoridade de porte: ALTURAS-ELENCO.md. Mr.Flowers continua médio, conforme pedido mais recente de30/10; ignorada sugestão antiga do manifesto para torná-lo alto. Mollie permanece0.72 (+80%).
- Pedro: fora desta atualização, reservado para possível NPC futuro. Não foi cadastrado nem vinculado.
- Não faltam atlas base entre os30 personagens corporais atualmente habilitados. Opicutim continua invisível por decisão do usuário. Pavel e a forma de urso do Rodrigo não são completados por este lote e continuam fora do catálogo jogável atual.

Fontes: OneDrive/Trabalhos-Codex/2026-10-27/que/outputs/{revisao-animacoes-20261101,kavartu-animacoes-20261101,rodoy-natal-20261101}/entrega.
Backup anterior à troca dos atlas em D:/CODEX/Backups/dc-taverna-top5/20261101-personagens-finais.

Rádio: móvel único com máscara/contorno derivados do alpha da arte radio-mesinha-v2.webp; colisão compartilhada entre cliente/servidor; clique seleciona/aproxima, segundo clique ou Espaço usa. Antigo desenho fora do sistema de móveis removido.

Touca V2: âncora baixada 14px nas vistas frontal/perfil e16px nas costas, acompanhando a rotação da cabeça; aprovada pelo usuário em01/11 após conferir no jogo. Original natalino preservado no backup de publicação no D.
