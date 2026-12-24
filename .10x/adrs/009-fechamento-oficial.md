# ADR-009: Variação contra o fechamento oficial

**Status:** Accepted · **Data:** 2026-12-24 · Substitui a origem da referência da ADR-008

## Contexto
A ADR-008 deduzia o fechamento anterior de "bid − variação" do resumo da UOL. Esse valor oscila (22/12: 5,6549 deduzido, 5,6554 oficial) e em dia sem pregão o resumo vem com variação 0.

## Decisão
Usar a série de fechamentos da UOL (`/currency/interday/list/years/?currency=1`, JSONP, sem gastar a cota), guardar os 15 últimos e comparar cada cotação com o último fechamento anterior ao dia dela. Releitura a cada hora. Vale para card, seta e alarme; é a mesma regra do widget.

## Alternativas
| Alternativa | Por que não |
|---|---|
| Continuar deduzindo do resumo | a referência se mexe durante o dia |
| /daily da AwesomeAPI | último ponto é o forex das 19:30, não o pregão |

## Consequências
Resposta maior (~5 anos) uma vez por hora. Se a UOL falhar, valem os fechamentos guardados (até 8 dias) e depois a variação da fonte.
