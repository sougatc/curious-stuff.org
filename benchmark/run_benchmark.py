"""
curios-stuff.org design-language benchmark for the "Who Profits from Public Science?" Deep-Dive.

Checks the Deep-Dive, rendered inside the site's BaseLayout (Header, Reader Comfort bar, Footer),
against every testable rule in:
  - curios-stuff.org Design Language FAQ (v1.0)
  - curios-stuff.org SVG Asset Specification (v1.0)
Rules about spacing are scoped to the Deep-Dive content (.wp); the site chrome is checked for
tokens, typography, navigation, touch targets and overflow.

Runs in headless Chromium (Playwright) across 3 viewports (390, 768, 1440)
and 4 accessibility modes (light, dark, A++ text scale, easy-read).

Usage:
  npm run build && npm run preview          # serves http://localhost:4321
  python benchmark/run_benchmark.py http://localhost:4321/deep-dives/systems/who-profits-from-public-science
Output: benchmark/report.md, benchmark/report.json, benchmark/screens/*.png
Exit code 0 only when every check passes.
"""
import asyncio, gzip, json, os, sys, re, urllib.request, urllib.parse
from playwright.async_api import async_playwright

PAGE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4321/deep-dives/systems/who-profits-from-public-science"
OUT = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(OUT, "screens"); os.makedirs(SHOTS, exist_ok=True)
VIEWPORTS = {"mobile-390": 390, "ipad-768": 768, "desktop-1440": 1440}
MODES = ["light", "dark", "a++", "easy-read"]
TOKENS = {
    "light": {"--bg-canvas": "#FFFFFF", "--bg-surface": "#F7F7F7", "--ink-primary": "#0A0A0A",
              "--ink-secondary": "#525252", "--border-hairline": "#E5E5E5", "--border-strong": "#0A0A0A"},
    "dark":  {"--bg-canvas": "#0A0A0A", "--bg-surface": "#161616", "--ink-primary": "#FAFAFA",
              "--ink-secondary": "#A3A3A3", "--border-hairline": "#262626", "--border-strong": "#FAFAFA"},
}
JSZIP_GZ_KB = 27.0  # jszip 3.10.1 min.js gzipped, measured from cdnjs build

results = []
def check(group, rule, ok, detail=""):
    results.append({"group": group, "rule": rule, "pass": bool(ok), "detail": detail})

def rgb_list(hexes):
    out = []
    for h in hexes:
        h = h.lstrip("#"); out.append(f"rgb({int(h[0:2],16)}, {int(h[2:4],16)}, {int(h[4:6],16)})")
    return out

# ---------- in-page probes ----------
SET_MODE = """(m)=>{const r=document.documentElement;r.setAttribute('data-theme',m==='dark'?'dark':'light');
 r.setAttribute('data-text-size',m==='a++'?'lg':'sm');r.setAttribute('data-easy-read',m==='easy-read'?'true':'false');}"""

COLOUR_PROBE = """(allowed)=>{const bad=[];const ok=c=>{if(!c||c==='transparent'||c==='rgba(0, 0, 0, 0)')return true;
 if(c.startsWith('rgba(10, 10, 10, 0.55)'))return true;return allowed.includes(c)};
 for(const el of document.querySelectorAll('body *')){if(el.closest('.fv,#lbv,svg,script,style')&&!el.matches('.zoom,.zoom *'))continue;
  if(el.closest('.zoom svg'))continue;
  const s=getComputedStyle(el);if(s.display==='none')continue;
  for(const p of ['color','backgroundColor','borderTopColor','borderBottomColor','borderLeftColor','borderRightColor']){
   const v=s[p];const w=p.startsWith('border')?parseFloat(s[p.replace('Color','Width')]):1;if(w===0)continue;
   if(!ok(v))bad.push((el.id||el.className||el.tagName)+' '+p+'='+v)}}
 return bad.slice(0,15).concat(bad.length>15?['…'+bad.length+' total']:[])}"""

SHADOW_PROBE = """()=>[...document.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e);return s.boxShadow!=='none'||(s.textShadow&&s.textShadow!=='none')}).map(e=>e.id||e.className||e.tagName).slice(0,10)"""

SPACING_PROBE = """()=>{const sc=parseFloat(getComputedStyle(document.documentElement).fontSize)/16,allowed=[0,8,16,24,32,48,64],bad=[];
 for(const el of document.querySelectorAll('.wp *')){if(el.closest('.fv,#lbv,svg,script,style,.stack td'))continue;const s=getComputedStyle(el);if(s.display==='none'||s.display==='inline')continue;
  const props=['paddingTop','paddingBottom','paddingLeft','paddingRight','marginTop','marginBottom','rowGap','columnGap'];
  if(!el.matches('.col,.wide,.hub,.nav,#menubtn,.fa>span'))props.push('marginLeft','marginRight');
  for(const p of props){let v=s[p];if(v==='normal'||v==='auto')continue;v=parseFloat(v)/sc;if(isNaN(v))continue;
   if(!allowed.some(a=>Math.abs(a-v)<0.6))bad.push((el.id||el.className||el.tagName)+' '+p+'='+(v*sc).toFixed(1)+'px')}}
 return [...new Set(bad)].slice(0,15)}"""

TARGET_PROBE = """(scope)=>{const bad=[];for(const el of document.querySelectorAll(scope)){
 if(el.closest('.fv svg'))continue;const r=el.getBoundingClientRect(),s=getComputedStyle(el);if(s.display==='none'||s.visibility==='hidden'||r.width===0||el.hidden)continue;
 if(r.height<43.5||(el.tagName!=='INPUT'&&el.tagName!=='SUMMARY'&&r.width<43.5))bad.push((el.id||el.className||el.textContent.trim().slice(0,20))+' '+Math.round(r.width)+'x'+Math.round(r.height))}return bad.slice(0,15)}"""

OVERFLOW_PROBE = """()=>{const d=document.scrollingElement;const clip=[...document.querySelectorAll('button')].filter(b=>{const s=getComputedStyle(b);return s.display!=='none'&&!b.hidden&&b.getBoundingClientRect().width>0&&b.scrollWidth>b.clientWidth+1}).map(b=>b.id||b.textContent.trim().slice(0,20));
 return {page:d.scrollWidth-innerWidth,clipped:clip.slice(0,8)}}"""

SVG_PROBE = """()=>{const issues=[];for(const s of document.querySelectorAll('.wp svg')){if(s.closest('.fv,#lbv'))continue;
 if(!s.getAttribute('viewBox'))issues.push('missing viewBox');
 const meaningful=!!s.querySelector('title');if(!meaningful&&s.getAttribute('aria-hidden')!=='true')issues.push('neither aria-hidden nor <title>: '+(s.parentElement.id||s.parentElement.className));
 for(const n of s.querySelectorAll('*')){for(const a of ['fill','stroke']){const v=n.getAttribute(a);if(v&&!['currentColor','none'].includes(v))issues.push(a+'='+v+' in '+(s.parentElement.id||s.parentElement.className))}
  const sw=n.getAttribute('stroke-width');if(sw&&parseFloat(sw)<1.5)issues.push('stroke-width '+sw);
  if(n.tagName==='rect'&&n.getAttribute('fill')&&n.getAttribute('fill')!=='none'&&n.getAttribute('width')==='100%')issues.push('background rect')}}
 return [...new Set(issues)].slice(0,15)}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ---- page-level structure checks (desktop, light) ----
        pg = await b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=2, accept_downloads=True)
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(PAGE); await pg.wait_for_timeout(1200)
        check("0 Runtime", "No JavaScript errors on load", not errs, "; ".join(errs[:3]))

        # 1 Colour, contrast & polarity
        for m in ["light", "dark"]:
            await pg.evaluate(SET_MODE, m)
            vals = await pg.evaluate("(ks)=>ks.map(k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim().toUpperCase())", list(TOKENS[m]))
            check("1 Colour & polarity", f"Six core tokens resolve correctly in {m} mode", vals == list(TOKENS[m].values()), str(dict(zip(TOKENS[m], vals))))
            bad = await pg.evaluate(COLOUR_PROBE, rgb_list(TOKENS[m].values()))
            check("1 Colour & polarity", f"UI chrome uses only monochrome tokens ({m}); colour confined to figures", not bad, "; ".join(bad))
        dt = await pg.evaluate("""()=>[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}}).filter(r=>r.selectorText&&r.selectorText.includes('data-theme')&&/(^|;)\\s*(color|background(-color)?|border(-color)?)\\s*:\\s*#/.test(r.style.cssText)).map(r=>r.selectorText)""")
        check("1 Colour & polarity", "Dark mode driven by <html data-theme> token swap (no hard-coded per-component colours)", not dt, str(dt))
        await pg.evaluate(SET_MODE, "light")
        st = await pg.evaluate("()=>{const s=document.querySelector('.wp .status');return s?{shape:!!s.querySelector('svg circle'),mono:getComputedStyle(s).fontFamily}:null}")
        check("1 Colour & polarity", "Status shown by geometric shape (● Live) with monospace label", st and st["shape"] and "JetBrains Mono" in st["mono"], str(st))

        # 2 Typography
        fam = await pg.evaluate("""()=>({prose:getComputedStyle(document.querySelector('.wp .chap .col.prose p')).fontFamily,h1:getComputedStyle(document.querySelector('.wp h1')).fontFamily,
          ui:getComputedStyle(document.querySelector('.site-header .nav-link')).fontFamily,btn:getComputedStyle(document.querySelector('#a-share')).fontFamily,mono:getComputedStyle(document.querySelector('.wp .meta')).fontFamily,crumb:getComputedStyle(document.querySelector('.wp .crumb')).fontFamily,comfort:getComputedStyle(document.querySelector('.comfort-bar .comfort-btn')).fontFamily})""")
        check("2 Typography", "Newsreader for prose and titles", fam["prose"].lstrip("'\"").startswith("Newsreader") and fam["h1"].lstrip("'\"").startswith("Newsreader"), str(fam))
        check("2 Typography", "Plus Jakarta Sans for navigation, buttons and UI", 'Plus Jakarta Sans' in fam["ui"] and 'Plus Jakarta Sans' in fam["btn"], str(fam))
        check("2 Typography", "JetBrains Mono for dates, reading time, breadcrumbs and the comfort bar", all('JetBrains Mono' in fam[k] for k in ("mono","crumb","comfort")), str(fam))
        await pg.evaluate(SET_MODE, "easy-read")
        ez = await pg.evaluate("()=>[getComputedStyle(document.querySelector('.wp .chap .col.prose p')).fontFamily,getComputedStyle(document.querySelector('#a-share')).fontFamily,getComputedStyle(document.body).fontFamily]")
        check("2 Typography", "Easy-read overrides serif and sans with Atkinson Hyperlegible", all("Atkinson Hyperlegible" in f for f in ez), str(ez))
        sizes = []
        for m in ["light", "a+", "a++"]:
            await pg.evaluate("(m)=>document.documentElement.setAttribute('data-text-size',{light:'sm','a+':'md','a++':'lg'}[m])", m)
            sizes.append(await pg.evaluate("()=>getComputedStyle(document.documentElement).fontSize"))
        check("2 Typography", "A / A+ / A++ scale root font 16 → 18 → 20px", sizes == ["16px", "18px", "20px"], str(sizes))
        px = await pg.evaluate("()=>[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}}).filter(r=>r.style&&/(^|;)\\s*height:\\s*\\d+px/.test(r.style.cssText)&&/(button|\\.nav a|\\.btn|input)/.test(r.selectorText||'')&&!/svg\\s*$/.test(r.selectorText)).map(r=>r.selectorText)")
        check("2 Typography", "No fixed pixel heights on text containers or buttons (min-height used)", not px, str(px))
        await pg.evaluate(SET_MODE, "light")
        col = await pg.evaluate("()=>({p:Math.max(...[...document.querySelectorAll('.wp .chap .col.prose p')].map(e=>e.getBoundingClientRect().width)),fig:Math.max(...[...document.querySelectorAll('.wp figure.fc')].map(e=>e.getBoundingClientRect().width)),fs:getComputedStyle(document.querySelector('.wp .chap .col.prose p')).fontSize})")
        check("2 Typography", "Body prose capped at 680px column (19px serif)", col["p"] <= 680 and col["fs"] == "19px", str(col))
        check("2 Typography", "Wide figures break out no further than 840px", col["fig"] <= 840, str(col))

        # 3 Layout & elevation
        sh = await pg.evaluate(SHADOW_PROBE)
        check("3 Layout & elevation", "No drop shadows anywhere", not sh, str(sh))
        sp = await pg.evaluate(SPACING_PROBE)
        check("3 Layout & elevation", "All Deep-Dive spacing on the 8px scale (8, 16, 24, 32, 48, 64)", not sp, "; ".join(sp))
        ov = await pg.evaluate("""()=>{const rules=[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}});
          return ['.wp #tip','.wp #drw','.wp #mod .box','.wp #lb .box','.wp #fnpop'].map(sel=>{const r=rules.find(r=>r.selectorText&&r.selectorText.split(',').map(x=>x.trim()).includes(sel)&&/border(-left)?:\\s*1\\.5px solid var\\(--border-strong\\)/.test(r.style.cssText));return sel+':'+(r?'1.5px solid var(--border-strong)':'missing')})}""")
        scrim = await pg.evaluate("()=>getComputedStyle(document.getElementById('mod')).backgroundColor")
        check("3 Layout & elevation", "Overlays use 1.5px solid strong border (+ scrim for modals)", all("1.5px" in o for o in ov) and scrim.startswith("rgba"), str(ov) + " scrim " + scrim)
        hdr = await pg.evaluate("()=>{const h=document.querySelector('.site-header');const s=getComputedStyle(h);return {h:h.getBoundingClientRect().height,pos:s.position}}")
        check("3 Layout & elevation", "Sticky site header (64px desktop per site design; 56px on mobile, checked below)", hdr["pos"] == "sticky" and hdr["h"] in (64, 65), str(hdr))
        hub = await pg.evaluate("()=>parseFloat(getComputedStyle(document.querySelector('main.container')).maxWidth)")
        check("3 Layout & elevation", "Hub container max-width 1160px on desktop", hub == 1160, str(hub))

        # 4 Navigation
        nav = await pg.evaluate("()=>[...document.querySelectorAll('.site-header .primary-nav a')].map(a=>[a.textContent.trim(),a.getAttribute('href')])")
        check("4 Navigation", "Header locked to exactly Home, Deep-Dives, Resources, About", nav == [["Home", "/"], ["Deep-Dives", "/deep-dives"], ["Resources", "/resources"], ["About", "/about"]], str(nav))
        crumb = await pg.evaluate("()=>[...document.querySelectorAll('.wp .crumb a')].map(a=>[a.textContent.trim(),a.getAttribute('href')])")
        check("4 Navigation", "Breadcrumb Home / Deep-Dives / [Theme] follows routing hierarchy", len(crumb) == 3 and crumb[0][1] == "/" and crumb[1][1] == "/deep-dives" and crumb[2][1].startswith("/deep-dives/"), str(crumb))
        urls = await pg.evaluate("()=>[location.href,...[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.href),...[...document.scripts].map(s=>s.src)].filter(u=>u&&u.startsWith(location.origin))")
        gz = sum(len(gzip.compress(urllib.request.urlopen(u).read())) for u in urls) / 1024
        check("4 Navigation", "Performance budget: HTML+CSS+JS < 100KB gzipped", gz + JSZIP_GZ_KB < 100, f"page assets {gz:.1f}KB + JSZip {JSZIP_GZ_KB}KB = {gz+JSZIP_GZ_KB:.1f}KB ({len(urls)} files)")
        heavy = await pg.evaluate("()=>[...document.scripts].map(s=>s.src).filter(s=>/react|vue|angular|gsap|three|d3/.test(s))")
        check("4 Navigation", "No heavy client-side frameworks or animation libraries", not heavy, str(heavy))

        # 5 Editorial components
        pr = await pg.evaluate("()=>{const p=document.getElementById('prog'),s=getComputedStyle(p);scrollTo(0,3000);return new Promise(r=>setTimeout(()=>r({h:s.height,pos:s.position,top:s.top,w:parseFloat(s.width)}),120))}")
        check("5 Editorial", "Sticky 2px reading progress bar that advances on scroll", pr["h"] == "2px" and pr["pos"] == "fixed" and pr["top"] == "0px" and pr["w"] > 0, str(pr))
        await pg.evaluate("()=>scrollTo(0,0)")
        acts = await pg.evaluate("()=>['a-like','a-disc','a-share','a-listen','a-dn','a-up'].map(id=>!!document.getElementById(id))")
        check("5 Editorial", "Action bar: Like, Discussion, Share, Listen, A− / A+", all(acts), str(acts))
        await pg.click("#a-like"); liked = await pg.evaluate("()=>document.getElementById('a-like').getAttribute('aria-pressed')"); await pg.click("#a-like")
        check("5 Editorial", "Like / Appreciate toggles state", liked == "true")
        await pg.click("#a-up"); up = await pg.evaluate("()=>getComputedStyle(document.documentElement).fontSize"); await pg.click("#a-dn")
        check("5 Editorial", "A+ in action bar scales text", up == "18px", up)
        toc = await pg.evaluate("()=>{const d=document.querySelector('details.toc');return d?d.querySelectorAll('a').length:0}")
        check("5 Editorial", "Collapsible table of contents built on <details> (zero JS)", toc >= 9, f"{toc} entries")
        nz = await pg.evaluate("()=>[document.querySelectorAll('.fv').length,document.querySelectorAll('figure.fc .zoom').length]")
        check("5 Editorial", "Every figure has a click-to-zoom control", nz[0] == nz[1] == 9, str(nz))
        zs = await pg.evaluate("()=>[...document.querySelectorAll('figure.fc .zoom')].map(z=>{const r=z.getBoundingClientRect(),f=z.closest('figure').querySelector('.fv>svg').getBoundingClientRect();const hit=!(r.right<=f.left||r.left>=f.right||r.bottom<=f.top||r.top>=f.bottom);return [Math.round(r.width),Math.round(r.height),hit]})")
        check("5 Editorial", "Zoom controls are compact (44–48px) and never overlap figure content", all(44 <= w <= 48 and 44 <= h <= 48 and not hit for w, h, hit in zs), str(zs[:3]))
        lw = await pg.evaluate("()=>[...document.querySelectorAll('svg')].filter(s=>!s.closest('.fv')||s.closest('.zoom')).filter(s=>s.getBoundingClientRect().width>64).map(s=>(s.parentElement.id||s.parentElement.className)+':'+Math.round(s.getBoundingClientRect().width))")
        check("6 Logo & assets", "UI icons render at their specified sizes (no icon wider than 64px)", not lw, str(lw[:5]))
        await pg.click('#fig4 .zoom')
        lbx = await pg.evaluate("()=>{const l=document.getElementById('lb');return {on:l.classList.contains('on'),svg:!!l.querySelector('#lbv svg'),border:getComputedStyle(l.querySelector('.box')).borderTopStyle}}")
        check("5 Editorial", "Zoom opens a monochrome lightbox with the figure", lbx["on"] and lbx["svg"] and lbx["border"] == "solid", str(lbx))
        await pg.keyboard.press("Escape")
        fn = await pg.evaluate("()=>document.querySelectorAll('.fn').length")
        await pg.click(".fn >> nth=0")
        pop = await pg.evaluate("()=>{const p=document.getElementById('fnpop'),r=p.getBoundingClientRect();return {on:p.classList.contains('on'),bottomGap:innerHeight-r.bottom,close:!!document.getElementById('fnclose'),jump:!!document.getElementById('fnjump'),text:document.getElementById('fntext').textContent.length}}")
        check("5 Editorial", "Footnote [n] opens bottom-anchored popover with Close ✕ and Jump link", fn > 0 and pop["on"] and 0 <= pop["bottomGap"] <= 24 and pop["close"] and pop["jump"] and pop["text"] > 5, f"{fn} triggers; {pop}")
        await pg.keyboard.press("Escape")
        fl = await pg.evaluate("()=>document.querySelectorAll('#fnlist li').length")
        check("5 Editorial", "Full numbered footnotes rendered at the end of the essay", fl > 0, f"{fl} notes")
        ext = await pg.evaluate("()=>[...document.querySelectorAll('a[target=_blank]')].filter(a=>!/noopener/.test(a.rel)||!/noreferrer/.test(a.rel)).length")
        check("5 Editorial", "External links use target=_blank rel=noopener noreferrer", ext == 0, f"{ext} violations")
        exs = await pg.evaluate("()=>{const a=document.querySelector('a.ext');if(!a)return null;const s=getComputedStyle(a),af=getComputedStyle(a,'::after').content;return {line:s.textDecorationLine,off:s.textUnderlineOffset,arrow:af}}")
        check("5 Editorial", "External links: 1px underline, 3px offset, trailing ↗", exs and "underline" in exs["line"] and exs["off"] == "3px" and "↗" in exs["arrow"], str(exs))
        hov = await pg.evaluate("()=>[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch(e){return []}}).some(r=>r.selectorText&&r.selectorText.includes('a.ext:hover')&&r.style.background.includes('--ink-primary'))")
        check("5 Editorial", "External links invert on hover/focus", hov)
        subd = await pg.evaluate("()=>{const d=document.getElementById('discussion');return d?d.textContent.includes('Subscribe')&&d.textContent.includes('discussion'):false}")
        check("5 Editorial", "Subscribe & Reader Discussion block at end of essay", subd)

        # 6 Logo & assets
        br = await pg.evaluate("()=>{const i=document.querySelector('.site-header .brand img'),r=i.getBoundingClientRect();return {h:r.height,w:r.width,alt:i.alt,src:i.getAttribute('src')}}")
        svgsrc = urllib.request.urlopen(urllib.parse.urljoin(PAGE, br["src"])).read().decode()
        check("6 Logo & assets", "Brand slot: 28px tall, ≤180px wide, alt text, logo SVG uses currentColor with no hex fills", br["h"] == 28 and br["w"] <= 180 and br["alt"] and "currentColor" in svgsrc and not re.search(r"#[0-9a-fA-F]{3,6}", svgsrc), str(br))
        sv = await pg.evaluate(SVG_PROBE)
        check("6 Logo & assets", "UI SVGs: viewBox, currentColor only, stroke ≥1.5, aria-hidden or <title>, no background", not sv, "; ".join(sv))

        # contrast
        def lum(hx):
            hx = hx.lstrip("#"); c = [int(hx[i:i+2], 16)/255 for i in (0, 2, 4)]
            c = [x/12.92 if x <= .03928 else ((x+.055)/1.055)**2.4 for x in c]; return .2126*c[0]+.7152*c[1]+.0722*c[2]
        def cr(a, b_):
            la, lb = sorted([lum(a), lum(b_)], reverse=True); return (la+.05)/(lb+.05)
        worst = min(cr(TOKENS[m]["--ink-secondary"], TOKENS[m][bg]) for m in TOKENS for bg in ("--bg-canvas", "--bg-surface"))
        check("1 Colour & polarity", "Secondary ink meets WCAG AA (≥4.5:1) on canvas and surface, both modes", worst >= 4.5, f"lowest {worst:.2f}:1")
        await pg.close()

        # ---- viewport × mode matrix ----
        for vname, w in VIEWPORTS.items():
            for m in MODES:
                touch = w < 1024
                pg = await b.new_page(viewport={"width": w, "height": 900}, has_touch=touch, is_mobile=w < 500)
                await pg.goto(PAGE); await pg.wait_for_timeout(700)
                await pg.evaluate(SET_MODE, m); await pg.wait_for_timeout(150)
                o = await pg.evaluate(OVERFLOW_PROBE)
                check("7 Viewports × modes", f"{vname} · {m}: zero horizontal page scroll", o["page"] <= 0, f"overflow {o['page']}px")
                check("7 Viewports × modes", f"{vname} · {m}: no clipped button text", not o["clipped"], str(o["clipped"]))
                scope = ".wp button,.wp summary,.wp input,.wp .crumb a,.wp .toc a,.wp .sub a,.wp #fnjump" + (",.site-header a,.site-header button,.comfort-bar button" if touch else "")
                t = await pg.evaluate(TARGET_PROBE, scope)
                check("7 Viewports × modes", f"{vname} · {m}: touch targets ≥ 44×44px" + (" (site chrome + Deep-Dive)" if touch else " (Deep-Dive; site enforces 44px on touch only)"), not t, "; ".join(t))
                if m in ("light", "dark"):
                    bad = await pg.evaluate(COLOUR_PROBE, rgb_list(TOKENS["dark" if m == "dark" else "light"].values()))
                    check("7 Viewports × modes", f"{vname} · {m}: monochrome UI chrome", not bad, "; ".join(bad))
                if w == 768 and m == "light":
                    row = await pg.evaluate("()=>{const a=[...document.querySelectorAll('.site-header .primary-nav a')];return {visible:a.every(x=>x.offsetParent!==null),oneRow:new Set(a.map(x=>Math.round(x.getBoundingClientRect().top))).size===1,menu:getComputedStyle(document.getElementById('open-mobile-menu')).display}}")
                    check("4 Navigation", "iPad 768px: full inline nav bar on one row (no menu button)", row["visible"] and row["oneRow"] and row["menu"] == "none", str(row))
                if w == 390 and m == "light":
                    mob = await pg.evaluate("()=>({nav:getComputedStyle(document.querySelector('.site-header .primary-nav')).display,menu:getComputedStyle(document.getElementById('open-mobile-menu')).display,h:document.querySelector('.site-header').getBoundingClientRect().height})")
                    await pg.click("#open-mobile-menu")
                    dr = await pg.evaluate("()=>{const d=document.getElementById('mobile-drawer'),r=d.getBoundingClientRect();return {w:r.width,h:r.height,links:d.querySelectorAll('nav a').length}}")
                    await pg.keyboard.press("Escape")
                    closed = await pg.evaluate("()=>document.getElementById('mobile-drawer').hidden")
                    check("4 Navigation", "Mobile 390px: 56px header, nav collapses to a working full-screen drawer (Esc closes)", mob["nav"] == "none" and mob["menu"] != "none" and mob["h"] in (56, 57) and dr["w"] == 390 and dr["h"] == 900 and dr["links"] == 4 and closed, f"{mob} {dr} closed={closed}")
                await pg.screenshot(path=os.path.join(SHOTS, f"{vname}-{m}.png"))
                await pg.close()
        await b.close()

    passed = sum(r["pass"] for r in results); total = len(results)
    json.dump({"page": PAGE, "passed": passed, "total": total, "results": results}, open(os.path.join(OUT, "report.json"), "w"), indent=2, ensure_ascii=False)
    lines = [f"# Design-language benchmark report", "", f"Page: {PAGE}", "", f"**Result: {passed}/{total} checks passed**", "",
             "Specs: curios-stuff.org Design Language FAQ v1.0 and SVG Asset Specification v1.0. Viewports 390 / 768 / 1440 px; modes light, dark, A++ (125%), easy-read.", ""]
    grp = None
    for r in results:
        if r["group"] != grp:
            grp = r["group"]; lines += ["", f"## {grp}", "", "| Result | Check | Detail |", "|---|---|---|"]
        lines.append(f"| {'PASS' if r['pass'] else 'FAIL'} | {r['rule']} | {r['detail'].replace('|','/')[:180] if not r['pass'] or r['detail'] else ''} |")
    lines += ["", "## Scope notes", "",
              "- Figures keep colour because it carries meaning (FAQ §1 permits colour strictly inside figures); their UI chrome, borders and controls are monochrome.",
              "- The site chrome (Header, Reader Comfort bar, Footer) is the existing curios-stuff.org design; it is checked for tokens, fonts, navigation, overflow and touch targets, but its own spacing values are not re-graded against the 8px scale.",
              "- The benchmark verifies declared font stacks, not rendered glyphs, so it gives the same result with or without network access to Google Fonts."]
    open(os.path.join(OUT, "report.md"), "w").write("\n".join(lines) + "\n")
    print(f"{passed}/{total} passed")
    for r in results:
        if not r["pass"]: print("FAIL:", r["group"], "|", r["rule"], "|", r["detail"][:300])
    sys.exit(0 if passed == total else 1)

asyncio.run(main())
