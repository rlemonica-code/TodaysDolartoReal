# ADR-003: Alarme de queda do dólar comercial

**Status:** Accepted
**Date:** 2026-12-07
**Feature:** alarme-queda
**Author:** 10x-Team (Architect + Staff Engineer)

## Context
O usuário pediu um aviso quando o dólar cair R$ 0,10. Escolhas dele: referência = fechamento de ontem; cotação = comercial; aviso no painel aberto, sem servidor.

## Decision
- **Queda do dia** = `−varBid` da leitura mais recente do comercial (`latest.com`, ADR-001). A API calcula o `varBid` contra o fechamento anterior, e o fechamento de ontem = `bid − varBid`. O mesmo número já aparece no card ("no dia").
- **Limiar** configurável (padrão R$ 0,10). O alarme toca ao cruzar 1×, 2×, 3×… o limiar (−0,10, −0,20…), uma vez por nível por dia. O nível já avisado fica salvo em `localStorage` (`dolar.alarm`) e zera quando o dia muda.
- Só conta leitura do próprio dia (horário de Brasília), para o dado de ontem não disparar o alarme de hoje.
- **Aviso:** faixa fixa no topo, bipes por Web Audio (repetidos a cada 10 s, no máximo 6 vezes, até tocar em "Entendi"), título da aba alterado e notificação do sistema quando o navegador permite.
- O áudio no iPad só funciona depois de um toque do usuário. Por isso o botão "Ligar alarme" desbloqueia o áudio e pede a permissão de notificação, e o botão "Testar aviso" confirma que o som sai.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Robô no GitHub Actions + Telegram/e-mail | Avisa com o painel fechado | Precisa de segredos, bot e configuração; gasta cota | O usuário escolheu o aviso no painel aberto |
| Referência = valor ao ligar o alarme | Simples | Muda a cada vez que liga | O usuário escolheu fechamento de ontem |

## Consequences
- **Positivo:** sem servidor, funciona já, e o número bate com o card.
- **Negativo:** com o painel fechado ou o iPad bloqueado, não há aviso. O aviso também chega com o atraso da leitura (~80 s com a cota grátis, ADR-002).
- **Risco:** o iOS pode silenciar o áudio no modo silencioso. A faixa visual e o título continuam aparecendo.
