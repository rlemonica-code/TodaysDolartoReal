# SDE: cota-e-cedula

## O que foi construído
- `src/budget.js` (ADR-002): `monthKey`, `marketSecondsLeft`, `planInterval`. 8 testes de unidade passando (ver qa/cota-e-cedula.md).
- `src/main.jsx` reescrito:
  - Contador mensal `dolar.usage`. `call()` soma 1 a cada requisição.
  - O polling lê `planInterval` a cada segundo e só busca com o pregão aberto, a aba visível, cota disponível e a API sem bloqueio.
  - Série intraday a cada 15 min de pregão. Histórico de 30 dias em cache por dia (`dolar.daily`).
  - Respostas 429/403 bloqueiam as leituras por 60 min e mostram aviso. Os outros erros usam backoff de 30 a 300 s.
  - Removida a série curta extra de ~12 s (ADR-001).
  - Avisos: sem chave (link de cadastro + botão "Colar chave"), cota no fim e erro da API.
  - Layout Cédula: `Note` (guilloché com rosácea e ondas, moldura dupla, "US$ 1", número de série = data e hora do dado, carimbo de atraso), uma nota grande para o comercial e notas menores para turismo e Nomad.
  - `DailyChart` com hachura. Textos sem separador "·".
- `src/session.jsx`: hachura de gravura sob a primeira série, fio pontilhado do último ponto até o rótulo de valor, textos em linguagem simples.
- `src/template.html`: tokens da spec, Bodoni Moda + Libre Franklin, layout responsivo (980 px e 620 px).

## Desvios da spec
- A nota Nomad não recebe carimbo de atraso, porque usa o mesmo dado do comercial e o carimbo ficaria repetido.
- A taxa da Nomad aparece com 4 casas (R$ 0,2978) para bater com o app.

## Dívida técnica
- O contador é por aparelho (ADR-002).
- As fontes vêm do Google Fonts. Sem internet, a página usa serifada e sans do sistema.

## Reversão do visual (07/12/2026, 11:47)
- A pedido do usuário, voltaram os componentes visuais de 8508e8a (Quote, Nomad, Chart, template). A lógica nova continua: cota e intervalo adaptativo, `ingest`/`latest`, avisos de chave e de cota, tratamento de 429/403 e histórico em cache.
- A linha da cota fica abaixo do status no topo. O intraday ficou sem hachura e manteve o fio pontilhado até o valor.
- A mesma QA de navegador passou em 9/9.
