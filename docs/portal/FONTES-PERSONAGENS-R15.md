# Personagens R15 — fontes e limite da recuperação

Consulta em 29/10/2026, DESKTOP-5GFS7V6. Apresentações preparadas inicialmente em prévia local e incluídas no PR #8 junto às correções posteriores da home, conforme autorização do usuário. A publicação no site depende do merge e deploy pelo responsável.

## O que foi localizado

O repositório hoje chamado `jhonattlima/dragaocareca-site-v1` foi lido pela API autenticada, sem modificá-lo. Na época da consulta ele ainda se chamava `dragaocareca_frontend`. Referência consultada: `master`, commit `0e3ac0530a1a1cc19011185a7e3c321409610f46`. O componente `src/components/PageHome/CharactersCanvasV2/CharacterList.js` contém sete artes e links de ficha para Bron, Troah, Kavartu, Tiamat, Aldabonero, Baldur e Lusa. Os textos alternativos identificam seus títulos. A configuração pública consultada retorna `characterSheetsBaseUrl=https://ficha.dragaocareca.com/#`.

- Configuração: https://api.dragaocareca.com/v1/public/site-config
- Créditos oficiais de autores/personagens: https://api.dragaocareca.com/v1/public/contacts
- Catálogo oficial consultado: https://api.dragaocareca.com/v1/public/episodes (366 entradas)
- Repositório de origem: https://github.com/jhonattlima/dragaocareca-site-v1

A aplicação antiga das fichas não está nesse frontend. ficha.dragaocareca.com não resolveu pelo acesso local nesta consulta. O índice de busca possui somente o invólucro JavaScript, sem conteúdo das fichas. Tentativa de recuperação pública no Internet Archive encontrou429/timeout, portanto não comprova ausência de cópias. A pesquisa textual não recuperou as biografias completas ou atributos originais.

## Conteúdo utilizável para apresentações

| Personagem | Identificação documentada | Descrição recuperável e referência |
| --- | --- | --- |
| Bron | O Bárbaro; Eric Farias | Viaja com o grupo pelos céus; a sinopse o chama de Destemido autoproclamado. DC118, id133. |
| Troah | O Bardo; Diego Broniszak | Sua música acompanha a aventura até uma cidade suspensa; seu resgate é lembrado no DC161. DC118/id133 e DC161/id176. |
| Kavartu | O Desenhista; Vicente Raiol | É quem ilustra a aventura do grupo na sinopse do DC118/id133. |
| Tiamat | O Careca; Jhonatt Lima | Aparece nas lembranças do aniversário e propõe buscar grandes gênios numa viagem temporal. DC140/id155 e DC249/id264. |
| Aldabonero | O Colecionador; Eduardo Montenegro | Título e intérprete confirmados; não foi localizada uma biografia mais detalhada confiável. Não usar referências homônimas de mitologia ou outros RPGs. |
| Baldur | O Paladino; Jader Brasil | A sinopse de Senhor dos Anéis o associa às correções precisas do grupo. DC141/id156. |
| Lusa | A Druida; Luísa Zelmanowicz | Créditos da viagem aos Estados Unidos e menção nas lembranças do aniversário. DC73/id88 e DC140/id155. |
| Aurin | Halfling feiticeiro do tempo; Diogo Truylio | Identidade já aprovada no site/conversa; créditos oficiais confirmam intérprete. DC249/id264 documenta suas viagens no tempo e um portal para o coliseu. |
| Galdrim | Elfo mago de gelo; Gabriel Moraes | Identidade confirmada pelo usuário e já usada no site. Créditos oficiais confirmam intérprete. DC338/id354 registra sua receita e participação no Indicareca. |

Detalhes oficiais de episódios: https://api.dragaocareca.com/v1/public/episodes/133 (substituir o id para os demais). No site novo, os links são /podcast/<id>; número editorialDC e id de banco são diferentes.

## Implementação local

src/lib/character-profiles.ts contém textos curtos editoriais, parafraseados a partir dessas fontes, com episódios e referências. São apresentações, não reprodução das fichas desaparecidas. src/pages/personagens/[slug].astro usa as artes atuais, uma apresentação sobre papel e links para episódios, com navegação entre os nove personagens. /personagens reúne o elenco. Prioridade mobile: uma coluna no perfil, texto legível e navegação de toque; índice em duas colunas no celular.

Nenhum valor de força, destreza, nível, idade, cidade natal, inventário, habilidade mecânica ou história de origem foi inventado. Informações da Guilda/contas e personagens jogáveis não são alteradas. Home mantém enquadramentos e imagens aprovados. Históricos de participação não determinam se uma pessoa ainda é apoiadora.

Antes de chamar o conteúdo de ficha completa, recuperar o acervo ou receber a confirmação dos autores. O texto de apresentação pode ser revisado pelo usuário sem alterar as fontes registradas.
