# Status — Painel do dólar (TodaysDolartoReal)

## Feature atual: cota-e-cedula
Pedido em 07/12/2026: resolver a "fonte atrasada" e melhorar o design.

| Fase | Estado |
|---|---|
| Brainstorm / aprovação | Concluído: "Chave grátis + cota" e design "Cédula" |
| Design (ADR-002, spec) | Concluído |
| Implementação | Concluído |
| Verificação (QA) | Concluído: unidade 8/8, navegador 9/9 |
| Entrega | Publicado no GitHub Pages |

## Pendente com o usuário
- Criar a chave gratuita em awesomeapi.com.br e colar em Ajustes (some o aviso e o cache).
- Se a cota real for de 100 mil (como diz a documentação), aumentar o limite em Ajustes.

## Histórico
- comparador (ADR-007): entregue em 16/12/2026. Turismo com IOF; ranking de 18 canais (viagem/investimento). Testes: cálculo 9/9; navegador 9/9 + regressão 9/9, 9/9, 8/8, 3/3, 10/10.
- reserva-uol (ADR-006): entregue em 16/12/2026. UOL por JSONP quando a AwesomeAPI falha, trava (>5 min no pregão) ou fica sem cota; não gasta cota; AwesomeAPI testada a cada 10 min. Testes: unidade 4/4; navegador 9/9 (+ regressão 9/9, 8/8, 3/3, 10/10).
- regra-dia-todo (ADR-005): entregue em 16/12/2026. Leituras em todas as fases do dia útil, gráfico com bordas flexíveis, sync às 19:32, front em módulos. Testes: fases 15/15; navegador 9/9, 8/8, 3/3, 10/10.
- sync-fechamento (ADR-004): entregue em 10/12/2026. Uma sincronização completa por pregão, às 18:32 ou na próxima abertura do painel. Unidade 6/6, navegador 9/9.
- alarme-queda (ADR-003): entregue em 07/12/2026. Queda do comercial vs fechamento de ontem, padrão R$ 0,10, aviso no painel aberto. Unidade 9/9, navegador 8/8.
- fonte-unica (ADR-001): entregue em 07/12/2026.
- cota-e-cedula (ADR-002 + spec Cédula): entregue em 07/12/2026.
- 07/12/2026 11:47: visual Cédula revertido a pedido do usuário. Voltou o design anterior com a lógica nova (cota, aviso de chave, aviso de atraso). QA 9/9.

2026-12-24: ADR-009 publicada — variação do dia contra o fechamento oficial da UOL (painel e widget com a mesma regra). Testes: reference 8/8, qa_referencia 5/5 e baterias anteriores.

2026-12-26: ADR-010 — quadro "Hora de comprar?". Testes: plan 11/11, qa_plano 14/14 e baterias anteriores.
