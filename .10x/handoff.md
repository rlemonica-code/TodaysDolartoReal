# Handoff

**Último papel:** QA → entrega concluída (cota-e-cedula).

- Os dados seguem a ADR-001 (fonte única) e a ADR-002 (cota mensal e intervalo adaptativo). O design segue `.10x/specs/2026-12-07-cedula-design.md`.
- Se o usuário reclamar de atraso: veja a barra do topo ("Cota da API: X de Y, uma leitura a cada N s") e o carimbo nas notas. Sem chave, o cache explica o atraso; com chave, confira se o limite em Ajustes bate com o plano.
- Build: `node build.mjs`. Nunca editar `index.html` à mão.
- Testes: `budget.js` tem testes de unidade (ver qa/cota-e-cedula.md). Os testes de navegador usam Playwright com a API simulada.
