# SDE: alarme-queda (ADR-003)

## O que foi construído
- `src/alarm.js`: `dropInfo` (queda = −varBid; fechamento de ontem = bid − varBid), `levelToFire` (um aviso por nível por dia, só leitura do dia) e `makeBeeper` (Web Audio, desbloqueado no toque).
- `src/main.jsx`:
  - Faixa "Alarme de queda" abaixo dos cards: limiar editável (padrão 0,10), ligar/desligar, "Testar aviso" e barra de progresso até o limiar.
  - Quando dispara: faixa fixa no topo com "Entendi", bipes a cada 10 s (até 6×), título da aba "▼ Dólar caiu R$ X" e notificação do sistema quando permitida.
  - O nível já avisado fica salvo em `dolar.alarm`.
- `src/template.html`: estilos `.alarm`, `.meter`, `.alert`, no visual atual (preto/branco/verde).

## Testes
- Unidade (alarm.js): 9/9.
- Navegador: 8/8 (dispara em −0,10; não repete ao recarregar; −0,05 não dispara e mostra 50% na barra; desligado não dispara; botão de teste; sem erros nem vazamento, incluindo o iPhone).

## Limitações
- Só avisa com o painel aberto na tela (escolha do usuário). O som depende do volume e do modo silencioso do iPad.
