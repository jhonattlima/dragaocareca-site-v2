# Home e personagens — complementos do PR #8

Esta entrega acrescenta ao mesmo PR as apresentações públicas dos nove personagens, a correção da sobreposição do carrossel e a retirada dos selos DC que apareciam sobre os personagens na abertura da home.

## Home

Os selos foram removidos da marcação da home, preservando o logo, os números dos episódios e o selo do formulário de pergaminhos. As artes originais, os enquadramentos aprovados de Aurin/Galdrim e a navegação do site permanecem.

O carrossel mantém três cópias da lista para rolagem contínua. Cada grupo agora reserva a largura integral dos cartões com colunas de grid explícitas; a largura dos cartões usa a mesma variável responsiva. Isso elimina a dependência da medição intrínseca de grupos flex com filhos definidos apenas por flex-basis, compatível com a sobreposição relatada. Os textos quebram dentro de cada cartão. As setas usam a distância efetivamente renderizada entre cartões, incluindo o espaçamento mobile e pixels fracionários de zoom.

## Apresentações

/personagens reúne o elenco; /personagens/<slug> mostra a arte, o intérprete, uma descrição curta e episódios relacionados. Os links da home abrem essas páginas. Os textos foram parafraseados a partir do catálogo/créditos oficiais e das identidades já confirmadas pelo usuário. A origem completa das fichas antigas e seus atributos não foram recuperados; nenhum atributo numérico foi inventado. Detalhes e lacunas em FONTES-PERSONAGENS-R15.md. Essas páginas não alteram as contas, vínculos de personagens ou permissões da Guilda.

## Validação e publicação

Build e checagem de tipos são executados para esta versão; a suíte do portal cobre também os nove perfis públicos e seus links. A home publicada não pôde ser inspecionada pelo acesso automatizado (HTTP403), e o controle de navegadores local retornou "Local browser use is disabled in Work settings". Portanto a conferência visual em Chrome/Edge, Firefox e Safari, com níveis variados de zoom, continua pendente. Não afirmar garantia de compatibilidade universal ou que o defeito foi atribuído a um navegador específico.

Após o merge do PR #8, reconstruir os serviços seguindo REVISAO-R13.md e REVISAO-R14.md, com backup e preservação dos volumes. Este complemento de home não adiciona migrações; as anteriores do PR continuam necessárias. O deploy permanece a cargo do responsável. Conferir a seção de personagens e a ausência dos selos DC na abertura; testar desktop/mobile, zoom, setas e arraste após publicar.
