# PR12 — recados, presença e pequenos segredos

Base: main f33e892 (PR11). Sem deploy automático.

- Painel no hall: 200 caracteres, um recado por autor/dia de Brasília, substituição do próprio bilhete no dia seguinte. Não expira e não descarta recados de outros autores por antiguidade. Remover não permite furar o limite diário. Dados em `TAVERNA_DATA/murais*.json`, gravação imediata e atômica.
- Presença: clique/toque na contagem abre nomes e cômodos; escolher alguém oferece viagem até um ponto livre próximo, validado no Colyseus. Conta própria, pessoa que saiu, assento ocupado e portas são recusados.
- Balões do bebeholder no berço; balões e emotes confinados à câmera. Fontes do mapa 25% menores. Objetos de cenário têm nomes por proximidade e seis frases locais; não interferem nas missões, assentos ou portais.
- Avisos flutuantes em páginas autenticadas e no aplicativo. Convite de permissão só aparece em aparelho compatível, contexto seguro e Web Push configurado; pode adiar por sete dias. Recusar não bloqueia a Guilda.
- Presença: PocketBase consulta a cada minuto `/presence` do Colyseus, por conexão interna autenticada. Conta membros únicos conectados à sala de produção, excluindo reconexões suspensas. A página atual `/taverna` usa a sala interna `tavernav2`, que também entra na contagem. Avisos gerais separados por no mínimo quatro horas, inclusive após reiniciar. Indisponibilidade não gera aviso.

## Publicação quando solicitada

1. Atualizar site e Colyseus juntos, conservando o volume `TAVERNA_DATA`.
2. Aplicar migrações: `1791331230_tavern_presence.js`, `1791331231_opicutim.js` e `1791331232_kavartu_character.js`.
3. PocketBase precisa de `TAVERNA_INTERNAL_URL` (ex.: `http://taverna:2567`) e do mesmo `TAVERNA_SECRET` do Colyseus/site. Compose já passa essas variáveis. Não tornar público esse segredo.
4. Para push em segundo plano: chaves VAPID `WEB_PUSH_PUBLIC_KEY/PRIVATE_KEY/SUBJECT` no site e `PUSH_DISPATCH_SECRET/URL` no PocketBase, como na integração existente. Sem isso, os avisos ficam disponíveis dentro do site; não alegar envio externo.
5. Artes finais integradas: Kavartu, Rodoy natalino V2 e lote de animações revisadas. Consultar INTEGRACAO-KAVARTU-RODOY-NATAL.md; preservar a variante normal. Pedro fica fora desta atualização.

## Complementos aprovados

- Rádio sincronizado em três estações, mesinha clicável na parede direita; catálogo vazio até receber músicas. Ver RADIO-DA-TAVERNA.md.
- Opicutim teleouvinte invisível, nome visível e reações por emojis.
- Kavartu substitui o ARE provisório apenas na conta de nome exato; migração idempotente recusa ambiguidades.
- Rodoy com touca temporária exclusiva, encaixe V2 aprovado; 151frames e normal preservado.
-31atlas revisados: correções de escala/registro e magenta, nocaute+5% e ações finais de7personagens. Mr.Flowers médio; Mollie+80%.
- Cozinha inclui pia, armário e bancada central com seis frases por item, além dos anteriores.
