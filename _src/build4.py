# v4 build: v2 design + "from now" copy (i18n_v4.py, on top of v3).
import os
import i18n_v4
i18n_v4.apply()
import build2
from build2 import OUT, LANGS, EXTRA, head, body, JS

CSS_ADD = """
.bridge{font-family:var(--display);text-transform:uppercase;font-weight:600;font-size:22px;letter-spacing:.01em;color:#fff;padding-bottom:10px}
.safe{font-size:14px;line-height:1.55;color:var(--td);margin:-4px 0 18px;max-width:560px}
.safe b{color:#fff;font-weight:600}
@media (min-width:761px){.steps{grid-template-columns:repeat(4,1fr)}.hero h1{font-size:clamp(40px,4.6vw,66px)}}
@media (min-width:761px) and (max-width:1080px){.steps{grid-template-columns:repeat(2,1fr)}.steps::before{display:none}}
.badge2.soon{background:#E7E5E4;color:#57534E}
.plan.is-soon ul{opacity:.55}.plan.is-soon .amt{opacity:.7}
.start{background:#fff;color:var(--ink);border-radius:20px;padding:26px 24px;display:flex;flex-direction:column;gap:20px}
.start ol{list-style:none;counter-reset:s;padding:0;margin:0;display:flex;flex-direction:column;gap:14px;font-size:16.5px;line-height:1.45;font-weight:600}
.start li{counter-increment:s;display:flex;gap:12px;align-items:flex-start}
.start li::before{content:counter(s);flex:none;width:28px;height:28px;border-radius:28px;background:var(--brand);color:#fff;font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center}
/* Five plans: what is on sale in the first row, "coming soon" below. */
@media (min-width:1081px){.plans{grid-template-columns:repeat(6,1fr)}.plans .plan{grid-column:span 2}.plans .plan.is-soon{grid-column:span 3}}
@media (min-width:761px) and (max-width:1080px){.plans .plan.free{grid-column:1/-1}}
@media (max-width:760px){.bridge{font-size:17px;padding-bottom:6px}.safe{font-size:13px}}
"""


def page(L):
    h = head(L).replace("site_version:'v2'", "site_version:'v4'").replace("landing_variant:'v2'", "landing_variant:'v4'").replace('site.css?v=2', 'site.css?v=7')
    b = body(L)
    X = EXTRA[L['code']]
    b = b.replace('<p class="wrap src">', f'<p class="wrap bridge">{L["bridge"]}</p><p class="wrap src">', 1)
    b = b.replace('<div class="qs" role="group">', f'<p class="safe">{L["safe"]}</p><div class="qs" role="group">', 1)
    assert 'class="wrap bridge"' in b and 'class="safe"' in b
    return h + b + '\n' + JS + '\n</body>\n</html>\n'


def build():
    os.makedirs(os.path.join(OUT, 'assets'), exist_ok=True)
    open(os.path.join(OUT, 'assets', 'site.css'), 'w').write(build2.CSS.strip() + '\n' + CSS_ADD.strip() + '\n')
    for L in LANGS:
        d = OUT if L['path'] == '/' else os.path.join(OUT, L['code'])
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page(L))


if __name__ == '__main__':
    build()
    print('built v4')
