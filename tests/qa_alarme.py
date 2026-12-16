"""QA do ADR-003: alarme de queda."""
import json, time
from playwright.sync_api import sync_playwright

PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
NOW = 1797433200  # qua 16/12 12:00 BRT (pregão)

def q(bid, ask, vari, ts, first=False, code='BRL'):
    o = {"bid": f"{bid:.4f}", "ask": f"{ask:.4f}", "high": "5.70", "low": "5.55", "pctChange": f"{vari / 5.68 * 100:.3f}", "varBid": f"{vari:.4f}", "timestamp": str(ts)}
    if first: o.update({"code": "USD", "codein": code})
    return o

def run(name, vari, alarm_on, W=1180, H=820, reload=False, click_test=False, token='k'):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
        ctx = b.new_context(viewport={'width': W, 'height': H})
        ctx.add_init_script("if(!sessionStorage.s){localStorage.setItem('dolar.cfg2',JSON.stringify({token:'%s',alarmOn:%s,alarmDrop:'0,10'}));sessionStorage.s=1}" % (token, 'true' if alarm_on else 'false'))
        pg = ctx.new_page(); errs = []
        pg.clock.set_system_time(NOW)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def handle(r):
            u = r.request.url
            if 'fonts.g' in u: return r.abort()
            bid = 5.6814 + vari; t = NOW - 30
            if '/last/' in u: body = {"USDBRL": q(bid, bid + 0.001, vari, t, True), "USDBRLT": q(bid - 0.04, bid + 0.4, vari, t, True, 'BRLT')}
            elif '/daily/' in u: body = [q(5.6, 5.61, 0, NOW - i * 86400) for i in range(30)]
            else: body = [q(bid, bid + 0.001, vari, t - 60 * i) for i in range(50)]
            r.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'Access-Control-Allow-Origin': '*'})
        pg.route('**/*', lambda r: handle(r) if ('awesomeapi' in r.request.url or 'fonts.g' in r.request.url) else r.continue_())
        pg.goto(PAGE); pg.wait_for_timeout(3500)
        if reload: pg.reload(); pg.wait_for_timeout(3500)
        if click_test: pg.get_by_role('button', name='Testar aviso').click(); pg.wait_for_timeout(800)
        res = pg.evaluate("""() => ({ alert: document.querySelector('.alert') ? document.querySelector('.alert').innerText.replace(/\\n/g,' | ') : null,
            title: document.title, alarm: document.querySelector('.alarm').innerText.replace(/\\n/g,' | '),
            meter: document.querySelector('.meter i').style.width, fired: localStorage.getItem('dolar.alarm'),
            over: document.documentElement.scrollWidth - document.documentElement.clientWidth })""")
        pg.screenshot(path=f'/home/claude/test/a-{name}.png')
        b.close()
    print(name, res, errs)
    return res, errs

r1 = run('caiu-010-ligado', -0.10, True)
r2 = run('caiu-010-recarregou', -0.10, True, reload=True)
r3 = run('caiu-005-ligado', -0.05, True)
r4 = run('caiu-010-desligado', -0.10, False)
r5 = run('teste-iphone', -0.05, False, W=390, H=844, click_test=True)
checks = [
    ('queda de 0,10 com alarme ligado mostra o aviso', r1[0]['alert'] and 'caiu R$ 0,1000' in r1[0]['alert']),
    ('título da aba muda', r1[0]['title'].startswith('▼ Dólar caiu')),
    ('aviso salvo como nível 1 de hoje', r1[0]['fired'] and '"level":1' in r1[0]['fired']),
    ('recarregar a página não repete o aviso', r2[0]['alert'] is None),
    ('queda de 0,05 não avisa e mostra quanto falta', r3[0]['alert'] is None and 'faltam R$ 0,0500' in r3[0]['alarm'] and r3[0]['meter'] == '50%'),
    ('alarme desligado não avisa', r4[0]['alert'] is None),
    ('botão de teste mostra aviso de teste', r5[0]['alert'] and 'Teste do aviso' in r5[0]['alert']),
    ('sem erros e sem vazamento', all(not r[1] and r[0]['over'] <= 0 for r in [r1, r2, r3, r4, r5])),
]
for c, ok in checks: print('PASS' if ok else 'FAIL', c)
print('TOTAL', sum(bool(ok) for _, ok in checks), '/', len(checks))
