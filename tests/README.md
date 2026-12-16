# Testes

- `*.test.mjs`: regras puras (cota, alarme, fases do dia). Gere o bundle com esbuild e rode com node (veja o cabeçalho de cada arquivo).
- `qa_*.py`: Playwright + Chrome com a API simulada e o relógio fixado (`page.clock.set_system_time`). Rode depois de `node build.mjs`.
