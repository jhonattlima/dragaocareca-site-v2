// These are private bank entries. An administrator still chooses the event and hiding places.
migrate(app => {
  const scrolls = [
    ['A fome do Pântano', 'pantano-dos-sussurros', `A verdade é que não se sabe se o pântano veio antes das almas ou se as almas já estavam antes do pântano.
Se sabe apenas, na verdade, é de sua fome, de sua sina de devorar memórias, de realizar banquetes de esquecimento.
Ali moram os que partiram, ecos do que já foram tentando bater asas em uma gaiola úmida e escura, que chamaram Pântano dos Sussurros e que ainda é selvagem e quieto, quase peçonhento.
Ali moram os que não mais estão… apenas inexistem nas histórias dos outros.`],
    ['A avó do silêncio', 'arvore-mais-velha', `Depois da árvore mais velha, avó do silêncio, rainha do pântano, quando se dá apenas um passo, entra-se num templo de palavras esquecidas que se batem como.insetos nos ouvidos da gente… o pântano é uma sereia partida de dores, diziam os últimos pescadores do antigo povoado… gente que não se afastava das águas, dos frutos do logo, da caça dos bichos da água…gente que ainda está lá sobrevivendo no medo dos mais ousados, dos desavisados e dos sobreviventes.`],
    ['A noiva sem nome', 'povoado-dos-pescadores', `Há uma mulher que espera as bênçãos de casamento, uma mulher que tem por noivo apenas o abandono, sem prece e sem nome ela vaga… o branco do vestido se perde na lama, na vaguidão de sua quase existência…
Procura apenas respostas: Qual seu verdadeiro nome? Quem é o homem que ela espera? Que tempo é esse que ela atravessa?`],
    ['A vela que não queima', 'casa-da-vela-benta', `Por dentro da casa vazia de gente e de paredes, sobre o desmazelo de uma sala abandonada, a velha espera, sob a luz de uma vela benta que teima em não queimar: vela de promessa antiga, de quando havia deus que olhasse o pântano..
Olha pela janela cuidadosa, como se paredes e portas ainda fossem verdade… mexe o vazio de uma panela que range na escuridão… o filho deve chegar, deve ter fome, deve trazer a mulher, os netos…ele garantiu… mas já faz tanto tempo…`],
    ['As pegadas do Abade', 'trilha-dos-sussurros', `Nos caminhos do Pântano dos Sussurros, o Abade ainda ordena que a escuridão recue… com a antiga lâmpada na mão… observa de longe os viajantes desse e de outros mundos.
Ninguém pode seguir o Abade… aqueles que se aproximam batem de frente com a escuridão, com duas pegadas solitárias    lutando para existir na lama…`],
    ['O sino da Capela Muda', 'capela-muda', `Na capela muda de rezas, que o pântano abraça, o sino grita seu grito metálico pelas mãos de uma criança…

No esquife da capela, jazem seus ossos, mas não há quem os enterre, quem cubra sua partida de orações e quem apague a luz final de sua breve vida…`],
    ['Três vozes no charco', 'charco-das-lagrimas', `O Charco das Lágrimas é salobro e quieto quase sempre, mas, se algum vivo se aproxima, três vozes se erguem, quase apagadas.
Duas falam mentiras, só uma diz a verdade. Respondem perguntas que não foram feitas pela voz de ninguém, mas que não se calam nos corações dos visitantes…
São os primeiros sussurros do pântano , os últimos de muitos que os ouvem.`],
    ['O cavaleiro desertor', 'trilha-dos-sussurros', `O cavaleiro ainda procura sua brigada. Arrependido por ter desertado, ele segue às pressas, sem rosto e sem nome, com gritos disformes e amaldiçoados.
Quem o encontrar deve esconder os dentes, as unhas, os olhos, cultivar o silêncio que lhe resta no medo para que não se torne o escudeiro que vagará com ele pela eterna maldição`],
    ['O nome do coveiro', 'cemiterio-sombrio', `No velho cemitério, o coveiro segue trabalhando entre as ervas daninhas e as flores escuras.

Segue falando o nome de cada um que partiu, menos o dele, para tentar esquecer que não está mais aqui

Se encontra alguém, tenta descobrir seu nome e, quando consegue, o leva para o lado dos mortos, para onde todos os outros estão.`],
    ['A Procissão dos Esquecidos', 'passarela-das-velas', `A Procissão dos Esquecidos murmura e implora que a sigam por entre a escuridão do Pântano dos Sussurros. Nas mãos, as velas profanas, nos rostos os céus de esconder a morte e a agonia…

Não há silêncio para os mortos e o pântano sempre tem fome de novas almas. Não se deve responder aos chamados da procissão, mesmo que a voz seja conhecida, amada, enterrada na saudade que a morte traz.`],
  ];
  const collection = app.findCollectionByNameOrId('dc_scroll_bank');
  const existingIds = new Set(app.findAllRecords(collection.id).map(record => record.id));
  scrolls.forEach(([title, wikiPlace, body], index) => {
    const number = String(index + 1);
    const id = 'zorespantano' + number.padStart(3, '0');
    if (existingIds.has(id)) return;
    const record = new Record(collection);
    record.set('id', id);
    record.set('title', `Pergaminho ${number} — ${title}`);
    record.set('wiki_place', wikiPlace);
    record.set('body', body);
    record.set('author', 'Zores');
    app.save(record);
  });
}, () => { throw new Error('Preserve os pergaminhos e as descobertas. Reverta pelo backup.'); });
