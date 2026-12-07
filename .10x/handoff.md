# Handoff

**De:** Architect → **Para:** SDE

Implementar ADR-001 em `src/main.jsx`. Todo dado passa por `ingest()`, e a UI lê `latest`. Testar com mocks em que `last`, a série curta e a série longa devolvem timestamps diferentes: os cards devem mostrar o mais novo e coincidir com o último ponto do gráfico.

Build: `node build.mjs` gera `index.html` (React embutido). Testes visuais: `/home/claude/test/shot*.py` (Playwright com rotas simuladas).
