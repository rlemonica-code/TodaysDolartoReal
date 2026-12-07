# QA: cota-e-cedula

## Testes de unidade: budget.js (8/8)
- Segundos de pregão até o fim de dezembro a partir de seg 07/12 11:30: 640.800 s em 19 pregões.
- Cota grátis (10 mil): uma leitura a cada 80 s.
- Plano pago (1 milhão): intervalo mínimo de 3 s.
- Cota quase no fim (9.600 usadas): para de ler.
- Sábado: calcula para os pregões seguintes.
- Depois do último pregão do mês: nada a ler.
- A virada do mês usa o horário de Brasília.

## Navegador (Playwright + Chrome, API simulada): 9/9
Tamanhos: iPad deitado 1180×820, iPad em pé 820×1180 (escuro) e iPhone 390×844.
- Sem vazamento horizontal e os números cabem nas notas.
- Sem erros de JavaScript.
- Sem chave aparece o aviso de chave; com chave ele some.
- Dado atrasado mostra o carimbo; dado recente não mostra.
- Cota no fim mostra aviso e para as leituras.
- O contador soma as requisições (5 ao abrir: last + 2 da série + 2 do histórico).

## Inspeção visual
Feita nas capturas. As fontes do Google ficam bloqueadas no ambiente de teste (aparece uma serifada parecida), então a fonte final só pode ser conferida no iPad.
