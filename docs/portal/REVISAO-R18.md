# Guilda R18 — publicação e conferência

O ranking de XP passa a listar somente membros fora da bancada. Todos os quadros têm acesso à lista completa; no resumo, a posição real do membro aparece abaixo quando ele está fora dos cinco primeiros.

O Salão destaca os aniversariantes do dia. O mural aceita um recado por autor/aniversariante/ano, permite atualizar e remover, e guarda as mensagens no perfil após a data. Dia e mês ficam no cadastro da conta, com opção de ocultar; o ano de nascimento não é publicado. O cadastro existente só é preenchido por correspondência única da lista conhecida. O membro pode corrigir sua data em Aniversários → Meu aniversário e privacidade.

Os avisos de aniversário são criados a partir das 08h de Brasília, no agendador de cinco em cinco minutos, para todas as contas ativas. O aviso aparece no site. Push depende da configuração já existente de Web Push e da inscrição de cada aparelho; não há promessa de entrega em um celular sem essa permissão.

## Publicar no Dokploy

1. Fazer merge desta PR na main.
2. Fazer build/deploy do Compose com os serviços **web, pocketbase e taverna** na mesma revisão. Atualizar só o frontend deixa os novos endpoints, catálogo e gestos sem o backend correspondente.
3. Manter os volumes existentes: `pocketbase_data` e `taverna_sede`. Não recriar o banco nem apagar os arquivos de posição.
4. Conferir os serviços saudáveis e abrir `/taverna` no host da Guilda.

As migrações adicionam aniversários, murais e novas opções de personagem. `TAVERNA_SECRET`, `TAVERNA_URL`, o perfil Compose da Taverna e as chaves de push continuam com sua configuração existente. A entrada agora exige conta ativa aprovada e personagem pronto vinculado; a antiga lista `TAVERNA_ALLOW` não restringe mais os membros. Um personagem novo sem correspondência única precisa ser vinculado em Administração → Personagens por um Mestre autorizado. Renomear a ficha depois não troca o vínculo.

`/taverna` usa os ambientes e o armazenamento de posições da V2, inclusive os pontos já salvos nela. `/tavernav2` permanece como endereço de comparação. A seleção temporária de outros personagens continua limitada aos dois Mestres autorizados, sem alterar o vínculo do membro.

## Artes e alturas

- 22 personagens/formas com atlas R18; cópias R12 e fontes externas preservadas.
- Regra de porte em `taverna/arte/ALTURAS-ELENCO.md`: médio = Galdrim atual, baixo = 75%, alto = 125%. A correção de enquadramento do Edgar preserva a mesma altura média visível.
- Expressões sobrepostas por alfa, sem apagar retângulo da cabeça; um único registro de pés/tronco. As folhas largas de ações são mantidas sem cortar a pose.
- Atlas com recorte de transparência e tamanho lógico fixo, carregados sob demanda. A transparência de roupas roxas não é confundida com fundo magenta.
- Roda T com nove gestos; combate, dano, nocaute e especial ficam em botões adicionais quando a arte está disponível. Fala usa a pose própria quando o personagem está parado. ARE usa a folha dos olhos; Troah e FPMilk usam suas ações particulares.
- Lista do que ainda falta: `taverna/arte/PENDENCIAS-R18.md`. As asas isoladas da Misty precisam de corpo sem asas para animação em camadas; não foram sobrepostas duplicadas.

Para reconstruir a partir do acervo preservado, com Python/Pillow/NumPy:

```sh
python scripts/taverna-hd/prepare-r18.py "CAMINHO/Assets-Personagens"
python scripts/taverna-hd/build-r18.py .local-taverna/r18-source .
```

As fontes permanecem fora do Git. Os arquivos `*-r18-origem.json` registram hashes, translações e alinhamentos. Uma fonte cujo hash mudou interrompe a montagem antes de substituir aquele personagem.

## Conferência

Conferir dois usuários com personagens diferentes, reconexão e retorno ao último ponto; vínculo não pode ser trocado por um membro. Verificar bancada fora do XP, ranking completo e linha da própria posição. Conferir data, mural com HTML tratado como texto, privacidade e recado preservado após o dia.

Validação local: Astro check e build; testes do portal; testes da Taverna nos mapas originais e R02; 726 comparações de alfa das expressões. A sessão atual não disponibilizou teste visual em navegador nem entrega push em aparelho real. Validar o aspecto final e a permissão de notificações após o deploy.

## Complemento — períodos e retratos

A revisão inclui agora a migração dos 36 registros de apoio com datas conhecidas: períodos abertos, preservação de linhas manuais e auditoria privada do crédito anterior substituído. Conta bloqueada ou correspondência ambígua não é alterada. A tela Apoios informa exceções da conferência. Cadastros sem telefone são permitidos para completar o contato depois.

Foram incluídos 29 retratos frontais dos personagens com modelo disponível, usados onde não existe imagem personalizada. Em Editar ficha → Retrato, o membro pode voltar para a arte padrão sempre que quiser. A identidade do personagem continua restrita à administração. A missão Doar sangue passa a indicar “(pode substituir por outro ato de caridade)”. Ver `CORRECOES-APOIOS-RETRATOS-R18.md`.
