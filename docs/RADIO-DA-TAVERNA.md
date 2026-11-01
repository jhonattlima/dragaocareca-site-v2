# Rádio da Taverna

Três estações compartilhadas: bardo, originais e aleatorias. Sem músicas fictícias: começam vazias.
Cada navegador libera seu áudio e escolhe volume/silenciar; a estação e a posição são determinadas pelo servidor.
Apenas pessoas conectadas no cômodo taverna mantêm a reprodução. Quando a última sai ou cai, pausa; quando alguém volta, retoma. Fora do cômodo o player é desmontado.

## Adicionar músicas

No servidor Colyseus, configurar `TAVERNA_RADIO_CATALOG` com caminho para JSON, ou guardar `radio-catalog.json` no volume `TAVERNA_DATA`. Exemplo:

```json
{"bardo":[{"id":"parodia-01","title":"Título da paródia","src":"/taverna/radio/parodia-01.mp3","duration":180}],"originais":[],"aleatorias":[]}
```

Usar a duração real em segundos. Arquivos locais ficam no site, em `public/taverna/radio/`; também aceita links HTTPS diretos de áudio. Páginas do YouTube/Spotify não são arquivos de áudio e precisam de integração específica. Recarregar o serviço após atualizar o catálogo. As músicas aleatórias sorteiam a próxima sem repetir imediatamente quando há mais de uma. Estações vazias continuam identificadas na interface.

O rádio fica sobre uma mesinha no meio da parede direita, com a frente virada à esquerda. Rádio e mesa são um móvel clicável com colisão e contorno amarelo pelo alpha. Primeiro clique aproxima/seleciona; segundo clique/toque ou Espaço abre o seletor frontal com estações1,2e3. Escolha remota de estação é recusada no servidor. Nenhuma música foi recebida nesta etapa, por isso a reprodução audível real depende do envio e cadastro delas.

## Opicutim

Migração1791331231_opicutim.js pré-cadastra conta ativa teleouvinte e personagem invisível, sem período de apoio ou promoção. Procura duplicatas por contato/nome e interrompe se houver conflito. Contato permanece no campo privado phone do cadastro; nunca em ingressos, presença ou lista pública. Nome continua visível para identificar a pessoa; corpo e sombra ficam invisíveis, reações só por emojis. Cadastro real ocorrerá quando a migração for aplicada no servidor; desenvolvimento usa banco isolado.
