"""QA da ADR-009: na tela, a variação usa o fechamento oficial da UOL (dados reais de dez/2026)."""
import json, datetime as dt
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
CL = [('20261223', 5.6469), ('20261222', 5.6541), ('20261221', 5.6554), ('20261218', 5.6582), ('20261217', 5.6765)]
ep = lambda s: int(dt.datetime.fromisoformat(s + '-03:00').timestamp())
res = []
def check(n, c, x=''): res.append(c); print('OK ' if c else 'FALHA', n, x)
def run(b, now, bid, avari, apct, uol=True, keep=None):
    ctx = b.new_context(viewport={'width': 820, 'height': 1180}); pg = ctx.new_page(); errs = []; hits = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.clock.set_system_time(now)
    q = lambda c='BRL': {"code": "USD", "codein": c, "bid": str(bid), "ask": str(round(bid + .0006, 4)), "high": "5.68", "low": "5.63", "varBid": str(avari), "pctChange": str(apct), "timestamp": str(now - 20)}
    def h(r):
        u = r.request.url
        if 'fonts.g' in u: return r.abort()
        if 'cotacoes.uol' in u:
            hits.append(u)
            if not uol: return r.abort()
            cb = parse_qs(urlparse(u).query)['jsonp'][0]
            d = [{"bidvalue": v, "askvalue": v + .0006, "date": k + '000000'} for k, v in CL if ep(f'{k[:4]}-{k[4:6]}-{k[6:]}T00:00:00') < now - 43200] if 'interday' in u else []
            return r.fulfill(status=200, content_type='application/javascript', body=f'{cb}({json.dumps({"docs": d})});')
        b_ = {"USDBRL": q(), "USDBRLT": q('BRLT')} if '/last/' in u else [q()]
        r.fulfill(status=200, content_type='application/json', body=json.dumps(b_), headers={'Access-Control-Allow-Origin': '*'})
    pg.route('**/*', lambda r: h(r) if any(k in r.request.url for k in ('awesomeapi', 'fonts.g', 'cotacoes.uol')) else r.continue_())
    if keep: pg.add_init_script(f"localStorage.setItem('dolar.closes', {json.dumps(json.dumps({'list': keep}))})")
    pg.goto(PAGE); pg.wait_for_timeout(3500)
    t = pg.inner_text('.kpis').replace('\xa0', ' '); ctx.close()
    return next((l for l in t.split('\n') if 'no dia' in l), '?'), errs, len([u for u in hits if 'interday' in u])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
    l, e, n = run(b, ep('2026-12-22T11:49:00'), 5.6461, 0.0042, 0.07)
    check('22/12: fonte diz alta, tela mostra queda de 0,16%', '▼ 0,16%' in l and '-0,0093' in l, l)
    check('série de fechamentos lida uma vez só; sem erros JS', n == 1 and not e, f'{n} {e}')
    l, e, _ = run(b, ep('2026-12-23T16:59:00'), 5.6469, 0.005, 0.09)
    check('23/12: igual à variação oficial (−0,13%)', '▼ 0,13%' in l and '-0,0072' in l, l)
    l, e, _ = run(b, ep('2026-12-28T10:00:00'), 5.6569, -0.01, -0.2)
    check('28/12 depois do Natal: compara com 23/12', '▲ 0,18%' in l, l)
    kept = [{"day": "2026-12-23", "v": 5.6469, "ts": ep('2026-12-23T00:00:00') * 1000}]
    l, e, _ = run(b, ep('2026-12-28T10:00:00'), 5.6569, -0.01, -0.2, uol=False, keep=kept)
    check('UOL fora do ar: usa o fechamento guardado', '▲ 0,18%' in l and not e, l)
    b.close()
print(f'TOTAL {sum(res)} / {len(res)}')
