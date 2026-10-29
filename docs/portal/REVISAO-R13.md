# Revisão R13 — contas e personagens

Cada conta entra com seu personagem vinculado, sem depender do nome editável da ficha. O servidor valida a propriedade pelo ingresso assinado e informa o mesmo visual a todos. A URL `?boneco=` não altera mais o visual.

## Preparação para publicar

1. Fazer backup do volume PocketBase e de `taverna_sede`. Preservar os volumes existentes.
2. Incorporar esta revisão e reconstruir **pocketbase, web e taverna**. A migração `1791331217_tavern_characters.js` adiciona o vínculo exclusivo `tavern_character`; `1791331218_tavern_masters.js` registra a autorização das duas contas confirmadas pelo usuário.
3. A migração 1218 autoriza **Galdrim e Rodrigo Molina**, somente quando encontra uma conta de administrador ativa e sem ambiguidades para cada um no cadastro existente. Salva `tavern_master` na conta; mudar o nome depois não concede nem remove permissão. Administradores novos não a recebem automaticamente. Se houver duplicidade, conflito de personagem ou conta ainda ausente, o operador técnico deve conferir o id e marcar `tavern_master` no PocketBase. Esse campo não pode ser alterado pelos membros nem por administradores no aplicativo. A variável opcional `TAVERNA_MASTER_ID` permanece compatível como autorização explícita por id, mas não é necessária para as duas contas encontradas pela migração.
4. Conferir os vínculos nesta página. A migração vincula somente nomes de personagens conhecidos com correspondência única no cadastro atual. Nomes ambíguos, contas novas e personagens ainda sem arte ficam para revisão. Nenhum cadastro em produção foi lido ou alterado nesta preparação local.
5. Somente Galdrim e Rodrigo Molina autorizados (ou o operador técnico do banco) podem alterar vínculos. Para corrigir: Administração → Membros → pessoa → Habilitar edição → Personagem na Taverna → Salvar. Um personagem só pertence a uma conta. Para transferir, retirar do cadastro anterior antes de atribuir ao novo. Contas futuras recebem vínculo após aprovação pela equipe.
6. O botão **Testar todos os personagens** aparece na página administrativa somente para os administradores autorizados. Ele abre a V2 com o seletor. Um membro comum não consegue trocar nem enviando mensagens diretamente ao jogo. Testes do Mestre são temporários e não transferem propriedade; “Voltar ao meu personagem” encerra a troca.

## Último ponto

Mapa, posição, direção e assento são guardados pelo servidor por código de conta no volume `taverna_sede`. V2 e Taverna original usam arquivos separados (`v2-positions.json` e `positions.json`). Compartilhar a conta em outra aba transfere a sessão, mantendo a posição; contas distintas continuam independentes. Logout, fechamento da aba ou queda de conexão mantêm o ponto. Em cadeira ocupada ou piso removido, retorna ao piso livre mais próximo; mapa removido usa a entrada.

Gravações são agrupadas em intervalos de até um segundo; saída/desconexão e encerramento normal descarregam a posição imediatamente. Falha brusca de energia pode perder até o último intervalo. Sem `TAVERNA_DATA` não há persistência entre processos; o Compose já monta `/data` no volume existente. Usar uma instância do serviço Taverna para esses arquivos.

## Validação e limites

Testes incluem recusa de troca por membro comum e por requisição adulterada, propriedade independente do nome, unicidade no banco, restrição por permissão persistente/id, papel e status e retorno de duas contas após reinício real do processo. Prévia R12 e seus dados não são reiniciados nem reutilizados para testes destrutivos. Login real e os vínculos finais das pessoas precisam ser conferidos após a publicação pelo responsável.

Para reverter o código, preservar o volume com posições. Remover a migração elimina os vínculos: exportar o cadastro antes de uma reversão de banco. Não apagar volumes.
