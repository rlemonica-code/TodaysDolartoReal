# Painel da chave da AwesomeAPI (2026-12-16)

Pedido: colar a chave estava ruim no iPad (campo de senha, sem retorno de que funcionou).

Feito:
- `src/lib/key.js`: `extractKey` aceita a chave pura, "Chave:sk_…", comando curl, ?token= ou x-api-key; `maskKey`; `testKey` (1 leitura de USD-BRL; ok / bad 401-403 / quota 429 / net).
- `src/components/ApiKey.jsx`: botão grande "Colar chave" (área de transferência), campo de texto com colar direto, teste antes de salvar, chave recusada não substitui a atual, estado com chave mascarada + Testar / Trocar / Remover.
- Banner "Sem chave" abre direto no painel.
- Testes: tests/key.test.mjs (14/14), tests/qa_chave.py (23/23, claro, escuro e 375 px).

Segurança: a chave nunca entra no repositório; fica em localStorage (`dolar.cfg2.token`). Num site estático a chave vai na URL das leituras, então quem inspecionar o tráfego do aparelho a vê.
