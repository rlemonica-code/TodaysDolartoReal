// node tests/channels.test.mjs (depois de gerar /tmp/channels.bundle.mjs a partir de src/lib/channels.js)
import { CATALOG, costPerUsd, rank } from '/tmp/channels.bundle.mjs';
let f = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) f++; };
const near = (a, b) => Math.abs(a - b) < 0.0005;
const by = (id) => CATALOG.find((c) => c.id === id);
// Print da Nomad de 03/12: 5,5918 × 1,035 × 1,017 = 5,8859
ok(near(costPerUsd(by('nomad'), { com: 5.5918 }, 1000).unit, 5.8859), 'Nomad reproduz o print do app: 5,8859');
// Espécie: comercial × 1,027 × 1,035 (IOF incluído)
const cash = costPerUsd(by('cash'), { com: 5.7958 }, 1000).unit;
ok(near(cash, 5.7958 * 1.027 * 1.035), 'espécie inclui IOF de 3,5%: ' + cash.toFixed(4));
ok(cash > costPerUsd(by('nomad'), { com: 5.7958 }, 1000).unit, 'espécie sai mais cara que a Nomad nível 3 (o erro antigo era o contrário)');
ok(near(costPerUsd(by('c6'), { com: 5 }, 500).spread, 0.9) && near(costPerUsd(by('c6'), { com: 5 }, 1000).spread, 0.85) && near(costPerUsd(by('c6'), { com: 5 }, 6000).spread, 0.75), 'C6: spread cai com o valor (0,90 / 0,85 / 0,75)');
const rem = costPerUsd(by('remessa'), { com: 5 }, 100);
ok(near(rem.unit, 5 * 1.014 * 1.011 + 5.9 / 100), 'tarifa fixa da Remessa Online é dividida pelo valor');
const r = rank(CATALOG, { com: 5.7958 }, 1000, 'viagem');
ok(r[0].pos === 1 && r.every((x, i) => i === 0 || x.cost.unit >= r[i - 1].cost.unit), 'ranking em ordem crescente de custo');
ok(r.every((x) => x.purposes.includes('viagem')) && !r.some((x) => x.id === 'avenue-inv'), 'finalidade "viagem" não mistura canais de investimento');
ok(r[r.length - 1].id === 'card-santander', 'mais caro para viagem: cartão Santander (6% + IOF)');
ok(near(costPerUsd({ ...by('nomad'), spread: '1,0', iof: '3,5' }, { com: 5.7958 }, 1000).unit, 5.7958 * 1.01 * 1.035), 'taxa digitada com vírgula ("1,0") vale 1%, não 0%');
process.exit(f ? 1 : 0);
