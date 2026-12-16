"""QA do painel da chave: colar com um toque, testar, mascarar, recusada."""
import json
from playwright.sync_api import sync_playwright

PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
NOW = 1797433200
GOOD = 'sk_TESTEtesteTESTE_123-abcXYZ'
def q(a, t, code='BRL'):
    return {"code": "USD", "codein": code, "bid": f"{a-0.001:.4f}", "ask": f"{a:.4f}", "high": "5.71", "low": "5.64", "pctChange": "-0.5", "varBid": "-0.02", "timestamp": str(t)}

res = []
def check(n, c, extra=''):
    res.append(c); print('OK ' if c else 'FALHA', n, extra)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
    for scheme in ['light', 'dark']:
        ctx = b.new_context(viewport={'width': 820, 'height': 1180}, color_scheme=scheme)
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
        pg = ctx.new_page(); errs = []; seen = []
        pg.clock.set_system_time(NOW)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def handle(r):
            u = r.request.url
            if 'fonts.g' in u: return r.abort()
            tok = u.split('token=')[1] if 'token=' in u else ''
            seen.append(tok)
            if tok and tok != GOOD:
                return r.fulfill(status=403, content_type='application/json', body='{"status":403}', headers={'Access-Control-Allow-Origin': '*'})
            if '/last/' in u: body = {"USDBRL": q(5.6459, NOW - 40), "USDBRLT": q(6.0465, NOW - 40, 'BRLT')}
            else: body = [q(5.64 + i * 1e-4, NOW - 60 * i) for i in range(30)]
            r.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'Access-Control-Allow-Origin': '*'})
        pg.route('**/*', lambda r: handle(r) if ('awesomeapi' in r.request.url or 'fonts.g' in r.request.url) else r.continue_())
        pg.goto(PAGE); pg.wait_for_timeout(2500)

        pg.click('.notice button:has-text("Colar chave")'); pg.wait_for_timeout(400)
        check(f'[{scheme}] banner abre Ajustes no painel da chave', pg.evaluate("document.getElementById('ajustes').open") and pg.is_visible('.key-paste'))
        if scheme == 'light': pg.screenshot(path='/tmp/key-vazio.png', clip={'x': 0, 'y': pg.evaluate("document.querySelector('.key').getBoundingClientRect().top+scrollY-40"), 'width': 820, 'height': 420}, full_page=True)

        # cola a linha inteira copiada do site, via botão (área de transferência)
        pg.evaluate(f"navigator.clipboard.writeText('Chave:sk_ERRADA_000000000000')")
        pg.click('.key-paste'); pg.wait_for_timeout(1200)
        check(f'[{scheme}] chave recusada mostra aviso', 'recusou' in pg.inner_text('.key-msg'), pg.inner_text('.key-msg')[:60])
        check(f'[{scheme}] recusada volta ao modo de colar', pg.is_visible('.key-paste'))

        pg.evaluate(f"navigator.clipboard.writeText('Chave:{GOOD}')")
        pg.click('.key-paste'); pg.wait_for_timeout(1500)
        check(f'[{scheme}] chave boa conectada', 'conectada' in pg.inner_text('.key-msg'))
        check(f'[{scheme}] chave mascarada', pg.inner_text('.key-chip code') == 'sk_TEST…XYZ'[:0] + GOOD[:7] + '…' + GOOD[-5:], pg.inner_text('.key-chip code'))
        stored = json.loads(pg.evaluate("localStorage.getItem('dolar.cfg2')"))['token']
        check(f'[{scheme}] guardou só a chave, sem "Chave:"', stored == GOOD)
        pg.wait_for_timeout(4000)
        check(f'[{scheme}] leituras seguintes usam a chave', GOOD in seen[-1], seen[-1][:12])
        check(f'[{scheme}] banner de sem chave sumiu', not pg.is_visible('.notice:has-text("Sem chave")'))
        if scheme == 'light' or True:
            pg.locator('.key').scroll_into_view_if_needed()
            pg.locator('.key').screenshot(path=f'/tmp/key-ok-{scheme}.png')

        # colar direto no campo (gesto Colar do iPad)
        pg.click('.key-on button:has-text("Trocar")'); pg.wait_for_timeout(200)
        pg.evaluate(f"""(() => {{ const i=document.getElementById('tk'); const dt=new DataTransfer(); dt.setData('text/plain','curl https://x/json?token={GOOD}'); i.dispatchEvent(new ClipboardEvent('paste',{{clipboardData:dt,bubbles:true,cancelable:true}})); }})()""")
        pg.wait_for_timeout(1200)
        check(f'[{scheme}] colar no campo extrai do curl', 'conectada' in pg.inner_text('.key-msg'))
        pg.click('.key-on button:has-text("Remover")'); pg.wait_for_timeout(300)
        check(f'[{scheme}] remover limpa a chave', json.loads(pg.evaluate("localStorage.getItem('dolar.cfg2')"))['token'] == '')
        over = pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
        check(f'[{scheme}] sem rolagem lateral; sem erros JS', over <= 0 and not errs, str(errs)[:80])
        ctx.close()
    # celular estreito
    ctx = b.new_context(viewport={'width': 375, 'height': 800}); pg = ctx.new_page()
    pg.route('**/*', lambda r: r.abort() if ('awesomeapi' in r.request.url or 'fonts.g' in r.request.url) else r.continue_())
    pg.goto(PAGE); pg.wait_for_timeout(800); pg.evaluate("document.getElementById('ajustes').open=true")
    check('[375px] painel da chave cabe', pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth") <= 0)
    pg.locator('.key').screenshot(path='/tmp/key-375.png'); ctx.close()
    b.close()
print(f'{sum(res)}/{len(res)}')
