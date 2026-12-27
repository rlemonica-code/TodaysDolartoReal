"""QA da ADR-010: quadro "Hora de comprar?" nas quatro situações, claro, escuro, celular e iPad."""
import json, datetime as dt
from playwright.sync_api import sync_playwright
PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
NOW = int(dt.datetime.fromisoformat('2027-01-26T12:00:00-03:00').timestamp())
res = []
def check(n, c, x=''): res.append(bool(c)); print('OK ' if c else 'FALHA', n, x)
def run(b, name, ask, W=820, scheme='light', plan=None, alarm=False, act=None):
    ctx = b.new_context(viewport={'width': W, 'height': 1180}, color_scheme=scheme); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.clock.set_system_time(NOW)
    pg.add_init_script(f"if(!sessionStorage.s){{sessionStorage.s=1;localStorage.setItem('dolar.cfg2',JSON.stringify({{token:'k',alarmOn:{str(alarm).lower()}}}));" + (f"localStorage.setItem('dolar.plan',{json.dumps(json.dumps(plan))});" if plan else '') + "}")
    q = lambda a, t, c='BRL': {"code": "USD", "codein": c, "bid": f"{a-.0006:.4f}", "ask": f"{a:.4f}", "high": "6", "low": "5.4", "varBid": "0.01", "pctChange": "0.1", "timestamp": str(t)}
    def h(r):
        u = r.request.url
        if 'awesomeapi' not in u: return r.abort()
        body = {"USDBRL": q(ask, NOW - 20), "USDBRLT": q(ask * 1.05, NOW - 20, 'BRLT')} if '/last/' in u else [q(5.70, NOW - i * 86400) for i in range(1, 31)] if '/daily/' in u else [q(ask, NOW - 60 * i) for i in range(1, 30)]
        r.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'Access-Control-Allow-Origin': '*'})
    pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file') else h(r))
    pg.goto(PAGE); pg.wait_for_timeout(3000)
    if act: act(pg)
    t = pg.inner_text('.bplan').replace('\xa0', ' '); over = pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    al = pg.inner_text('.alert') if pg.locator('.alert').count() else ''
    pg.locator('.bplan').screenshot(path=f'/tmp/plano-{name}.png')
    if name == 'media': pg.screenshot(path='/tmp/plano-pagina.png')
    check(f'[{name}] cabe na tela e sem erros JS', over <= 0 and not errs, errs)
    out = dict(t=t, al=al, saved=pg.evaluate("localStorage.getItem('dolar.plan')")); ctx.close(); return out
P = {'total': '3.000', 'need': '2027-06'}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
    r = run(b, 'media', 5.65, plan=P); check('5,65: Na média, compra do mês US$ 500', 'Na média' in r['t'] and 'US$ 500' in r['t'] and '6 compras' in r['t'])
    check('valor em reais = 500 x Nomad (5,65 x 1,017 x 1,035)', 'R$ 2.974' in r['t']); check('avisa a decisão do Fed amanhã', 'Fed amanhã' in r['t']); check('mostra a média de 30 dias', '5,7000' in r['t'])
    r = run(b, 'oportuna', 5.52, plan=P, alarm=True); check('5,52: Momento oportuno, US$ 1.200 a 1.500', 'Momento oportuno' in r['t'] and 'US$ 1.200 a US$ 1.500' in r['t'])
    check('com o alarme ligado, aparece o aviso', 'Momento oportuno para comprar' in r['al'], r['al'].replace('\n', ' '))
    r = run(b, 'alta', 5.82, plan=P, scheme='dark'); check('5,82: só a compra do mês', 'mais para caro' in r['t'] and 'US$ 500' in r['t'])
    r = run(b, 'estresse', 5.97, W=390, plan=P, scheme='dark', alarm=True); check('5,97: Não comprar agora, sem valor sugerido', 'Não comprar agora' in r['t'] and 'Compra do mês' not in r['t'] and not r['al'])
    def fill(pg):
        pg.click('.bp-cfg summary'); pg.fill('#bp-total', '4000'); pg.fill('#bp-need', '2027-08'); pg.fill('#bp-low', '5,70'); pg.wait_for_timeout(300)
    r = run(b, 'vazio390', 5.65, W=390, act=fill); check('preencher na tela muda o veredito e fica salvo', 'Momento oportuno' in r['t'] and 'US$ 1.600 a US$ 2.000' in r['t'] and '"4000"' in r['saved'])
    b.close()
print(f'TOTAL {sum(res)} / {len(res)}')
