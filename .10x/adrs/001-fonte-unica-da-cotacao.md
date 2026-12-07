# ADR-001: Fonte única da cotação (leitura mais recente entre todos os endpoints)

**Status:** Accepted
**Date:** 2026-12-07
**Feature:** fonte-unica
**Author:** 10x-Team (Architect + Staff Engineer)

## Context
O painel lê três endereços da AwesomeAPI:
- `/json/last/USD-BRL,USD-BRLT`: alimentava os cards;
- `/json/USD-BRL/N` e `/json/USD-BRLT/N` (série sequencial): alimentavam o gráfico intraday.

Sem chave, a API guarda cada URL em cache separado. Medição real em 07/12/2026, às ~11:18 (horário de Brasília):

| URL | timestamp do dado | venda |
|---|---|---|
| last USD-BRL | 11:06:27 | 5,6813 |
| last USD-BRLT | 11:06:27 | 6,07889 |
| USD-BRL/5 | 10:34:23 | 5,6811 |
| USD-BRL/3 | 11:12:28 | 5,6459 |
| USD-BRLT/5 | 11:18:29 | 6,04658 |

Resultado: os cards e o gráfico mostravam momentos diferentes, e os cards podiam ficar mais de 10 minutos atrás da série.

## Decision
Toda resposta da API, de qualquer endereço, vira uma observação `{bid, ask, high, low, pct, vari, ts}` por série (comercial e turismo).
- Os cards, o título, a Nomad e o conversor usam a observação de **maior timestamp** já vista: o estado `latest`, que nunca anda para trás.
- O gráfico recebe todas as observações como pontos `(ts, ask)`. O último ponto do gráfico é, portanto, o mesmo valor dos cards.
- Para ter mais chances de pegar um dado recente, cada ciclo lê o `last` (a cada 3 s). A cada ~12 s também lê `USD-BRL/2` e `USD-BRLT/2`, e a cada 60 s lê a série de 100 pontos.
- Cada card mostra o horário do dado e há quanto tempo ele chegou, e avisa quando o dado tem mais de 5 min com o mercado aberto.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Só igualar o fim do gráfico ao card | Mudança mínima | Continua mostrando dado atrasado quando o `last` trava | Escolha do usuário: fonte única |
| Driblar o cache com parâmetros aleatórios na URL | Poderia trazer dado mais novo | Testado: `?_=` não mudou o resultado; seria usar a API fora do combinado | Não funciona e não é o uso previsto |
| Chave da API | Tira o cache | Depende de cadastro do usuário e tem cota mensal | Continua opcional em Ajustes; complementa esta decisão |

## Consequences
### Positive
- Os cards e o gráfico sempre batem.
- Os cards ficam tão atualizados quanto o endereço mais recente.
- O atraso do dado fica visível.

### Negative
- Mais requisições: 2 a mais a cada ~12 s.
- A máxima e a mínima do dia vêm da observação mais recente, que pode ser da série e não do `last` (os campos são os mesmos).

### Risks
- Se um endpoint devolver um timestamp futuro ou errado, ele "ganha" para sempre. Mitigação: ignorar timestamps mais de 2 min à frente do relógio do aparelho.

## Dependencies
- Formato de resposta da AwesomeAPI (campos bid/ask/high/low/varBid/pctChange/timestamp, presentes nos dois tipos de endpoint).
