# Revisão R13 — contas e personagens

Cada conta entra com seu personagem vinculado, sem depender do nome editável da ficha. O servidor valida a propriedade pelo ingresso assinado e informa o mesmo visual a todos. A URL `?boneco=` não altera mais o visual.

## Preparação para publicar

1. Fazer backup do volume PocketBase e de `taverna_sede`. Preservar os volumes existentes.
2. Incorporar esta revisão e reconstruir **pocketbase, web e taverna**. A migração `1791331217_tavern_characters.js` adiciona o vínculo exclusivo `tavern_character`.
3. Abrir **Administração → Personagens** com a conta do Mestre. Copiar o código dessa conta e configurar **TAVERNA_MASTER_ID** nos serviços **web e pocketbase** no Dokploy. A conta deve continuar com papel `admin` e status `active`. Não usar e-mail ou nome; outros administradores não recebem a permissão. Vazio deixa a troca desativada.
4. Conferir os vínculos nesta página. A migração vincula somente nomes de personagens conhecidos com correspondência única no cadastro atual. Nomes ambíguos, contas novas e personagens ainda sem arte ficam para revisão. Nenhum cadastro em produção foi lido ou alterado nesta preparação local.
5. Somente o Mestre configurado (ou o operador técnico do banco) pode alterar vínculos. Para corrigir: Administração → Membros → pessoa → Habilitar edição → Personagem na Taverna → Salvar. Um personagem só pertence a uma conta. Para transferir, retirar do cadastro anterior antes de atribuir ao novo. Contas futuras recebem vínculo após aprovação pela equipe.
6. O botão **Testar todos os personagens** aparece na página administrativa somente para o Mestre configurado. Ele abre a V2 com o seletor. Um membro comum não consegue trocar nem enviando mensagens diretamente ao jogo. Testes do Mestre são temporários e não transferem propriedade; “Voltar ao meu personagem” encerra a troca.

## Último ponto

Mapa, posição, direção e assento são guardados pelo servidor por código de conta no volume `taverna_sede`. V2 e Taverna original usam arquivos separados (`v2-positions.json` e `positions.json`). Compartilhar a conta em outra aba transfere a sessão, mantendo a posição; contas distintas continuam independentes. Logout, fechamento da aba ou queda de conexão mantêm o ponto. Em cadeira ocupada ou piso removido, retorna ao piso livre mais próximo; mapa removido usa a entrada.

Gravações são agrupadas em intervalos de até um segundo; saída/desconexão e encerramento normal descarregam a posição imediatamente. Falha brusca de energia pode perder até o último intervalo. Sem `TAVERNA_DATA` não há persistência entre processos; o Compose já monta `/data` no volume existente. Usar uma instância do serviço Taverna para esses arquivos.

## Validação e limites

Testes incluem recusa de troca por membro comum e por requisição adulterada, propriedade independente do nome, unicidade no banco, restrição do Mestre por id/papel/status e retorno de duas contas após reinício real do processo. Prévia R12 e seus dados não são reiniciados nem reutilizados para testes destrutivos. Login real e os vínculos finais das pessoas precisam ser conferidos após a publicação pelo responsável.

Para reverter o código, preservar o volume com posições. Remover a migração elimina os vínculos: exportar o cadastro antes de uma reversão de banco. Não apagar volumes.
