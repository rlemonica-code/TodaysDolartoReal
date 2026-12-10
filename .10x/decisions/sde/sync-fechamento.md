# SDE: sync-fechamento (ADR-004)

## O que foi construído
- `src/session.jsx`: `lastClosedSession(now, open, close, grace=2)`.
- `src/main.jsx`:
  - `closeSync` (`dolar.closesync`) e `doCloseSync(day)`: série do dia com `start_date`/`end_date` (1500 pontos com chave), mais `last` e o histórico de 30 dias. Marca como feito só se a série vier; se falhar, tenta de novo em 5 min.
  - Gatilho no ciclo de 1 s. Ao abrir o painel com um fechamento pendente, as leituras iniciais ficam para a sincronização, sem pedidos duplicados.
  - O topo mostra "dados do pregão de DD/MM completos (sincronizado às HH:MM)" com o pregão fechado.

## Testes
- Unidade (`lastClosedSession`): 6/6 (madrugada, folga de 2 min, pregão aberto, sábado, segunda antes da abertura).
- Navegador: 9/9 (pede a série do dia com 1500 pontos, guarda ≥ 500 pontos, marca o dia, não repete ao recarregar, não marca quando a série falha).
