# Port a curios-deep-dive build (single HTML file) into its Astro route.
# Usage: python scripts/port-deep-dive.py <build.html> <repo> [slug]
#   slug defaults to who-profits-from-public-science. Each slug's route, stylesheet and
#   site layer live in PIECES below; add an entry there for a new interactive deep-dive.
import re, json, sys
P, REPO = sys.argv[1], sys.argv[2]
SLUG = sys.argv[3] if len(sys.argv) > 3 else 'who-profits-from-public-science'
s = open(P, encoding='utf-8').read()
css = re.search(r'<style>(.*?)</style>', s, re.S).group(1)
js = re.search(r'<script>(.*?)</script>', s, re.S).group(1)
body = re.search(r'<body[^>]*>(.*?)<script>', s, re.S).group(1)

# ---- scope CSS under .wp ----
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
S = '.wp'
def scope_sel(sel):
    sel = sel.strip()
    if not sel: return sel
    if sel.startswith(':root[data-theme='): return sel + ' ' + S
    if sel in (':root', 'html', 'body'): return S
    m = re.match(r'^(html|body)((?:\.[\w-]+|\[[^\]]+\])+)\s*(.*)$', sel)   # body.skim .x
    if m: return f'{m.group(1)}{m.group(2)} {S}' + (' ' + m.group(3) if m.group(3) else '')
    m = re.match(r'^(html|body)\s+(.*)$', sel)
    if m: return S + ' ' + m.group(2)
    if sel.startswith('*'): return S + ' ' + sel
    return S + ' ' + sel
def scope_block(c):
    out, i = [], 0
    while i < len(c):
        if c[i].isspace(): out.append(c[i]); i += 1; continue
        if c.startswith('@media', i) or c.startswith('@supports', i):
            j = c.index('{', i); depth, k = 1, j + 1
            while depth:
                depth += {'{': 1, '}': -1}.get(c[k], 0); k += 1
            out.append(c[i:j+1] + scope_block(c[j+1:k-1]) + '}'); i = k; continue
        if c.startswith('@keyframes', i) or c.startswith('@font-face', i):
            j = c.index('{', i); depth, k = 1, j + 1
            while depth:
                depth += {'{': 1, '}': -1}.get(c[k], 0); k += 1
            out.append(c[i:k]); i = k; continue
        j = c.index('{', i); k = c.index('}', j)
        sels = ','.join(scope_sel(x) for x in c[i:j].split(','))
        out.append(sels + c[j:k+1]); i = k + 1
    return ''.join(out)
scoped = scope_block(css)
# the theme follows the site's toggle, not the OS
scoped = scoped.replace('.wp{color-scheme:light dark;', '.wp{', 1)
scoped = scoped.replace('--t-micro:12px', '--t-micro:13px', 1)   # site minimum text size
scoped = scoped.replace('.wp{scroll-padding-top:72px;-webkit-text-size-adjust:100%}', '')
WHO_EXTRA = '''
/* ---- fitting the pilot into the site layout ---- */
html{scroll-padding-top:128px}
.wp{display:block}
.wp .top .brand,.wp .top .nav{display:none}

/* ---- phones and touch screens (site layer, kept by the port script) ---- */
.wp .top{top:var(--hdr,65px)}
.wp .sc-g{top:calc(var(--hdr,65px) + var(--bar,57px) + 8px);height:calc(100vh - var(--hdr,65px) - var(--bar,57px) - 24px);height:calc(100dvh - var(--hdr,65px) - var(--bar,57px) - 24px)}
@media(max-width:900px){.wp .sc-g{top:calc(var(--hdr,57px) + var(--bar,57px));height:58vh;height:58svh}}
.wp .mlab .fl{font-size:max(12px, calc(12*var(--u)))}
@media(pointer:coarse){
 .wp button,.wp .btn,.wp .dl,.wp .hero .btn.dl{min-height:44px}
 .wp sup{font-size:13px}
 .wp .fld input[type=range]{min-height:44px}
 .wp sup a{display:inline-block;padding:8px 3px;margin:-8px 0;font-size:13px}
}
@media(hover:none){.wp .qs a:hover{transform:none}}
/* ---- contrast (WCAG AA for small text) ---- */
.wp{--lock-ink:light-dark(#8A5F00,#E8A822)}
.wp .mlab .fl[style*="--lock"]{color:var(--lock-ink)!important}
.wp .hero-tile sup a{color:#E5E5E5}
'''

PATIENTS_EXTRA = '''
/* ---- fitting the build into the site layout ---- */
html{scroll-padding-top:128px}
.wp{display:block}
.wp .top .brand,.wp .top .nav{display:none}
.wp .top{top:var(--hdr,65px);z-index:39}
/* the contents panel and its shade sit above the site header */
.wp .toc,.wp .toc-back{z-index:80}
@media(pointer:coarse){.wp button,.wp .btn{min-height:44px}}
/* chapters: one bottom bar on every screen, as on phones (the side rail is not used on the site).
   Fixed width, centred; long chapter names shorten with an ellipsis; clear of the site's
   back-to-top / jump-to-bottom buttons at the bottom right */
.wp .rail{display:none!important}
.wp .navbar{display:flex;width:440px;max-width:calc(100vw - 184px);transform:translate(-50%,16px)}
.wp .navbar.on{transform:translate(-50%,0)}
.wp .navbar .nb-mid{flex:1;justify-content:center;max-width:none;min-width:0;padding:0 8px}
.wp .navbar #nbName{overflow:hidden;text-overflow:ellipsis;min-width:0}
@media(min-width:1300px){.wp{padding-bottom:76px}}
@media(max-width:699px){
 .wp .navbar{left:16px;right:76px;width:auto;max-width:440px;margin:0 auto;transform:translateY(16px)}
 .wp .navbar.on{transform:none}
}
'''

EDITORIAL = '''
/* ---- editorial finish (site layer, both deep-dives) ----
   Newsroom restraint on top of the build: ragged-right reading text, upper-case mono kickers,
   square corners, exhibits on a rule instead of in a box, square data bars, quieter share block.
   Layout, colour, type and content are the build's own. */
.wp .ex-t p:not(.kick),.wp .act .lead,.wp .nx-card>p:not(.kick),.wp .dossier p{text-align:left;hyphens:manual;-webkit-hyphens:manual}
.wp .kick{text-transform:uppercase;letter-spacing:.06em}
.wp .btn,.wp .chip,.wp .qual,.wp .meth-b,.wp .mc,.wp .door,.wp .door::after,.wp .res,.wp .sum,.wp .step>div,
.wp .lev-b button,.wp .fld input[type=number],.wp .g-in input[type=number],.wp .rail-step,.wp .tip,.wp .dlp,.wp .dlp-x,
.wp .dlp-fmt button,.wp .dlp-box,.wp .share-link,.wp .share-link .btn,.wp .tile-s,.wp .support{border-radius:2px}
.wp .hbar,.wp .bar-t,.wp .bar-f,.wp .col-b,.wp .gauge,.wp .gauge-f,.wp .rng-b{border-radius:0}
/* exhibits: a strong rule above the chart, no box */
.wp .fig{border:0;border-top:1px solid var(--strong);border-radius:0;padding:16px 0 0;background:transparent}
/* key takeaways: a coloured rule above the line, no grey card */
.wp .take{background:transparent;border:0;border-top:2px solid var(--tk,var(--strong));border-radius:0;padding:14px 0 0}
.wp .take::before{text-transform:uppercase;letter-spacing:.06em}
/* "Four questions": a coloured rule per act, no boxes, no hover lift */
.wp .qs a{border-width:0;border-radius:0;padding:14px 0 4px;transform:none!important}
.wp .qs li:nth-child(n) a{border-top-width:2px}
/* chapter bar: a plain strip, not a floating pill */
.wp .navbar{border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.wp .navbar button{border-radius:2px}
/* share block: line icons, no black discs */
.wp .tile-s i{width:28px;height:28px;background:transparent;color:var(--ink)}
.wp .support{background:transparent;border:0;border-top:2px solid var(--strong);padding:22px 0 0;text-align:left}
.wp .next{padding-bottom:clamp(40px,6vw,64px)}
'''

WHO_HERO = '''/* Who profits: the headline starts at the top of the hero, not below an empty space */
.wp .hero-grid{align-items:start}
'''

PIECES = {
    'who-profits-from-public-science': dict(
        theme='systems', css='who-profits.css', extra=WHO_EXTRA + EDITORIAL + WHO_HERO,
        css_head='/* Who profits from public science? curios-deep-dive pilot 1.2, built to Deep-Dive standard 1.1.\n'
                 '   Generated from the pilot by scripts/port-deep-dive (scoped under .wp). Edit the pilot, then re-port. */\n',
        ts_head='// Generated from the curios-deep-dive pilot 1.2. Do not edit by hand.\n'),
    'patients-india-doesnt-count': dict(
        theme='systems', css='patients-india-doesnt-count.css', extra=PATIENTS_EXTRA + EDITORIAL,
        css_head='/* The patients India doesn\'t count (Healthcare Part 1), built to Deep-Dive standard 1.6.\n'
                 '   Generated from the build by scripts/port-deep-dive (scoped under .wp). Edit the build, then re-port. */\n',
        ts_head='// Generated from the Healthcare Part 1 build by scripts/port-deep-dive. Do not edit by hand.\n'),
}
cfg = PIECES[SLUG]
open(f"{REPO}/src/styles/deep-dives/{cfg['css']}", 'w').write(cfg['css_head'] + scoped + cfg['extra'])

# ---- body: drop the pilot's own site branding, make links relative ----
body = body.replace('https://curios-stuff.org/', '/')
body = re.sub(r'\s*<footer class="foot">', '\n<footer class="foot">', body)
open(f"{REPO}/src/pages/deep-dives/{cfg['theme']}/{SLUG}/_content.ts", 'w').write(
    cfg['ts_head'] +
    f'export const html = {json.dumps(body, ensure_ascii=False)};\n' +
    f'export const script = {json.dumps(js, ensure_ascii=False)};\n')
print('css', len(scoped), 'body', len(body), 'js', len(js))
