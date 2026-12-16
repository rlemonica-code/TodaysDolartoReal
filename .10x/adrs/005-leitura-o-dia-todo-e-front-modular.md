# ADR-005: Leitura em todas as fases do dia útil, gráfico com bordas flexíveis e front em módulos

**Status:** Accepted (substitui partes do ADR-002 e do ADR-004)
**Date:** 2026-12-16
**Feature:** regra-dia-todo

## Context
Às 08:14 de 16/12 o usuário viu o painel parado: "não está retornando os valores em real time… a regra do fechamento do pregão está muito restrita". A pesquisa (reports/Cotação dólar em tempo real.md, fora do repo) mostrou:
- O feed da AwesomeAPI é de forex e muda fora do pregão. Em 15/12 havia pontos até 19:43, e em 16/12 havia pontos das 06:56 às 08:11.
- O pregão de dólar na B3 vai das 09:00 às 18:30 (pré-abertura às 08:55). Sem pregão em 24, 25 e 31/12/2026 e em 01/01/2027.
- À noite o preço quase não muda; o forex para de sexta ~19:00 até domingo ~21:00.
- `main.jsx` tinha 665 linhas misturando dados, regras e telas.

## Decision
1. **Fases (`src/lib/schedule.js`):**
   - pregão: intervalo pela cota (ADR-002).
   - pré-abertura e pós-fechamento (±60 min): a cada 5 min.
   - noite e feriado da B3: a cada 30 min.
   - fim de semana do forex (sex 19:30 → dom 21:00): sem leitura automática.
   - Sempre há uma leitura ao abrir a página.
2. **Cota:** `planInterval` reserva as leituras fora do pregão (cerca de 54 por dia útil) e desconta os feriados.
3. **Sincronização do fim do dia:** às 19:32 (fechamento + 60 + 2 min), para incluir o pós-fechamento.
4. **Gráfico (`IntradayChart`):** cada dia útil vai de min(09:00, 1º dado ≥ 08:00) até max(18:30, último dado ≤ 19:30). Fora dessa janela os pontos são cortados, então não aparece a "linha branca" da madrugada.
5. **"Fonte atrasada"** só aparece no pregão.
6. **Front em módulos:**
   - `lib/` (format, storage, api, time, schedule)
   - `hooks/` (useMarketData, useAlarm, useTheme, useWakeLock, useWidth)
   - `components/` (StatusPanel, Cards, IntradayChart, LineChart, AlarmPanel, Converter, Settings)
   - `App.jsx`
   - Ordem da página: status no topo, cotações, gráfico do dia, alarme e conversor, 30 dias, ajustes agrupados.

## Alternatives Considered
| Alternativa | Por que não |
|---|---|
| Ler só no pregão (recomendação do relatório) | É exatamente o que o usuário achou restrito |
| Ler a cada X s o dia todo | Estoura a cota de 10 mil |
| Proxy com Cloudflare Worker para esconder a chave | A chave fica só no aparelho do usuário (localStorage), não no repositório; fica como opção futura |

## Consequences
- O painel nunca fica "parado" num dia útil; o status diz o que está acontecendo e quando é a próxima leitura.
- Gasta cerca de 1.200 requisições por mês fora do pregão, o que deixa o pregão com uma leitura a cada ~30 a 90 s na cota de 10 mil.
- A lista de feriados precisa ser atualizada a cada ano (`HOLIDAYS` em `lib/time.js`).
