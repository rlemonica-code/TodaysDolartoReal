"""Chave recusada (401): o painel diz isso, segue pela UOL e volta na hora quando a chave é trocada."""
import json, datetime as dt
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
now=int(dt.datetime.fromisoformat('2026-12-28T10:00:00-03:00').timestamp()); res=[]
def check(n,c,x=''): res.append(bool(c)); print('OK ' if c else 'FALHA',n,x)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-proxy-server']); c=b.new_context(viewport={'width':820,'height':1180}); pg=c.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.clock.set_system_time(now)
    q=lambda x='BRL':{"code":"USD","codein":x,"bid":"5.6194","ask":"5.6200","high":"5.68","low":"5.60","varBid":"0","pctChange":"0","timestamp":str(now-5)}
    def h(r):
        u=r.request.url
        if 'fonts.g' in u: return r.abort()
        if 'cotacoes.uol' in u:
            cb=parse_qs(urlparse(u).query)['jsonp'][0]
            d=[{"bidvalue":5.6469,"askvalue":5.6475,"date":"20261223000000"}] if 'interday' in u else [{"bidvalue":5.6294,"askvalue":5.63,"date":"20261228095900"}]
            return r.fulfill(status=200,content_type='application/javascript',body=f'{cb}({json.dumps({"docs":d})});')
        hd={'Access-Control-Allow-Origin':'*'}
        if 'sk_velha' in u: return r.fulfill(status=401,body='{}',headers=hd)
        r.fulfill(status=200,content_type='application/json',headers=hd,body=json.dumps({"USDBRL":q(),"USDBRLT":q('BRLT')} if '/last/' in u else [q()]))
    pg.route('**/*',lambda r:h(r) if any(k in r.request.url for k in('awesomeapi','fonts.g','cotacoes.uol')) else r.continue_())
    pg.add_init_script("if(!localStorage.getItem('dolar.cfg2'))localStorage.setItem('dolar.cfg2',JSON.stringify({token:'sk_velha_0000000000000000'}))")
    pg.goto('file:///home/claude/todaysdolartoreal/index.html'); pg.wait_for_timeout(4000)
    t=pg.inner_text('body'); check('avisa que a chave foi recusada','recusou a chave guardada' in t); check('mostra o preço da UOL de hoje','5,6300' in pg.inner_text('h1'),pg.inner_text('h1'))
    pg.screenshot(path='/home/claude/wtest/k401.png')
    pg.click('text=Trocar chave'); pg.wait_for_timeout(500)
    if not pg.locator('#tk').count(): pg.click('.key-on >> text=Trocar')
    pg.fill('#tk','sk_nova_1111111111111111'); pg.click('.key-form >> text=Salvar'); pg.wait_for_timeout(3500)
    check('chave nova: aviso some e preço vem da AwesomeAPI','recusou a chave guardada' not in pg.inner_text('body') and '5,6200' in pg.inner_text('h1'),pg.inner_text('h1')); check('sem erros JS',not errs,errs); b.close()
print(f'TOTAL {sum(res)} / {len(res)}')
