// What kind of source is each reference, and what is it used for? Uses the source register; never guesses an outlet's politics.
export const CLASSES = {
  journal: 'Journal articles', book: 'Books and chapters', grey: 'Working papers and theses', official: 'Official statistics and government', legal: 'Laws and judgments',
  news: 'News reports', wire: 'Wire agency reports', thinktank: 'Think tanks and research institutes', opinion: 'Opinion and commentary', advocacy: 'Advocacy, NGO and foundation reports', ethics: 'Ethics and research bodies', social: 'Social media and forums', other: 'Not classified'
};
export const ACADEMIC = new Set(['journal', 'book', 'grey']);
const MAP = { primary_record: 'official', peer_reviewed_empirical: 'journal', academic_theory_essay: 'book', official_statistics: 'official', ethics_research_body: 'ethics', wire_agency: 'wire', news_reporting: 'news', opinion_editorial: 'opinion', advocacy_ngo_foundation: 'advocacy', social_forum: 'social', think_tank_research: 'thinktank', preprint: 'grey', intergovernmental_publication: 'official' };
export const ORIENT = { progressive_left: 'Progressive or left', liberal_center_left: 'Liberal or centre-left', center_wire_neutral: 'Centre or wire', center_right_market: 'Centre-right or market', conservative_right: 'Conservative or right', state_official: 'State or official', issue_advocacy: 'Issue advocacy', party_affiliated_disclosed: 'Linked to a political party (disclosed)', unrated: 'Unrated' };

const WIRE = /\b(?:press trust of india|\bPTI\b|reuters|associated press|agence france-?presse|\bAFP\b|\bANI\b|asian news international|united news of india|\bIANS\b)\b/i;
const LEGAL = /\b(?:v\.?|vs\.?|versus)\s+(?:union of india|state of|the state|u\.?s\.?|united states|secretary|ministry|\p{Lu}[\p{L}.]+)|\bAIR\s+\d{4}\b|\(\d{4}\)\s+\d+\s+SCC|\bSCC\b|\bU\.S\.C\.|\b\d+\s+U\.S\.\s+\d+|\[\d{4}\]\s+(?:UKSC|EWCA|EWHC|UKHL)|\bEU:C:\d{4}|\bCELEX\b|\bAct,?\s+(?:No\.?\s+\d+\s+of\s+)?\d{4}\b|\b(?:gazette of india|constituent assembly debates|official journal of the european|statutory instrument)\b/u;
const OPIN = /\/(?:opinions?|op-?ed|editorials?|columns?|columnists?|comment|commentisfree|blogs?|views?|perspectives?)\//i;
const SOCIAL = /\b(?:reddit\.com|twitter\.com|x\.com|facebook\.com|instagram\.com|youtube\.com|youtu\.be|tiktok\.com|t\.me|quora\.com|linkedin\.com|threads\.net|bsky\.app)\b/i;
const BLOG = /\b(?:medium\.com|substack\.com|wordpress\.com|blogspot\.|tumblr\.com)/i;
const GOV = /(?:\.gov(?:\.[a-z]{2})?|\.nic\.in|\.gob\.[a-z]{2}|\.gouv\.fr|\.go\.[a-z]{2}|europa\.eu|\.mil|(?:^|\.)un\.org|who\.int|unesco\.org|worldbank\.org|imf\.org|oecd\.org|bundestag\.de|destatis\.de|sansad\.in|rbi\.org\.in)$/i;
const NEWSY = /\b(?:times|herald|tribune|gazette|post|express|guardian|telegraph|chronicle|news|newspaper|daily|observer|hindu|mirror|dispatch|courier|wire|print|scroll|quint|caravan|outlook|frontline|bbc|ndtv|cnn|al jazeera|india today|deccan|standard|mint|magazine)\b/i;
const GOVAUTH = /\b(?:government of|ministry of|census of|registrar general|national (?:sample survey|statistical|crime records|family health)|office for national statistics|bureau of|eurostat|statistisches bundesamt|law commission|parliament|rajya sabha|lok sabha|planning commission|niti aayog|department (?:of|for)|world bank|united nations|unesco|unicef|undp|world health organi[sz]ation|oecd|NSSO|AISHE|NCRB|IIPS)\b/i;
const NGO = /\b(?:human rights watch|amnesty international|oxfam|greenpeace|transparency international|freedom house|foundation|stiftung|campaign|forum for|sangathan|manch|ngo|action ?aid|watch)\b/i;
const PRESSES = /\b(?:university press|press|publishers?|publications?|verlag|routledge|sage|springer|palgrave|macmillan|blackwell|wiley|penguin|vintage|verso|zed books|brill|orient (?:black ?swan|longman)|permanent black|navayana|oxford|cambridge|princeton|harvard|yale|duke|stanford|polity|pluto|bloomsbury|elsevier|harper|random house|pantheon|norton|beacon|continuum|lexington|edward elgar|suhrkamp|gallimard|books)\b/i;

export const hostOf = u => { const m = String(u || '').match(/^(?:https?:\/\/)?([^/?#\s]+)/i); return m ? m[1].toLowerCase().replace(/^www\d?\./, '').replace(/:\d+$/, '') : ''; };
export function lookup(reg, url, text) {
  const h = hostOf(url);
  if (h) for (const e of reg?.entries || []) { const d = String(e.match_domain || '').toLowerCase().replace(/^www\./, ''); if (d && (h === d || h.endsWith('.' + d))) return e; }
  for (const e of reg?.entries || []) for (const n of e.names || e.aliases || []) if (n.length > 4 && text && text.toLowerCase().includes(n.toLowerCase())) return e;
  return null;
}
export function classify(r, reg) {
  const raw = r.raw, noUrl = raw.replace(/https?:\/\/\S+|www\.\S+/g, ' '), host = hostOf(r.url), ent = r.doiUrl ? null : lookup(reg, r.url, r.corporate ? r.first : null);
  const o = { cls: 'other', orientation: 'unrated', basis: '', outlet: host || null, why: '' };
  const set = (c, why) => { o.cls = c; o.why = why; };
  const path = ent?.path_rules?.find(p => p.contains && String(r.url).toLowerCase().includes(String(p.contains).toLowerCase()));
  if (ent) { o.orientation = ent.orientation_axis || 'unrated'; o.basis = ent.basis || ''; o.registry = ent.match_domain; }
  const scholarly = /\b\d{1,4}\s*\(\s*[\d\u2013\/-]{1,9}\s*\)|\bvol(?:ume)?\.?\s*\d+|\b(?:journal|quarterly|review|studies|annals|bulletin|proceedings|transactions|economic and political weekly)\b.{0,60}\d+\s*[:,(]/i.test(noUrl);
  if (WIRE.test(r.first || '') || WIRE.test(noUrl.slice(0, 60))) set('wire', 'The author is a wire agency.');
  else if (path) set(MAP[path.evidence_class] || 'other', 'The link path marks it as ' + String(path.evidence_class).replace(/_/g, ' ') + '.');
  else if (r.url && !r.doiUrl && OPIN.test(r.url) && !GOV.test(host) && !/\.(?:edu|ac\.[a-z]{2})$/.test(host)) set('opinion', 'The link path marks it as opinion or comment.');
  else if (ent) set(MAP[ent.default_evidence_class] || 'other', 'Listed in the source register.');
  else if (r.url && SOCIAL.test(host)) set('social', 'The link is to a social media site.');
  else if (r.url && BLOG.test(host)) set('opinion', 'The link is to a blog platform.');
  else if (r.corporate && /\b(?:IRB|AoIR|association of internet researchers|british sociological association|american (?:psychological|anthropological|sociological) association|COPE|committee on publication ethics|ICMR|RESPECT)\b/i.test(raw) && /ethic|guideline|code/i.test(raw)) set('ethics', 'A research ethics body.');
  else if (LEGAL.test(noUrl) && !r.doi && !scholarly) set('legal', 'Cites a law, case or official legal record.');
  else if (r.doi || scholarly) set('journal', r.doi ? 'Has a DOI.' : 'Has a journal volume, issue or pages.');
  else if (/\b(?:working paper|discussion paper|phd (?:thesis|dissertation)|doctoral (?:thesis|dissertation)|unpublished|m\.?phil|dissertation|thesis|preprint|arxiv|ssrn|conference paper|occasional paper)\b/i.test(noUrl)) set('grey', 'Described as a working paper, thesis or preprint.');
  else if (GOV.test(host) || (GOVAUTH.test(r.first || '') || (r.corporate && GOVAUTH.test(noUrl)))) set('official', 'Published by a government or an intergovernmental body.');
  else if (r.corporate && NGO.test(r.first)) set('advocacy', 'The author is a campaign body, NGO or foundation.');
  else if (r.url && /\.(?:edu|ac\.[a-z]{2})$/.test(host)) set('grey', 'Hosted by a university.');
  else if (PRESSES.test(noUrl) || /\b(?:in|In):?\s.{3,160}\((?:eds?|Hrsg)\.?\)|\(eds?\.?\)|\beds?\.\s/.test(noUrl) || /\b\p{Lu}[\p{L} ]{2,25}(?:, [A-Z]{2})?: \p{Lu}[\p{L}& .]{2,40}\.?(?:\s|$)/u.test(noUrl.slice(30))) set('book', 'Names a publisher or an edited volume.');
  else if (r.url && (NEWSY.test(host.replace(/[.-]/g, ' ')) || NEWSY.test(noUrl.slice(40)) || /\b\d{1,2}\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)\b|\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b/i.test(noUrl.replace(/\b(?:accessed|retrieved|last (?:accessed|visited|viewed))\b.*$/i, '')))) set('news', 'Looks like a dated news item.');
  else if (/\bpp?\.?\s*\d+|\d+\s*[\u2013-]\s*\d+/.test(noUrl)) set('journal', 'Has page numbers like an article or chapter.');
  if (/^(?:opinion|news|wire)$/.test(o.cls) && !o.outlet) { const q = noUrl.match(/\b(The (?:Hindu|Telegraph|Guardian|Times(?: of India)?|Indian Express|Wire|Print|Quint|Economist)|New York Times|Washington Post)\b/); if (q) o.outlet = q[1]; }
  return o;
}

const ROLE = {
  legal: /\b(?:section \d+|article \d+|act\b|ipc\b|bns\b|uapa\b|sedition|unconstitutional|constitution(?:al|ally)?|supreme court|high court|statut|illegal|unlawful|offence|convicted|legislation|legally|legal (?:right|basis|framework)|banned|criminali[sz])/i,
  cause: /\b(?:caus(?:e|es|ed|ing)|led to|leads to|because of|result(?:s|ed) in|due to|driven by|drives|produces|in order to|motivat|intended to|so as to|aims? to (?:silence|suppress|exclude)|responsible for|triggered|sparked|only out of)\b/i,
  event: /\b(?:protest|arrest|attack|clash|lynch|violence|killed|assault|raid|expelled|suspended|demolish|riot|rally|strike|notice|circular|incident|viral|on \d{1,2} \p{Lu}\p{Ll}+|in (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4})/iu,
  number: /\b\d+(?:[.,]\d+)?\s?(?:%|per cent|percent|lakh|crore|million|billion)|\b(?:majority|most|half|one-third|two-thirds) of\b/i,
  counter: /\b(?:however|by contrast|in contrast|contrary to|critics?|disput|others argue|on the other hand|disagree|challenge[sd]? (?:this|the)|counter|denied|rejects?|opponents)\b/i
};
const TOPIC = [
  ['Economic', /\b(?:econom|income|wage|poverty|market|trade|gdp|price|consum|expenditure|employment|unemploy|tax|budget|cost|financ|capital|labou?r|industr|neoliberal|growth|subsid|household spending)/gi],
  ['Political', /\b(?:politic|government|state power|regime|election|party|parliament|nationalis|majoritarian|authoritarian|democra|dissent|activis|protest|ideolog|hindutva|left-wing|right-wing|liberal|conservative|bjp|congress|minister|citizenship|police|surveillance)/gi],
  ['Legal', /\b(?:law\b|legal|act\b|section \d|article \d|court|constitution|judg|statut|rights\b|sedition|uapa|ipc|bns|offence)/gi],
  ['Social and cultural', /\b(?:cultur|religio|caste|gender|women|famil|communit|identity|food|ritual|language|education|student|school|health|tradition|dalit|muslim|hindu|christian|ethnic|race|racial|class\b)/gi]
];
export function claimInfo(sentence) {
  const role = ROLE.counter.test(sentence) ? 'counter_perspective' : ROLE.legal.test(sentence) ? 'legal_statutory_basis' : ROLE.cause.test(sentence) ? 'causal_motive_proof' : ROLE.event.test(sentence) ? 'primary_event_source' : 'background_context';
  let best = null, n = 0; for (const [k, re] of TOPIC) { const c = (sentence.match(re) || []).length; if (c > n) { n = c; best = k; } }
  return { role, topic: best || 'General', number: ROLE.number.test(sentence), strong: role === 'legal_statutory_basis' || role === 'causal_motive_proof' || role === 'primary_event_source' || ROLE.number.test(sentence) };
}
export const ROLE_NAMES = { background_context: 'Background', primary_event_source: 'Proof of an event', causal_motive_proof: 'Proof of a cause or motive', legal_statutory_basis: 'Basis for a legal claim', counter_perspective: 'Opposing view' };
