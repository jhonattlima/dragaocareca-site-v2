# Ficha da Guilda: plano antes da execução

## Experiência

Depois da autenticação Google, o primeiro acesso passa por duas telas: **Seus dados básicos**, com informações privadas, e **Monte sua ficha**, com a identidade do personagem. Ao concluir, aparece **Minha jornada**, com ficha, missões, nível e benefícios. Uma prévia pública mostra exatamente o que os outros verão. Nos próximos acessos, o usuário volta à jornada ou retoma o cadastro incompleto.

A simulação usa dados fictícios, mantém tudo em memória e permite voltar para editar. Nenhum formulário será enviado e nenhum dado será salvo no navegador. Atualizar a página reinicia a experiência. Ela demonstra o fluxo; autenticação, moderação e XP reais serão integrados depois.

## Identidade da pessoa e do personagem

| Informação | Visibilidade e finalidade |
| --- | --- |
| Nome da pessoa | Privado, para a equipe identificar o membro |
| E-mail verificado pelo Google | Privado, vínculo da conta e contato |
| Nome no Discord, opcional | Privado, conferência do apoio pela equipe |
| Nome do personagem, retrato, espécie, classe e história | Público após aprovação da ficha |
| Nível, medalhas, feitos e habilidades aprovadas | Público |
| XP por missão e solicitações de revisão | Titular e equipe |

Não pedir CPF, endereço, telefone nem data de nascimento para esse fluxo. O nome e a foto Google nunca são usados automaticamente como nome e retrato públicos. O cadastro privado não aparece no HTML, respostas da API, metadados de compartilhamento, comentários ou busca pública. Comentários e indicações de filme passam a usar o personagem. Os dados do Google não concedem cargos ou privilégios.

A implementação existente importa o nome Google para `display_name`. Antes de ativar este novo fluxo, é necessário substituir esse padrão por uma identidade neutra e separar dados privados e públicos. Perfis já existentes precisam de uma migração cuidadosa: fichas ainda não personalizadas permanecem privadas até a escolha do personagem. Slugs públicos aleatórios, sem nome real ou e-mail.

É uma identidade pública por personagem; a pessoa continua identificável para a equipe autorizada. Na própria tela, explicar essa diferença sem prometer anonimato absoluto.

## Montar a ficha

Uma coluna no celular, com seções curtas, ícones simples, botões de pelo menos 44 px e prévia acessível em um toque. No computador, prévia da ficha à direita. O tema continua pergaminho, tinta, dourado e a marca do Dragão Careca.

- Nome público do personagem: 2 a 40 caracteres.
- Espécie e classe: sugestões para começar, mas também campo livre, até 40 caracteres. Ex.: elfo, androide, draconato; mago, guerreiro, bardo, druida, inventor de portais. Nenhuma classe muda o orçamento dos atributos.
- Retrato: imagem própria JPG, PNG ou WebP, até 3 MB; enquadramento quadrado com zoom, ou um brasão padrão. A versão real reprocessa a imagem e remove metadados antes da publicação.
- História: opcional, até 600 caracteres. Evitar informações pessoais na parte pública.
- Uma habilidade da espécie, uma de classe e uma especial, conforme o sistema. Cada habilidade tem nome, descrição e foco físico/mental. A especial exige uma limitação explícita. Campos de descrição curtos e opcionais para concluir; mecânicas próprias só passam a valer quando o mestre aprovar.
- Não permitir nomes chulos, conteúdo sexual explícito ou +18, ofensas e impersonação. Validação básica no formulário ajuda, mas não substitui revisão humana de texto e imagem, canal de denúncia e histórico das decisões.

## Regras do PDF e decisões propostas

O documento `Sistema.pdf`, páginas 1 a 3, define um atributo inteiro entre 2 e 5. Valor menor favorece a mente; maior favorece o físico. A ficha calcula **vida = (atributo − 1) × 5** e **mana = (6 − atributo) × 5**. Não adicionar seis atributos de D&D nem permitir edição livre de vida, mana ou nível.

| Atributo | Vida inicial | Mana inicial |
| --- | --- | --- |
| 2 | 5 | 20 |
| 3 | 10 | 15 |
| 4 | 15 | 10 |
| 5 | 20 | 5 |

O personagem começa no **nível 0**. Depois da ativação da ficha, alterações do atributo e de efeitos mecânicos precisam da equipe. Nome, retrato e história continuam editáveis, passando pela moderação quando necessário.

A tabela de evolução do PDF é preservada: níveis 1, 2, 3, 6, 7, 9, 11, 13, 14 e 17 a 19 permitem aprimorar vida, mana ou habilidade existente; 4, 8, 12 e 16 concedem habilidade de classe; 5, 10 e 15 concedem especial; 20 permite classe ou especial. Conjuradores podem definir a primeira escola no nível 1; a segunda segue a aquisição de habilidade de classe, com limite de duas escolas. Combate e rolagens não entram nesta primeira versão do portal.

**Propostas para a simulação, não regras já estabelecidas:** 100 XP por nível, máximo inicial de nível 20; melhoria de vida ou mana de +5 por escolha. XP e magnitude dos aprimoramentos não estão definidos no PDF e devem ser calibrados pelo mestre antes de uso real.

## Missões e benefícios

Missões publicadas pela equipe definem ação, prazo, limite de participação e XP. O jogador solicita conclusão; a equipe ou uma regra confiável valida. Apenas eventos validados geram XP. Uma missão não pode premiar a mesma participação duas vezes, e a administração pode reverter concessões com registro de motivo. Não dar XP ilimitado por comentários, votos ou cliques.

Exemplos para testar: participar do Filmão com uma discussão validada (40 XP), missão criativa da semana (60 XP) e aventura/evento (XP definido pela equipe). O protótipo permite concluir os dois exemplos uma única vez e ver a passagem para o nível 1.

Benefícios sugeridos: molduras e títulos cosméticos, novos espaços de coleção e conquistas. Benefícios futuros podem ser configurados pela equipe. Cargo Guilder, prioridade no Filmão e benefícios de apoio permanecem associados ao apoio real, não ao XP. Nível de personagem, tempo de apoio e cargo são informações diferentes.

## Imagens sugeridas

As fontes abaixo foram verificadas no site dos autores, com licença CC0. São sugestões; não há importação automática de resultados de busca nem de material sem revisão.

| Estilo / classe sugerida | Fonte |
| --- | --- |
| Guerreiro, cavaleiro, paladino | [Knight Portrats — Shargon](https://opengameart.org/content/knight-portrats) |
| Mago, estudioso, bibliotecário arcano | [Fantasy Librarian Portrait — pennomi](https://opengameart.org/content/fantasy-librarian-portrait) |
| Aventureiros, bardo, ladino, explorador e classes livres | [RPG portraits — Buch](https://opengameart.org/content/rpg-portraits) e [2D RPG Character Portraits — Arcade Dream](https://opengameart.org/content/2d-rpg-character-portraits) |
| Orc e variantes de espécie | [Orc Portrait — pauliuw](https://opengameart.org/content/orc-portrait) |

O catálogo real terá retratos previamente selecionados e hospedados pela Guilda. Classe não restringe aparência, gênero, espécie ou retrato. Na simulação, brasões vetoriais leves permitem começar sem foto e os links abrem as sugestões externas.

## Integração real posterior

Tabelas separadas para identidade privada, personagens, habilidades propostas/aprovadas, catálogo de classes, missões, participações, eventos de XP e benefícios. Usar namespace `dc_`, migrações versionadas e uma flag para o novo cadastro. A ficha atual é migrada preservando medalhas, feitos e comentários.

O servidor valida sessão, limites, nomes, origem de ações e imagens. RLS impede leitura dos dados privados por outros membros e escrita de XP, nível, benefícios, aprovação ou cargo pelo jogador. O público lê somente uma projeção explícita do personagem aprovado. Upload em área de revisão privada e publicação após aprovação. Evolução calculada a partir do livro de XP, com concessão transacional e chave única por missão/participação. Alterações administrativas são auditadas.

Antes de publicar: testar dois membros tentando acessar dados um do outro, visitante, conta bloqueada, alteração indevida de XP/cargo, upload inválido, missão repetida e vazamento de nome/e-mail Google. A etapa privada interrompida deve ser retomável com os dados persistidos no servidor, nunca com dados pessoais em localStorage.

## Entrega desta etapa

1. Planejamento escrito antes da construção.
2. Simulação navegável: dados básicos → ficha → jornada → prévia pública.
3. Testes de celular, orçamento do atributo, nome/classe livres, retrato local, privacidade da prévia e XP sem repetição nos exemplos.
4. Arquivos organizados em `outputs/ficha-guilda` e rascunho em `public/rascunhos/ficha-guilda`. Backups sempre no disco D.
