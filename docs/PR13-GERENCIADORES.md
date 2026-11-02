# Eventos, pergaminhos e missões — PR13

## Uso pela administração

Abra Administração → Eventos e missões. O banco de pergaminhos permite escrever título, autor, história e selecionar o destino já preparado na wiki. Rascunhos arquivados continuam preservados.

Em Eventos, selecione os pergaminhos e um objeto interativo diferente para cada um. Defina início, fim ou duração em horas, XP por descoberta e bônus de primeiro lugar. Os horários do formulário são de Brasília. Os valores de XP começam em zero: escolha a recompensa antes de publicar.

A contagem regressiva aparece nas 24 horas anteriores ao início. Durante o evento, a Taverna mostra o tempo restante e o contador pessoal 0/x 📜. É possível alterar o encerramento após o início sem perder descobertas. Depois de haver descobertas, o início e os esconderijos não podem ser trocados; histórias já reveladas e créditos ficam registrados.

Encontrar conta imediatamente, pelo relógio e pela posição validados no servidor. O primeiro recebe o bônus configurado uma única vez. A história é liberada publicamente no destino da wiki escolhido. Os demais participantes ainda podem encontrar até o fim. “Guardar no arquivo” salva a cópia pessoal; o arquivo também permite consultar descobertas ainda não guardadas.

Missões manuais permitem nome, descrição, imagem opcional, comprovação por texto/foto/nenhuma, XP, público, datas e repetição única/diária/semanal/intervalo em horas. O XP é concedido automaticamente. Em Comprovações, o administrador pode revogar com motivo; o sistema desconta somente o XP daquela conclusão, uma única vez, mantendo histórico. Fotos ficam protegidas para o próprio membro e os administradores.

Estatísticas mostram descobertas, primeiros lugares, missões, revogações e participação nos jogos que já registram dados. Acertos da Palavra do Dragão são vitórias; tentativas são somadas nas vitórias registradas. Conclusões registradas são os lançamentos históricos com pontuação positiva. Os totais refletem o histórico existente, sem inventar registros de jogos anteriores.

## Catálogo preparado

Há 43 destinos de wiki e 29 objetos de cenário no catálogo inicial. Conteúdo, missões e agendas usam a administração e não exigem PR. Novos pontos de mapa ou novos objetos exigem implementação e atualização do catálogo. Após editar os dados de mapas/curiosidades, execute:

    node --experimental-strip-types scripts/generate-event-catalog.mjs

Confira o diff do catálogo antes de publicar. IDs já usados não devem ser renomeados sem migração.

## Publicação futura

PR autorizado pelo usuário; deploy manual pelo responsável. Procedimento:

1. Fazer backup dos volumes reais do PocketBase e da Taverna no disco D.
2. Atualizar site, servidor Colyseus e hooks do PocketBase juntos.
3. Aplicar as migrações pocketbase/pb_migrations/1791331233_event_management.js, 1791331234_filmao_no_dates.js, 1791331235_character_portrait_refresh.js, 1791331236_scroll_achievements.js, 1791331237_achievement_catalog.js 1791331238_sora_character.js e 1791331239_benan_danti_character.js ao iniciar o PocketBase atualizado, preservando o volume pb_data. As migrações não possuem reversão destrutiva. A segunda permite cadastrar sessões do Filmão sem datas; datas antigas ficam preservadas como histórico, sem prazo na interface.
4. No servidor Colyseus, configurar POCKETBASE_URL para o endereço interno do PocketBase. O docker-compose usa http://pocketbase:8090. O TAVERNA_SECRET deve ser o mesmo nos três serviços; não expor o segredo no navegador.
5. Testar descoberta, arquivo pessoal, wiki pública, missão com foto e revogação com duas contas de teste. Não copiar a base fictícia da demonstração para produção.

## Wiki e validação

As pinturas de continentes e da sede possuem cópias WebP, mantendo dimensões e PNGs originais: 15.807.069 → 2.936.766 bytes (81,4% menos nesses assets). Detalhes em docs/wiki-image-savings.json. As histórias reveladas são buscadas apenas para a página atual, após a renderização inicial.

Validação: 114 testes de portal passaram em execução serial, Astro sem erros/avisos (40 sugestões); build passou. Taverna com layout R02: 80 testes passaram. Testes reais em banco isolado cobrem concorrência do primeiro lugar, duplicidade, alteração de encerramento, foto protegida, repetição e revogação idempotente. A sala Colyseus valida proximidade e identidade no servidor. A prévia usa dados fictícios separados dos usuários reais.

## Correção de retratos

A migração 1791331235_character_portrait_refresh.js recalcula o retrato padrão pelo personagem atualmente vinculado, reparando URLs gerenciadas antigas. Fotos enviadas e URLs personalizadas são preservadas; contatos, papéis e vínculos não são alterados. O catálogo inclui Kavartu e a listagem de rankings consulta tanto arquivos enviados (avatar) quanto URLs de retrato (avatar_url). O retrato de Kavartu usa o primeiro quadro frontal da entrega aprovada kavartu-animacoes-20261101/entrega/poses/kavartu/frente-parado.png, com transparência e proporção preservadas. Os originais não foram alterados.

Feitos automáticos e novo mural de medalhas: ver docs/FEITOS-PERGAMINHOS.md. A migração1236 reconhece descobertas passadas sem duplicar concessões.

## Interface e personagens

Avisos de gincana mostram os detalhes inicialmente e minimizam após 6 segundos para cronômetro e contador pessoal. Toque reabre. O arquivo pessoal tem retorno visível à Taverna; a descoberta também permite fechar.

O painel de recados permanece aberto mesmo se a indicação do objeto mudar ou o teclado Android redimensionar a tela. Só o fechamento explícito ou a troca de cômodo o encerra. O foco inicial vai ao botão de fechar; o teclado abre quando o usuário toca no campo.

Sora (Gabriel Sorato) usa atlas R18 completo, especial musical, combate, dano e nocaute, porte médio e retrato frontal. A migração1238 protege vínculos existentes e interrompe em caso de conta ambígua. Fontes e hashes em SORA-INTEGRACAO.json.

Mollie foi normalizada pela menor escala anatômica existente (sentada de frente), preservando a âncora dos pés e a diferença natural entre poses; ver MOLLIE-ESCALA.json. Originais mantidos no D. Fonte central investigável por todos os lados e pontos atrás das duas cortinas do cinema, com seis frases por ponto.

## Galdrim com esfera e revisão final de escala

Galdrim agora usa a entrega gelo-20261102 concluída em IMAGENS DC: 75 poses corporais editadas, 22 expressões reaproveitadas e 151 entradas no atlas. Cajado e livro retirados; esfera flutuante de gelo. Animações, aliases, dono, chão340, density2 e porte médio (1,2×) preservados. O retrato pixel art frontal acompanha a mudança; fotos personalizadas permanecem intactas. Fontes, hashes e backup: GALDRIM-ESFERA-INTEGRACAO.json.

Revisão de 35 atlas e 5.129 entradas, incluindo pets e figurino temporário: limites, registro dos pés, portes e resíduos magenta opacos conferidos. Pequenos: 75% do médio, altos: 125%, pets com frações próprias. Rodoy natal usa a escala do Rodoy; a touca não aumenta o corpo. 29 atlas seguem idênticos à entrega revisada em 01/11; Sora, Benan Danti, Kavartu, Mollie, Galdrim e figurino natal conferidos nas revisões próprias. AUDITORIA-ESCALAS-20261102.json traz os detalhes. As armas, asas, efeitos e poses de queda não definem a altura do corpo.

## Benan Danti — Lucas Nunes Ogliari

Entrega concluída em IMAGENS DC: 35 folhas, 103 poses-chave e 159 entradas. Humano feiticeiro/bardo, porte médio (1,2×), pandeiro, ramo de erva-doce, expressões e ações de combate/dano/nocaute. A ação especial toca o pandeiro; não adiciona trilha de áudio. Retrato pixel art frontal disponível como padrão. Fontes/hashes: BENAN-DANTI-INTEGRACAO.json.

A migração 1791331239_benan_danti_character.js acrescenta o ID benan-danti e o associa somente à conta existente e aprovada de Lucas Ogliari (nome completo ou chave administrativa do cadastro). Conferência em produção foi somente leitura: Benan Danti/Lucas Nunes Ogliari, personagem em Aguardando personagem. A migração recusa ambiguidade, outro vínculo de Lucas ou personagem já pertencente a outra conta. Não cria usuários nem altera papéis, contato, tempo de apoio ou XP. Fotos personalizadas são preservadas. Atualizar site, Colyseus e hooks do PocketBase e aplicar também a migração 1239.

## Jardim: fonte animada e Aldabonero

A água da fonte usa a revisão R2, com 16 quadros em loop, 90 ms por quadro (1,44 s), jato, gotas em queda, impactos e ondas em expansão. A primeira revisão foi substituída após avaliação visual do usuário. Um patch estático registrado remove a água antiga antes da camada animada. Registro no fundo HD: ponto (1120,680), região 710×670, fonte de 2950×2132. A conversão para o mapa usa o mesmo retângulo em todos os quadros; pedras e gramado permanecem imóveis. O atlas 4×4 cabe em textura 4K, é carregado junto do jardim e anima somente a água. A preferência de movimento reduzido exibe o primeiro quadro. Saída/retorno ao cômodo remove e recria a camada sem acumular sprites.

A faca flutuante de Aldabonero foi retirada com ImageGen. A região corrigida foi composta sobre o PNG original para manter mão, corpo, pedestal e inscrição exatamente iguais. Arquivo novo em public/taverna/r10/estatua-aldabonero-sem-faca.png, com WebP e máscara/contorno atualizados; versão antiga preservada. Limites, escala, base de colisão e interações não mudam.

Fontes e edição da estátua: JARDIM-ANIMACAO-20261102.json. Revisão da fonte, hashes e backup: JARDIM-FLUXO-R2-20261102.json. Testes conferem 16 quadros e silhuetas distintos, envelope de água, pedras e exterior do patch preservados, registro e física idênticos; a remoção da faca preserva todos os pixels fora do recorte. Não acrescenta migrações; permanece necessário aplicar a 1239 por causa de Benan.
