# Validação da simulação

- Fluxo conferido: dados privados → personagem → jornada → prévia pública.
- Os quatro atributos calculam vida/mana como 5/20, 10/15, 15/10 e 20/5.
- Classe livre testada: Cartógrafo de sonhos.
- Prévia pública sem nome privado, e-mail Google ou Discord.
- Filtro básico de nome e exigência de limitação da habilidade especial testados. Moderação real precisa da equipe e do servidor.
- Retrato PNG local carregado; retorno ao brasão testado.
- Missão de 40 XP e missão de 60 XP passam ao nível 1. Missão concluída desabilita nova recompensa.
- Aprimoramento de mana aumenta a ficha de 15 para 20; escolha única na simulação.
- Layout verificado em 320, 390 e 430 px; pequeno transbordamento dos brasões em 320 px corrigido com duas linhas.
- Sem erros de JavaScript capturados; sintaxe conferida com Node.
- Não existe persistência de cadastro, armazenamento local nem requisição de envio no protótipo. A verificação de privacidade é apenas visual, pois a integração de banco e autenticação ainda não faz parte desta simulação.
