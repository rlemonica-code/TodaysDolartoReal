# Spec: redesign "Cédula" + cota adaptativa

> **Visual revertido em 07/12/2026 (11:47):** o usuário achou que o design anterior (placar preto/branco/vermelho) estava melhor. O design Cédula foi retirado; a parte de cota (ADR-002) continua valendo. O código da Cédula fica no commit e71dcae, caso seja retomado.

Aprovado pelo usuário em 07/12/2026: direção "Cédula" e "Chave grátis + cota".

## Público e função
O dono do painel acompanha o dólar no iPad (de pé ou deitado), muitas vezes de longe, para decidir quando comprar dólar ou carregar a Nomad. O primeiro olhar precisa responder: quanto vale 1 dólar agora e se o dado é confiável (atual ou atrasado).

## Tokens
| Nome | Claro | Escuro | Uso |
|---|---|---|---|
| papel | #E3EAE3 | #0E1E19 | fundo da página |
| nota | #EEF3EE | #142821 | superfície das cédulas |
| tinta | #143A2E | #DDE8E0 | texto, comercial |
| tinta-suave | #4E6B5F | #93AA9E | texto secundário |
| guilloche | #A9BFB1 | #2B4A3F | linhas de segurança |
| ocre | #7A4E12 | #D9A85A | turismo |
| azul | #234A72 | #8DB4DE | Nomad |
| selo | #A23A22 | #E0795F | alta do dólar, carimbo de atraso |
| verde | #1E6B47 | #6CCB97 | queda do dólar |

Tipos: Bodoni Moda (valores e títulos), Libre Franklin (texto e controles). Escala: 13 / 15 / 17 / 22 / 34 / herói clamp(64px, 9vw, 128px).

## Layout
```
iPad deitado                         iPad em pé / celular
┌ barra: Dólar hoje | status, cota | tema ┐   barra
┌──────── nota comercial ──┐┌ turismo ┐      nota comercial
│ US$ 1      guilloché    ││         │      ┌ turismo ┐┌ Nomad ┐ (celular: coluna)
│ R$ 5,6459               │├ Nomad ──┤      intraday
│ série = horário do dado  ││         │      30 dias
└──────────────────────────┘└─────────┘      conversor
intraday (largura total)
30 dias | conversor
ajustes
```
Alinhamento à esquerda. As notas têm cantos de 10px, moldura dupla e guilloché na cor da nota.

## Princípios
- O único elemento ousado é a nota comercial. Todo o resto fica sóbrio.
- O carimbo de atraso só aparece quando o dado está velho (mais de 5 min com o pregão aberto).
- Movimento: o número da nota "imprime" (opacidade 0.35→1 em 400 ms) só quando o valor muda; desligado com reduced-motion.
- Textos: frases curtas e diretas, sem separador "·", sem caixa alta, sem rótulos decorativos.
- Gráficos: linha de tinta com hachura de gravura embaixo; turismo em ocre.

## Cota (ADR-002)
Mostrada na barra de status: "Cota: 1.240 de 10.000 neste mês. Nova leitura a cada 72 s." Sem chave, aparece um aviso com o link de cadastro.
