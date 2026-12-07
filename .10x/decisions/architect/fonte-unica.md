# Architect: fonte-unica

Ver ADR-001.

## Componentes (src/main.jsx)
- `parse(o)`: normaliza qualquer item da API (de `last` ou da série) em `{bid, ask, high, low, pct, vari, ts}`.
- `ingest(series, quotes[])`: ponto único de entrada de dados.
  1. Descarta itens inválidos ou com ts mais de 2 min no futuro.
  2. Adiciona `(ts, ask)` aos pontos do gráfico (`intra`).
  3. Atualiza `latest[series]` se houver ts mais novo (monotônico).
- Os cards, o título, a Nomad e o conversor leem `latest`, nunca a resposta crua de um endpoint.
- O gráfico lê `intra`. O último ponto sempre corresponde a `latest`.

## Fluxo
- A cada 3 s: `last` → ingest.
- A cada 4.º ciclo (~12 s): `USD-BRL/2` + `USD-BRLT/2` → ingest.
- A cada 60 s: série de 100 pontos (ou 1500 com chave) → ingest.
- `last` e a série caem em `ingest` pelo mesmo caminho.

## Falhas
- Um endpoint falhar não apaga `latest`. O status só fica em erro se o `last` falhar.
- Atraso: mostrado por card (`há N min`), com aviso acima de 5 min com o mercado aberto.
