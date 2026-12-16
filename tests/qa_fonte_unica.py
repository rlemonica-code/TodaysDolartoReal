"""QA da ADR-001: endpoints fora de sincronia -> cards e fim do gráfico iguais e com a leitura mais nova."""
import json, time, re
from playwright.sync_api import sync_playwright

PAGE = 'file:///home/claude/todaysdolartoreal/index.html'
NOW = 1797433200  # qua 16/12 12:00 BRT (pregão)

def q(bid, ask, ts, first=False, code='BRL'):
    o = {"bid": f"{bid:.4f}", "ask": f"{ask:.4f}", "high": "5.7116", "low": "5.6449", "pctChange": "-0.97", "varBid": "-0.0555", "timestamp": str(ts)}
    if first: o.update({"code": "USD", "codein": code})
    return o

def scenario(name, routes_fn, expect_com, expect_tur, expect_stale, chart=True):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-proxy-server'])
        ctx = b.new_context(viewport={'width': 1180, 'height': 820})
        pg = ctx.new_page(); errs = []
        pg.clock.set_system_time(NOW)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def handle(route):
            u = route.request.url
            if 'fonts.g' in u: return route.abort()
            body = routes_fn(u)
            if body is None: return route.fulfill(status=503, body='{}', headers={'Access-Control-Allow-Origin': '*'})
            route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'Access-Control-Allow-Origin': '*'})
        pg.route('**/*', lambda r: handle(r) if ('awesomeapi' in r.request.url or 'fonts.g' in r.request.url) else r.continue_())
        pg.goto(PAGE); pg.wait_for_timeout(16000)  # inclui um ciclo da série curta (~12 s)
        bigs = pg.locator('.big').all_inner_texts()
        kinds = pg.locator('.kind').all_inner_texts()
        # rótulo de fim de linha do gráfico intraday (texto em negrito à direita)
        ends = pg.evaluate("""() => document.querySelector('section.panel .fig').querySelector('svg') ? [...document.querySelector('section.panel .fig').querySelector('svg').querySelectorAll('text[font-weight="700"]')].map(t=>t.textContent).filter(t=>/^\\d,\\d{3}$/.test(t)) : []""")
        pg.get_by_role('button', name='Turismo', exact=True).click(); pg.wait_for_timeout(500)
        ends_t = pg.evaluate("""() => document.querySelector('section.panel .fig').querySelector('svg') ? [...document.querySelector('section.panel .fig').querySelector('svg').querySelectorAll('text[font-weight="700"]')].map(t=>t.textContent).filter(t=>/^\\d,\\d{3}$/.test(t)) : []""")
        pg.screenshot(path=f'/home/claude/test/qa-{name}.png')
        b.close()
    com = bigs[0].replace('R$', '').strip(); tur = bigs[1].replace('R$', '').strip()
    ok = (com == expect_com and tur == expect_tur
          and ((not chart and not ends) or (ends and ends[0] == f"{float(expect_com.replace(',', '.')):.3f}".replace('.', ',')))
          and ((not chart and not ends_t) or (ends_t and ends_t[0] == f"{float(expect_tur.replace(',', '.')):.3f}".replace('.', ',')))
          and (('Fonte atrasada' in kinds[0]) == expect_stale) and not errs)
    print(('PASS' if ok else 'FAIL'), name, '| cards:', com, tur, '| fim do gráfico com/tur:', ends, ends_t, '| idade:', kinds[0], '| erros:', errs)
    return ok

T_LAST = NOW - 12 * 60      # last travado há 12 min (como às 11:06 vs 11:18)
T_SHORT_C = NOW - 6 * 60    # série curta do comercial: mais nova
T_LONG_C = NOW - 44 * 60    # série longa do comercial: bem atrasada
T_SHORT_T = NOW - 30        # série do turismo: quase agora

def desync(u):
    if '/last/' in u:
        return {"USDBRL": q(5.6801, 5.6813, T_LAST, True), "USDBRLT": q(5.63701, 6.07889, T_LAST, True, 'BRLT')}
    if '/daily/' in u:
        return [q(5.6, 5.61, NOW - i * 86400) for i in range(30)]
    if 'USD-BRLT/2' in u:
        return [q(5.60665, 6.04658, T_SHORT_T, True, 'BRLT'), q(5.60268, 6.04273, T_SHORT_T - 120)]
    if 'USD-BRL/2' in u:
        return [q(5.6449, 5.6459, T_SHORT_C, True), q(5.6548, 5.6553, T_SHORT_C - 120)]
    if 'USD-BRLT/' in u:
        return [q(5.61, 6.05 + i * 0.0005, T_SHORT_T - 120 * (i + 1)) for i in range(100)]
    if 'USD-BRL/' in u:
        return [q(5.68, 5.6811 + i * 0.0003, T_LONG_C - 120 * i) for i in range(100)]

def only_last_stale(u):
    if '/last/' in u:
        return {"USDBRL": q(5.6801, 5.6813, T_LAST, True), "USDBRLT": q(5.63701, 6.07889, T_LAST, True, 'BRLT')}
    if '/daily/' in u:
        return [q(5.6, 5.61, NOW - i * 86400) for i in range(30)]
    return None  # séries fora do ar

def last_freshest(u):
    if '/last/' in u:
        return {"USDBRL": q(5.70, 5.7012, NOW - 20, True), "USDBRLT": q(5.66, 6.1001, NOW - 20, True, 'BRLT')}
    return desync(u)

r = [
    scenario('endpoints-fora-de-sincronia', desync, '5,6813', '6,0500', True),
    scenario('so-last-respondendo-atrasado', only_last_stale, '5,6813', '6,0789', True, chart=False),
    scenario('last-mais-novo', last_freshest, '5,7012', '6,1001', False),
]
print('TOTAL', sum(r), '/', len(r))
