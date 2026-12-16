"""QA do ADR-007: comparador de canais."""
import json, calendar, time
from playwright.sync_api import sync_playwright

PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
NOW = calendar.timegm(time.strptime('2026-12-16 15:00', '%Y-%m-%d %H:%M'))

def aq(bid, ask, ts, first=False, code='BRL'):
    o = {"bid": f"{bid:.4f}", "ask": f"{ask:.4f}", "high": "5.80", "low": "5.75", "pctChange": "0.2", "varBid": "0.0110", "timestamp": str(ts)}
    if first: o.update({"code": "USD", "codein": code})
    return o

def run(name, W, H, scheme, actions=None):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
        ctx = b.new_context(viewport={'width': W, 'height': H}, color_scheme=scheme)
        ctx.add_init_script("if(!sessionStorage.s){localStorage.setItem('dolar.cfg2',JSON.stringify({token:'k'}));localStorage.setItem('dolar.closesync',JSON.stringify({day:'2026-12-15',at:1}));sessionStorage.s=1}")
        pg = ctx.new_page(); errs = []
        pg.clock.set_system_time(NOW)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def handle(r):
            u = r.request.url
            if 'fonts.g' in u: return r.abort()
            t = NOW - 30
            if '/last/' in u: body = {"USDBRL": aq(5.7947, 5.7958, t, True), "USDBRLT": aq(5.75, 6.2016, t, True, 'BRLT')}
            elif '/daily/' in u: body = [aq(5.7, 5.71, NOW - i * 86400) for i in range(30)]
            else: body = [aq(5.7947, 5.7958, t - 60 * i) for i in range(1, 60)]
            r.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'Access-Control-Allow-Origin': '*'})
        pg.route('**/*', lambda r: handle(r) if any(k in r.request.url for k in ('awesomeapi', 'fonts.g')) else r.continue_())
        pg.goto(PAGE); pg.wait_for_timeout(3500)
        out = {}
        out['rank'] = pg.evaluate("() => [...document.querySelectorAll('.rank li')].map(li => li.querySelector('.rk-name b').innerText + ' = ' + li.querySelector('.rk-val b').innerText)")
        out['tur'] = pg.locator('.card.tur').inner_text()
        out['nomadCard'] = pg.locator('.card.nom .big').inner_text()
        if actions: actions(pg, out)
        out['over'] = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        pg.locator('.cmpx').screenshot(path=f'/home/claude/test/c-{name}.png')
        b.close()
    print(name, json.dumps(out, ensure_ascii=False)[:1400], errs); print('AFTER', out.get('rankAfterVal'))
    return out, errs

def act(pg, out):
    pg.get_by_role('button', name='Nomad Conta global (o seu nível do Nomad Pass)').first.click() if False else pg.locator('.rk-row', has_text='Nomad').first.click()
    pg.wait_for_timeout(300)
    out['nomadMore'] = pg.locator('.rk-more').inner_text()
    inp = pg.locator('.rk-more input').first
    inp.fill('1,0'); pg.wait_for_timeout(400)
    out['nomadCardAfter'] = pg.locator('.card.nom .big').inner_text()
    out['rankAfter'] = pg.evaluate("() => [...document.querySelectorAll('.rank li')].map(li => li.querySelector('.rk-name b').innerText)")
    out['rankAfterVal'] = pg.evaluate("() => [...document.querySelectorAll('.rank li')].map(li => li.querySelector('.rk-name b').innerText + ' = ' + li.querySelector('.rk-val b').innerText)")
    pg.get_by_role('button', name='Investir nos EUA').click(); pg.wait_for_timeout(300)
    out['invest'] = pg.evaluate("() => [...document.querySelectorAll('.rank li')].map(li => li.querySelector('.rk-name b').innerText + ' = ' + li.querySelector('.rk-val b').innerText)")
    pg.get_by_role('button', name='Gastar na viagem').click(); pg.wait_for_timeout(200)

a, e1 = run('ipad-light', 1180, 820, 'light', act)
d, e2 = run('ipad-dark', 820, 1180, 'dark')
m, e3 = run('iphone', 390, 844, 'light')
names = [x.split(' = ')[0] for x in a['rank']]
nomad_val = [x for x in a['rank'] if x.startswith('Nomad =')][0]
cash_val = [x for x in a['rank'] if x.startswith('Dólar em espécie')][0]
num = lambda s: float(s.split('R$')[1].strip().replace('.', '').replace(',', '.'))
checks = [
    ('Nomad no ranking = card da Nomad (US$ 1.000)', abs(num(nomad_val) / 1000 - float(a['nomadCard'].replace('R$', '').strip().replace(',', '.'))) < 0.0002),
    ('espécie mais cara que a Nomad (com IOF)', num(cash_val) > num(nomad_val)),
    ('card do turismo mostra o valor com IOF', 'Com IOF de 3,5%' in a['tur'] and '6,4187' in a['tur']),
    ('ranking em ordem crescente', [num(x) for x in a['rank']] == sorted(num(x) for x in a['rank'])),
    ('conta da Nomad aparece ao abrir, com taxa e IOF', 'comercial 5,7958 + 1,7% taxa de conversão + IOF 3,5%' in a['nomadMore']),
    ('editar a taxa da Nomad para 1,0 atualiza o card e o ranking com o mesmo valor', a['nomadCardAfter'].replace('R$','').strip() == '6,0586' and any(x.replace('\xa0', ' ') == 'Nomad = R$ 6.058,64' for x in a['rankAfterVal'])),
    ('cartão de spread zero continua o mais barato depois da edição', a['rankAfter'][0].startswith('Cartão de crédito Mercado Pago')),
    ('finalidade investir mostra canais de investimento', any('Avenue (investimento)' in x for x in a['invest']) and not any(x.startswith('Nomad =') for x in a['invest'])),
    ('sem vazamento e sem erros', all(o['over'] <= 0 for o in (a, d, m)) and not (e1 or e2 or e3)),
]
for c, ok in checks: print('PASS' if ok else 'FAIL', c)
print('TOTAL', sum(bool(ok) for _, ok in checks), '/', len(checks))
