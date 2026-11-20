// Editorial presentations based on official episode summaries and credits.
// These are not recovered RPG sheets. Never infer numeric stats or a complete backstory.
// Sources, original links and remaining gaps: docs/portal/FONTES-PERSONAGENS-R15.md.
export type CharacterEpisode = { id: number; number: number; title: string; note: string };
export type CharacterPresentation = { description: string; episodes: CharacterEpisode[] };
export const CHARACTER_PRESENTATIONS: Record<string, CharacterPresentation> = {
  "bron": {
    "description": "Bron é o bárbaro do grupo, interpretado por Eric Farias. Nas aventuras do Dragão Careca, ele aparece ao lado dos companheiros explorando lugares improváveis — e já se apresentou como O Destemido.",
    "episodes": [
      {
        "id": 133,
        "number": 118,
        "title": "Dragão Caroscar 2022",
        "note": "Bron acompanha o grupo numa aventura pelos céus em busca de uma cidade suspensa."
      }
    ]
  },
  "troah": {
    "description": "Troah é o bardo interpretado por Diego Broniszak. Música e apresentações fazem parte de suas aventuras: numa delas, sua performance acompanha a chegada do grupo a uma cidade nos céus. O resgate do bardo também é lembrado nas histórias da party.",
    "episodes": [
      {
        "id": 133,
        "number": 118,
        "title": "Dragão Caroscar 2022",
        "note": "A música de Troah acompanha o grupo na descoberta de uma cidade suspensa."
      },
      {
        "id": 176,
        "number": 161,
        "title": "Aventuras Selvagens",
        "note": "O grupo volta a contar histórias depois dos acontecimentos do resgate de Troah."
      }
    ]
  },
  "kavartu": {
    "description": "Kavartu é o desenhista do grupo, interpretado por Vicente Raiol. Seu olhar aparece nas histórias da party: no Dragão Caroscar de 2022, é ele quem ilustra a aventura dos companheiros em direção a uma cidade suspensa nos céus.",
    "episodes": [
      {
        "id": 133,
        "number": 118,
        "title": "Dragão Caroscar 2022",
        "note": "A sinopse apresenta Kavartu como o responsável por ilustrar a aventura do grupo."
      }
    ]
  },
  "tiamat": {
    "description": "Tiamat, O Careca, é o personagem de Jhonatt Lima. Ele participa das conversas e aventuras do grupo — das comemorações da Guilda às ideias para aproveitar as viagens no tempo de Aurin.",
    "episodes": [
      {
        "id": 155,
        "number": 140,
        "title": "Feliz terceiro Aniversário, Dragão Careca!",
        "note": "A comemoração relembra Tiamat e os companheiros nos bastidores do programa."
      },
      {
        "id": 264,
        "number": 249,
        "title": "UFC de Filósofos!",
        "note": "Tiamat propõe buscar grandes gênios durante uma aventura envolvendo viagens no tempo."
      }
    ]
  },
  "aldabonero": {
    "description": "Aldabonero é conhecido na apresentação dos personagens como O Colecionador. Interpretado por Eduardo Montenegro, ele faz parte do elenco clássico do Dragão Careca.",
    "episodes": []
  },
  "baldur": {
    "description": "Baldur é o paladino interpretado por Jader Brasil. O personagem também aparece no humor das sinopses: no episódio dedicado a Senhor dos Anéis, as correções precisas ficam por conta dele.",
    "episodes": [
      {
        "id": 156,
        "number": 141,
        "title": "Senhor dos Anéis e os Anéis de Poder do Sr. Contos",
        "note": "A apresentação do episódio associa Baldur às correções do grupo."
      }
    ]
  },
  "lusa": {
    "description": "Lusa é a druida interpretada por Luísa Zelmanowicz. Integra as aventuras e os momentos de conversa da party, das viagens a terras distantes às lembranças compartilhadas nos aniversários do Dragão Careca.",
    "episodes": [
      {
        "id": 88,
        "number": 73,
        "title": "A druida com vacation nos Estados Unidos",
        "note": "Uma viagem a terras distantes com Lusa nos créditos do episódio."
      },
      {
        "id": 155,
        "number": 140,
        "title": "Feliz terceiro Aniversário, Dragão Careca!",
        "note": "Lusa está entre os companheiros lembrados na comemoração dos três anos."
      }
    ]
  },
  "aurin": {
    "description": "Aurin é o halfling feiticeiro do tempo interpretado por Diogo Truylio. Suas viagens no tempo aparecem nas aventuras da party: num dos episódios, um lago de mana torna essas viagens mais fáceis e abre caminho para um encontro entre filósofos no coliseu.",
    "episodes": [
      {
        "id": 264,
        "number": 249,
        "title": "UFC de Filósofos!",
        "note": "Aurin abre um portal depois de o grupo encontrar uma fonte de mana para suas viagens."
      }
    ]
  },
  "galdrim": {
    "description": "Galdrim é o elfo mago de gelo interpretado por Gabriel Moraes. Além das aventuras, participa das conversas e indicações da Guilda. Em um Indicareca, apresenta sua receita de gnocchi na manteiga com shimeji, gengibre e shoyu.",
    "episodes": [
      {
        "id": 354,
        "number": 338,
        "title": "A Origem do tabaco, cogumelo e do vento",
        "note": "Galdrim compartilha uma receita de conforto enquanto a mesa troca indicações culturais."
      }
    ]
  }
};
