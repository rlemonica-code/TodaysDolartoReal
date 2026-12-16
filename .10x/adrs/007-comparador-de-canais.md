# ADR-007: Comparador de canais e correção do dólar turismo (IOF)

**Status:** Accepted
**Date:** 2026-12-16
**Feature:** comparador

## Context
O usuário perguntou por que o dólar turismo "com taxas" saía mais barato que a Nomad ("cálculos errados") e pediu várias alternativas para saber qual é a mais barata.
- **Causa do erro:** o turismo divulgado (UOL, Valor, AwesomeAPI) não inclui o IOF de 3,5% da compra em espécie, enquanto o valor da Nomad já inclui. O conversor antigo comparava venda turismo sem IOF com Nomad com IOF.
- **Pesquisa** (reports/Custo do dólar por canal.md, fora do repo):
  - IOF pelo Decreto 12.499/2025: 3,5% para gastar (conta global, cartão, pré-pago, espécie); 1,1% para remessa de investimento.
  - Todos os canais partem do dólar comercial de venda.
  - A fórmula multiplicativa reproduz o print da Nomad: 5,5918 × 1,017 × 1,035 = 5,8859.

## Decision
- `src/lib/channels.js`: custo por US$ = comercial × (1 + spread) × (1 + IOF) + tarifa fixa ÷ valor. Spread por faixa de valor quando existe (C6). Aceita número com vírgula.
- Catálogo com 18 canais, cada um com fonte, data da conferência e marca de "aproximado" quando a taxa não vem de página oficial:
  - **viagem:** Nomad (taxa, IOF e calibração dos Ajustes), Wise, C6, Santander, Inter, PicPay, XP, Avenue conta, espécie, cartões Mercado Pago, Nubank, Itaú e Santander, pré-pago;
  - **investimento:** Nomad Investimento, Avenue, Remessa Online, Wise Rende+.
- O dólar em espécie parte do **comercial**, com a margem da melhor casa pesquisada (2,7%) e o IOF de 3,5%. Assim não depende do turismo de cada fonte, que diverge: AwesomeAPI ≈ 1,07 × comercial, UOL ≈ 1,04 ×.
- O card de turismo mostra também "Com IOF de 3,5% (o que você paga)".
- `Comparator`: ranking do mais barato ao mais caro, finalidade (viagem ou investir), valor em US$, a conta aberta por canal e a taxa editável. As edições ficam salvas no aparelho; a Nomad edita os Ajustes.
- Ficaram fora: Revolut e contas em stablecoin (IOF zero sem confirmação em fonte primária, risco regulatório).

## Consequences
- O número de cada canal bate com o card (testado: a Nomad no ranking é igual ao card).
- As taxas mudam: a página diz a data da pesquisa e pede conferência no app. Revisar o catálogo periodicamente.
- Os cartões usam a cotação do emissor no dia da compra; o comparador aproxima com o comercial ao vivo.
