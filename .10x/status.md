# Status — Painel do dólar (TodaysDolartoReal)

## Feature atual: fonte-unica
Bug: o gráfico intraday e os cards mostravam valores diferentes, e os cards ficavam atrasados.
Causa: cache separado por URL na AwesomeAPI (ver ADR-001).

| Fase | Estado |
|---|---|
| Brainstorm / aprovação | Concluído: usuário escolheu "Fonte única" em 07/12/2026 |
| Design (ADR-001, architect) | Concluído |
| Implementação | Concluído |
| Verificação (QA) | Concluído: 3/3 cenários |
| Entrega (GitHub Pages) | Publicado |

## Tarefas
- [x] ingest() + latest monotônico
- [x] Cards/título/Nomad/conversor leem latest
- [x] Polling extra de USD-BRL/2 e USD-BRLT/2
- [x] Horário e idade do dado por card, aviso > 5 min
- [x] Teste com endpoints simulados fora de sincronia
- [x] Publicar
