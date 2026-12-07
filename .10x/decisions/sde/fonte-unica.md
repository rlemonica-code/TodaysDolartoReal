# SDE: fonte-unica

## O que foi construído (src/main.jsx)
- `ingest(key, raw)`: entrada única. Normaliza com `parse`, descarta ts inválido ou mais de 2 min no futuro, adiciona `(ts, ask)` em `intra[key]` e atualiza `latest[key]` (monotônico, `>=`).
- `latest`: substitui o antigo `live`. Persistido em `localStorage` (`dolar.latest`).
- `fetchShort()`: `USD-BRL/2` + `USD-BRLT/2`, com `allSettled`. Roda no início e a cada `round(12 / intervalo)` ciclos (~12 s).
- `fetchLive` e `fetchIntra` agora só chamam `ingest`.
- `lineOf(pts, latest)`: o gráfico corta pontos posteriores a `latest.ts` e força o ponto final `(latest.ts, latest.ask)`. Assim o último ponto do gráfico é sempre o mesmo valor dos cards.
- `<Age>`: "dado das HH:MM:SS · há N min" em cada card. Com o mercado aberto e o dado com mais de 5 min, mostra "Fonte atrasada" em laranja (`--late`).

## Desvios do plano
- Nenhum.

## Dívida técnica
- `addPts` reordena até 6000 pontos. Fica memorizado por `useMemo`, então só recalcula quando chega dado novo.
