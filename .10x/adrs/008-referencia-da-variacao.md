# ADR-008: Uma referência só para a variação do dia

**Status:** Accepted (origem do fechamento substituída pela ADR-009) · **Data:** 2026-12-22

## Contexto
O usuário viu "alta" com o dólar caindo. Dados reais de 22/12 11:49: UOL 5,6461, −0,16% contra o fechamento anterior 5,6549.
A AwesomeAPI calcula a variação contra a última cotação de forex da noite anterior (5,6419 às 19:30), não contra o fechamento do pregão:
dava +0,34% às 10:27 e continuaria "em alta" com o dólar abaixo do fechamento.

## Decisão
A variação do dia (seta, %, R$ e o alarme de queda) é sempre bid − fechamento anterior, com o fechamento lido do resumo da UOL
(`/currency/summary?currency=1`, JSONP, sem gastar a cota), relido a cada 10 min. Resumo de hoje: fechamento = bid − variação; de um dia anterior: o próprio bid.
Sem referência para o dia da cotação, fica a variação da fonte.

## Alternativas
| Alternativa | Por que não |
|---|---|
| Usar o pctChange da AwesomeAPI | referência errada (forex da noite) |
| Fechamento do /daily da AwesomeAPI | mesmo problema: o último ponto do dia é o forex das 19:30 |

## Consequências
Um pedido JSONP a mais a cada 10 min. Se a UOL mudar a API, volta a variação da AwesomeAPI.
