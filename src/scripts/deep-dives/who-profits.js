/**
 * Who Profits from Public Science? — page script.
 * Loaded as an ES module by src/pages/deep-dives/systems/who-profits-from-public-science/index.astro.
 *
 * Sections:
 *   1. SVG drawing helpers and the nine figure renderers (Figure 1 is the interactive flow diagram)
 *   2. Figure registry, CSV builders and downloads (4K PNG / SVG / CSV / ZIP)
 *   3. Figure 1 interaction (path tracing, tooltips, dossiers, layer toggles)
 *   4. Institution cost calculator
 *   5. Data annex and references
 *   6. Reader features: progress bar, reading time, footnotes, action bar, zoom lightbox
 *
 * All numbers are entered by hand from the sources listed in REF, with citations.
 */
/* ---------- shared drawing helpers ---------- */
const NAVY='#0A0A0A',BLUE='#525252',SL='#262626',MU='#666666',GR='#e5e5e5',CR='#c8333a',CO='#e07a63',TE='#12838a',AM='#a87400',AMF='#e8a822',EM='#1a8a5a',VI='#5b4bc4',BRAND='curios-stuff.org · Who Profits from Public Science?';
const SANS="'Plus Jakarta Sans', Inter, Arial, Helvetica, sans-serif",SERIF="Newsreader, Gelasio, Georgia, serif",MONO="'JetBrains Mono', 'DejaVu Sans Mono', Menlo, monospace";
const amp=s=>String(s).replace(/&(?!amp;|lt;|gt;|quot;)/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const tx=(x,y,s,z=22,o={})=>`<text x="${x}" y="${y}" font-size="${z}"${o.b?' font-weight="700"':''} fill="${o.c||SL}"${o.a?` text-anchor="${o.a}"`:''}${o.f?` font-family="${o.f}"`:''}>${amp(s)}</text>`;
const rc=(x,y,w,h,f,o='')=>`<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${h}" fill="${f}" ${o}/>`;
const ln=(x1,y1,x2,y2,c=GR,w=1,o='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${o}/>`;
function frame(n,title,sub,body,src,w=1600,h=900){
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="${SANS}" role="img" aria-label="Figure ${n}. ${amp(title)}">`+
 rc(0,0,w,h,'#ffffff')+rc(0,0,w,8,NAVY)+tx(64,64,'Figure '+n,19,{c:BLUE,f:MONO})+tx(w-64,64,BRAND,16,{c:MU,a:'end',f:MONO})+
 tx(64,114,title,40,{b:1,c:NAVY,f:SERIF})+tx(64,154,sub,23,{c:SL})+body+ln(64,h-98,w-64,h-98)+
 src.map((s,i)=>tx(64,h-64+i*28,(i?'':'Source: ')+s,17,{c:MU})).join('')+'</svg>'}

/* ---------- Figure 1: dual-track flow ---------- */
const NW=156,COLX=[30,283,536,789,1042,1294],K={A:3.4,B:3.2},DK='#0b1117',LT='#ffffff';
const C={teal:'#3aa6a0',tealD:'#1d6b67',amber:'#e8a822',orange:'#e0803a',crim:'#d6484d',coral:'#e8826c',vio:'#8478e6',emer:'#2fae74',gray:'#6b7785'};
const STAGES=['Upstream funders','Research producers','Publishing gatekeepers','Distribution & buyback','Metrics & surveillance','Capital extraction'];
const T=s=>`<span class="tag">[${s}]</span>`,ILL='<em>Illustrative structural flow</em>';
const N=[
 {id:'f1',tr:'A',c:0,y:200,l:'Research councils',s:'NIH · NSF · NSFC',f:C.teal},{id:'f2',tr:'A',c:0,y:424,l:'Ministries',s:'block grants',f:C.teal},{id:'f3',tr:'A',c:0,y:546,l:'Philanthropies',f:C.teal},
 {id:'u1',tr:'A',c:1,y:200,l:'Universities',s:'grants & budgets',f:C.teal},
 {id:'p5',tr:'A',c:2,y:195,l:'Big Five',s:'commercial',f:C.crim},{id:'p2',tr:'A',c:2,y:302,l:'MDPI · Frontiers',f:C.coral},{id:'p3',tr:'A',c:2,y:366,l:'Societies · Diamond',f:C.emer},{id:'rx',tr:'A',c:2,y:450,l:'Research itself',s:'not to scale',f:C.tealD,lt:1},
 {id:'oc',tr:'A',c:3,y:298,l:'Operating costs',s:'staff · platforms',f:C.gray,lt:1},{id:'rs',tr:'A',c:3,y:372,l:'Reinvested',f:C.emer},
 {id:'mx',tr:'A',c:4,y:270,l:'Metrics & analytics',f:C.vio},{id:'cap',tr:'A',c:5,y:195,l:'Shareholders',f:C.crim},
 {id:'aw',tr:'B',c:0,y:680,l:'Academics',s:'publicly salaried',f:C.amber},
 {id:'ms',tr:'B',c:1,y:672,l:'Manuscripts',f:C.amber},{id:'pr',tr:'B',c:1,y:730,l:'Peer review',f:C.amber},{id:'ed',tr:'B',c:1,y:788,l:'Editorial labour',f:C.amber},
 {id:'dm',tr:'B',c:2,y:672,l:'Rights retained',f:C.emer},{id:'cr',tr:'B',c:2,y:732,l:'Copyright transfer',s:'signed away free',f:C.orange},
 {id:'fr',tr:'B',c:3,y:664,l:'Free to read',f:C.emer},{id:'pw',tr:'B',c:3,y:722,l:'Big Deal paywall',f:C.crim},{id:'rp',tr:'B',c:3,y:780,l:'Read & Publish',f:C.crim},{id:'ap',tr:'B',c:3,y:838,l:'APC gate',f:C.crim},
 {id:'ix',tr:'B',c:4,y:760,l:'Citation indexes',f:C.vio}];
const L=[
 {s:'f1',t:'u1',v:60,k:C.teal,l:'Competitive research grants'},{s:'f2',t:'u1',v:30,k:C.teal,l:'Block grants that pay academic salaries'},{s:'f3',t:'u1',v:10,k:C.teal,l:'Philanthropic grants (Wellcome, Gates)'},
 {s:'u1',t:'p5',v:18,k:C.crim,l:'Big Deal subscriptions & Read-and-Publish fees'},
 {s:'u1',t:'p5',v:6,k:C.crim,l:'Hybrid & gold APCs',e:'Big Five APC revenue $1.06B, 2015–2018 ($612.5m gold, $447.5m hybrid)',cite:'Butler et al., 2023'},
 {s:'u1',t:'p2',v:6,k:C.crim,l:'Gold APCs to high-volume OA publishers'},{s:'u1',t:'p3',v:4,k:C.teal,l:'Society subscriptions & Diamond OA support'},
 {s:'u1',t:'mx',v:4,k:C.vio,l:'Indexing, analytics & research-information licences',lanes:[428,428]},
 {s:'u1',t:'rx',v:40,k:C.tealD,l:'Salaries, labs, equipment (compressed, not to scale)'},
 {s:'p5',t:'cap',v:9,k:C.crim,l:'Adjusted operating profit',e:'Elsevier STM: £1,035m on £2,714m revenue, 38.1% margin, 2025',cite:'RELX 2025 results'},
 {s:'p5',t:'oc',v:15,k:C.gray,l:'Editorial staff, platforms, production'},{s:'p2',t:'cap',v:2,k:C.crim,l:'Surplus to private owners',lanes:[262,248]},{s:'p2',t:'oc',v:4,k:C.gray,l:'Operating costs'},
 {s:'p3',t:'rs',v:4,k:C.emer,l:'Surplus reinvested in the discipline'},{s:'mx',t:'cap',v:1.5,k:C.crim,l:'Analytics profit',e:'Clarivate adjusted EBITDA margin 40.8% (company-wide), 2025',cite:'Clarivate 2025 Form 10-K'},
 {s:'aw',t:'ms',v:12,k:C.amber,l:'Writing manuscripts on salaried time'},
 {s:'aw',t:'pr',v:10,k:C.amber,l:'Reviewing for free',e:'21.8m reviews, 130.8m hours in 2020',cite:'Aczel et al., 2021'},
 {s:'aw',t:'ed',v:4,k:C.amber,l:'Unpaid or low-paid editing and board work'},
 {s:'ms',t:'dm',v:2,k:C.emer,l:'Published under CC BY with rights kept'},{s:'ms',t:'cr',v:10,k:C.amber,l:'Copyright or exclusive licence signed over for free'},
 {s:'pr',t:'dm',v:1,k:C.emer,l:'Review for Diamond OA journals'},{s:'pr',t:'cr',v:9,k:C.amber,l:'Review value captured by the journal brand'},
 {s:'ed',t:'dm',v:1,k:C.emer,l:'Editing community-owned journals'},{s:'ed',t:'cr',v:3,k:C.amber,l:'Editing commercially owned journals'},
 {s:'dm',t:'fr',v:4,k:C.emer,l:'Open to everyone, no fees'},{s:'cr',t:'pw',v:10,k:C.crim,l:'Locked behind subscription bundles'},
 {s:'cr',t:'rp',v:6,k:C.crim,l:'Bundled into transformative agreements'},{s:'cr',t:'ap',v:6,k:C.crim,l:'Opened only after an APC is paid',e:'Average APC: $3,025 gold, $4,072 hybrid (2024)',cite:'GAO, 2026'},
 {s:'fr',t:'ix',v:1,k:C.vio,l:'Citations feed open indexes'},{s:'pw',t:'ix',v:3,k:C.vio,l:'Citations become proprietary metrics'},{s:'rp',t:'ix',v:2,k:C.vio,l:'Citations become proprietary metrics'},{s:'ap',t:'ix',v:2,k:C.vio,l:'Citations become proprietary metrics'}];
const by={};N.forEach(n=>{by[n.id]=n;n.ins=[];n.outs=[];n.x=COLX[n.c]});
L.forEach((l,i)=>{l.i=i;l.w=l.v*K[by[l.s].tr];by[l.s].outs.push(l);by[l.t].ins.push(l)});
const sum=a=>a.reduce((s,l)=>s+l.w,0),ctr=n=>n.y+n.h/2,r=v=>Math.round(v*10)/10;
N.forEach(n=>{n.si=sum(n.ins);n.so=sum(n.outs);n.h=Math.max(n.si,n.so,40)});
N.forEach(n=>{n.outs.sort((a,b)=>(a.lanes?a.lanes[0]:ctr(by[a.t]))-(b.lanes?b.lanes[0]:ctr(by[b.t])));let y=n.y+(n.h-n.so)/2;n.outs.forEach(l=>{l.sy=y+l.w/2;y+=l.w})});
const appr=l=>{const sp=by[l.t].c-by[l.s].c;if(l.lanes)return l.lanes[l.lanes.length-1];return sp===1?l.sy:l.sy+(ctr(by[l.t])-l.sy)*(sp-1)/sp};
N.forEach(n=>{n.ins.sort((a,b)=>appr(a)-appr(b));let y=n.y+(n.h-n.si)/2;n.ins.forEach(l=>{l.ty=y+l.w/2;y+=l.w})});
function pathOf(l){const s=by[l.s],t=by[l.t],sp=t.c-s.c,p=[[s.x+NW,l.sy]];
 for(let k=1;k<sp;k++){const yk=l.lanes?l.lanes[k-1]:l.sy+(l.ty-l.sy)*k/sp,cx=COLX[s.c+k];p.push([cx,yk],[cx+NW,yk])}
 p.push([t.x,l.ty]);let d=`M${r(p[0][0])},${r(p[0][1])}`;
 for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[c,e]=p[i];d+=b===e?`L${r(c)},${r(e)}`:`C${r((a+c)/2)},${r(b)} ${r((a+c)/2)},${r(e)} ${r(c)},${r(e)}`}return d}
function fig1(){
 let o=`<defs><marker id="av" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${VI}"/></marker><marker id="ac" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${CR}"/></marker></defs><g transform="translate(60,196)">`;
 COLX.forEach((x,i)=>{o+=rc(x-12,40,NW+24,H1-56,'#0A0A0A','fill-opacity="0.035" rx="10"')+tx(x+NW/2,27,STAGES[i],15,{b:1,c:NAVY,a:'middle'})});
 o+=ln(30,636,1450,636,'#e5e5e5')+tx(30,624,'Track A · visible money flow',14,{b:1,c:'#0f6f75'})+tx(30,656,'Track B · invisible labour & IP flow',14,{b:1,c:'#8a5e00'});
 ['A','B'].forEach(tr=>{o+=`<g id="g${tr}">`;
  L.filter(l=>by[l.s].tr===tr).forEach(l=>{o+=`<path data-l="${l.i}" d="${pathOf(l)}" fill="none" stroke="${l.k}" stroke-width="${r(l.w)}" stroke-opacity="0.5"/>`});
  N.filter(n=>n.tr===tr).forEach(n=>{const cy=ctr(n),tc=n.lt?LT:DK,two=n.s&&n.h>=64;
   o+=`<g data-n="${n.id}" style="cursor:pointer">`+rc(n.x,r(n.y),NW,r(n.h),n.f,'rx="5"')+tx(n.x+NW/2,r(two?cy-4:cy+5),n.l,14.5,{b:1,c:tc,a:'middle'})+(two?tx(n.x+NW/2,r(cy+15),n.s,12,{c:tc,a:'middle'}):'')+'</g>'});
  o+='</g>'});
 o+=tx(COLX[3]+NW/2,214.5,'Elsevier margin 38.1%',12.5,{b:1,c:DK,a:'middle'});
 o+=`<g id="arc" pointer-events="none"><path d="M1120,268 C1120,50 108,50 108,192" fill="none" stroke="${VI}" stroke-width="3.5" stroke-dasharray="10 6" marker-end="url(#av)"/><path d="M1120,268 C1120,70 361,70 361,192" fill="none" stroke="${VI}" stroke-width="3.5" stroke-dasharray="10 6" marker-end="url(#av)"/>`+rc(405,46,660,30,'#ffffff',`rx="15" stroke="${VI}"`)+tx(735,67,'Lock-in loop: hiring, tenure & grant panels reward JIF- and Scopus-indexed venues',14.5,{b:1,c:'#40329e',a:'middle'})+'</g>';
 o+=`<g id="loop" pointer-events="none"><path d="M867,880 C867,915 850,915 820,915 L140,915 C114,915 108,905 108,770" fill="none" stroke="${CR}" stroke-width="3.5" stroke-dasharray="10 6" marker-end="url(#ac)"/>`+rc(200,902,560,26,'#ffffff',`rx="13" stroke="${CR}"`)+tx(480,920,'Sold back: universities pay again to read and publish their own work',13.5,{b:1,c:'#a52828',a:'middle'})+'</g></g>';
 return frame(1,'Public money and unpaid labour flow in; profit flows out','Six institutional stages, two tracks; ribbon widths are illustrative structural weights, not dollar amounts',o,['Synthesis of the filings and studies cited in this brief; cited figures appear in tooltips and dossiers.','Track A (money) and Track B (labour and intellectual property) use separate scales and are never summed.'],1600,H1+200+110)}
const H1=960;

/* ---------- Figure 2: market ---------- */
function fig2(){let o=tx(64,232,'Revenue by segment, 2020 (US$ billions)',24,{b:1,c:NAVY});
 const sx=900/26.5,seg=[['Journals',9.51,'36%',CR],['Books',3.21,'12%','#8c8c8c'],['Other STM information',13.78,'52%','#d4d4d4']];let x=64;
 seg.forEach(([n,v,p,c])=>{const w=v*sx;o+=rc(x,262,w-2,120,c)+tx(x,420,n,22,{b:1,c:NAVY})+tx(x,450,'$'+v.toFixed(1)+'B',22)+tx(x,478,p,20,{c:MU});x+=w});
 o+=tx(64,560,'Total STM market (US$ billions)',22,{b:1,c:NAVY});
 [['2018',27],['2019',28],['2020',26.5]].forEach(([y,v],i)=>{const yy=584+i*52;o+=tx(64,yy+26,y,22)+rc(140,yy,v*22,34,i===2?NAVY:'#bdbdbd')+tx(150+v*22,yy+26,'$'+v+'B',22,{b:1,c:NAVY})});
 o+=tx(1060,232,'Paid open access, 2020',24,{b:1,c:NAVY})+tx(1060,318,'~$850m',64,{b:1,c:CR,f:SERIF})+tx(1060,352,'market value',22);
 [['Share of articles','>30%',30],['Share of journal market value','~7%',7]].forEach(([n,v,p],i)=>{const yy=420+i*104;o+=tx(1060,yy,n,22)+tx(1536,yy,v,24,{b:1,c:NAVY,a:'end'})+rc(1060,yy+14,476,30,'#efefef')+rc(1060,yy+14,476*p/100,30,CR)});
 o+=tx(1060,670,'A third of articles, a fraction of revenue',22,{b:1,c:SL});
 return frame(2,'Journals are a $9.5B slice of a $26.5B STM market','Global scientific, technical and medical information and publishing revenue',o,['STM Association (2021), STM Global Brief 2021: Economics & Market Size, using Outsell (market) and Delta Think (open access) data.','Segments rounded; "Other STM information" is the remainder of the total.'])}

/* ---------- Figure 3: concentration ---------- */
function fig3(){const X=y=>130+(y-1973)/40*630,Y=v=>760-v/60*520;let o='';
 [0,20,40,60].forEach(v=>{o+=ln(130,Y(v),760,Y(v))+tx(116,Y(v)+7,v+'%',20,{c:MU,a:'end'})});
 [1973,1983,1993,2003,2013].forEach(y=>{o+=tx(X(y),792,y,20,{c:MU,a:'middle'})});
 const nms=[[1973,20,'~20%'],[1996,30,'30%'],[2006,50,'50%'],[2013,53]],ssh=[[1973,10,'<10%'],[1995,15,'15%'],[2013,51]];
 const pl=(a,c)=>`<polyline points="${a.map(p=>X(p[0])+','+Y(p[1])).join(' ')}" fill="none" stroke="${c}" stroke-width="4" stroke-dasharray="2 0"/>`+a.map(p=>`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="8" fill="${c}" stroke="#fff" stroke-width="2"/>`).join('');
 o+=pl(nms,BLUE)+pl(ssh,CR);nms.forEach(p=>{if(p[2])o+=tx(X(p[0]),Y(p[1])-18,p[2],20,{b:1,c:BLUE,a:'middle'})});ssh.forEach(p=>{if(p[2])o+=tx(X(p[0]),Y(p[1])+34,p[2],20,{b:1,c:CR,a:'middle'})});
 o+=tx(784,290,'Natural & medical',21,{b:1,c:BLUE})+tx(784,316,'sciences: 53%',21,{b:1,c:BLUE})+tx(784,364,'Social sciences &',21,{b:1,c:CR})+tx(784,390,'humanities: >51%',21,{b:1,c:CR});
 o+=tx(1080,232,'Social sciences & humanities,',22,{b:1,c:NAVY})+tx(1080,260,'share by publisher, 2013 (%)',22,{b:1,c:NAVY});
 [['Elsevier',16.4],['Taylor & Francis',12.4],['Wiley',12.1],['Springer',7.1],['SAGE',6.4]].forEach(([n,v],i)=>{const y=300+i*70;o+=tx(1080,y+24,n,21)+rc(1080,y+34,v*17,26,CR)+tx(1090+v*17,y+55,v.toFixed(1),21,{b:1,c:NAVY})});
 o+=tx(1080,680,'Five together: 54.4%',22,{b:1,c:NAVY});
 return frame(3,'Five publishers went from a fifth to over half of all papers','Share of Web of Science papers published by the five largest publishers, %',o,['Larivière, Haustein & Mongeon (2015), The Oligopoly of Academic Publishers in the Digital Era, PLOS ONE; 45 million documents, 1973–2013.','Points are values stated in the paper (1973 values approximate); lines join them.'])}

/* ---------- Figure 4: margins ---------- */
const MARG=[['Clarivate','company-wide · adjusted EBITDA',40.8,1,'$2.46B','$1.00B','2025'],['Elsevier (RELX STM)','segment · adjusted operating',38.1,0,'$3.58B','$1.36B','2025'],['Taylor & Francis','division · adjusted operating',36.6,0,'$0.88B','$0.32B','2025'],['Wiley Research','segment · adjusted EBITDA',33.2,1,'$1.13B','$0.38B','FY2026'],['Springer Nature','group · adjusted operating*',28.2,0,'$2.17B','$0.61B','2025']];
function fig4(){let o=`<defs><pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#f4cdd0"/><rect width="6" height="12" fill="${CR}"/></pattern></defs>`;const X=v=>520+v*13.8;
 [0,10,20,30,40].forEach(v=>{o+=ln(X(v),200,X(v),700)+tx(X(v),730,v+'%',20,{c:MU,a:'middle'})});
 o+=tx(1200,206,'Revenue · adjusted profit (US$)',19,{b:1,c:MU});
 MARG.forEach(([n,s,v,e,rv,pf,yr],i)=>{const y=226+i*96;o+=tx(64,y+26,n,24,{b:1,c:NAVY})+tx(64,y+52,s+' · '+yr,18,{c:MU})+rc(520,y+4,v*13.8,50,e?'url(#hatch)':CR)+tx(X(v)+12,y+40,v.toFixed(1)+'%',26,{b:1,c:NAVY})+tx(1200,y+38,rv+' · '+pf,23)});
 o+=rc(64,756,26,18,CR)+tx(100,772,'Adjusted operating margin',19)+rc(380,756,26,18,'url(#hatch)')+tx(416,772,'Adjusted EBITDA margin',19)+tx(1200,772,'Five firms: $3.7B on $10.2B',21,{b:1,c:NAVY});
 return frame(4,'Leading firms keep up to 41% of revenue as profit','Adjusted margin, latest reporting year, % of revenue; revenue and profit in US$ billions',o,['RELX 2025; Informa 2025; Wiley FY2026 (to 30 April 2026); Clarivate 2025 Form 10-K; Springer Nature Annual Report 2025. £ and € converted at IRS 2025 averages.','*Calculated from reported adjusted operating profit and revenue. EBITDA and operating margins are not directly comparable.'])}

/* ---------- Figure 5: APCs ---------- */
function fig5(){let o=tx(64,232,'Big Five APC revenue, 2015–2018: $1.06B',24,{b:1,c:NAVY});
 [['Springer Nature',589.7],['Elsevier',221.4],['Wiley, T&F, SAGE',248.9]].forEach(([n,v],i)=>{const y=262+i*76;o+=tx(64,y+32,n,22)+rc(300,y,v*0.8,46,i===2?'#e3a0a3':CR)+tx(312+v*0.8,y+32,'$'+v+'m',22,{b:1,c:NAVY})});
 o+=tx(64,526,'By model',22,{b:1,c:NAVY})+rc(64,544,612.5/1060*780,54,CR)+rc(64+612.5/1060*780,544,447.5/1060*780,54,CO)+tx(80,580,'Gold OA $612.5m',22,{b:1,c:'#fff'})+tx(80+612.5/1060*780,580,'Hybrid $447.5m',22,{b:1,c:'#fff'});
 o+=tx(64,664,'APC list prices, 2019–2023: gold +29.6%, hybrid +18.8%',22,{b:1,c:SL})+tx(64,694,'After inflation: gold +10.2%, hybrid +1.0%',20,{c:MU});
 o+=tx(1000,232,'Six large publishers, global APC spend',24,{b:1,c:NAVY});const B=700,s=380/2500;
 [['2019',910.3,'$910m',1060],['2023',2500,'$2.5B',1300]].forEach(([y,v,l,x])=>{o+=rc(x,B-v*s,150,v*s,y==='2023'?CR:'#e3a0a3')+tx(x+75,B-v*s-14,l,30,{b:1,c:NAVY,a:'middle'})+tx(x+75,B+32,y,22,{c:MU,a:'middle'})});
 o+=ln(1000,B,1536,B,'#a3a3a3')+tx(1268,470,'×2.7',40,{b:1,c:CR,a:'end',f:SERIF});
 return frame(5,'Open access moved the paywall from readers to authors','Article processing charge (APC) revenue and spending, US$',o,['Butler, Matthias, Simard, Mongeon & Haustein (2023), Quantitative Science Studies; GAO-26-107738 (2026), citing a preprint (six publishers) and OSTP prices.','Wiley, T&F and SAGE combined = $1.06B total less Springer Nature ($589.7m) and Elsevier ($221.4m).'])}

/* ---------- Figure 6: GAO ---------- */
function fig6(){let o='';const X=v=>380+v*0.62;
 [0,250,500,750,1000].forEach(v=>{o+=ln(X(v),200,X(v),520)+tx(X(v),548,'$'+v+'m',19,{c:MU,a:'middle'})});
 [['Actual spend, 2024','',0,295],['If all 2024 output','were pay-to-publish',607,715],['Projected per year','2026–2030',582,937]].forEach(([a,b,lo,hi],i)=>{const y=222+i*100;o+=tx(64,y+26,a,22,{b:1,c:NAVY})+(b?tx(64,y+52,b,19,{c:MU}):'');
  if(!lo){o+=rc(380,y,hi*0.62,50,CR)+tx(X(hi)+12,y+34,'$295m',24,{b:1,c:NAVY})}else{o+=rc(380,y+21,lo*0.62,8,'#f0d2d4')+rc(X(lo),y,(hi-lo)*0.62,50,CR,'fill-opacity="0.85"')+tx(X(hi)+12,y+34,`$${lo}–${hi}m`,24,{b:1,c:NAVY})}});
 o+=tx(64,620,'How agency-funded articles were published, 2024',22,{b:1,c:NAVY});
 const mix=[['Gold OA',30,CR],['Hybrid',16,CO],['Subscription',38.8,'#8c8c8c'],['Green OA',12.8,EM],['Bronze',2.5,'#c9a46a']];let x=64;
 mix.forEach(([n,v,c],i)=>{const w=v*9.36;o+=rc(x,636,w-2,56,c);if(i<4)o+=tx(x,724,n,20,{b:1,c:NAVY})+tx(x,750,v+'%',20,{c:MU});x+=w});o+=tx(1010,672,'Bronze 2.5%',20,{c:MU});
 o+=tx(1170,232,'Average APC, top 100 journals',22,{b:1,c:NAVY})+tx(1170,316,'$3,025',62,{b:1,c:CR,f:SERIF})+tx(1170,348,'gold open access',22)+tx(1170,436,'$4,072',62,{b:1,c:CO,f:SERIF})+tx(1170,468,'hybrid open access',22);
 return frame(6,'US federal publishing bills could triple under public access','Publication charges paid by selected US federal agencies, US$ millions (2024 dollars)',o,['US Government Accountability Office (2026), GAO-26-107738: Federal Research: Agencies Should Better Manage Anticipated Publishing Cost Increases.','Selected agencies; projections in 2024 dollars; average APCs are OSTP 2024 estimates. 46% of 2024 output was pay-to-publish.'])}

/* ---------- Figure 7: peer review ---------- */
function fig7(){let o='';
 [['21.8 million','peer reviews written'],['130.8 million','hours of reviewing'],['14,932 years','of non-stop work']].forEach(([a,b],i)=>{const y=270+i*150;o+=tx(64,y,a,60,{b:1,c:AM,f:SERIF})+tx(64,y+36,b,23)});
 o+=tx(660,232,'Salary value of reviewing time, 2020 (US$)',24,{b:1,c:NAVY});const s=0.36;
 [['United States',1511],['China',627],['United Kingdom',391]].forEach(([n,v],i)=>{const y=270+i*92;o+=tx(660,y+36,n,22)+rc(860,y,v*s,56,AMF)+tx(872+v*s,y+38,v>=1000?'$1.51B':'$'+v+'m',24,{b:1,c:NAVY})});
 o+=tx(660,600,'Three countries alone: $2.53B',32,{b:1,c:NAVY,f:SERIF})+tx(660,640,'No global value estimated; the authors call these figures underestimates',20,{c:MU});
 return frame(7,'Researchers donated 130.8 million hours of peer review in 2020','Estimated unpaid reviewing time and its salary value',o,['Aczel, Szaszi & Holcombe (2021), A billion-dollar donation, Research Integrity and Peer Review. Assumes 6 hours per review;','hourly wage = average of postdoc and full-professor salaries; country shares follow article output. Years = hours ÷ 8,760.'])}

/* ---------- Figure 8: strain ---------- */
function fig8(){let o=tx(64,232,'Articles in indexed journals (millions)',24,{b:1,c:NAVY});const B=700,s=400/3;
 [['2016',1.92,140],['2022',2.82,400]].forEach(([y,v,x])=>{o+=rc(x,B-v*s,170,v*s,y==='2022'?NAVY:'#bdbdbd')+tx(x+85,B-v*s-14,v.toFixed(2)+'m',30,{b:1,c:NAVY,a:'middle'})+tx(x+85,B+32,y,22,{c:MU,a:'middle'})});
 o+=ln(64,B,680,B,'#a3a3a3')+tx(390,340,'+47%',40,{b:1,c:CR,a:'end',f:SERIF});
 o+=tx(800,232,'Mean days from submission to acceptance, 2022',24,{b:1,c:NAVY});
 [['Other publishers',130,'130+'],['Hindawi',83,'83'],['Frontiers',72,'72'],['MDPI',37,'~37']].forEach(([n,v,l],i)=>{const y=270+i*84;o+=tx(800,y+36,n,22)+rc(1010,y,v*3.3,54,i?CO:'#bdbdbd')+tx(1022+v*3.3,y+38,l,24,{b:1,c:NAVY})});
 o+=tx(800,660,'88% of MDPI articles appeared in special issues (2022)',22,{b:1,c:SL});
 return frame(8,'Indexed articles rose 47% in six years; turnaround diverged','Articles in Scopus and Web of Science indexed journals, and acceptance speed by publisher',o,['Hanson, Barreiro, Crosetto & Brockington (2024), The strain on scientific publishing, Quantitative Science Studies 5(4); arXiv v2.','"Other publishers" = mean above 130 days for the rest of the dataset.'])}

/* ---------- Figure 9: ownership matrix ---------- */
const G=[['RELX → Elsevier','Public · LSE / NYSE',[['Editorial Manager'],['ScienceDirect','The Lancet','Cell','2,900+ journals'],['SSRN','bepress'],['Mendeley'],['Pure','SciVal'],['Scopus']]],
 ['Springer Nature','Holtzbrinck majority · IPO 2024',[['Overleaf'],['Nature Portfolio','SpringerLink','BMC','Palgrave Macmillan'],['Figshare'],['Dimensions'],['Symplectic Elements'],['Altmetric']]],
 ['Wiley','Public · NYSE',[['Authorea'],['Wiley Online Library','1,600+ journals','Atypon Literatum','Emerald (2026)'],[],[],[],[]]],
 ['Informa → T&F','Public · LSE',[[],['Routledge','CRC Press','2,700+ journals'],['F1000Research','Funder platforms'],[],[],[]]],
 ['SAGE','Private · trust-controlled',[[],['1,100+ journals'],[],['~Lean Library','~Talis'],[],[]]],
 ['Clarivate','Public · NYSE',[['ScholarOne'],[],[],['ProQuest','Ex Libris'],[],['Web of Science','Impact Factor']]],
 ['MDPI & Frontiers','Private · Switzerland',[[],['Mega-journals','Special issues','APC-funded'],[],[],[],[]]]];
const HD=['Write & submit','Publish & host','Preprints & repos','Discovery & library','Research info','Metrics & prestige'];
const H9=(()=>{let y=0;G.forEach(g=>{y+=Math.max(...g[2].map(c=>c.length),1)*34+22});return 252+y+150})();
function fig9(){let o='';const cx=i=>370+i*194;HD.forEach((h,i)=>{o+=tx(cx(i),222,h,19,{b:1,c:i===1?CR:VI})});o+=ln(64,236,1536,236,NAVY,2);let y=246;
 G.forEach(([n,ow,cells])=>{const rows=Math.max(...cells.map(c=>c.length),1),hh=rows*34+22,k=cells.filter(c=>c.some(x=>x[0]!=='~')).length;
  o+=tx(64,y+30,n,22,{b:1,c:NAVY})+tx(64,y+56,ow,16,{c:MU});for(let d=0;d<6;d++)o+=`<circle cx="${70+d*20}" cy="${y+76}" r="6" fill="${d<k?VI:'#fff'}" stroke="${VI}" stroke-width="1.5"/>`;
  cells.forEach((c,i)=>c.forEach((ch,j)=>{const gone=ch[0]==='~',lab=gone?ch.slice(1):ch,yy=y+12+j*34,w=Math.min(184,lab.length*8.6+20);
   o+=rc(cx(i),yy,w,28,i===1?'#fbe4e5':'#ebe8fb','rx="5"'+(gone?' fill-opacity="0.5"':''))+tx(cx(i)+10,yy+20,lab,16,{c:i===1?'#8f2329':'#3b2f99'})+(gone?ln(cx(i)+6,yy+14,cx(i)+w-6,yy+14,'#6b7785',1.5):'')}));
  y+=hh;o+=ln(64,y,1536,y)});
 o+=tx(64,y+30,'Dots: lifecycle stages where the group owns a tool today. Struck through: sold in 2025. Springer Nature tools via sister company Digital Science.',17,{c:MU});
 return frame(9,"Two groups own tools at every stage of a paper's life",'Selected products by lifecycle stage and parent group, December 2026',o,['Company websites and filings; Sage press release (Oct 2025); Lean Library (Dec 2025); Wiley FY2026 results (Emerald acquisition).','Holtzbrinck has held a minority stake in Frontiers. Atypon hosts many publishers’ journal sites.'],1600,H9)}

/* ---------- figure registry & CSV ---------- */
const FIG={1:{f:fig1,name:'Figure-1-flows',csv:()=>[['source','target','track','weight','label','evidence']].concat(L.map(l=>[by[l.s].l,by[l.t].l,by[l.s].tr,l.v,l.l,l.e?l.e+' ['+l.cite+']':'Illustrative structural flow']))},
 2:{f:fig2,name:'Figure-2-market',csv:()=>[['item','value','year','source'],['STM market US$B',27,2018,'STM 2021'],['STM market US$B',28,2019,'STM 2021'],['STM market US$B',26.5,2020,'STM 2021'],['Journals US$B',9.51,2020,'STM 2021'],['Books US$B',3.21,2020,'STM 2021'],['Paid OA US$m',850,2020,'STM 2021 / Delta Think'],['Paid OA share of articles %','>30',2020,'STM 2021'],['Paid OA share of journal value %','~7',2020,'STM 2021']]},
 3:{f:fig3,name:'Figure-3-concentration',csv:()=>[['field','year','big_five_share_pct','note'],['NMS',1973,20,'little more than 20%'],['NMS',1996,30,''],['NMS',2006,50,''],['NMS',2013,53,''],['SSH',1973,10,'less than 10%'],['SSH',1995,15,'mid-1990s'],['SSH',2013,51,'more than 51%'],['SSH Elsevier',2013,16.4,''],['SSH Taylor & Francis',2013,12.4,''],['SSH Wiley',2013,12.1,''],['SSH Springer',2013,7.1,''],['SSH SAGE',2013,6.4,'']]},
 4:{f:fig4,name:'Figure-4-margins',csv:()=>[['company','scope_metric','margin_pct','revenue_usd','adjusted_profit_usd','period']].concat(MARG.map(m=>[m[0],m[1],m[2],m[4],m[5],m[6]]))},
 5:{f:fig5,name:'Figure-5-apcs',csv:()=>[['item','US$m','period','source'],['Springer Nature APCs',589.7,'2015-2018','Butler 2023'],['Elsevier APCs',221.4,'2015-2018','Butler 2023'],['Wiley+T&F+SAGE APCs (derived)',248.9,'2015-2018','Butler 2023'],['Gold APCs',612.5,'2015-2018','Butler 2023'],['Hybrid APCs',447.5,'2015-2018','Butler 2023'],['Six publishers APC spend',910.3,2019,'GAO 2026 (preprint)'],['Six publishers APC spend',2500,2023,'GAO 2026 (preprint)']]},
 6:{f:fig6,name:'Figure-6-us-federal',csv:()=>[['item','low_US$m','high_US$m','note'],['Actual 2024',295,295,''],['If all pay-to-publish (2024)',607,715,''],['Projected per year 2026-2030',582,937,'2024 dollars'],['Gold OA share %',30,30,'2024'],['Hybrid share %',16,16,''],['Subscription share %',38.8,38.8,''],['Green OA share %',12.8,12.8,''],['Bronze share %',2.5,2.5,''],['Average gold APC US$',3025,3025,'OSTP 2024'],['Average hybrid APC US$',4072,4072,'OSTP 2024']]},
 7:{f:fig7,name:'Figure-7-peer-review',csv:()=>[['item','value','year'],['Peer reviews',21800126,2020],['Hours',130800757,2020],['Years equivalent',14932,2020],['US value US$',1510810944,2020],['China value US$',626945064,2020],['UK value US$',391036638,2020]]},
 8:{f:fig8,name:'Figure-8-strain',csv:()=>[['item','value','year'],['Indexed articles (millions)',1.92,2016],['Indexed articles (millions)',2.82,2022],['MDPI mean days to acceptance',37,2022],['Frontiers mean days',72,2022],['Hindawi mean days',83,2022],['Other publishers mean days','>130',2022],['MDPI special-issue share %',88,2022]]},
 9:{f:fig9,name:'Figure-9-ownership',csv:()=>[['group','ownership'].concat(HD)].concat(G.map(g=>[g[0],g[1]].concat(g[2].map(c=>c.map(x=>x[0]==='~'?x.slice(1)+' (sold 2025)':x).join('; ')))))}};
const csvText=rows=>rows.map(r=>r.map(v=>{const s=String(v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(',')).join('\n');
Object.keys(FIG).forEach(k=>{const host=document.querySelector(`[data-svg="${k}"]`);host.innerHTML=FIG[k].f();const bar=host.parentElement.querySelector('.fa');
 bar.insertAdjacentHTML('beforeend',`<button data-png="${k}">Download 4K PNG</button><button data-svgdl="${k}">SVG</button><button data-csv="${k}">Data (CSV)</button>`)});

/* ---------- downloads ---------- */
let DL=null;(async()=>{try{const c=window.claude;if(c&&c.use)DL=await c.use('downloads')}catch(e){DL=null}})();
const toast=(m)=>{const t=document.getElementById('toast');t.textContent=m;t.style.display='block';clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.display='none',3200)};
const mod=document.getElementById('mod');const openM=(t,h)=>{document.getElementById('mt').textContent=t;document.getElementById('mb').innerHTML=h;mod.classList.add('on')};
document.getElementById('mclose').onclick=()=>mod.classList.remove('on');mod.addEventListener('click',e=>{if(e.target===mod)mod.classList.remove('on')});
function fallback(name,data){if(data instanceof Blob&&/\.png$/.test(name)){openM(name,`<p>Right-click or long-press the image and choose Save image.</p><img alt="${name}" src="${URL.createObjectURL(data)}">`)}
 else if(typeof data==='string'){openM(name,'<p>Copy the text below.</p><textarea readonly id="fbt"></textarea>');document.getElementById('fbt').value=data}
 else toast('Downloads are not available in this view.')}
function direct(name,data){const blob=data instanceof Blob?data:new Blob([data],{type:/\.csv$/.test(name)?'text/csv':/\.svg$/.test(name)?'image/svg+xml':'text/plain'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);toast('Downloading '+name)}
const inFrame=(()=>{try{return window.self!==window.top}catch(e){return true}})();
async function save(name,data){if(!DL){if(!inFrame){direct(name,data);return}fallback(name,data);return}
 try{await DL.save({filename:name,data});toast('Saved '+name)}catch(e){const c=e&&e.code;if(c==='declined')toast('Download cancelled');else if(c==='rate_limited')toast('A download prompt is already open');else fallback(name,data)}}
function svgStr(k){const el=document.querySelector(`[data-svg="${k}"] svg`);if(k==1)hl(null);return new XMLSerializer().serializeToString(el)}
function png(k){return new Promise((res,rej)=>{const s=svgStr(k),vb=document.querySelector(`[data-svg="${k}"] svg`).viewBox.baseVal,W=3840,Hh=Math.round(3840*vb.height/vb.width),img=new Image();
 img.onload=()=>{const cv=document.createElement('canvas');cv.width=W;cv.height=Hh;const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,Hh);x.drawImage(img,0,0,W,Hh);cv.toBlob(b=>b?res(b):rej(new Error('render failed')),'image/png')};
 img.onerror=()=>rej(new Error('render failed'));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)})}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-png],[data-svgdl],[data-csv]');if(!b)return;
 if(b.dataset.png){const k=b.dataset.png,t=b.textContent;b.textContent='Rendering…';try{save(FIG[k].name+'-4K.png',await png(k))}catch(err){toast('This browser blocked the render; try SVG')}b.textContent=t}
 else if(b.dataset.svgdl){const k=b.dataset.svgdl;save(FIG[k].name+'.svg',svgStr(k))}
 else{const k=b.dataset.csv;save(FIG[k].name+'.csv',csvText(FIG[k].csv()))}});
document.getElementById('zipall').onclick=async function(){if(typeof JSZip==='undefined'){toast('ZIP library did not load; download figures one by one');return}
 const z=new JSZip(),t=this.textContent;try{for(const k of Object.keys(FIG)){this.textContent=`Rendering figure ${k} of 9…`;z.file(FIG[k].name+'-4K.png',await png(k));z.file('svg/'+FIG[k].name+'.svg',svgStr(k));z.file('data/'+FIG[k].name+'.csv',csvText(FIG[k].csv()))}
  z.file('data/annex.csv',csvText(ANX));this.textContent='Packing ZIP…';save('Who-Profits-from-Public-Science-figures.zip',await z.generateAsync({type:'blob'}))}catch(err){toast('Could not build the ZIP in this browser')}this.textContent=t};

/* ---------- Figure 1 interaction ---------- */
const svg1=document.querySelector('[data-svg="1"] svg'),tip=document.getElementById('tip'),drw=document.getElementById('drw');
function trace(id){const nodes=new Set([id]),links=new Set();const walk=(nid,d)=>{(d?by[nid].outs:by[nid].ins).forEach(l=>{if(!links.has(l.i)){links.add(l.i);const nx=d?l.t:l.s;nodes.add(nx);walk(nx,d)}})};walk(id,1);walk(id,0);return{nodes,links}}
function hl(set){svg1.querySelectorAll('[data-l]').forEach(p=>p.setAttribute('stroke-opacity',!set?'0.5':set.links.has(+p.dataset.l)?'0.9':'0.07'));svg1.querySelectorAll('[data-n]').forEach(g=>g.setAttribute('opacity',!set||set.nodes.has(g.dataset.n)?'1':'0.25'))}
function showTip(e,h){tip.innerHTML=h;tip.style.display='block';tip.style.left=Math.min(e.clientX+16,innerWidth-356)+'px';tip.style.top=Math.min(e.clientY+16,innerHeight-tip.offsetHeight-8)+'px'}
const linkTip=l=>`<b>${l.l}</b>${by[l.s].l} → ${by[l.t].l}<br>${l.e?l.e+' '+T(l.cite):ILL}`;
svg1.addEventListener('mousemove',e=>{const n=e.target.closest('[data-n]'),p=e.target.closest('[data-l]');
 if(n){hl(trace(n.dataset.n));showTip(e,`<b>${by[n.dataset.n].l}</b>${STAGES[by[n.dataset.n].c]} · click for dossier`)}else if(p){const l=L[+p.dataset.l];hl({nodes:new Set([l.s,l.t]),links:new Set([l.i])});showTip(e,linkTip(l))}else{hl(null);tip.style.display='none'}});
svg1.addEventListener('mouseleave',()=>{hl(null);tip.style.display='none'});
svg1.addEventListener('click',e=>{const n=e.target.closest('[data-n]'),p=e.target.closest('[data-l]');if(n)openD(n.dataset.n);else if(p)showTip(e,linkTip(L[+p.dataset.l]))});
const D={
 f1:['Research councils','<p>NIH, NSF, Horizon Europe and NSFC fund the research itself, and increasingly pay APCs through grants. Their review panels close the loop when journal brand stands in for quality.</p><p>In the US, selected agencies paid about $295m in publication charges in 2024 '+T('GAO, 2026')+'.</p>'],
 f2:['Ministries of education','<p>Block grants fund university budgets, including libraries and the salaries of academics who review and edit for journals without pay.</p>'],
 f3:['Philanthropies','<p>Wellcome and the Gates Foundation fund research and APCs, and have run open-research platforms operated by F1000, now part of Taylor &amp; Francis '+T('Informa annual reports')+'.</p>'],
 u1:['Universities & institutes','<p>Producer and customer at once: they employ the authors, reviewers and editors, then pay subscriptions, transformative-agreement fees and APCs to get the work back.</p><p>Researchers wrote about 21.8 million peer reviews in 2020 (130.8 million hours) '+T('Aczel et al., 2021')+'.</p><p>'+ILL+' for the research versus library split.</p>'],
 p5:['The Big Five','<p>Elsevier (RELX), Springer Nature, Wiley, Taylor &amp; Francis (Informa) and SAGE.</p><ul><li>Over 50% of papers by 2013, from about 20% in 1973 '+T('Larivière et al., 2015')+'.</li><li>$1.06B in APCs in 2015–2018; Springer Nature $589.7m, Elsevier $221.4m '+T('Butler et al., 2023')+'.</li><li>Elsevier STM 2025: £2,714m revenue, £1,035m adjusted operating profit, 38.1% '+T('RELX')+'. Taylor &amp; Francis: 36.6% '+T('Informa')+'. Springer Nature: about 28.2% '+T('Annual Report 2025, calculated')+'. Wiley Research: 33.2% adjusted EBITDA '+T('Wiley FY2026')+'.</li></ul>'],
 p2:['MDPI & Frontiers','<p>Privately held Swiss publishers built on APCs, high volume and fast turnaround. MDPI\'s mean submission-to-acceptance time was about 37 days in 2022 versus over 130 days for most others, and 88% of its articles appeared in special issues '+T('Hanson et al., 2024')+'. Holtzbrinck has held a minority stake in Frontiers.</p>'],
 p3:['Learned societies & Diamond OA','<p>The non-extractive contrast: society journals reinvest surplus, and Diamond OA charges neither readers nor authors. Many societies outsource publishing to the Big Five. '+ILL+'.</p>'],
 rx:['Research itself','<p>Most public research money pays for labs, people and equipment. This ribbon is compressed and not to scale.</p>'],
 oc:['Publisher operating costs','<p>Editorial staff, production, platforms and sales. '+ILL+'; the split with profit follows reported margins.</p>'],
 rs:['Reinvested surplus','<p>Society surplus returns to the discipline through conferences, prizes and grants. '+ILL+'.</p>'],
 mx:['Metrics & surveillance layer','<p>Clarivate (Web of Science, Impact Factor), Elsevier (Scopus, SciVal, Pure) and Digital Science (Dimensions, Altmetric) sell evaluation data back to universities and funders.</p><p>Clarivate: $2,455m revenue in 2025, $1,266m of it from Academia &amp; Government, with a 40.8% adjusted EBITDA margin company-wide '+T('Clarivate 2025 Form 10-K')+'.</p>'],
 cap:['Capital extraction','<p>Shareholders of RELX, Informa, Wiley, Clarivate and Springer Nature (listed in Frankfurt since 2024), plus private owners, receive margins that leave the research system.</p>'],
 aw:['Academics','<p>Writing, reviewing and editing happen on publicly funded salaried time.</p>'],
 ms:['Manuscripts','<p>Authors submit without pay and, under traditional contracts, transfer copyright or an exclusive licence.</p>'],
 pr:['Peer review','<p>21.8 million reviews and 130.8 million hours in 2020; valued at $1.51B in the US, $627m in China and $391m in the UK '+T('Aczel et al., 2021')+'.</p>'],
 ed:['Editorial labour','<p>Handling editors and board members are usually unpaid or paid a small honorarium. '+ILL+'.</p>'],
 dm:['Rights retained','<p>Diamond OA and the Rights Retention Strategy keep a CC BY licence with the author.</p>'],
 cr:['Copyright transfer','<p>The key conversion: public labour becomes private intellectual property, free of charge. Content is also licensed onward: Taylor &amp; Francis booked "$75m+" of non-recurring data-access revenue in 2024 '+T('Informa 2025 results')+', and Wiley reported $49m of AI revenue in FY2026 '+T('Wiley FY2026')+'.</p>'],
 fr:['Free to read','<p>Diamond OA and repository copies, open to everyone.</p>'],
 pw:['Big Deal subscriptions','<p>Bundled packages sold to libraries and consortia; a small subset of titles usually accounts for much of the use '+T('Shu et al., 2018')+'. Taylor &amp; Francis subscription revenue was £384.2m in 2025 '+T('Informa')+'.</p>'],
 rp:['Read & Publish agreements','<p>Transformative agreements fold reading and publishing fees into one contract, logged in the ESAC registry '+T('ESAC')+'.</p>'],
 ap:['APC gate','<p>Average APCs of $3,025 (gold) and $4,072 (hybrid) for top journals in 2024; gold list prices rose 29.6% in 2019–2023 '+T('GAO, 2026')+'. APCs are an equity barrier for the Global South '+T('UNESCO, 2021 & 2023')+'.</p>'],
 ix:['Citation indexes','<p>Citations written by academics become data inside proprietary indexes, sold back as metrics. OpenAlex is a free alternative '+T('OpenAlex')+'.</p>']};
function openD(id){const d=D[id];document.getElementById('dbody').innerHTML=`<span class="tag">${STAGES[by[id].c]} · Track ${by[id].tr}</span><h2>${d[0]}</h2>${d[1]}`;drw.classList.add('on');tip.style.display='none';document.getElementById('dx').focus()}
document.getElementById('dx').onclick=()=>drw.classList.remove('on');
document.addEventListener('keydown',e=>{if(e.key==='Escape'){drw.classList.remove('on');mod.classList.remove('on')}});
document.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{const v=b.dataset.layer;document.querySelectorAll('[data-layer]').forEach(x=>x.setAttribute('aria-pressed',x===b));
 svg1.querySelector('#gA').setAttribute('opacity',v==='B'?'0.12':'1');svg1.querySelector('#gB').setAttribute('opacity',v==='A'?'0.12':'1');svg1.querySelector('#loop').setAttribute('opacity',v==='A'?'0.12':'1')});
const ab=document.getElementById('arcbtn');ab.onclick=()=>{const on=ab.getAttribute('aria-pressed')!=='true';ab.setAttribute('aria-pressed',on);svg1.querySelector('#arc').style.display=on?'':'none'};

/* ---------- calculator ---------- */
const $=id=>document.getElementById(id),fm=v=>v>=1e6?'$'+(v/1e6).toFixed(v>=1e7?0:1)+'m':'$'+Math.round(v).toLocaleString('en-US');
function calc(){const n=Math.max(0,+$('c-n').value||0),g=Math.min(100,Math.max(0,+$('c-g').value||0))/100,h=Math.min(100,Math.max(0,+$('c-h').value||0))/100,w=Math.max(0,+$('c-w').value||0),hrs=n*4.636*6;
 $('o-apc').textContent=fm(n*(g*3025+h*4072));$('o-all').textContent=fm(n*3025);$('o-hrs').textContent=Math.round(hrs).toLocaleString('en-US')+' hrs';$('o-val').textContent=fm(hrs*w)}
['c-n','c-g','c-h','c-w'].forEach(i=>$(i).addEventListener('input',calc));$('c-reset').onclick=()=>{$('c-n').value=2000;$('c-g').value=30;$('c-h').value=16;$('c-w').value=69;calc()};calc();

/* ---------- annex & references ---------- */
const ANX=[['Metric','Value','Period','Source'],
 ['Big Five share of papers, natural & medical sciences','53% (from ~20% in 1973)','1973–2013','Larivière et al., 2015'],['Big Five share, social sciences & humanities','>51%','2013','Larivière et al., 2015'],
 ['Global STM market','$26.5B ($28B in 2019)','2020','STM Association, 2021'],['Journals revenue','$9.51B','2020','STM Association, 2021'],['Paid open access market','~$850m; >30% of articles, ~7% of journal value','2020','STM Association, 2021 (Delta Think)'],
 ['Elsevier (RELX STM) revenue, adj. operating profit, margin','£2,714m; £1,035m; 38.1% (37.4% in 2024)','2025','RELX 2025 results'],
 ['Taylor & Francis revenue, adj. operating profit, margin','£670.8m; £245.7m; 36.6%','2025','Informa 2025 full-year results'],
 ['Springer Nature revenue, adj. operating profit, margin','€1,926.4m; €543.6m; ~28.2% (calculated)','2025','Springer Nature Annual Report 2025'],
 ['Wiley Research revenue, adj. EBITDA, margin','$1,130m; $375m; 33.2%','FY2026','Wiley FY2026 results'],
 ['Clarivate revenue, adj. EBITDA, margin; A&G revenue','$2,455.2m; $1,001.8m; 40.8%; $1,266.0m','2025','Clarivate 2025 Form 10-K'],
 ['Big Five APC revenue (gold; hybrid)','$1.06B ($612.5m; $447.5m)','2015–2018','Butler et al., 2023'],['APC revenue, Springer Nature; Elsevier','$589.7m; $221.4m','2015–2018','Butler et al., 2023'],
 ['APC spend, six large publishers','$910.3m to $2.5B','2019–2023','GAO, 2026 (citing preprint)'],['APC list price change (gold; hybrid)','+29.6%; +18.8%','2019–2023','GAO, 2026'],
 ['US federal publication charges, selected agencies','$295m','2024','GAO, 2026'],['If all output pay-to-publish','$607–715m','2024','GAO, 2026'],['Projected annual charges','$582–937m (2024 dollars)','2026–2030','GAO, 2026'],
 ['Average APC, top 100 journals (gold; hybrid)','$3,025; $4,072','2024','GAO, 2026 (OSTP)'],['Pay-to-publish share of federally funded output','46% (30% gold, 16% hybrid)','2024','GAO, 2026'],
 ['Peer reviews; hours','21.8m; 130.8m','2020','Aczel et al., 2021'],['Peer-review salary value: US; China; UK','$1.51B; $627m; $391m','2020','Aczel et al., 2021'],
 ['Articles in indexed journals','1.92m to 2.82m (+47%)','2016–2022','Hanson et al., 2024'],['Mean days to acceptance: MDPI; Frontiers; others','~37; 72; >130','2022','Hanson et al., 2024'],
 ['Combined adjusted profit, five leading firms (converted)','~$3.7B on ~$10.2B revenue','Latest year','Filings above; IRS 2025 average FX'],['Taylor & Francis non-recurring data-access revenue','$75m+','2024','Informa 2025 results'],['Wiley AI revenue','$49m','FY2026','Wiley FY2026 results']];
$('annext').innerHTML='<thead><tr>'+ANX[0].map(h=>`<th>${h}</th>`).join('')+'</tr></thead><tbody>'+ANX.slice(1).map(r=>'<tr>'+r.map((c,i)=>`<td data-l="${ANX[0][i]}">${amp(c)}</td>`).join('')+'</tr>').join('')+'</tbody>';
$('annexcsv').onclick=()=>save('Who-Profits-annex.csv',csvText(ANX));
const REF=[
 ['Company filings','RELX (2026). 2025 Results presentation; Annual Report on Form 20-F 2025.','https://www.relx.com/investors'],
 ['Company filings','Springer Nature (2026). Annual Report 2025.','https://annualreport.springernature.com/2025/files/sn-annual-report-2025-en.pdf'],
 ['Company filings','Informa plc (2026). 2025 Full Year Results statement; Annual Report 2025.','https://www.informa.com/investors/'],
 ['Company filings','John Wiley & Sons (2026). Fourth quarter and fiscal 2026 results (16 June 2026); Form 10-K.','https://newsroom.wiley.com/press-releases/press-release-details/2026/Research-and-AI-Momentum-Record-Margins-and-Cash-Flow-Growth-Highlight-Wileys-Fourth-Quarter-and-Fiscal-2026-Results/default.aspx'],
 ['Company filings','Clarivate (2026). 2025 Form 10-K.','https://s25.q4cdn.com/545999524/files/doc_downloads/2026/02/Clarivate-2025-10-K-As-Filed.pdf'],
 ['Official and institutional reports','US Government Accountability Office (2026). Federal Research: Agencies Should Better Manage Anticipated Publishing Cost Increases Amid Shift to Public Access, GAO-26-107738.','https://www.gao.gov/assets/gao-26-107738.pdf'],
 ['Official and institutional reports','STM Association (2021). STM Global Brief 2021: Economics & Market Size.','https://stm-assoc.org/wp-content/uploads/2024/08/2022_08_24_STM_White_Report_a4_v15.pdf'],
 ['Official and institutional reports','UNESCO (2021). Recommendation on Open Science; UNESCO (2023). Open Science Outlook 1.','https://doi.org/10.54677/GIIC6829'],
 ['Official and institutional reports','Aspesi, C., et al. (2019). SPARC Landscape Analysis: The Changing Academic Publishing Industry.','https://sparcopen.org/our-work/landscape-analysis/'],
 ['Peer-reviewed studies','Larivière, V., Haustein, S., & Mongeon, P. (2015). The Oligopoly of Academic Publishers in the Digital Era. PLOS ONE, 10(6).','https://doi.org/10.1371/journal.pone.0127502'],
 ['Peer-reviewed studies','Aczel, B., Szaszi, B., & Holcombe, A. O. (2021). A billion-dollar donation: estimating the cost of researchers’ time spent on peer review. Research Integrity and Peer Review, 6.','https://doi.org/10.1186/s41073-021-00118-2'],
 ['Peer-reviewed studies','Butler, L.-A., Matthias, L., Simard, M.-A., Mongeon, P., & Haustein, S. (2023). The oligopoly’s shift to open access. Quantitative Science Studies, 4(4), 778–799.','https://doi.org/10.1162/qss_a_00272'],
 ['Peer-reviewed studies','Hanson, M. A., Barreiro, P. G., Crosetto, P., & Brockington, D. (2024). The strain on scientific publishing. Quantitative Science Studies, 5(4), 823–843.','https://doi.org/10.1162/qss_a_00327'],
 ['Peer-reviewed studies','Shu, F., Mongeon, P., Haustein, S., Siler, K., Alperin, J. P., & Larivière, V. (2018). Is It Such a Big Deal? On the Cost of Journal Use in the Digital Era. College & Research Libraries, 79(6), 785–798.','https://doi.org/10.5860/crl.79.6.785'],
 ['Open datasets','OpenAlex: open catalogue of 250M+ scholarly works.','https://openalex.org'],['Open datasets','OpenAPC: institution-reported APC and transformative-agreement spend.','https://openapc.net'],
 ['Open datasets','ESAC Transformative Agreement Registry.','https://esac-initiative.org/about/transformative-agreements/agreement-registry/'],
 ['Open datasets','cOAlition S Journal Comparison Service (discontinued; aggregate analyses remain).','https://www.coalition-s.org'],
 ['Ownership updates','Sage (2025). Kortext acquires Talis from Sage, 8 October 2025.','https://www.sagepub.com/explore-our-content/press-office/press-releases/2025/10/08/kortext-acquires-talis-from-sage--advancing-library-workflow-solutions'],
 ['Ownership updates','Lean Library (2025). Lean Library acquired by management group, 16 December 2025.','https://leanlibrary.com/?p=6185'],
 ['Context','Buranyi, S. (2017). Is the staggeringly profitable business of scientific publishing bad for science? The Guardian.','https://www.theguardian.com/science/2017/jun/27/profitable-business-scientific-publishing-bad-for-science'],
 ['Context','Schmitt, J. (2018). Paywall: The Business of Scholarship (documentary).','https://paywallthemovie.com']];
let cat='',rh='';REF.forEach(x=>{if(x[0]!==cat){cat=x[0];rh+=`</ol><h3>${cat}</h3><ol>`}rh+=`<li>${amp(x[1])} <a href="${x[2]}" target="_blank" rel="noopener noreferrer" class="ext">Link</a></li>`});
$('reflist').outerHTML='<div>'+rh.slice(5)+'</ol></div>';

/* ---------- reader comfort: shares the site Header's controls ---------- */
// Text size uses the site's html[data-text-size] (sm / md / lg = A / A+ / A++).
const root=document.documentElement,SIZES=['sm','md','lg'];
const curSize=()=>Math.max(0,SIZES.indexOf(root.getAttribute('data-text-size')||'sm'));
$('a-up').onclick=()=>root.setAttribute('data-text-size',SIZES[Math.min(2,curSize()+1)]);
$('a-dn').onclick=()=>root.setAttribute('data-text-size',SIZES[Math.max(0,curSize()-1)]);
const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};

/* reading progress */
const prog=$('prog');const onScroll=()=>{const h=document.documentElement.scrollHeight-innerHeight;prog.style.width=(h>0?Math.min(100,scrollY/h*100):0)+'%'};addEventListener('scroll',onScroll,{passive:true});onScroll();

/* reading time */
const words=[...document.querySelectorAll('article .prose')].map(e=>e.textContent).join(' ').trim().split(/\s+/).length;$('readtime').textContent=Math.max(1,Math.round(words/230))+' min read';

/* footnotes: inline [n] triggers, bottom-anchored popover, full list */
const fnMap=new Map(),fns=[];
document.querySelectorAll('article .prose .tag').forEach(t=>{const txt=t.textContent.replace(/^\[|\]$/g,'').trim();let n=fnMap.get(txt);if(!n){fns.push(txt);n=fns.length;fnMap.set(txt,n)}
 const b=document.createElement('button');b.type='button';b.className='fn';b.textContent='['+n+']';b.dataset.fn=n;b.setAttribute('aria-label','Footnote '+n);t.replaceWith(b)});
$('fnlist').innerHTML=fns.map((f,i)=>`<li id="fn-${i+1}">${amp(f)}. <a href="#refs">See references</a></li>`).join('');
const fnpop=$('fnpop');let fnLast=null;
document.addEventListener('click',e=>{const b=e.target.closest('.fn');if(!b)return;fnLast=b;$('fntext').innerHTML=`<span class="mono">[${b.dataset.fn}]</span> ${amp(fns[b.dataset.fn-1])}`;fnpop.classList.add('on');$('fnclose').focus()});
const closeFn=()=>{fnpop.classList.remove('on');if(fnLast)fnLast.focus()};$('fnclose').onclick=closeFn;$('fnjump').addEventListener('click',()=>fnpop.classList.remove('on'));

/* action bar */
const ICON_CHECK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const like=$('a-like');function applyLike(on){like.setAttribute('aria-pressed',on);like.querySelector('.ho').setAttribute('fill',on?'currentColor':'none');like.querySelector('span').textContent=on?'Appreciated':'Appreciate';LS.set('cs-like-who-profits',on?'1':'0')}
like.onclick=()=>applyLike(like.getAttribute('aria-pressed')!=='true');applyLike(LS.get('cs-like-who-profits')==='1');
$('a-disc').onclick=()=>$('discussion').scrollIntoView({behavior:'smooth'});
function flash(btn,label){const old=btn.innerHTML;btn.innerHTML=ICON_CHECK+'<span>'+label+'</span>';setTimeout(()=>{btn.innerHTML=old},1800)}
async function copyLink(btn){try{await navigator.clipboard.writeText(location.href);flash(btn,'Copied')}catch(e){openM('Copy this link','<textarea readonly id="fbt"></textarea>');$('fbt').value=location.href}}
$('a-share').onclick=async function(){if(navigator.share){try{await navigator.share({title:document.title,url:location.href});return}catch(e){if(e&&e.name==='AbortError')return}}copyLink(this)};
$('d-share').onclick=function(){copyLink(this)};
const listen=$('a-listen');
if(!('speechSynthesis' in window)){listen.hidden=true}else{
 const setL=on=>{listen.setAttribute('aria-pressed',on);listen.querySelector('span').textContent=on?'Stop':'Listen';listen.querySelector('.pl').setAttribute('d',on?'M7 7h10v10H7z':'M8 5v14l11-7z')};
 listen.onclick=()=>{if(speechSynthesis.speaking){speechSynthesis.cancel();setL(false);return}
  const text=[document.querySelector('.hero h1'),document.querySelector('.hero .dek'),...document.querySelectorAll('.chap .prose h2, .chap .prose p:not(.hint)')].map(e=>e.textContent).join('. ');
  const u=new SpeechSynthesisUtterance(text);u.onend=u.onerror=()=>setL(false);speechSynthesis.speak(u);setL(true)}}

/* click-to-zoom figures */
const lb=$('lb');
document.querySelectorAll('.fv').forEach(fv=>{const z=document.createElement('button');z.type='button';z.className='zoom';z.setAttribute('aria-label','Zoom figure');z.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 z.onclick=()=>{const s=fv.querySelector('svg');if(fv.dataset.svg==='1')hl(null);$('lbv').innerHTML='';$('lbv').appendChild(s.cloneNode(true));$('lbt').textContent=(s.getAttribute('aria-label')||'Figure').split('.')[0];lb.classList.add('on');$('lbclose').focus()};fv.parentElement.querySelector('.fa').prepend(z)});
const closeLb=()=>lb.classList.remove('on');$('lbclose').onclick=closeLb;lb.addEventListener('click',e=>{if(e.target===lb)closeLb()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeLb();if(fnpop.classList.contains('on'))closeFn()}});
document.querySelectorAll('.fa button').forEach(b=>{if(!b.querySelector('svg'))b.insertAdjacentHTML('afterbegin','<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 19h14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>')});
