# ADR-010: Quadro "Hora de comprar?"

**Status:** Accepted · **Data:** 2026-12-26

## Contexto
O usuário quer que o painel diga se é momento oportuno, na média ou de não comprar, com as faixas que ele trouxe (5,55 / 5,75 / 5,90), compras mensais e atenção ao calendário.

## Decisão
Regra pura em `src/lib/plan.js`, aplicada à venda do comercial, com faixas editáveis e guardadas no aparelho. Entre 5,75 e 5,90 (intervalo que o texto dele não definia): só a compra do mês, sem adiantar. Plano: 40-50% do total na zona oportuna; senão, o que falta dividido pelos meses de jan/2027 ao mês do prazo (máx. 8). Com o alarme ligado, um aviso por dia ao entrar na zona de compra. Datas do Fed de 2027 fixas no código (federalreserve.gov); atualizar em dez/2027.

## Alternativas
| Alternativa | Por que não |
|---|---|
| Sinal automático por média móvel ou indicador técnico | passa por previsão; as regras são do usuário |
| Repetir o texto inteiro na tela | longo, e dizia que a conta global tem IOF menor, o que é falso desde o Decreto 12.499/2025 (3,5% para todos) |

## Consequências
O "Já comprei" é atualizado à mão. As faixas envelhecem: precisam ser revistas quando o patamar do dólar mudar.
