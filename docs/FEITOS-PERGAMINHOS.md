# Feitos de pergaminhos e medalhas no perfil

- **Caçador de Pergaminhos — Comum, cinza:** encontrar qualquer pergaminho numa gincana ativa, sem precisar ser primeiro nem guardar a cópia no arquivo.
- **Primeiro Descobridor — Incomum, verde:** ser o primeiro a descobrir um dos pergaminhos. Não exige vencer a gincana inteira.

São feitos permanentes, concedidos uma única vez por conta, automaticamente na mesma transação da descoberta. Não concedem XP adicional: o XP continua sendo o valor configurado no evento. Uma nova descoberta do mesmo membro não duplica a medalha. Quem chegar primeiro ganha as duas na primeira participação.

A migração 1791331236_scroll_achievements.js cria os dois feitos e reconhece descobertas anteriores a partir do histórico, preservando concessões já existentes. IDs estáveis: scrollfind00001 e scrollfirst0001. A administração pode editar nome, descrição e arte pelo catálogo de feitos. Desativar um deles interrompe futuras concessões desse feito. Feitos já concedidos e suas imagens não são substituídos por esta migração.

No perfil, a área Insígnia e feitos apresenta somente medalhas de 80px, sem texto sobre a arte. Mouse mostra os detalhes; clique ou toque fixa a janela. Fechar, Escape ou toque fora dispensam. Os detalhes incluem nome, raridade, descrição e data de conquista quando houver. A janela fica na camada superior e é posicionada dentro da tela. O teclado acessa cada botão e abre com Enter/Espaço. Artes já enviadas pelo administrador são usadas; se um feito não tem arte, um símbolo nativo com a cor de raridade evita deixar o espaço vazio.

Paleta: Comum cinza, Incomum verde, Raro azul, Épico roxo, Lendário âmbar. A forma/símbolo e o rótulo nos detalhes acompanham a cor. As artes atuais do catálogo não foram apagadas nem redesenhadas automaticamente. O catálogo completo de feitos continua exibindo as descrições para consulta.

## Artes

Ferramenta: ImageGen integrada (sem CLI). PNGs originais preservados no D:/CODEX/Assets/20261102-feitos-pergaminhos. Arquivos do site, transparentes e sem texto, 256×256 WebP: public/guild/achievements/cacador-pergaminhos.webp e primeiro-descobridor.webp. Produzidos para leitura em miniatura; originais inspecionados visualmente antes da conversão.

Prompts usados:

1. Create one single compact fantasy RPG achievement medal icon for a Brazilian medieval guild website. Achievement concept: finding any hidden parchment scroll, 'scroll hunter', COMMON rarity. No words, no letters, no digits. Square composition, transparent alpha background. A thick aged silver-gray metal round medallion rim and a dark charcoal inset. Central very large ivory parchment rolled at top and bottom, with a simple magnifying-glass motif over the lower right corner. Flat front view, restrained polished hand-painted RPG inventory art, strong clean silhouette, minimal details, strong light/dark contrast, thick outlines, no tiny inscriptions. Subtle brushed metal, NOT pixel art. Palette dominant silver-gray #a6abb0 and charcoal #29313a, ivory parchment. Art fills 85% of canvas, isolated, no extra floating objects, no ground shadow. Must remain recognizable at 48px. No gold rim, no green elements, no text.

2. Create one single compact fantasy RPG achievement medal icon for a Brazilian medieval guild website. Achievement concept: being the FIRST PERSON to discover a hidden parchment scroll, UNCOMMON rarity. No words, no letters, no digits. Square composition, transparent alpha background. A thick emerald-green enamel and aged steel round medallion rim, dark forest green inset. Central very large ivory parchment rolled at top and bottom, topped with a simple prominent three-point crown and one bright small sparkle to symbolize first discovery. Flat front view, restrained polished hand-painted RPG inventory art, strong clean silhouette, minimal details, strong light/dark contrast, thick outlines, no tiny inscriptions. Subtle metal/enamel material, NOT pixel art. Palette dominant emerald green #38945b, dark forest #153e2a, ivory parchment; crown pale silver. Art fills 85% of canvas, isolated, no extra floating objects, no ground shadow. Must remain recognizable at 48px. No gold rim, no text.

Publicação: aplicar a migração nova junto dos hooks e do site. Até aprovação do próximo PR, permanece local. Não copiar dados fictícios da prévia para produção.

## Catálogo ampliado — migração1237

Maria Fifi (incomum, olho/caderno) e Fez o primeiro Feito da guilda (épico, estrela/laurel) ganham novas artes sem texto. Nomes, raridades, arquivos enviados e concessões existentes ficam preservados; badge_image_url é uma sobreposição visual editável pelo administrador. Prompts completos: PROMPTS-MEDALHAS-CATALOGO.json.

Novos feitos automáticos: **Primeira Missão** (comum): primeira missão/desafio concluído; **Crítico da Taverna** (incomum): primeira avaliação de filme, inclusive nota zero; **Explorador de Histórias** (raro): descobrir cinco histórias diferentes, sem contar a mesma história duas vezes. A migração reconhece histórico existente. Não há XP adicional nem concessões duplicadas. Desativar a definição suspende futuras concessões.

O novo padrão já está no perfil, acessível por mouse, teclado e toque; o catálogo mantém as descrições para consulta.
