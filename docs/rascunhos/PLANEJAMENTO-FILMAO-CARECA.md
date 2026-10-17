# Filmão Careca - planejamento

Proposta de produto e design. Este planejamento acompanha a maquete enviada à branch de rascunhos; as novas regras ainda precisam ser implementadas no portal e no banco. A maquete ao lado usa filmes, notas e comentários ilustrativos.

## 1. A experiência

Um cineclube semanal da Guilda: um Guilder indica, a comunidade assiste e, no domingo às 12h, começa a conversa. Todos podem ler as páginas. Pessoas sem apoio podem comentar após entrar com Google, em uma área abaixo da conversa da Guilda.

O filme da semana ganha destaque no mural. O histórico segue a data da sessão, inicialmente do mais recente ao mais antigo, com opção de inverter. Cada cartão mostra sempre quem indicou, data da sessão, título, cartaz e média oficial. O ano de lançamento não define essa ordem.

**Confirmado:** comentários e notas continuam abertos nos filmes antigos depois da abertura inicial. A mudança de semana muda o destaque, sem encerrar a conversa anterior.

## 2. O ciclo semanal

| Momento | Comportamento |
| --- | --- |
| Escolha | Administração define o Guilder da vez; ele envia uma sugestão. |
| Preparação | Administração confirma o filme e a data; a próxima sessão fica visível para assistir. |
| Antes do domingo, 12h | Sinopse e indicação públicas; publicação de comentários e notas ainda bloqueada. |
| Domingo, 12h | Comentários e avaliações são liberados automaticamente. |
| Depois | A sessão permanece aberta e entra no histórico quando outra assumir o destaque. |

Horário: **America/Sao_Paulo**, mostrado na interface como horário de Brasília. A abertura usa data e hora completas; o servidor decide se a sessão está liberada. Não depender de relógio do visitante, página aberta ou clique manual do administrador. Não é necessário um job periódico para permitir os envios: basta comparar o horário atual com `opens_at` em cada requisição. O destaque semanal também pode ser calculado pelas datas.

**Sugestão para o rodízio:** fila transparente, uma pessoa por semana. O Guilder da vez envia título, ano/link de identificação e uma justificativa curta sem spoilers. Administração confirma os dados e o cartaz; a indicação não agenda uma sessão sozinha. Se não enviar a tempo, administração passa a vez ou usa uma indicação reserva. Data de corte, rodízio e possibilidade de repetir filmes são decisões a confirmar antes da implementação.

Para começar, proponho uma sessão por domingo e o próximo filme anunciado com antecedência para todos conseguirem assistir. O rodízio pode ser manual na primeira versão; não exige um algoritmo novo.

## 3. Mural público /filmaocareca

### Composição no computador

- Cabeçalho da Guilda com logo oficial e navegação.
- Título Filmão Careca e uma frase curta: “Um filme. Muitas versões da mesma história.”
- Sessão atual em uma faixa de destaque: cartaz à esquerda, título/sinopse e indicação ao centro, média e botão “Entrar na conversa”.
- Coluna principal com o próximo encontro e cartões do histórico. Busca por filme ou pessoa que indicou; ordem recente/antiga. Paginação, sem carregar tudo de uma vez.
- Na lateral direita, um quadro “Top filmes da Guilda” com os cinco primeiros, média, número de avaliações e link para o ranking completo. Esse quadro acompanha parte da rolagem, sem cobrir conteúdo.

### No celular

Uma coluna: sessão atual, próxima sessão, Top 5 compacto e histórico. O ranking completo abre por botão. Textos e controles continuam legíveis; nenhum painel flutua por cima dos comentários. “Guilda” e “Comunidade” viram links internos para localizar rapidamente os dois espaços.

### Cartão de filme

Data da sessão e número da edição; cartaz; título/ano; “Indicado por [nome + personagem]”; média de Dragões Carecas e quantidade de avaliações; total de comentários; estado “Conversa aberta” ou “Abre domingo, 12h”. Ausência de nota aparece como “Ainda sem avaliações”, nunca 0.

## 4. Página de cada filme

Ordem de leitura:

1. Voltar ao mural, data da sessão e cartaz.
2. Título, ano, sinopse e indicação destacada, com perfil do Guilder e sua justificativa sem spoilers.
3. Média oficial, quantidade de avaliações e distribuição de notas.
4. Área “Sua nota / Seu comentário”, adaptada ao acesso da pessoa e à abertura da sessão.
5. **Na mesa da Guilda:** comentários publicados por Guilders, primeiro, com acabamento de pergaminho e selo discreto.
6. **A conversa da comunidade:** comentários de quem não era Guilder na publicação, abaixo, com cartões mais simples e o mesmo cuidado de leitura.

Ambos os espaços mostram contagem e “Ver mais”. Inicialmente, cinco comentários por espaço evitam que o bloco da comunidade desapareça depois de uma lista enorme. Um link próximo ao início permite ir direto à comunidade. Menor destaque significa posição e acabamento diferentes; não significa texto escondido ou inacessível.

Comentários com spoilers têm conteúdo recolhido até “Mostrar spoiler”. Recomendo permitir várias mensagens por filme; a pessoa não precisa substituir sua avaliação para participar da discussão. Respostas em fio podem entrar depois, preservando o selo histórico de cada mensagem.

## 5. Destaque histórico dos Guilders

No **primeiro envio** de um comentário, o servidor grava se a pessoa tinha status de Guilder naquele instante. Esse atributo é histórico e não é enviado pelo formulário do usuário.

| Situação | Onde o comentário aparece |
| --- | --- |
| Era Guilder ao publicar; continua | Mesa da Guilda |
| Era Guilder ao publicar; deixou de apoiar | Continua na Mesa da Guilda; selo “Guilder à época” |
| Publicou sem apoio; virou Guilder depois | Comentário antigo continua na Comunidade |
| Deixou de apoiar e publica de novo | Nova mensagem aparece na Comunidade |
| Edita um comentário existente | Mantém o destaque registrado no primeiro envio |

Nome/personagem de quem indicou também recebem um registro da época. O cartão sempre identifica a indicação, mesmo que o perfil mude ou deixe de ser apoiador. O perfil atual pode continuar acessível pelo link. Para exclusão solicitada da conta, é preciso definir uma política específica de anonimização; ela é diferente de deixar de apoiar.

O destaque não protege mensagens de moderação: conteúdo removido deixa de aparecer, com motivo registrado para a administração. Deixar de apoiar, bloquear uma conta e remover uma mensagem são ações diferentes.

## 6. Notas e Top filmes

### Identidade da nota

Nome da unidade: **Dragões Carecas**. Cinco cabeças do **Tiamat chibi novo** substituem estrelas. Referência: `0000 - TIAMAT 02.png`, preservando rosto vermelho, olhos grandes e chifres curtos claros. Preenchimento colorido para a parte marcada; silhueta desaturada para o restante. Valor numérico sempre junto: “3,5 de 5 Dragões Carecas”. Isso mantém a escala compreensível mesmo quando o ícone está pequeno.

Proponho manter passos de **0,5**, como a base do portal: 0; 0,5; 1; ...; 5. Zero é uma nota válida e tem opção explícita. “Sem nota” é um estado diferente. Teclado e leitores de tela precisam ter alternativa numérica; cor sozinha não informa a nota.

### Média oficial

- Guilders ativos podem enviar ou editar sua nota depois da abertura.
- Uma nota oficial por pessoa/filme. Comentários são independentes e podem ser vários.
- Não apoiadores podem comentar; a proposta é que a média oficial permaneça exclusiva da Guilda. Uma nota da comunidade seria uma escala separada, caso vocês queiram depois.
- Nota publicada como Guilder permanece na média ao deixar de apoiar; a perda do apoio não apaga o histórico. A edição da nota fica disponível enquanto a pessoa tiver direito de avaliar.
- Uma conta admin só entra na média oficial se tiver elegibilidade de Guilder; administrar o portal não deve criar automaticamente um voto da Guilda.

### Ranking proposto

Top 5 por média oficial, com **mínimo de cinco avaliações** para entrar na disputa. Filmes com menos aparecem como “Em avaliação” no catálogo. Quantidade de votos sempre visível. Empates: média sem arredondamento, mais avaliações e data da sessão mais antiga. O limite de cinco é uma sugestão para evitar um único voto dominar o ranking; pode ser ajustado ao tamanho da Guilda.

Como filmes antigos seguem abertos, a média e o ranking podem mudar com novas notas. Na implementação, a alteração deve atualizar o ranking sem intervenção administrativa.

## 7. Permissões e moderação

| Pessoa | Ler | Comentar após abertura | Nota oficial | Enviar sugestão semanal |
| --- | --- | --- | --- | --- |
| Visitante sem login | Sim | Entra com Google primeiro | Não | Não |
| Conta sem apoio / Teleouvinte | Sim | Comunidade | Não | Não |
| Guilder ativo | Sim | Mesa da Guilda | Sim | Quando for sua vez |
| Administrador | Sim | Conforme elegibilidade histórica | Apenas se elegível como Guilder | Organiza e confirma |
| Conta bloqueada | Páginas públicas | Não | Não | Não |

Para permitir que novos não apoiadores participem, separar acesso à conversa da aprovação para ser Guilder. A proposta é que contas Google confirmadas e não bloqueadas possam comentar na comunidade mesmo com perfil ainda `pending`. Essa permissão limitada não libera painel, nota oficial ou indicação. Alternativa: primeira mensagem aprovada pela moderação, se surgir abuso.

Moderação básica: limite de tamanho, frequência de envios, opção de denunciar, remoção por administrador com motivo e auditoria. Ordenação interna inicial por data, com opção de recentes/antigos; curtidas e “mais úteis” podem entrar depois. Não é necessário mostrar e-mail ou informação financeira.

## 8. O que muda na base já preparada

1. **Sessões:** acrescentar `opens_at` com fuso, data da semana, identificador da edição e indicação histórica. `watch_deadline` deixa de fechar notas por padrão. Estados: prevista, aberta e cancelada; encerramento só em exceção administrativa explícita.
2. **Sugestões:** registrar autor, filme sugerido, justificativa, semana e estado (enviada, aprovada, recusada). Confirmar uma sugestão cria a sessão. Recomendo separar filme de sessão para um eventual reencontro não duplicar o catálogo nem os votos.
3. **Comentários:** nova tabela independente das avaliações; autor, filme/sessão, texto, spoiler, data de publicação/edição, elegibilidade histórica e moderação.
4. **Avaliações:** manter uma por pessoa/filme, com elegibilidade histórica; média pública e ranking não dependem do papel atual do autor.
5. **Indicação:** nome e personagem da época preservados junto do identificador do perfil.
6. **Permissões do banco:** gravar selo histórico pelo servidor/banco e impedir alteração pelo autor. Validar abertura também no banco para não permitir envio antecipado por uma API direta. Continuar sem expor e-mails nas consultas públicas.
7. **Administração:** fila/rodízio, aprovação de sugestões, calendário, substituição/cancelamento e moderação. Registrar mudança de quem indicou, sem trocar silenciosamente o crédito da indicação anterior.

O código atual junta nota e comentário e só libera Guilders em sessões dentro do prazo. Esta proposta precisa separar esses conceitos; não basta reorganizar as caixas na tela.

## 9. Ordem de execução

**Etapa 1 - estrutura e regras:** confirmar rodízio, antecedência, meio dragão e ranking; migrar sessões/comentários; implementar horário e selo histórico; criar permissões e testes.

**Etapa 2 - páginas:** mural cronológico com destaque e Top 5; detalhe do filme; comentários separados e notas do Tiamat; versões móvel, teclado e leitor de tela.

**Etapa 3 - operação:** sugestão do Guilder da vez, aprovação/calendário e moderação; filtros e ranking completo; testes com contas reais após ativar Google/PocketBase.

**Depois, se fizer sentido:** notificações de abertura, respostas em fio, curtidas e estatísticas pessoais. Notificação por e-mail não é necessária para abrir a discussão.

## 10. Verificações essenciais

- Domingo 11h59: envio bloqueado; 12h00: permitido, usando o horário de Brasília no servidor e banco.
- Segunda-feira: sessão atual e filmes antigos continuam abertos.
- Papel atual enviado no formulário não falsifica destaque ou voto oficial.
- Ex-Guilder mantém mensagem antiga no topo; nova mensagem vai à comunidade.
- Quem vira Guilder não promove retroativamente mensagens antigas.
- Editar comentário não recria data de publicação nem altera o selo histórico.
- Zero e meio dragão são válidos; duplicação de voto não altera a média.
- Comunidade e contas pendentes não avaliam nem acessam administração.
- Crédito da indicação continua após mudança de papel.
- Ranking calcula notas válidas sem excluir apenas por perda de apoio.
- Spoilers, paginação, moderação, formulário sem login e celular funcionam.

## 11. Direção de arte

Pergaminho claro, cabeçalho de madeira escura, dourado para a Guilda e vermelho do Tiamat para as notas. Títulos com uma fonte de livro/cinema; textos de conversa simples. Cartazes verticais grandes, moldura fina e espaçamento amplo. Sem textura pesada atrás do texto. Destaque da Guilda elegante, sem reduzir a legibilidade da comunidade.

Maquete navegável: `index.html`. Ícone de nota proposto: `assets/tiamat-chibi-nota.png`. A geração usa a folha nova de expressões chibi e foi feita com a ferramenta ImageGen integrada. A arte é provisória e precisa da revisão de vocês. Prompt completo em `PROMPT-TIAMAT.md`.
