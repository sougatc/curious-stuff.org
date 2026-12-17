#!/usr/bin/env python3
"""Small topic and fact index for the ScholarSky overview page's "Find your field" box.

Reads public/data/scholarsky/map.json (the atlas data) and writes
public/data/scholarsky/overview.json: one row per topic,
[name, subject, papers in 2025, average papers a year 2015 to 2018, atlas index],
and the Surprise me facts that have a view to open, [text, kind, short link].
The atlas index makes the short link /resources/scholarsky/#s=t<index>.
Re-run after every ScholarSky data update:  python3 scripts/scholarsky-overview-data.py
"""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((root / 'public/data/scholarsky/map.json').read_text())
subs = d['subs']
rows = []
for i, t in enumerate(d['topics']):
    if sum(t['y']) == 0:
        continue
    sub = subs[t['s']]['n'] if isinstance(subs, list) else ''
    rows.append([t['n'], sub, t['y'][25], round(sum(t['y'][15:19]) / 4), i])
import re
facts = [[f['t'], f['k'], f['focus']] for f in d['facts'] if re.fullmatch(r'[tsk]\d+', str(f.get('focus', '')))]
out = root / 'public/data/scholarsky/overview.json'
out.write_text(json.dumps({'source': 'OpenAlex (CC0) via ScholarSky', 'retrieved': d['meta']['pulled'], 'topics': rows, 'facts': facts}, ensure_ascii=False, separators=(',', ':')))
print(len(rows), 'topics,', len(facts), 'facts ->', out)
