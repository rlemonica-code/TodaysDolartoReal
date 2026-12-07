# ADR-002: Cota mensal da API e intervalo de leitura adaptativo

**Status:** Accepted
**Date:** 2026-12-07
**Feature:** cota-e-cedula
**Author:** 10x-Team (Architect + Staff Engineer)

## Context
- A página de preços da AwesomeAPI (consultada em 07/12/2026) informa 10 mil requisições gratuitas por mês, com cache sem chave e sem cache com chave. Ao atingir o limite, o acesso é bloqueado. A documentação de API key ainda fala em 100 mil, então os dois números divergem.
- O painel lia o `last` a cada 3 s (cerca de 1.200 requisições por hora) e ainda a série curta a cada ~12 s. Isso esgota 10 mil em menos de um dia de pregão.
- O usuário escolheu: chave gratuita com controle de cota.

## Decision
1. **Contador mensal** (`localStorage dolar.usage = {m: 'AAAA-MM', n}`): toda requisição HTTP soma 1, e o contador zera quando muda o mês (horário de Brasília).
2. **Limite configurável** em Ajustes. O padrão é 10.000; quem assinar o plano pago muda para 1.000.000. Ficam reservados 5% para recarregar a página.
3. **Intervalo adaptativo**, só com o pregão aberto e a aba visível:
   `intervalo = clamp(segundosDePregaoRestantesNoMes / (saldo − consumoPlanejado), mínimo, 600 s)`
   - `segundosDePregaoRestantesNoMes`: soma dos pregões (seg–sex, abertura–fechamento) daqui até o fim do mês.
   - `consumoPlanejado`: série intraday (2 requisições a cada 15 min de pregão) + histórico diário (2 por dia).
   - O mínimo é o "intervalo mínimo" de Ajustes (padrão 3 s).
4. **Fora do pregão**: nenhuma leitura automática, só uma ao abrir a página. O histórico de 30 dias fica em cache local e é baixado uma vez por dia.
5. **Removido**: a série curta extra a cada ~12 s (ADR-001), que era um gasto alto para driblar o cache. Com a chave, não é mais necessária.
6. **Esgotou** (saldo ≤ 0 ou HTTP 429/403): as leituras automáticas param, e a página mostra quando a cota volta (dia 1º) e como aumentar o limite.
7. **Transparência**: o topo mostra "Cota: X de Y neste mês" e o intervalo atual. Sem chave, um aviso explica como obter uma.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Intervalo fixo de 90 s | Simples | Desperdiça a cota no início do mês e estoura em meses longos; não aproveita o plano pago | Não se adapta |
| Manter 3 s | Sensação de tempo real | Bloqueio da API em horas | Inviável na cota gratuita |
| DolarApi (Investing.com) | Sem cadastro | Em 07/12 respondia com dado de 04/12 | Mais atrasada que a AwesomeAPI |

## Consequences
### Positive
- A cota dura o mês inteiro, e a frequência de leitura aumenta sozinha no plano pago.
- O usuário vê o gasto da cota e o motivo do intervalo.

### Negative
- Na cota gratuita, o dado chega a cada ~1–2 min durante o pregão, não a cada 3 s.
- O contador é por aparelho. Outro aparelho com a mesma chave não entra na conta.

### Risks
- O limite real pode ser 100 mil (documentação) ou 10 mil (preços). Mitigação: padrão conservador de 10 mil, editável.

## Dependencies
- ADR-001 (fonte única): continua valendo; muda só a frequência.
