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
/* chapter rail (wide screens): centred in the band between the reading bar and the site's
   back-to-top / jump-to-bottom buttons (about 124px from the bottom), so neither covers it */
@media(min-width:1300px){.wp .rail{top:calc((100vh + var(--hdr,65px) - 59px) / 2)}}
@media(min-width:1300px) and (max-height:900px){
 .wp .rail{gap:2px}.wp .rail ol{gap:0}
 .wp .rail a{min-height:25px}.wp .rail a i{width:23px;height:23px}
 .wp .rail-act{margin:4px 0 0}.wp .rail-step{height:28px}.wp .rail-h{gap:1px;margin:0}
}
@media(min-width:1300px) and (max-height:700px){.wp .rail-act{display:none}.wp .rail a{min-height:24px}}
'''

PIECES = {
    'who-profits-from-public-science': dict(
        theme='systems', css='who-profits.css', extra=WHO_EXTRA,
        css_head='/* Who profits from public science? curios-deep-dive pilot 1.2, built to Deep-Dive standard 1.1.\n'
                 '   Generated from the pilot by scripts/port-deep-dive (scoped under .wp). Edit the pilot, then re-port. */\n',
        ts_head='// Generated from the curios-deep-dive pilot 1.2. Do not edit by hand.\n'),
    'patients-india-doesnt-count': dict(
        theme='systems', css='patients-india-doesnt-count.css', extra=PATIENTS_EXTRA,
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
