"""Browser and API test. LOCAL ONLY, TEST data. Usage: node test/local-server.mjs, then python3 test/site_test.py <url> <screenshot-folder>"""
import io, os, sys, json, subprocess, urllib.request, datetime
from PIL import Image
from playwright.sync_api import sync_playwright
URL, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True); bad = []
def ok(c, m):
    print(('PASS ' if c else 'FAIL ') + m); c or bad.append(m)
STATE = 'http://127.0.0.1:8799/__state'
def state(post=None): return json.load(urllib.request.urlopen(urllib.request.Request(STATE, data=json.dumps(post).encode() if post else None)))
def pic(fmt, size=(900, 600)): b = io.BytesIO(); Image.new('RGB', size, '#FF6A00').save(b, fmt); return b.getvalue()
png, webp = pic('PNG'), pic('WEBP'); day = (datetime.date.today() + datetime.timedelta(days=20)).isoformat()
ORDER = ['Big ideas. Bold prints.', 'proof', 'Top sellers', 'What we print', 'Our work', 'What clients say', 'Better as a set', 'See it before we print it', 'Start your print project', 'Good to know', 'Visit us']
STRIP = 'No minimum order · 60% downpayment to start production · 3–5 business days standard turnaround'
def sql(q): subprocess.run(['psql', '-d', os.environ.get('TEST_DB', 'v70_test'), '-qc', q], check=True)
CLIP = "() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !e.closest('.sr') && !e.closest('#turnstile') && (r.right > w + 1 || r.left < -1) }).slice(0, 5).map(e => e.tagName + '.' + e.className).concat(document.documentElement.scrollWidth > w ? ['page scrolls sideways'] : []) }"
def run(b, name, w, h):
    phone = w < 768; n0 = len(state()['rows'])
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if phone else 1, is_mobile=phone, has_touch=phone); p = c.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Content Security' in m.text and '127.0.0.1:8799' not in m.text else None)
    p.goto(URL); p.wait_for_timeout(1200)
    shot = lambda n, full=False: p.screenshot(path=f'{OUT}/{name}-{n}.png', full_page=full)
    fits = lambda n: (lambda r: ok(not r, f'{name}: {n}, nothing cut off {r or ""}'))(p.evaluate(CLIP))
    fits('page fits'); shot('top')
    y = p.locator('.hero .btn-main').bounding_box(); ok(y['y'] + y['height'] <= h, f'{name}: main button shows without scrolling')
    ok(p.locator('.price .badge').count() == 16 and p.locator('.price b').count() == 0, f'{name}: 16 items with no live price say Request a Quote')
    order = p.evaluate("[...document.querySelectorAll('main > section')].map(s => s.className === 'proof' ? 'proof' : s.querySelector('h1,h2').innerHTML.replace(/<br>/g, ' ').replace(/<[^>]+>/g, ''))"); ok(order == ORDER, f'{name}: 11 sections in the approved order {order if order != ORDER else ""}')
    ok(p.inner_text('.strip') == STRIP and p.locator('.strip').bounding_box()['y'] < p.locator('#order-form').bounding_box()['y'], f'{name}: terms line sits above the form')
    look = p.evaluate("""() => { const px = (e, k) => parseFloat(getComputedStyle(e)[k]), all = [...document.querySelectorAll('main > section')].filter(e => e.offsetHeight), bg = e => getComputedStyle(e).backgroundColor;
      const main = all.filter(e => !/hero|proof/.test(e.className));
      return { h1: px(document.querySelector('h1'), 'fontSize'), h2: Math.max(...[...document.querySelectorAll('h2')].map(e => px(e, 'fontSize'))), h3: Math.max(...[...document.querySelectorAll('main h3')].filter(e => e.offsetHeight).map(e => px(e, 'fontSize'))), pad: Math.min(...main.map(e => Math.min(px(e, 'paddingTop'), px(e, 'paddingBottom')))), same: all.filter((e, i) => i && bg(e) === bg(all[i - 1])).map(e => e.id), labels: main.filter(e => !e.querySelector('.eyebrow')).length, side: document.querySelector('.hero-copy').getBoundingClientRect().left } }""")
    ok((look['h1'], look['h2'], look['h3']) == ((48, 32, 20) if phone else (112, 56, 24)), f"{name}: type sizes h1 {look['h1']:.0f}, h2 {look['h2']:.0f}, h3 {look['h3']:.0f}")
    ok(look['pad'] >= (64 if phone else 96) and not look['same'] and not look['labels'], f"{name}: every section has {look['pad']:.0f}px of space, its own band and a label {look['same'] or ''}"); ok(look['side'] == 20 if phone else look['side'] >= 32, f"{name}: side margin {look['side']:.0f}px")
    # Gallery: hidden with 0 photos, back by itself with 1
    def gallery(): return p.locator('#work').is_visible(), p.locator('#nav-work').get_attribute('hidden') is None, p.get_attribute('#hero-link', 'href'), p.inner_text('#hero-link')
    g = gallery(); ok(g == (False, False, '#top-sellers', 'See top sellers'), f'{name}: no photos, so Our work and its links are hidden {g}')
    sql("insert into website_portfolio(title,category,image_path,alt_text,published) values('TEST hidden','Bags','test/b.png','TEST',false)"); p.reload(); p.wait_for_timeout(900); ok(not p.locator('#work').is_visible(), f'{name}: an unpublished photo does not open the gallery')
    sql("insert into website_portfolio(title,category,image_path,alt_text,published) values('TEST photo','Sintra','test/a.png','TEST',true)"); p.reload(); p.wait_for_timeout(900); g = gallery()
    ok(g == (True, True, '#work', 'See our work') and p.locator('.gallery li').count() == 1, f'{name}: 1 published photo opens the gallery and its links'); fits('page with gallery')
    p.get_by_role('button', name='Bags', exact=True).click(); ok(p.locator('.gallery .empty').count() == 1, f'{name}: a category with no photos shows a clean placeholder')
    sql("delete from website_portfolio where title like 'TEST%'"); p.reload(); p.wait_for_timeout(900)
    # Prices from the ERP reach the top sellers
    sql("update website_pricing set starts_at_php=123.5, published=true where slug='pull-up-banner'"); p.reload(); p.wait_for_timeout(900); ok('Starts at ₱123.50' in p.locator('.tiles li').nth(1).inner_text(), f'{name}: a published price shows on the top seller'); sql("update website_pricing set starts_at_php=null, published=false where slug='pull-up-banner'"); p.reload(); p.wait_for_timeout(900)
    if phone:
        for small_w in (320, 360, 430): p.set_viewport_size({'width': small_w, 'height': h}); p.reload(); p.wait_for_timeout(900); fits(f'{small_w}px wide phone'); ok(p.evaluate("(() => { const f = document.querySelector('#turnstile').getBoundingClientRect(), c = document.querySelector('.order-main').getBoundingClientRect(); const w = document.querySelector('#turnstile > div')?.getBoundingClientRect().width || 0; return w <= f.width + 1 && f.right <= c.right && f.left >= c.left })()"), f'{name}: security check fits at {small_w}px')
        p.set_viewport_size({'width': w, 'height': h}); p.reload(); p.wait_for_timeout(900)
        p.click('.menu-btn'); shot('menu'); fits('menu'); p.click('.menu-btn')
        small = p.evaluate("[...document.querySelectorAll('.btn,button,select,input:not(.sr):not([type=radio]):not([type=range])')].filter(e=>e.offsetHeight&&e.offsetHeight<40).map(e=>e.textContent||e.id)"); ok(not small, f'{name}: every button is easy to tap {small or ""}')
    # Quick order: errors first, then a full order
    p.locator('.tiles .btn').nth(1).click(); p.wait_for_timeout(700); ok(p.input_value('#q-product') == 'Pull-Up Banner' and '85 x 200 cm' in p.inner_text('#q-variant'), f'{name}: Quick order opens with the chosen item')
    p.click('#send'); ok(p.locator('.err').count() == 6, f'{name}: empty form explains 6 missing details'); shot('errors'); fits('form errors')
    p.set_input_files('#f-artwork', files=[{'name': 'x.exe', 'mimeType': 'application/octet-stream', 'buffer': b'MZ'}]); ok('Use a PNG' in p.inner_text('#order-form'), f'{name}: wrong file type refused')
    def common(tag):
        p.fill('#f-quantity', '2'); p.fill('#f-date_needed', day); p.fill('#f-full_name', f'TEST P3 {name} {tag}'); p.fill('#f-contact', 'test-p3@test.invalid'); p.fill('#f-delivery_location', 'TEST pick up at the shop')
    def send():
        [p.wait_for_timeout(250) for _ in range(120) if not p.evaluate("Boolean(window.turnstile && turnstile.getResponse())")]; p.dblclick('#send'); p.wait_for_selector('#done:not([hidden])', timeout=30000)
    common('quick'); p.set_input_files('#f-artwork', files=[{'name': 'TEST-artwork.png', 'mimeType': 'image/png', 'buffer': png}]); p.select_option('#q-variant', '85 x 200 cm'); send(); p.wait_for_timeout(600); shot('done'); fits('confirmation')
    s = state(); r = s['rows'][0]
    ok(len(s['rows']) == n0 + 1 and r['ref_code'] == p.inner_text('#done-ref') and r['order_type'] == 'quick_order' and r['status'] == 'New' and r['product_or_kit'] == 'Pull-Up Banner (85 x 200 cm)', f'{name}: quick order saved once, reference {r["ref_code"]} shown')
    f = dict((k, (t, z)) for k, t, z in s['files']); ok(f.get('website-uploads/' + r['artwork_path']) == ['image/png', len(png)] or f.get('website-uploads/' + r['artwork_path']) == ('image/png', len(png)), f'{name}: artwork stored in website-uploads, byte for byte')
    ok('60%' in p.inner_text('#done') and '3–5' in p.inner_text('#done'), f'{name}: confirmation shows 60% downpayment and turnaround')
    # Studio page to order form
    def design(product):
        p.goto(URL); p.wait_for_timeout(500); p.locator('.teaser .btn').click(); p.wait_for_url('**/studio'); p.wait_for_timeout(600)
        p.select_option('#st-product', product); p.locator('#st-colors button').nth(1).click(); p.set_input_files('#st-file', files=[{'name': 'TEST logo.webp', 'mimeType': 'image/webp', 'buffer': webp}]); p.wait_for_selector('#st-place:not([hidden])')
    design('tote'); p.evaluate('scrollTo(0,0)'); p.wait_for_timeout(300); shot('studio'); fits('studio page'); ok(p.locator('h1').count() == 1 and 'turnstile' not in p.content(), f'{name}: studio is its own page')
    ok(p.evaluate("getComputedStyle(document.querySelector('#canvas')).touchAction") == 'pan-y', f'{name}: a swipe over the studio scrolls the page')
    p.click('#st-use'); p.wait_for_url('**/#order'); p.wait_for_timeout(1800); y = p.locator('#order-form').bounding_box()['y']; shot('handoff')
    ok(p.input_value('#f-product_or_kit') == 'Bags' and 'Tote bag, Black' in p.inner_text('#summary-text') and p.inner_text('#art-name') == 'TEST logo.png' and 0 <= y < 200, f'{name}: design, file and summary arrive, and the form is on screen (top at {y:.0f}px)')
    p.select_option('#f-design_status', 'Ready to print'); common('quote'); p.fill('#f-notes', 'TEST <b>notes</b>'); shot('quote'); fits('quote form'); send(); r = state()['rows'][0]
    ok(r['order_type'] == 'quote' and r['studio_summary'].startswith('2D design: Tote bag, Black') and r['design_status'] == 'Ready to print' and r['notes'] == 'TEST <b>notes</b>', f'{name}: quote saved with the studio summary')
    p.reload(); p.wait_for_timeout(900); ok(not p.locator('#summary-box').is_visible(), f'{name}: a sent design does not come back')
    design('banner'); p.click('#st-use'); p.wait_for_url('**/#order'); p.wait_for_timeout(1500); p.locator('.modes label').first.click(); ok(p.input_value('#q-product') == 'Pull-Up Banner' and p.locator('#summary-box').is_visible(), f'{name}: Quick Order keeps the design too')
    common('quick design'); send(); r = state()['rows'][0]; ok(r['order_type'] == 'quick_order' and (r['studio_summary'] or '').startswith('2D design: Pull-up banner, Black') and r['artwork_path'].endswith('.png'), f'{name}: Quick Order saved with the studio summary and file')
    ok(not errs, f'{name}: no script errors {errs[:3] or ""}')
    p.goto(URL); p.wait_for_timeout(900); total = p.evaluate('document.documentElement.scrollHeight'); form = p.evaluate("document.querySelector('#order').offsetTop"); print(f'INFO {name}: page is {total}px, {total / h:.1f} screens; order section starts at screen {form / h:.1f}'); p.add_style_tag(content='.top{position:static!important}'); shot('full', True); c.close()

def api(p):
    good = dict(order_type='quote', product_or_kit='Kits', quantity='5', date_needed=day, design_status='Ready to print', full_name='TEST P3 api', contact='test@test.invalid', delivery_location='TEST', **{'cf-turnstile-response': 'XXXX.DUMMY.TOKEN.XXXX'})
    def post(art=None, headers=None, **k):
        m = {a: v for a, v in {**good, **k}.items() if v is not None}
        if art: m['artwork'] = {'name': art[0], 'mimeType': 'x/y', 'buffer': art[1]}
        r = p.request.post(URL + 'api/submit-order', multipart=m, headers=headers or {}); return r.status, r.json()
    n = len(state()['rows']); nf = len(state()['files'])
    ok(post(**{'cf-turnstile-response': None})[0] == 403, 'api: no security check, refused')
    ok(post(headers={'origin': 'https://evil.example'})[0] == 403, 'api: another website, refused')
    ok(post(('a.png', b'<script>alert(1)</script>'))[0] == 415, 'api: a script renamed to .png, refused')
    ok(post(('a.pdf', b'\x89PNG\r\n\x1a\n' + b'0' * (25 * 1024 * 1024)))[0] == 413, 'api: file over 25 MB, refused')
    for k, v in dict(quantity='0', date_needed='2020-01-01', full_name='', contact='', delivery_location='', product_or_kit='', design_status='x', order_type='gift').items(): ok(post(**{k: v})[0] == 422, f'api: bad {k}, refused')
    ok(post(order_type='quick_order')[0] == 422, 'api: quick order without artwork, refused')
    ok(post(notes='x' * 4001)[0] == 422, 'api: notes too long, refused')
    ok(len(state()['rows']) == n and len(state()['files']) == nf, 'api: nothing saved by any refused request')
    s, b = post(('TEST.ai', b'%PDF-1.5 TEST'), status='Converted', artwork_path='x', converted_quotation_id='y', ref_code='WEB-HACK'); r = state()['rows'][0]
    ok(s == 201 and r['status'] == 'New' and r['artwork_path'].endswith('.ai') and r['ref_code'].startswith('WEB-20'), 'api: AI file accepted; extra fields from a visitor are ignored')
    state({'failInsert': True}); nf = len(state()['files']); s, b = post(('a.png', png)); state({'failInsert': False})
    ok(s == 502 and 'Nothing was sent' in b['error'] and len(state()['files']) == nf, 'api: if saving fails, the uploaded file is removed')
with sync_playwright() as pw:
    b = pw.chromium.launch(); run(b, 'desktop-1280', 1280, 800); run(b, 'phone-375', 375, 812); api(b.new_page()); b.close()
print('RESULT:', 'all passed' if not bad else f'{len(bad)} failed'); sys.exit(bool(bad))
