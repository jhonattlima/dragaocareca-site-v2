# Montagem dos sprites R12

Os atlas derivados ficam em `public/taverna/sprites/*-r12.*`. As bases anteriores continuam intactas.

Para reconstruir, use Python com Pillow e NumPy:

```powershell
python scripts/taverna-hd/build.py CAMINHO_DO_PACOTE_DE_POSES CAMINHO_DO_REPOSITORIO
```

O pacote deve conter `manifesto-producao.json`, `poses/` e as 14 folhas aceitas de cada personagem listado em `characters.json`. Não use candidatas rejeitadas em `historico/` ou apenas os pedidos planejados. A lista aprovada não inclui Vico ou os demais membros removidos.

A montagem lê o pacote sem modificá-lo, verifica os hashes, remove magenta apenas nos derivados em que o manifesto declara esse fundo e monta 77 quadros únicos por personagem. O perfil esquerdo continua espelhado e pode inverter acessórios. `native-framing.json` normaliza somente as duas folhas antigas em enquadramento nativo.

Expressões mantêm a posição, o corpo e o alfa da pose parada. O encaixe usa escala uniforme e uma âncora da cabeça neutra, registrada em `head-alignments.json`. A composição fica limitada à silhueta original: não se apagam retângulos, cabelo, ombros ou pescoço. Mudanças de expressão não alteram a amostragem dos pixels do corpo.

Cada célula tem 256×256 pixels e densidade 2; a arte em pé tem 168 pixels antes do fator de porte, em vez dos aproximadamente84 anteriores. A densidade é compensada no cliente para aumentar detalhe sem dobrar o personagem. Homens, elfos, owlianos, tieflings e portes similares recebem1,2; raças pequenas1,0; Gus/anão1,1. As armas e asas têm margem própria para não encolher o corpo.

As fontes completas permanecem no backup no D e no pacote artístico compartilhado. A produção precisa apenas dos atlas publicados; Python não é necessário no servidor.
