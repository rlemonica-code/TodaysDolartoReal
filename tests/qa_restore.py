"""QA do redesign Cédula + cota (ADR-002)."""
import json, math, time, random
from playwright.sync_api import sync_playwright

PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
NOW = 1797433200  # qua 16/12 12:00 BRT (pregão)
MONTH = '2026-12'
hits = {'n': 0, 'urls': []}

def q(bid, ask, ts, first=False, code='BRL'):
    o = {"bid": f"{bid:.4f}", "ask": f"{ask:.4f}", "high": "5.7116", "low": "5.6449", "pctChange": "-0.97", "varBid": "-0.0555", "timestamp": str(ts)}
    if first: o.update({"code": "USD", "codein": code})
    return o

def api(u, stale=False):
    t = NOW - (12 * 60 if stale else 40)
    if '/last/' in u:
        return {"USDBRL": q(5.6449, 5.6459, t, True), "USDBRLT": q(5.60665, 6.04658, t, True, 'BRLT')}
    if '/daily/' in u:
        tur = 'BRLT' in u
        return [q(5.6, (6.02 if tur else 5.62) + 0.08 * math.sin(i / 4), NOW - i * 86400) for i in range(30)]
    tur = 'BRLT' in u
    random.seed(5 if tur else 6); v = 6.06 if tur else 5.66; out = []
    for i in range(100):
        v += random.uniform(-0.002, 0.002)
        out.append(q(v - 0.4 if tur else v - 0.001, v, t - 60 * i))
    return out

random.seed(9); com = []; tur = []; v = 5.62; w = 6.0
for t in range((NOW - 6 * 86400) * 1000, (NOW - 110 * 60) * 1000, 300000):
    v += random.uniform(-0.004, 0.004); w += random.uniform(-0.003, 0.003)
    com.append({"t": t, "v": round(v, 4)}); tur.append({"t": t, "v": round(w, 4)})
SEED = json.dumps({"com": com, "tur": tur})

def run(name, W, H, scheme, stale=False, usage=0, token='', theme=None, full=True):
    hits['n'] = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
        ctx = b.new_context(viewport={'width': W, 'height': H}, color_scheme=scheme)
        init = f"if(!sessionStorage.s){{localStorage.setItem('dolar.intra',{json.dumps(SEED)});"
        init += f"localStorage.setItem('dolar.usage',JSON.stringify({{m:'{MONTH}',n:{usage}}}));"
        if token: init += f"localStorage.setItem('dolar.cfg2',JSON.stringify({{token:'{token}'}}));"
        if theme: init += f"localStorage.setItem('dolar.theme',JSON.stringify({{m:'{theme}'}}));"
        init += "sessionStorage.s=1}"
        ctx.add_init_script(init)
        pg = ctx.new_page(); errs = []
        pg.clock.set_system_time(NOW)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def handle(r):
            u = r.request.url
            if 'fonts.g' in u: return r.abort()
            hits['n'] += 1; hits['urls'].append(u)
            r.fulfill(status=200, content_type='application/json', body=json.dumps(api(u, stale)), headers={'Access-Control-Allow-Origin': '*'})
        pg.route('**/*', lambda r: handle(r) if ('awesomeapi' in r.request.url or 'fonts.g' in r.request.url) else r.continue_())
        pg.goto(PAGE); pg.wait_for_timeout(6000)
        info = pg.evaluate("""() => ({
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          big: [...document.querySelectorAll('.big')].filter(e => e.scrollWidth > e.clientWidth + 1).length,
          state: document.querySelector('.statusbox') && document.querySelector('.statusbox').innerText.replace(/\\n/g,' | '),
          notices: [...document.querySelectorAll('.notice span')].map(p => p.innerText.slice(0, 60)),
          stamps: document.querySelectorAll('.age.stale').length,
          used: JSON.parse(localStorage.getItem('dolar.usage')).n })""")
        pg.screenshot(path=f'/home/claude/test/r-{name}.png', full_page=full)
        b.close()
    print(name, 'erros:', errs, 'requisições:', hits['n'], info)
    return info, errs

r = {}
r['ipad-l'] = run('ipad-landscape-light', 1180, 820, 'light')
r['ipad-p-dark'] = run('ipad-portrait-dark', 820, 1180, 'dark')
r['iphone'] = run('iphone-light', 390, 844, 'light')
r['stale'] = run('stale-ipad', 1180, 820, 'light', stale=True, full=False)
r['quota'] = run('quota-end', 1180, 820, 'light', usage=9700, full=False)
r['token'] = run('with-token', 1180, 820, 'dark', token='abc', theme='dark', full=False)

checks = [
    ('sem vazamento horizontal', all(v[0]['over'] <= 0 for v in r.values())),
    ('números cabem nas notas', all(v[0]['big'] == 0 for v in r.values())),
    ('sem erros JS', all(not v[1] for v in r.values())),
    ('sem chave mostra aviso de chave', any('Sem chave' in n for n in r['ipad-l'][0]['notices'])),
    ('com chave não mostra aviso de chave', not any('Sem chave' in n for n in r['token'][0]['notices'])),
    ('dado atrasado mostra carimbo', r['stale'][0]['stamps'] >= 1),
    ('dado recente sem carimbo', r['ipad-l'][0]['stamps'] == 0),
    ('cota no fim mostra aviso e para', any('cota' in n.lower() for n in r['quota'][0]['notices']) and 'Cota do mês no fim' in r['quota'][0]['state']),
    ('contador soma as requisições', r['ipad-l'][0]['used'] >= 3),
]
for c, ok in checks: print('PASS' if ok else 'FAIL', c)
print('TOTAL', sum(ok for _, ok in checks), '/', len(checks))
