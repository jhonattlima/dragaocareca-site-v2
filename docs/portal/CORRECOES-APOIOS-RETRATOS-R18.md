# Correções complementares R18

Os períodos confirmados do histórico são importados com o último trecho aberto. Períodos já registrados pelo administrador são preservados; só trechos não cobertos são adicionados. Crédito anterior dos membros conciliados passa a zero, com cópia em registro privado de auditoria. Não se inventa data para Kavartu/Tiamat nem se reativa conta bloqueada ou ex-membro. Marcos LoPan é Edgar, confirmado pelo usuário.

Contas sem contato podem ser pré-cadastradas com e-mail técnico aleatório e senha aleatória não divulgada; completar o contato na administração antes do login. Nenhum telefone é publicado no repositório.

Retratos frontais são usados apenas onde não há imagem personalizada. A ficha oferece “Voltar para a arte do meu personagem”; a identidade do personagem continua controlada pela equipe. Modelos ainda sem animação têm retrato, sem receber acesso prematuro à Taverna.

A missão mantém 75 XP, foto e intervalo de três meses, com o texto “(pode substituir por outro ato de caridade)”.

A migração de produção importa os períodos automaticamente. `DC_SUPPORT_IMPORT=0` é usado exclusivamente nos testes antigos para não misturar a lista real às fixtures; não definir essa variável como zero no deploy. Contas com nomes ambíguos ou bloqueadas ficam sem alteração, com situação registrada em `dc_support_reconciliation`, visível apenas à administração.

O quadro administrativo agora usa a mesma contagem de meses completos das medalhas, corrigindo a exibição que contava dois meses para um período iniciado no mês anterior. O recálculo automático executa a cada hora, usando a data de Brasília, sem depender do fuso do servidor.
