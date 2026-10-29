# Revisão R14 — notas, mesas e recompensas

## O que muda

- O quadro, o cenário, a navegação e o player da Guilda permanecem. Só os papéis das missões ficam mais simples: desenho, título, resumo, frequência, XP e ação. As missões em preparação usam papel cinza quente, texto legível e não levantam ao passar o mouse.
- As mesas preservam a lista e as imagens atuais, com moldura, tipografia e informação mais leves. Em telas pequenas, a imagem vai acima do texto e as ações têm área mínima de toque de 44 px.
- Na home pública, Aurin aparece baixo, com o corpo cortado pela moldura como Kavartu. Galdrim tem a altura do rosto ajustada aos outros personagens. Os PNGs originais foram preservados.
- **Doar sangue:** foto obrigatória, 75 XP, uma recompensa a cada três meses de calendário, calculados pelo servidor no horário de Brasília. Exemplo: 29/10 → 29/01; 30/11 → último dia de fevereiro. A página mostra a próxima liberação. Esse intervalo limita a recompensa do jogo.
- **Avaliar o Filmão:** 10 XP por conta e filme. Alterar uma nota, apagar uma avaliação pela administração ou recriá-la não dá outra recompensa. Os papéis que podem avaliar continuam os mesmos. A missão leva aos filmes e usa o formulário de avaliação existente.

## Publicação pelo responsável

1. Fazer backup dos volumes **pocketbase_data** e **taverna_sede**, além da configuração atual. Não apagar volumes nem usar `down -v`.
2. Incorporar o PR e reconstruir os serviços **pocketbase, web e taverna** no Dokploy. As alterações de contas/personagens da R13 estão no mesmo PR; seguir também `REVISAO-R13.md`.
3. O PocketBase executará a migração **1791331219_blood_and_film_xp.js**: cria os registros protegidos da doação e concede 10 XP para cada avaliação existente, inclusive nota zero. Preserva notas, datas e o saldo anterior. Uma chave única por conta/filme impede crédito repetido, inclusive após reiniciar o serviço.
4. Não é necessário rodar script manual de XP. Conferir um membro com avaliações antigas: deve receber 10 XP por filme avaliado; editar a nota não aumenta novamente. O retroativo só acontecerá no servidor publicado após esta migração.
5. Conferir Missões, Mesas e as silhuetas de Aurin/Galdrim na home pelo computador e celular. Testar envio de doação com uma conta de teste: a página deve mostrar o registro, a próxima data e impedir nova recompensa antes dela.
6. Conferir Administração → Personagens para os vínculos da R13 e as permissões de Galdrim e Rodrigo Molina.

## Fotos e integridade

O envio pelo site aceita JPG, PNG ou WebP até 8 MB, decodifica a imagem, corrige sua orientação, limita a 1600 px e salva WebP sem metadados de localização. A foto é privada por padrão para o membro e a administração; compartilhar na galeria exige marcar a opção. Arquivos protegidos são servidos com a sessão e sem cache compartilhado. A API do banco não permite gravar diretamente registros de doação nem entregar as duas missões pelo endpoint genérico. Recompensa e registro são gravados na mesma transação.

O histórico de XP é preservado quando uma avaliação é removida. A migração não tem reversão destrutiva automática: para voltar o banco, usar o backup anterior com o código correspondente e preservar os dados novos antes de restaurar.

## Verificação desta entrega

Build isolado e testes com bases descartáveis no disco D; sem acessar o banco de produção e sem reiniciar a prévia anterior. A suíte do portal verifica também migração retroativa, reinício, concorrência, contas independentes, bloqueios, remoção de metadados e acesso às fotos pelo site. A conferência visual usa a prévia aprovada pelo usuário; a automação de navegador estava desabilitada nesta etapa. Os resultados finais e o commit estão registrados no PR e no registro compartilhado datado.
