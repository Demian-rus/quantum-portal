#!/usr/bin/env python3
import argparse,csv,gzip,json,pathlib,re,unicodedata,collections,sys
R=pathlib.Path(__file__).parent; APP=R.parent/'quip-ce04'/'party-game';P=argparse.ArgumentParser();P.add_argument('--screen',action='store_true');P.add_argument('--final',action='store_true');P.add_argument('--songs',nargs='*',default=[]);P.add_argument('--pairs',default='qa.pair-decisions.tsv');P.add_argument('--flags',default='qa.final-flags.tsv');P.add_argument('--selected',default='final-accepted.tsv');A=P.parse_args();assert A.screen!=A.final
norm=lambda s:''.join(c for c in unicodedata.normalize('NFKC',s).casefold().replace('ё','е') if c.isalnum());tr=str.maketrans('abcehkmoptxy','авсенкмортху');visual=lambda s:norm(s).translate(tr)
def read(p):return list(csv.DictReader(p.open(encoding='utf-8-sig',newline=''),delimiter='\t')) if p.exists() else []
def write(p,rows):
 if not rows:return
 with p.open('w',encoding='utf-8',newline='') as f:w=csv.DictWriter(f,fieldnames=list(rows[0]),delimiter='\t',extrasaction='ignore');w.writeheader();w.writerows(rows)
def load(n):return json.load(gzip.open(R/n,'rt',encoding='utf-8'))
old=load('qa.history.json.gz');oldKeys={x['key'] for x in old};oldVisual={x['visual'] for x in old};reach=load('qa.v134.reachable.json.gz');single=set(load('qa.v134.single.json.gz'));songs=load('qa.v134.sing.json.gz');ru=set(songs['sing//ru']);en=set(songs['sing//en']);
byText=collections.defaultdict(list)
for q in reach:
 if q.get('text'):byText[norm(q['text'])].append(q)
levels=['talk','mime','draw','blitz'];fmap={'a':['review-a-by-b.tsv'],'b':['review-b-by-a.tsv','qa.individual-sample-b.tsv','qa.integration-b-deep.tsv'],'c':['review-c-by-qa.tsv','review-c-by-early.tsv','review-c-by-late.tsv','review-c-by-a.tsv','review-c-by-b.tsv','review-c-by-root-04.tsv','review-c-by-root-05.tsv','review-c-recovery01-by-qa.tsv','review-c-recovery02-by-qa.tsv','review-c-by-early-restored.tsv','review-c-recovery06-by-early.tsv','review-c-recovery07-by-late.tsv','review-c-by-root-08.tsv','review-c-recovery09-by-qa.tsv'],'d':['review-d-by-qa.tsv'],'song':['review-song-words.tsv','review-ordinary-early-recovery1.tsv','review-ordinary-late-recovery.tsv'],'e':['review-e-by-integration.tsv','review-e-by-integration-01.tsv','review-e-by-integration-02.tsv','review-e-by-integration-03.tsv','review-e-by-integration-04.tsv','review-e-by-integration-05.tsv','review-e-by-integration-06.tsv','review-e-by-integration-07.tsv'],'f':['review-f-by-qa.tsv'],'g':['review-g-by-qa.tsv','review-g-by-integration.tsv','review-g-by-root-01.tsv','review-g-by-root-02.tsv','review-g-by-root-03.tsv','review-g-by-root-04.tsv','review-g-by-root-05.tsv','review-g-by-root-06.tsv','review-g-by-root-07.tsv']};accept=[];reject=[];missing=[];seen=set();vor=set();themeNames={x['id'] for x in json.load(open(APP/'content/expansion03/reviewed-source.json'))['collections']};catNames=set('transport arts language marine general geography science biology animals history culture nature cinema music literature sport technology space mythology food videogames professions everyday memes'.split());blinds={(norm(r['word']),r['mode']):r for r in read(R/'blind-final.tsv') if r.get('exact','').casefold() in ('true','yes','1','да')}; deny={norm(x['word']):x for x in read(R/'qa.semantic-deny.tsv')};pairs={r['pair_id']:r for r in read(R/A.pairs)};flags=read(R/A.flags);flagWord=collections.defaultdict(list)
for f in flags:flagWord[norm(f['word'])].append(f)
globalReject=collections.defaultdict(list)
for filename in {f for files in fmap.values() for f in files}|{'qa.borderline-a.tsv','qa.borderline-b.tsv','qa.borderline-c.tsv','qa.borderline-d.tsv','qa.borderline-hold.tsv'}:
 for x in read(R/filename):
  if x.get('decision')=='reject':globalReject[norm(x['word'])].append(x.get('reason','независимый отказ'))
for wave,files in fmap.items():
 auth=read(R/f'words-{wave}.tsv');reviews=collections.defaultdict(list);authKeys={norm(x['word']) for x in auth}
 for file in files:
  for x in read(R/file):reviews[norm(x['word'])].append(x)
 for f in ['qa.borderline-a.tsv','qa.borderline-b.tsv','qa.borderline-c.tsv','qa.borderline-d.tsv']:
  for x in read(R/f):
   if norm(x['word']) in authKeys:reviews[norm(x['word'])].append(x)
 for r in auth:
  word=r['word'].strip().upper();k=norm(word);v=visual(word);rr=reviews[k];reason=''
  if not re.fullmatch(r'[А-ЯЁ]+(?:-[А-ЯЁ]+)*',word) or k in oldKeys or v in oldVisual:reason='Историческое совпадение / некорректная форма'
  elif k in globalReject:reason='Независимый отказ в любой волне: '+' | '.join(dict.fromkeys(globalReject[k]))
  elif k in deny:reason='Смысловое совпадение: '+deny[k].get('other','')+'; '+deny[k].get('reason','')
  elif k in seen or v in vor:reason='Межволновое совпадение'
  elif not rr:missing.append((wave,word));continue
  elif any(x.get('decision')=='reject' for x in rr):reason='Независимый отказ: '+' | '.join(x['reason'] for x in rr if x.get('decision')=='reject')
  elif any(x.get('decision')!='accept' for x in rr):missing.append((wave,word));continue
  if reason:reject.append({'word':word,'wave':wave,'reason':reason});continue
  result={};changed=[]
  for m in levels:
   first=int(r[m]);second=[int(x[m]) for x in rr];level=0 if not first or 0 in second else max([first]+second)
   if m in ('mime','draw') and level==1 and (k,m) not in blinds:level=2;changed.append(f'{m}: без точного слепого попадания, не лёгкий')
   if level!=first:changed.append(f'{m}: {first}→{level}')
   result[m]=level
  if not any(result.values()):reject.append({'word':word,'wave':wave,'reason':'Ни один способ не подтверждён'});continue
  tags=set(re.split('[|,]',r.get('themes','')))&themeNames
  for x in rr:tags &= set(re.split('[|,]',x.get('themes','')))&themeNames
  if r['category'] not in catNames:raise ValueError((word,r['category']))
  if A.final:
   blocked=[]
   for f in flagWord[k]:
    p=pairs.get(f['pair_id'],{});status=f.get('status')
    if status=='reject' or p.get('decision')=='reject':blocked.append('совпадение '+f.get('other',''))
    elif status=='pending' and p.get('decision')!='distinct':blocked.append('неразобранная пара '+f.get('other',''))
   if blocked:reject.append({'word':word,'wave':wave,'reason':'; '.join(blocked)});continue
  seen.add(k);vor.add(v);accept.append({'word':word,'category':r['category'],**result,'themes':'|'.join(sorted(tags)),'wave':wave,'author_reason':r.get('rationale',''),'review_reason':' | '.join(x['reason'] for x in rr),'reviewers':'|'.join(sorted(set(x['reviewer'] for x in rr))),'changes':'; '.join(changed),'clue':r.get('clue','')})
if A.screen:
 write(R/'screened-words.tsv',accept);write(R/'screened-rejected.tsv',reject);print({'independent_review_pass':len(accept),'excluded':len(reject),'not_reviewed':len(missing),'byWave':dict(collections.Counter(r['wave'] for r in accept))});sys.exit(0)
# Only explicitly reviewed selected rows; unreviewed reserves remain excluded, reported, not counted.
assert flags or not accept,'Missing final QA pair scan';selected=read(R/A.selected);approved={norm(x['word']):x for x in accept};assert len(selected)==3730 and len({norm(x['word']) for x in selected})==3730;assert all(norm(r['word']) in approved for r in selected),'Unreviewed final word';final=[approved[norm(x['word'])] for x in selected]
rows=[];links=collections.defaultdict(list);newId={};meta=[]
for i,r in enumerate(final,1):
 id=f'cx04-{i:06d}';newId[norm(r['word'])]=id;digits=f"{r['talk']}{r['mime']}{r['draw']}00{r['blitz']}0";secret=any(r[m] for m in ('talk','mime','draw'));rows.append([id,r['word'],r['category'],digits,secret]);meta.append({'id':id,**r,'levels':digits,'secret':str(secret).lower()});
 for t in r['themes'].split('|'):
  if t:links[t].append(id)
admit={};tracks=[];trackKeys=set();songReject=[]
for source in A.songs:
 data=json.load(open(R/source));assert isinstance(data,list)
 for t in data:
  if not (1995<=int(t['year'])<=2015 and t['language']=='ru' and t.get('releaseSource') and t.get('popularitySource') and t.get('popularityEvidence')):songReject.append((source,t.get('word'),'incomplete metadata'));continue
  k=norm(t['word']);matches=byText[k];ruIds=[r['id'] for r in matches if r['id'] in ru];wordIds=[r['id'] for r in matches if r['id'] in single]
  if ruIds:id=sorted(ruIds)[0];classification='already-singing example';text=next(x['text'] for x in matches if x['id']==id)
  elif wordIds and not any(r['id'] in en for r in matches):id=sorted(wordIds)[0];classification='existing word new RU permission';text=next(x['text'] for x in matches if x['id']==id)
  elif k in newId:id=newId[k];classification='new word new RU permission';text=next(r[1] for r in rows if r[0]==id)
  else:songReject.append((source,t['word'],'No reviewed new or eligible existing ID'));continue
  if not re.fullmatch(r'[А-ЯЁ]+(?:-[А-ЯЁ]+)*',text.upper()):songReject.append((source,t['word'],'not a single word'));continue
  key=(id,t['artist'].casefold(),t['title'].casefold(),t['year']);
  if key in trackKeys:continue
  trackKeys.add(key);tier=t['difficulty'];assert tier in ('easy','medium','hard');
  if classification!='already-singing example':
   if id not in admit:admit[id]=[id,text,tier]
   elif ('easy','medium','hard').index(tier)<('easy','medium','hard').index(admit[id][2]):admit[id][2]=tier
  tracks.append({**t,'id':id,'word':text,'classification':classification})
assert tracks,'No verified music';assert len(rows)==3730
o={'parent':'d01f24c3cad29762eb225b5ec65bd1cc3e4b4d4d67f124ce65c7e623884b27a6','rows':rows,'links':dict(links),'sing':list(admit.values()),'tracks':tracks};d=APP/'content/expansion04';d.mkdir(exist_ok=True)
(d/'reviewed-source.json').write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8');write(d/'reviewed-words.tsv',meta);write(d/'rejected-candidates.tsv',reject);(R/'song-assembly-rejected.json').write_text(json.dumps(songReject,ensure_ascii=False,indent=2));print({'words':len(rows),'songs':len({t['trackId'] for t in tracks}),'tracks':len(tracks),'newSing':len(admit),'byClass':dict(collections.Counter(t['classification'] for t in tracks)),'songRejected':len(songReject),'unreviewed reserve excluded':len(missing)})
