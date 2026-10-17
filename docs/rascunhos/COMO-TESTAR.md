# Como testar os rascunhos

Tudo está na branch **codex/portal-guilda**, dentro do PR #1 em rascunho. A main continua separada.

## Filmão: sem instalar nada

1. Abra https://github.com/rodrigomolina14/dc-taverna-top5/tree/codex/portal-guilda e entre com sua conta com acesso ao repositório.
2. Clique **Code → Download ZIP**. Extraia de preferência no disco D.
3. Na pasta extraída, abra **public/rascunhos/filmao-careca.html** com Chrome ou outro navegador. As artes estão embutidas, por isso o HTML funciona sozinho.
4. Alterne **Ver mural / Ver página do filme** e **Guilder / Comunidade / Visitante**. Teste a busca, a ordenação, notas de 0 a 5, spoilers e o comentário de demonstração.
5. Nenhum envio vai ao banco. Recarregar a tela apaga os comentários de demonstração.

O GitHub mostra o código do HTML; ele não executa a página dentro da visualização de arquivos. Para vê-la funcionando, baixe e abra o HTML. A URL localhost que foi mostrada na conversa só funciona no computador em que o servidor está rodando.

## Portal completo no computador

Requer Node.js 22.12 ou mais recente. Extraia o ZIP da mesma branch em uma pasta do D, abra um terminal nessa pasta e execute:

```sh
npm ci
npm run dev -- --background --host 0.0.0.0
```

Visite **http://localhost:4321/rascunhos/** para escolher a maquete ou as páginas do portal. Se a porta estiver ocupada, use a URL que o Astro informar. Para parar: `npx astro dev stop`.

O portal funciona em modo de preparação sem `.env`. Não use credenciais de produção nos testes. O login Google, perfis e gravação real precisam da configuração descrita em `docs/portal/ATIVACAO.md`. As regras semanais, os comentários da comunidade e o destaque histórico deste novo planejamento ainda são uma proposta na maquete; o catálogo `/filmaocareca` conserva a implementação inicial até essa integração.

## Testar no celular

Deixe o computador ligado com o servidor acima e conecte o celular à mesma rede Wi-Fi. Descubra o IPv4 do computador com `ipconfig` e abra **http://IP-DO-COMPUTADOR:4321/rascunhos/** no celular. Use o IPv4 da rede Wi-Fi, não localhost. Se o firewall pedir liberação, permita apenas em rede privada confiável.

O Filmão prioriza uma coluna, texto de leitura maior, campos de pelo menos 16px, botões de 44–48px, ranking entre o filme e o arquivo, comentários da Guilda acima dos comentários da comunidade e diálogo que cabe na tela. O portal também tem navegação que quebra em linhas, cartões em uma coluna e formulários adaptados. Telas de 320, 390 e 430px fazem parte da revisão.

## Uma URL para seu amigo acessar de qualquer lugar

O responsável pela hospedagem pode criar um ambiente de teste separado no Dokploy usando a branch **codex/portal-guilda**, com domínio de teste, volume próprio e `PORTAL_ENABLED=false` inicialmente. Siga `docs/portal/ATIVACAO.md` para infraestrutura e integração. Não reutilize o volume nem o banco de produção. Após publicar, abra **https://DOMINIO-DE-TESTE/rascunhos/**. Nenhuma hospedagem nova foi criada por este envio ao GitHub.

## Organização e remoção

- Maquetes: `public/rascunhos/`.
- Guias e planejamento: `docs/rascunhos/`.
- Adaptação do portal para celular: `src/portal/portal.css`.
- Portal existente: `src/pages/`, `src/portal/`, `pocketbase/` e `tests/portal/`.

Para retirar só as maquetes, remova `public/rascunhos/` e `docs/rascunhos/`: as páginas do portal não dependem delas. Para retirar também os ajustes de celular, reverta o commit de CSS. O PR segue em rascunho; revisão e merge são etapas posteriores.
