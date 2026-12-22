"""QA do ADR-006: UOL como reserva sem gastar a cota da AwesomeAPI."""
import json, calendar, time, re
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
NOW = calendar.timegm(time.strptime('2026-12-16 15:00', '%Y-%m-%d %H:%M'))  # qua 12:00 BRT, pregão

def aq(bid, ask, ts, first=False, code='BRL'):
    o = {"bid": f"{bid:.4f}", "ask": f"{ask:.4f}", "high": "5.80", "low": "5.75", "pctChange": "0.2", "varBid": "0.0110", "timestamp": str(ts)}
    if first: o.update({"code": "USD", "codein": code})
    return o

def uol_date(t):
    return time.strftime('%Y%m%d%H%M%S', time.gmtime(t - 3 * 3600))

def run(name, aw_mode, usage=0):
    hits = {'aw': [], 'uol': []}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
        ctx = b.new_context(viewport={'width': 1180, 'height': 820})
        ctx.add_init_script("if(!sessionStorage.s){localStorage.setItem('dolar.cfg2',JSON.stringify({token:'k'}));localStorage.setItem('dolar.usage',JSON.stringify({m:'2026-12',n:%d}));localStorage.setItem('dolar.closesync',JSON.stringify({day:'2026-12-15',at:1}));sessionStorage.s=1}" % usage)
        pg = ctx.new_page(); errs = []
        pg.clock.set_system_time(NOW)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def handle(r):
            u = r.request.url
            if 'fonts.g' in u: return r.abort()
            if 'cotacoes.uol.com' in u:
                hits['uol'].append(u)
                cb = parse_qs(urlparse(u).query)['jsonp'][0]
                if 'currency=1' in u:
                    docs = [{"bidvalue": 5.7947 - i * 0.001, "askvalue": 5.7958 - i * 0.001, "maxbid": 5.80, "minbid": 5.75, "variationbid": 0.0224, "variationpercentbid": 0.41, "date": uol_date(NOW - 20 - 60 * i)} for i in range(30)]
                else:
                    docs = [{"bidvalue": 5.8163, "askvalue": 5.9963, "maxbid": 6.0, "minbid": 5.99, "variationbid": -0.0025, "variationpercentbid": -0.04, "date": uol_date(NOW - 3600)}]
                return r.fulfill(status=200, content_type='application/javascript', body=f'/**/{cb}({json.dumps({"prev": None, "next": None, "docs": docs})});')
            hits['aw'].append(u)
            if aw_mode == 'down': return r.fulfill(status=503, body='{}', headers={'Access-Control-Allow-Origin': '*'})
            t = NOW - 30 if aw_mode == 'ok' else NOW - 12 * 60
            if '/last/' in u: body = {"USDBRL": aq(5.7801, 5.7812, t, True), "USDBRLT": aq(5.74, 6.18, t, True, 'BRLT')}
            elif '/daily/' in u: body = [aq(5.7, 5.71, NOW - i * 86400) for i in range(30)]
            else: body = [aq(5.78, 5.781, t - 60 * i) for i in range(50)]
            r.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'Access-Control-Allow-Origin': '*'})
        pg.route('**/*', lambda r: handle(r) if any(k in r.request.url for k in ('awesomeapi', 'fonts.g', 'cotacoes.uol')) else r.continue_())
        pg.goto(PAGE); pg.wait_for_timeout(5000)
        res = pg.evaluate("""() => ({ big: [...document.querySelectorAll('.big')].map(e => e.innerText.replace('R$','').trim()),
            kinds: [...document.querySelectorAll('.kind')].map(e => e.innerText), status: document.querySelector('.statusbox').innerText.replace(/\\n+/g,' | '),
            used: JSON.parse(localStorage.getItem('dolar.usage')).n })""")
        pg.screenshot(path=f'/home/claude/test/u-{name}.png')
        b.close()
    res['aw'] = len(hits['aw']); res['uol'] = len([u for u in hits['uol'] if 'intraday' in u]); res['ref'] = len([u for u in hits['uol'] if 'summary?currency=1' in u])
    print(name, json.dumps(res, ensure_ascii=False)[:600], errs)
    return res, errs

down, e1 = run('awesome-fora', 'down')
stale, e2 = run('awesome-travada', 'stale')
okr, e3 = run('awesome-ok', 'ok')
quota, e4 = run('cota-esgotada', 'ok', usage=9800)
checks = [
    ('AwesomeAPI fora: cards mostram a UOL', down['big'][0] == '5,7958' and 'fonte: UOL' in down['kinds'][0]),
    ('AwesomeAPI fora: status avisa a reserva', 'UOL (reserva)' in down['status'] and 'não respondeu' in down['status']),
    ('AwesomeAPI travada (dado de 12 min): passa para a UOL', stale['big'][0] == '5,7958' and 'o último dado da AwesomeAPI tem 12 min' in stale['status']),
    ('turismo: vale o mais recente (AwesomeAPI de 12 min > UOL de 1 h)', 'fonte: UOL' not in stale['kinds'][1]),
    ('AwesomeAPI fora: turismo da UOL entra, com a fonte no card', 'fonte: UOL' in down['kinds'][1] and down['big'][1] == '5,9963'),
    ('AwesomeAPI ok: a série da UOL não é chamada (só o fechamento de referência)', okr['uol'] == 0 and okr['ref'] >= 1 and 'fonte: UOL' not in okr['kinds'][0] and 'reserva' not in okr['status']),
    ('cota esgotada: usa a UOL', 'cota da AwesomeAPI acabou' in quota['status'] and quota['big'][0] == '5,7958'),
    ('a UOL não gasta a cota (contador só conta a AwesomeAPI)', down['used'] == down['aw']),
    ('sem erros JS', not (e1 or e2 or e3 or e4)),
]
for c, ok in checks: print('PASS' if ok else 'FAIL', c)
print('TOTAL', sum(bool(ok) for _, ok in checks), '/', len(checks))
