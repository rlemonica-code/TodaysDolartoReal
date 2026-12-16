"""QA do ADR-004: sincronização única no fechamento."""
import json, time, calendar, math
from playwright.sync_api import sync_playwright

PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
NOW = 1797420000  # qua 16/12 08:20 BRT (pré-abertura)
# último pregão encerrado (relógio real: qui 10/12 07:xx -> qua 09/12)
DAY = '2026-12-15'; YMD = DAY.replace('-', '')
D0 = calendar.timegm(time.strptime(DAY + ' 12:00', '%Y-%m-%d %H:%M'))  # 09:00 BRT

def q(bid, ask, vari, ts, first=False, code='BRL'):
    o = {"bid": f"{bid:.4f}", "ask": f"{ask:.4f}", "high": "5.72", "low": "5.67", "pctChange": "-0.07", "varBid": f"{vari:.4f}", "timestamp": str(ts)}
    if first: o.update({"code": "USD", "codein": code})
    return o

def run(name, fail_series=False, pages=1):
    urls = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
        ctx = b.new_context(viewport={'width': 1180, 'height': 820})
        ctx.add_init_script("if(!sessionStorage.s){localStorage.setItem('dolar.cfg2',JSON.stringify({token:'k'}));sessionStorage.s=1}")
        pg = ctx.new_page(); errs = []
        pg.clock.set_system_time(NOW)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def handle(r):
            u = r.request.url
            if 'fonts.g' in u: return r.abort()
            urls.append(u.split('awesomeapi.com.br')[1])
            if '/last/' in u: body = {"USDBRL": q(5.7069, 5.7074, -0.004, D0 + 570 * 60 - 20, True), "USDBRLT": q(5.6636, 6.1068, -0.004, D0 + 570 * 60 - 20, True, 'BRLT')}
            elif '/daily/' in u: body = [q(5.6, 5.61, 0, NOW - i * 86400) for i in range(30)]
            elif 'start_date=' + YMD in u:
                if fail_series: return r.fulfill(status=503, body='{}', headers={'Access-Control-Allow-Origin': '*'})
                tur = 'BRLT' in u
                body = [q(5.70, (6.10 if tur else 5.70) + 0.01 * math.sin(i / 40), 0, D0 + 60 * i) for i in range(570, -1, -1)]
            else: body = []
            r.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'Access-Control-Allow-Origin': '*'})
        pg.route('**/*', lambda r: handle(r) if ('awesomeapi' in r.request.url or 'fonts.g' in r.request.url) else r.continue_())
        res = []
        for k in range(pages):
            if k == 0: pg.goto(PAGE)
            else: urls.clear(); pg.reload()
            pg.wait_for_timeout(6500)
            res.append(pg.evaluate("""() => ({ sync: localStorage.getItem('dolar.closesync'),
              quota: document.querySelector('.statusbox').innerText, phase: document.querySelector('.st-sub').innerText,
              pts: (JSON.parse(localStorage.getItem('dolar.intra')||'{"com":[]}').com||[]).length,
              chart: !!document.querySelector('section.panel .fig svg') })"""))
            res[-1]['urls'] = list(urls)
        pg.screenshot(path=f'/home/claude/test/f-{name}.png')
        b.close()
    print(name, json.dumps(res, ensure_ascii=False)[:900], errs)
    return res, errs

a, ea = run('sincroniza-e-recarrega', pages=2)
c, ec = run('serie-falha', fail_series=True)
first, second = a
checks = [
    ('pede a série do dia 09/12 (comercial e turismo)', sum(('start_date=' + YMD) in u for u in first['urls']) == 2),
    ('com chave pede 1500 pontos', any('/USD-BRL/1500?start_date' in u for u in first['urls'])),
    ('também pega a última cotação e o histórico', any('/last/' in u for u in first['urls']) and any('/daily/' in u for u in first['urls'])),
    ('marca 09/12 como sincronizado', first['sync'] and DAY in first['sync']),
    ('guarda o pregão inteiro (>= 500 pontos)', first['pts'] >= 500),
    ('mostra no topo que o dia 15/12 está completo', 'Dia 15/12 completo' in first['quota']),
    ('recarregar não sincroniza de novo', not any('start_date' in u for u in second['urls'])),
    ('se a série falhar, não marca como feito', not c[0]['sync']),
    ('às 08:20 está na pré-abertura e lê a cada 5 min', 'Pré-abertura' in first['phase'] and '5 min' in first['quota']),
    ('sem erros JS', not ea and not ec),
]
for t, ok in checks: print('PASS' if ok else 'FAIL', t)
print('TOTAL', sum(bool(ok) for _, ok in checks), '/', len(checks))
