#!/usr/bin/env python3
"""Choose exactly 3730 eligible already independently reviewed rows; never count unresolved candidates."""
import argparse,csv,json,pathlib,collections,unicodedata
R=pathlib.Path(__file__).parent
p=argparse.ArgumentParser();p.add_argument('--flags',default='qa.final-flags.tsv');p.add_argument('--pairs',default='qa.pair-decisions.tsv');p.add_argument('--screen',default='screened-words.tsv');p.add_argument('--write',action='store_true');a=p.parse_args()
read=lambda p:list(csv.DictReader(p.open(encoding='utf-8-sig',newline=''),delimiter='\t')) if p.exists() else []
norm=lambda s:''.join(c for c in unicodedata.normalize('NFKC',str(s)).casefold().replace('ё','е') if c.isalnum())
rows=read(R/a.screen);flags=read(R/a.flags);dec={r['pair_id']:r for r in read(R/a.pairs)};assert rows,'No independently screened candidate';assert flags,'No actual final QA flags';denied={norm(x['word']) for x in read(R/'qa.semantic-deny.tsv')};bad=collections.defaultdict(list)
for x in flags:
 d=dec.get(x['pair_id'],{});status=x['status'];v=d.get('decision','')
 if status=='reject' or v=='reject' or status=='pending' and v!='distinct':bad[norm(x['word'])].append(x['signal']+' '+x['other'])
keep=[x for x in rows if norm(x['word']) not in bad and norm(x['word']) not in denied];assert len({norm(x['word']) for x in keep})==len(keep)
print({'screened':len(rows),'unresolved_or_rejected':len(rows)-len(keep),'fully_eligible':len(keep),'remaining_to_3730':max(0,3730-len(keep))})
if not a.write or len(keep)<3730:raise SystemExit(0 if not a.write else 1)
songs=[]
for f in [*R.glob('songs-early.restore-validated*.json'),*R.glob('songs-early.restore-extra*.json'),R/'songs-late.final.json']:
 if f.exists():songs.extend(json.load(f.open()))
priority={norm(x['word']) for x in songs if 'new' in x.get('classification','') and 'word' in x.get('classification','')}
def score(x):
 levels=[int(x[m]) for m in ['talk','mime','draw','blitz']];t=levels[0];return (norm(x['word']) in priority, sum(v!=0 for v in levels), int(t==1 or t==2), -sum(v==3 for v in levels), len(x.get('review_reason',''))>30)
# Preserve varied categories by proportional round-robin quotas; exact source order breaks equal scores deterministically.
# Retain song-associated reviewed IDs first, then strongest yet proportionally representative items; reserve remains explicitly kept out.
selected=[];selectedK=set()
for x in keep:
 if norm(x['word']) in priority:selected.append(x);selectedK.add(norm(x['word']))
groups=collections.defaultdict(list)
for x in keep:
 if norm(x['word']) not in selectedK:groups[x['category']].append(x)
for v in groups.values():v.sort(key=score,reverse=True)
while len(selected)<3730:
 available=[(k,v) for k,v in groups.items() if v];assert available
 # Select largest remaining fraction of originally eligible category, favoring broad representation.
 counts=collections.Counter(x['category'] for x in selected);total=collections.Counter(x['category'] for x in keep)
 k,v=min(available,key=lambda kv:(counts[kv[0]]/total[kv[0]],-len(kv[1]),kv[0]));selected.append(v.pop(0))
assert len(selected)==3730
with (R/'final-accepted.tsv').open('w',encoding='utf8',newline='') as f:w=csv.DictWriter(f,fieldnames=list(selected[0]),delimiter='\t');w.writeheader();w.writerows(selected)
print('selected',len(selected),'reserve',len(keep)-len(selected),'song candidate labels',sum(norm(x['word']) in priority for x in selected))
