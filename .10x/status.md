# Status — Painel do dólar (TodaysDolartoReal)

## Feature atual: fonte-unica
Bug: o gráfico intraday e os cards mostravam valores diferentes, e os cards ficavam atrasados.
Causa: cache separado por URL na AwesomeAPI (ver ADR-001).

| Fase | Estado |
|---|---|
| Brainstorm / aprovação | Concluído: usuário escolheu "Fonte única" em 07/12/2026 |
| Design (ADR-001, architect) | Concluído |
| Implementação | Em andamento |
| Verificação (QA) | Pendente |
| Entrega (GitHub Pages) | Pendente |

## Tarefas
- [ ] ingest() + latest monotônico
- [ ] Cards/título/Nomad/conversor leem latest
- [ ] Polling extra de USD-BRL/2 e USD-BRLT/2
- [ ] Horário e idade do dado por card, aviso > 5 min
- [ ] Teste com endpoints simulados fora de sincronia
- [ ] Publicar
