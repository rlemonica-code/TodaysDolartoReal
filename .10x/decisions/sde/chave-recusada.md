# Chave recusada (28/12/2026)
- Defeito: com resposta 401 o painel dizia só "bloqueou as leituras" e esperava 1 h, mesmo depois de trocar a chave.
- Correção: aviso próprio com botão "Trocar chave"; a troca libera as leituras na hora. Sem mudança de arquitetura (sem ADR).
- Teste: tests/qa_chave_recusada.py (4/4). Demais testes sem regressão.
