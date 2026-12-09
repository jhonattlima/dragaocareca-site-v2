# Seyffert e Kandrik — integração local de 08/12/2026

Importados os dois pacotes finais de animação de 07/12, preservando os PNGs,
WebPs e JSONs dos atlas sem refazer ou alterar os desenhos. O manifesto JSON
ao lado registra as fontes, hashes e retratos derivados da pose frontal pronta.

Os hashes de PNG/WebP conferem os bytes originais. Para os JSONs, o manifesto
declara `checksumEncoding: utf8-lf`: a conferência normaliza somente CRLF para
LF, pois o Git faz essa conversão entre Windows e Linux. O hash bruto do JSON
original continua registrado em `sourceSha256`; conteúdo, coordenadas e demais
metadados não são alterados ou excluídos da conferência.

Cada personagem tem 172 entradas no atlas, quatro vistas nativas, caminhada,
aceno, sentar, beber, comemorar, falar, combate, dano, nocaute e onze expressões
nas vistas frontal e laterais. Os sprites usam o contrato existente de 512×384,
density2, baseline340 e bodyHeight84, sem mudança de protocolo.

- Seyffert: paladino humano, porte médio, mesma altura visual do Galdrim.
- Kandrik: kobold ladino, porte baixo, 75% da altura média; a cauda não define altura.

O painel de administração passa a oferecer os dois personagens. A API inclui
os IDs válidos `seyffert` e `kandrik`. A migração explícita
`010-guild-december-characters` prepara os vínculos das contas atuais confirmadas
no catálogo público: André Seyffert (`snj41hcmt40srr7`) e Kandrik/Marcos Ribas
(`0477f469521b66f`). Não se faz associação por nome parcial.

Essa migração não roda em startup ou request, depende da009 e não altera os
checksums anteriores. Preserva fotos customizadas, XP, apoio, contatos e demais
dados; conflitos de propriedade abortam toda a transação. Contas ausentes em um
banco novo são relatadas em `missing`, sem criar usuários; nesses casos o admin
faz o vínculo posteriormente. O banco real não foi alterado.

Na publicação futura, site, API e servidor Colyseus precisam receber o mesmo
catálogo. O operador deve ensaiar a migração010 em cópia isolada, revisar os
campos `assigned`/`missing` e fazer backup antes da aplicação aprovada. Não usar
as migrações históricas do PocketBase para estes vínculos.
