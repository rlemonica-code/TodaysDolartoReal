# ADR-004: Sincronização única no fechamento do pregão

**Status:** Accepted
**Date:** 2026-12-10
**Feature:** sync-fechamento
**Author:** 10x-Team

## Context
Fora do pregão o painel não faz leituras automáticas (ADR-002). O usuário pediu: "ao final do pregão ele deve atualizar uma única vez com todos os dados do dia".

## Decision
- `lastClosedSession(now, open, close, grace=2 min)` devolve o último pregão (seg–sex) já encerrado há pelo menos 2 min.
- Se esse dia ainda não foi sincronizado (`localStorage dolar.closesync`), o painel faz **uma** sincronização, com 5 requisições:
  1. `last`: última cotação.
  2. Série sequencial do dia (`?start_date=AAAAMMDD&end_date=AAAAMMDD`) para comercial e turismo, com 1500 pontos com chave (cobre o pregão inteiro de 570 min) ou 100 sem chave.
  3. Histórico de 30 dias, já com o fechamento do dia.
- O gatilho roda no ciclo de 1 s com a aba visível: às 18:32 com o painel aberto, ou na próxima abertura do painel.
- Ela é marcada como feita só se a série do dia vier com sucesso. Se falhar, tenta de novo em 5 min.

## Alternatives Considered
| Alternativa | Por que não |
|---|---|
| Leitura lenta a cada 15 min fora do pregão | O usuário pediu uma única atualização no fechamento |
| Sincronizar só com o painel aberto às 18:32 | O iPad pode estar fechado; a sincronização na próxima abertura cobre esse caso |

## Consequences
- O gráfico do dia fica completo mesmo que o painel tenha ficado fechado durante o pregão (com chave).
- Sem chave, a série traz só os últimos 100 minutos do dia.
- Feriados não são detectados. Num feriado, a sincronização pega o último dado disponível, o que não causa problema.
