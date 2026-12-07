# QA: fonte-unica

Teste: Playwright + Chrome com a API simulada (`qa_fonte_unica.py`, fora do repositório), 1180×820.

| Cenário | Esperado | Resultado |
|---|---|---|
| Endpoints fora de sincronia (last −12 min, série curta comercial −6 min, série longa −44 min, turismo −30 s), reproduzindo a medição real de 07/12 | Cards = leitura mais nova (5,6459 / 6,0466); fim do gráfico igual; comercial marcado como atrasado | PASS |
| Só o `last` responde, atrasado 12 min | Cards = last; aviso de atraso; intraday vazio (1 ponto) sem erro | PASS |
| `last` é o mais novo | Cards = last; sem aviso | PASS |

Sem erros de JavaScript em nenhum cenário.

## Riscos restantes
- Se todos os endpoints ficarem presos no cache, o painel continua atrasado, mas agora mostra quanto. Solução: a chave da API.
