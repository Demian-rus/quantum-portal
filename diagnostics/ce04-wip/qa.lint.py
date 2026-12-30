#!/usr/bin/env python3
"""Inputs contain proposed NEW ordinary IDs; add song permissions to existing IDs outside this scan.
Usage: PYTHONPATH=/tmp/ce04-worddeps python ce04-work/qa.lint.py ce04-work/screened-words.tsv -o ce04-work/qa.final-flags.tsv --decisions ce04-work/qa.pair-decisions.tsv"""
import argparse,collections,csv,functools,gzip,hashlib,json,pathlib,re,sys,unicodedata
p=argparse.ArgumentParser();p.add_argument('inputs',nargs='+');p.add_argument('-o','--output',required=True);p.add_argument('--decisions');a=p.parse_args()
try:import pymorphy3
except ImportError:sys.exit('pymorphy3 2.0.6 + Russian dictionary required')
WD=pathlib.Path(__file__).parent;R=WD.parent/'quip-ce04'/'party-game';M=pymorphy3.MorphAnalyzer()
def n(s):return ''.join(c for c in unicodedata.normalize('NFKC',s).casefold().replace('ё','е') if c.isalnum())
TR=str.maketrans('abcehkmoptxy','авсенкмортху');vis=lambda s:n(s).translate(TR)
@functools.lru_cache(None)
def lemmas(w):
 if not re.fullmatch('[а-яё-]+',w):return ()
 return tuple(sorted({n(x.normal_form) for x in M.parse(w) if x.score>=.05 and x.is_known}))
ENDINGS=('очк','ечк','оньк','еньк','ишк','ышк','ушк','оньк','енок','онок','ушек','юшк','ушечк','ишек','очечк','ичек','очек','ечек','иц','ицк','инк','инушк','чик','щик','иц','истк','ист','тельниц','тель','овк','ок','ек','ик','к')
def stems(key):
 bare=re.sub(r'(?:ая|ое|ые|ый|ий|ой|[аеиоуыья])$','',key);r={bare} if len(bare)>=4 else set()
 for suffix in ENDINGS:
  if bare.endswith(suffix) and len(bare)-len(suffix)>=4:r.add(bare[:-len(suffix)])
 return r
@functools.lru_cache(None)
def neighbours(w):return set(w[:i]+w[i+1:] for i in range(len(w))) if len(w)>=6 else set()
def edit1(a,b):
 if a==b:return False
 if len(a)==len(b):
  n=[i for i in range(len(a)) if a[i]!=b[i]]
  return len(n)==1 or len(n)==2 and n[1]==n[0]+1 and a[n[0]]==b[n[1]] and a[n[1]]==b[n[0]]
 if abs(len(a)-len(b))!=1:return False
 x,y=(a,b) if len(a)<len(b) else (b,a)
 i=next((i for i,(l,r) in enumerate(zip(x,y)) if l!=r),len(x));return x[i:]==y[i+1:]
with gzip.open(WD/'qa.history.json.gz','rt') as f:legacy=json.load(f)
allowed={x.lower() for x in json.loads((R/'content/quality01/reviewed-compounds.json').read_text())};L=collections.defaultdict(list);folded=collections.defaultdict(set);lemma=collections.defaultdict(set);deriv=collections.defaultdict(set);near=collections.defaultdict(set)
def add(row):
 key=n(row['text']);L[key].append(row)
 if len(L[key])>1:return
 folded[vis(key)].add(key)
 if re.fullmatch('[а-яё-]+',row['text'].lower()) and len(key)<=35:
  for l in lemmas(row['text'].lower()):lemma[l].add(key)
  for s in stems(key):deriv[s].add(key)
  for d in neighbours(key):near[d].add(key)
for r in legacy:add(r)
new=[]
for src in a.inputs:
 with open(src,encoding='utf-8-sig',newline='') as f:
  for i,row in enumerate(csv.DictReader(f,delimiter='\t'),2):
   word=(row.get('word') or row.get('Слово') or row.get('text') or '').strip();assert word,(src,i,'no word');new.append({'id':row.get('id') or pathlib.Path(src).stem+'#'+str(i),'text':word,'sources':['new:'+pathlib.Path(src).name]})
decisions={}
if a.decisions:
 with open(a.decisions,encoding='utf8',newline='') as f:
  for row in csv.DictReader(f,delimiter='\t'):
   assert row['decision'] in ('distinct','reject') and row['reason'].strip() and row['reviewer'].strip();decisions[row['pair_id']]=row
flags=[]
for r in new:
 word=r['text'];k=n(word);v=vis(word);nearby=collections.defaultdict(set)
 if not re.fullmatch(r'[А-Яа-яЁё]+(?:-[А-Яа-яЁё]+)*',word) or '-' in word and word.lower() not in allowed:nearby['!format'].add('invalid-single-word')
 if k in L:nearby[k].add('normalized-exact')
 for j in folded[v]-{k}:nearby[j].add('homoglyph')
 for l in lemmas(word.lower()):
  for j in lemma[l]-{k}:nearby[j].add('lemma/inflection')
 for stem in stems(k):
  for j in deriv[stem]-{k}:
   if len(j)!=len(k) and (len(stem)>=5 or max(len(j),len(k))-len(stem)<=3):nearby[j].add('related-root')
 if len(k)>=6:
  dels=neighbours(k);poss=set(near[k])|dels
  for d in dels:poss.update(near[d])
  for j in poss:
   if j in L and edit1(k,j):nearby[j].add('near-spelling')
 for j,kinds in sorted(nearby.items()):
  old=L.get(j,[]);pid=hashlib.sha256((k+'\0'+j+'\0'+','.join(sorted(kinds))).encode()).hexdigest()[:16];status='reject' if kinds&{'normalized-exact','homoglyph','invalid-single-word'} else 'pending';dec=decisions.get(pid)
  if dec and status=='pending':status=dec['decision']
  flags.append(dict(pair_id=pid,word=word,other=' | '.join(sorted({x['text'] for x in old})),other_ids=' | '.join(sorted({x['id'] for x in old})),signal=','.join(sorted(kinds)),status=status,reason=(dec or {}).get('reason',''),reviewer=(dec or {}).get('reviewer','')))
 add(r)
with open(a.output,'w',encoding='utf8',newline='') as f:
 keys=['pair_id','word','other','other_ids','signal','status','reason','reviewer'];w=csv.DictWriter(f,fieldnames=keys,delimiter='\t');w.writeheader();w.writerows(flags)
print(json.dumps({'n':len(new),'pairs':len(flags),'byStatus':dict(collections.Counter(x['status'] for x in flags)),'blockedWords':len({x['word'] for x in flags if x['status']=='reject'}),'pendingWords':len({x['word'] for x in flags if x['status']=='pending'})},ensure_ascii=False))
