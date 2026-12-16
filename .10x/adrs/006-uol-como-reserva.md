# ADR-006: UOL como fonte reserva, sem gastar a cota da AwesomeAPI

**Status:** Accepted
**Date:** 2026-12-16
**Feature:** reserva-uol

## Context
O usuário pediu: "caso a fonte original trave, ele deve buscar na fonte do UOL sem gastar os acessos do awesome".
- Na primeira tentativa (03/12), o navegador bloqueou a UOL por CORS.
- A página da UOL (economia.uol.com.br/cotacoes/cambio) carrega os dados por **JSONP** de `https://api.cotacoes.uol.com`. JSONP é um `<script>`, então funciona de qualquer origem, sem CORS.
- Endpoints testados em 16/12/2026 às 09:02:
  - `/currency/intraday/list?currency=1&fields=bidvalue,askvalue,maxbid,minbid,variationbid,variationpercentbid,openbidvalue,date&jsonp=cb`: comercial, um ponto por minuto (09:00 e 09:01), `date` = AAAAMMDDhhmmss em horário de Brasília.
  - `/currency/summary?currency=3&fields=...&jsonp=cb`: turismo de verdade (venda 5,9963 em 15/12 17:00), diferente do turismo da AwesomeAPI (comercial × 1,07).
  - `/currency/list`: 1 = Dólar Comercial, 3 = Dólar Turismo.
- A UOL não tem cota nem chave. É uma API não documentada, e pode mudar sem aviso.

## Decision
1. **A AwesomeAPI segue como principal.** A UOL só entra quando a AwesomeAPI "trava":
   - a última leitura da AwesomeAPI deu erro, a API foi bloqueada ou a cota acabou; ou
   - num momento de mercado ativo, o dado mais novo da AwesomeAPI está velho: mais de 5 min no pregão, mais de 45 min nas outras fases.
2. **Em modo reserva:**
   - A UOL é lida a cada 30 s no pregão e a cada 60 s nas outras fases. Ela não conta na cota.
   - A AwesomeAPI passa a ser tentada só a cada 10 min, só para saber se voltou. É o mínimo para sair do modo reserva sozinho.
3. Os dados da UOL entram pelo mesmo `ingest` (ADR-001). Vale o mais recente pelo horário, e cada valor guarda a fonte (`src`).
4. **Turismo:** no modo reserva, se o turismo da AwesomeAPI também estiver velho, entra o turismo da UOL (código 3). O card mostra "fonte: UOL", porque a metodologia é outra.
5. **Status:** mostra "Ao vivo pela UOL (reserva)" e explica o motivo.

## Alternatives Considered
| Alternativa | Por que não |
|---|---|
| UOL como fonte principal | O usuário pediu a UOL como reserva; API não documentada |
| Proxy (Cloudflare Worker) para a UOL | O JSONP resolve sem servidor |
| Parar a AwesomeAPI de vez no modo reserva | Nunca voltaria sozinha; 1 tentativa a cada 10 min gasta pouco |

## Consequences
- Se a AwesomeAPI cair, travar no cache ou estourar a cota, o painel continua ao vivo pela UOL.
- O turismo pode "pular" ao trocar de fonte, porque as metodologias diferem; o card mostra a fonte.
- Risco: a UOL pode mudar ou fechar o endpoint. Nesse caso o painel continua só com a AwesomeAPI.
