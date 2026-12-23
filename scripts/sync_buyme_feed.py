#!/usr/bin/env python3
"""Синхронізація каталогу VartaShop з експорту BuyMe (формат Prom / YML).

Використання:
  python3 scripts/sync_buyme_feed.py                       # завантажити фід і оновити public/data/catalog.json
  python3 scripts/sync_buyme_feed.py --feed feed.xml       # з локального файлу
  python3 scripts/sync_buyme_feed.py --preview 240         # + легкий каталог із локальними фото для прев'ю

Що робить:
  • групує розміри (offer) у товари за group_id;
  • бере товари, у яких є хоча б один розмір у наявності;
  • дроп-ціна = <price>, дроп-ціна до знижки BuyMe = <oldprice> (ціну продажу рахує сайт за правилом націнки);
  • запам'ятовує дату першої появи товару (firstSeen) — так сайт показує бейдж «Новинка»;
  • товари, що зникли з наявності, не потрапляють у каталог (відгуки та лист очікування на сайті лишаються).
Тільки стандартна бібліотека Python 3.8+.
"""
import argparse, html, json, os, re, sys, time, urllib.request, urllib.parse
import xml.etree.ElementTree as ET
from collections import defaultdict

# Секрет BUYME_FEED_URL необов'язковий: якщо його немає (або він порожній) — беремо ваш експорт за замовчуванням
FEED_URL = os.environ.get('BUYME_FEED_URL') or 'https://export.buymeua.shop/export-config?config_id=2664'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def fetch(url, dest):
    req = urllib.request.Request(url, headers={'User-Agent': 'VartaShop-sync/1.0'})
    with urllib.request.urlopen(req, timeout=300) as r, open(dest, 'wb') as f:
        while True:
            chunk = r.read(1 << 20)
            if not chunk:
                break
            f.write(chunk)

def text_of(h, limit=1200):
    h = re.sub(r'(?i)<br\s*/?>', '\n', h or '')
    h = re.sub(r'(?i)</(p|li|h\d|div|tr)>', '\n', h)
    h = re.sub(r'(?i)<li[^>]*>', '• ', h)
    h = html.unescape(re.sub(r'<[^>]+>', '', h)).replace('\xa0', ' ')
    lines, out = [l.strip() for l in re.sub(r'[ \t]+', ' ', h).split('\n')], []
    for l in lines:
        if l or (out and out[-1]):
            out.append(l)
    t = '\n'.join(out).strip()
    return t[:limit] + ('…' if len(t) > limit else '')

MIL_WORDS = r'тактич|мілітар|військ|камуфл|зсу|мультикам|піксель|убакс|плитоноск|рпс|шеврон|army|military|tactical'
def main_category(path, name):
    top = path[0].lower() if path else ''
    n = (name + ' ' + ' '.join(path)).lower()
    if 'жін' in top:
        return 'women'
    if 'сумк' in top:
        return 'bags'
    if 'дім' in top or 'побут' in top or 'дит' in top:
        return 'home'
    if 'військ' in top or re.search(MIL_WORDS, n):
        return 'military'
    if re.search(r'сумк|рюкзак|гаманц|бананк', n):
        return 'bags'
    return 'men'

COLORS = [(r'мультикам|multicam', 'Мультикам'), (r'піксел', 'Піксель'), (r'койот|coyote', 'Койот'), (r'олив|olive', 'Олива'),
          (r'хакі|khaki', 'Хакі'), (r'чорн|black', 'Чорний'), (r'біл|white', 'Білий'), (r'сір|grey|gray', 'Сірий'),
          (r'беж|beige', 'Бежевий'), (r'пісочн|sand', 'Пісочний'), (r'темно-син|navy', 'Темно-синій'), (r'син|blue', 'Синій'),
          (r'зелен|green', 'Зелений'), (r'коричн|brown', 'Коричневий'), (r'бордо|бордов', 'Бордо'), (r'червон|\bred\b', 'Червоний'),
          (r'графіт', 'Графіт'), (r'рожев|pink', 'Пудра'), (r'молочн', 'Молочний')]
def colors_of(name):
    n, out = name.lower(), []
    for rx, c in COLORS:
        if re.search(rx, n) and c not in out:
            out.append(c)
    return out[:3]

def art_of(n, stype):
    n = n.lower()
    if stype == 'shoes' or re.search(r'взутт|кросів|черевик|берц|кеди|тапоч|шльопан', n): return 'boots'
    if re.search(r'штан|джинс|лосин|шорт|брюк', n): return 'pants'
    if re.search(r'футболк|майк|поло', n): return 'tshirt'
    if re.search(r'худі|світшот|толстовк|флісов|кофт|свитшот', n): return 'hoodie'
    if re.search(r'плитоноск|рпс|жилет|безрукавк', n): return 'vest'
    if re.search(r'сукн|спідниц', n): return 'dress'
    if re.search(r'рюкзак|сумк', n): return 'backpack'
    if re.search(r'куртк|вітровк|костюм|убакс|сорочк|парк', n): return 'jacket'
    return 'box'

# Назви відомих брендів: такі товари позначаються brand=True (на сайті їх можна приховати — ризик підробок)
BRANDS = re.compile(r'(?i)\b(louis\s*vuitton|lv|gucci|prada|miu\s*miu|dior|chanel|herm[eè]s|ysl|saint\s*laurent|balenciaga|'
                    r'versace|fendi|burberry|coach|lacoste|pinko|michael\s*kors|guess|armani|hugo\s*boss|boss|tommy\s*hilfiger|'
                    r'calvin\s*klein|ralph\s*lauren|polo\s*ralph|stone\s*island|moncler|philipp\s*plein|chrome\s*hearts|'
                    r'nike|nk|adidas|puma|reebok|new\s*balance|asics|jordan|yeezy|tnf|the\s*north\s*face|north\s*face|'
                    r'columbia|patagonia|under\s*armour|carhartt|off[\s-]*white|supreme|palm\s*angels|amiri|alexander\s*mcqueen|'
                    r'converse|vans|timberland|dr\.?\s*martens|crocs|ugg|ray[\s-]*ban|oakley|'
                    r'izi|adi|stone|st\s*log|si\s*palum|sl\s*par[ií]s|miu+|m[ií]u|celine|chrome\s*hearts?|margiela|prensi|omni[\s-]*heat|омні[\s-]*хіт)\b')

NORM = {'XXXL': '3XL', 'XXXXL': '4XL', 'XXXXXL': '5XL'}
SIZE_PARAMS = {'Розмір': 'clothes', 'Розмір взуття': 'shoes', 'Розмір джинс': None}

def pic_base(url):
    """…/conversions/NAME-optimized.jpg → …/conversions/NAME (сайт додає -simple-product-small/-large.jpg)."""
    m = re.match(r'^(https://cdn\.buymeua\.shop/.+?)-optimized\.jpg$', url)
    return m.group(1) if m else None

def build(feed_path, prev):
    root = ET.parse(feed_path).getroot()
    shop = root.find('shop')
    cats = {c.get('id'): (c.text or '', c.get('parentId')) for c in shop.find('categories')}
    def path(cid):
        out, seen = [], set()
        while cid in cats and cid not in seen:
            seen.add(cid); out.append(cats[cid][0]); cid = cats[cid][1]
        return list(reversed(out))
    groups = defaultdict(list)
    for o in shop.find('offers'):
        groups[o.get('group_id') or o.get('id')].append(o)
    prev_seen = {p['id']: p.get('firstSeen') for p in prev}
    now = int(time.time() * 1000)
    products = []
    for gid, offers in groups.items():
        if not any(o.get('available') == 'true' for o in offers):
            continue
        o = offers[0]
        price = float(o.findtext('price') or 0)
        if price <= 0:
            continue
        old = float(o.findtext('oldprice') or 0)
        name = re.sub(r'\s+', ' ', (o.findtext('name_ua') or o.findtext('name') or '')).strip()
        name = re.sub(r'\s+\d+-\d+\.?\+?$', '', name)  # хвости на кшталт «8-3.+»
        cpath = path(o.findtext('categoryId'))
        sizes, out_sizes, stype, qty = [], [], None, 0
        for v in offers:
            q = int(float(v.findtext('quantity_in_stock') or 0))
            avail = v.get('available') == 'true' and q > 0
            qty += q if avail else 0
            for prm in v.findall('param'):
                pn = prm.get('name')
                if pn in SIZE_PARAMS:
                    stype = SIZE_PARAMS[pn]
                    s = NORM.get((prm.text or '').strip(), (prm.text or '').strip())
                    if s and s.lower() != 'один розмір' and s not in sizes:
                        sizes.append(s)
                        if not avail:
                            out_sizes.append(s)
                    elif s and avail and s in out_sizes:
                        out_sizes.remove(s)
        pics = []
        for pic in o.findall('picture'):
            b = pic_base((pic.text or '').strip())
            if b and b not in pics:
                pics.append(b)
        pid = 'b' + gid
        specs = [['Артикул постачальника', o.findtext('vendorCode') or gid]]
        if o.findtext('country_of_origin'):
            specs.append(['Країна виробника', o.findtext('country_of_origin')])
        if o.findtext('weight') and float(o.findtext('weight')) > 0:
            specs.append(['Вага з упаковкою', f"{float(o.findtext('weight')):g} кг"])
        if cpath:
            specs.append(['Тип товару', cpath[-1]])
        products.append({
            'id': pid, 'title': name, 'sku': 'BM-' + (o.findtext('vendorCode') or gid), 'supplier': 'BuyMe',
            'category': main_category(cpath, name), 'subcategory': (cpath[-1][:1].upper() + cpath[-1][1:]) if cpath else 'Інше',
            'dropPrice': round(price), 'supplierOld': round(old) if old > price else 0,
            'sizes': sizes, 'outSizes': out_sizes, 'colors': colors_of(name),
            'stock': 'low' if qty <= 3 else 'in', 'qty': qty, 'hit': False,
            'sizeType': stype if sizes else None, 'bundleWith': None, 'pics': pics[:10], 'images': [],
            'art': art_of(name + ' ' + ' '.join(cpath), stype),
            'description': text_of(o.findtext('description_ua') or o.findtext('description')) or name,
            'specs': specs, 'sourceUrl': (o.findtext('url') or '').strip(), 'brand': bool(BRANDS.search(name)),
            'firstSeen': prev_seen.get(pid) or now,
        })
    # Хіти: найбільша знижка BuyMe серед товарів з хорошим залишком і фото
    ranked = sorted([p for p in products if p['supplierOld'] and len(p['pics']) >= 3],
                    key=lambda p: 1 - p['dropPrice'] / p['supplierOld'], reverse=True)
    for p in ranked[:40]:
        p['hit'] = True
    # Комплекти «Разом дешевше»: верх + низ однієї категорії
    by = defaultdict(list)
    for p in products:
        by[p['category']].append(p)
    for xs in by.values():
        tops = [p for p in xs if p['art'] in ('jacket', 'hoodie', 'vest')]
        bottoms = [p for p in xs if p['art'] in ('pants', 'tshirt')]
        for i, t in enumerate(tops):
            if bottoms:
                t['bundleWith'] = bottoms[(i * 7) % len(bottoms)]['id']
    products.sort(key=lambda p: (not p['hit'], -p['firstSeen'], p['id']))
    return products

def download(url, dest):
    req = urllib.request.Request(urllib.parse.quote(url, safe=':/%?=&'), headers={'User-Agent': 'VartaShop-sync/1.0'})
    data = urllib.request.urlopen(req, timeout=60).read()
    if data[:3] != b'\xff\xd8\xff':
        raise ValueError('not a jpeg')
    with open(dest, 'wb') as f:
        f.write(data)

# Товари, на фото яких видно чужі логотипи (перевірено вручну) — у прев'ю не потрапляють
PREVIEW_SKIP = {'b900887', 'b31491', 'b900755', 'b27374', 'b11281', 'b900962', 'b900966', 'b902939'}

def make_preview(products, n, out_dir, per=2):  # прев'ю: не більше 512 файлів
    """Невеликий каталог з локальними копіями фото — для прев'ю, де сторонні картинки заблоковані."""
    # Сумки в прев'ю не беремо: у багатьох логотипи брендів видно лише на фото
    quotas = {'military': 0.56, 'men': 0.22, 'women': 0.18, 'home': 0.04}
    chosen = []
    for cat, share in quotas.items():
        xs = [p for p in products if p['category'] == cat and len(p['pics']) >= 2 and not p['brand'] and p['id'] not in PREVIEW_SKIP]
        xs.sort(key=lambda p: (not p['hit'], -(1 - p['dropPrice'] / p['supplierOld']) if p['supplierOld'] else 0, p['stock'] != 'in'))
        chosen += xs[:max(2, round(n * share))]
    os.makedirs(os.path.join(out_dir, 'img'), exist_ok=True)
    ids = {p['id'] for p in chosen}
    res = []
    for p in chosen:
        q = dict(p, images=[], pics=[])
        for i, b in enumerate(p['pics'][:per]):
            fn = f"img/{p['id']}_{i}.jpg"
            dest = os.path.join(out_dir, fn)
            try:
                if not os.path.exists(dest):
                    download(b + '-simple-product-large.jpg', dest)
                q['images'].append(fn)
            except Exception as e:
                print('photo skipped', p['id'], i, e, file=sys.stderr)
        if q['images']:
            if q['bundleWith'] not in ids:
                q['bundleWith'] = None
            res.append(q)
    return res

PIC_PREFIX = 'https://cdn.buymeua.shop/buymeua/product/'
HEAVY = ('description', 'specs', 'sourceUrl')

def write_catalog(products, out, meta, inline=False):
    """Легкий список (catalog.json) + опис і характеристики окремими файлами data/d/<id>.json — для швидкого старту на телефоні."""
    ddir = os.path.join(os.path.dirname(out), 'd')
    if inline:  # прев'ю: усе в одному файлі
        light = [dict(p, pics=[x[len(PIC_PREFIX):] if x.startswith(PIC_PREFIX) else x for x in p.get('pics', [])]) for p in products]
        json.dump({**meta, 'products': light}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        return
    os.makedirs(ddir, exist_ok=True)
    keep = set()
    light = []
    for p in products:
        q = {k: v for k, v in p.items() if k not in HEAVY and v not in (None, [], '', False, 0) or k in ('dropPrice', 'stock', 'category', 'title', 'id', 'firstSeen')}
        q['pics'] = [x[len(PIC_PREFIX):] if x.startswith(PIC_PREFIX) else x for x in p.get('pics', [])]
        if not q['pics']:
            q.pop('pics')
        light.append(q)
        fn = p['id'] + '.json'
        keep.add(fn)
        json.dump({k: p.get(k) for k in HEAVY}, open(os.path.join(ddir, fn), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for fn in os.listdir(ddir):
        if fn not in keep:
            os.remove(os.path.join(ddir, fn))
    json.dump({**meta, 'products': light}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--feed', help='локальний XML замість завантаження')
    ap.add_argument('--out', default=os.path.join(ROOT, 'public', 'data', 'catalog.json'))
    ap.add_argument('--preview', type=int, default=0, help='скільки товарів у каталог прев\'ю')
    ap.add_argument('--preview-dir', default=os.path.join(ROOT, 'preview-public'))
    a = ap.parse_args()
    feed = a.feed
    if not feed:
        feed = os.path.join(os.path.dirname(a.out), '.feed.xml')
        os.makedirs(os.path.dirname(feed), exist_ok=True)
        print('Завантажую фід…', flush=True)
        fetch(FEED_URL, feed)
    prev, prev_meta = [], {}
    if os.path.exists(a.out):
        try:
            prev_meta = json.load(open(a.out, encoding='utf-8'))
            prev = prev_meta.pop('products', [])
        except Exception:
            prev, prev_meta = [], {}
    products = build(feed, prev)
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    now = int(time.time() * 1000)
    meta = {'source': 'BuyMe', 'generatedAt': now, 'firstSync': prev_meta.get('firstSync') or now, 'count': len(products), 'picBase': PIC_PREFIX}
    write_catalog(products, a.out, meta)
    known = {p['id'] for p in prev}
    new = sum(1 for p in products if p['id'] not in known)
    print(f"Каталог: {len(products)} товарів у наявності, нових: {new if prev else 'перший запуск'} → {a.out}")
    if not a.feed and os.path.exists(feed):
        os.remove(feed)
    if a.preview:
        pv = make_preview(products, a.preview, a.preview_dir)
        dest = os.path.join(a.preview_dir, 'data', 'catalog.json')
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        write_catalog(pv, dest, {**meta, 'count': len(pv), 'preview': True}, inline=True)
        print(f"Прев'ю: {len(pv)} товарів, фото: {sum(len(p['images']) for p in pv)} → {dest}")

if __name__ == '__main__':
    main()
