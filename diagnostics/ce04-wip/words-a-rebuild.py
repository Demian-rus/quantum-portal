from pathlib import Path
import csv,gzip,json,os,sys,hashlib,hmac,random,re,unicodedata
p=Path(__file__).parent
norm=lambda w:re.sub('[^а-яa-z0-9]','',unicodedata.normalize('NFKC',w.lower()).replace('ё','е'))
idx=json.load(gzip.open(p/'qa.history.json.gz','rt')); old={v['key'] for v in idx}; indexnames={v['text'].lower() for v in idx}
lemmaOld=set();lemma=lambda w:norm(w)
try:
 sys.path.insert(0,'/tmp/ce04-worddeps');import pymorphy3
 m=pymorphy3.MorphAnalyzer();lemma=lambda w:norm(m.parse(w)[0].normal_form)
 lemmaOld={lemma(w) for w in indexnames if re.fullmatch('[а-яё]+',w)}
except ImportError:pass
def trs(f):
 with f.open() as fp:return list(csv.DictReader(fp,delimiter='\t'))
confirmed=trs(p/'blind-words-a01a02-recovered.tsv'); masked={norm(r['word']) for r in confirmed}
def table(fn,heads,rows):
 with (p/fn).open('w',newline='') as f:
  s=csv.DictWriter(f,heads,delimiter='\t',lineterminator='\n');s.writeheader();s.writerows(rows)
data={}; drops=[]
banned=set('турман буйабес бражник гольян сумах иссоп чирок пава микропереключатель зуёк овсяница пиния коростель пикша нетопырь топорик копра каплун коровяк горечавка лобелия коноплянка крачка лазоревка канюк бородач зебу финвал лошак мерин прусак граб камелия вербена барвинок гикори пажитник аконит померанец олеандр филей цанга толкатель шток цеп палисад овин потир реликварий горновой вальцовщик титровальщик ландшафтник варщик фок фал шканцы гюйс пакгауз ялик джем-сейшен шерри'.split())
# Cross-wave masks only: never use another author's ratings.
peers=set()
for glob in ['blind-words-b*.tsv','masked-b01b02b03-from-independent-view.tsv','blind-words-c*.tsv','blind-words-d*.tsv','blind-words-e*.tsv','blind-words-f*.tsv']:
 for pf in p.glob(glob):
  for row in trs(pf):
   if row.get('word'):peers.add(norm(row['word']))
retained=set(masked)
for pf in p.glob('blind-words-a-new-*.tsv'):
 for row in trs(pf):retained.add(norm(row['word']))
synStop={norm(x) for x in 'богоматерь отжать прищемить стряхивать обернуть обуздать оборотить передвижение презент домашка шильдик рюш кейс грамм граммчик богоматерь штопальщик'.split()}
synStop.update(norm(r['word']) for r in trs(p/'qa.semantic-deny.tsv')) if (p/'qa.semantic-deny.tsv').exists() else None
for f in sorted(p.glob('words-a-*.part'),key=lambda f:(not 'recovered-0' in f.name,f.name)):
 for l in f.read_text().splitlines():
  if not l or l.startswith('#'):continue
  if l.startswith('@ '):
   _,cat,lev,tags,rs=l.split(' ',4);continue
  for ent in l.split(';'):
   ent=ent.strip()
   if not ent:continue
   tok,sep,clue=ent.partition(':');w,_,v=tok.partition('/');k=norm(w)
   if 'recovered-0' in f.name and k not in masked:continue
   if k in data:continue
   if k not in retained and (k in peers or k in synStop):drops.append((w,'другая редакционная волна или смысловой отвод'));continue
   if k in old or k in banned or (k not in masked and lemma(w) in lemmaOld):drops.append((w,'история/лемма/отказ'));continue
   lv=v or lev
   lv={"кладбище":"1011","червь":"2012","ворона":"2012","труп":"2202"}.get(w,lv)
   assert len(lv)==4 and set(lv)<=set('0123') and re.fullmatch(r'[а-яё]+(?:-[а-яё]+)*',w) and len(clue)>2,(w,lv,clue)
   data[k]=dict(word=w,category=cat,talk=lv[0],mime=lv[1],draw=lv[2],blitz=lv[3],themes='' if tags=='-' else '|'.join('cx-'+t for t in [{'work':'professions','technology':'tech','everyday':'home','literature':'creativity'}.get(t,t) for t in tags.split('|') if t not in ('science','animals','cinema')]),clue=clue,rationale=rs)
table('words-a.tsv',list(next(iter(data.values()))),data.values())
tk=lambda w:hmac.new(b"CE04-lampion-stone-A-private",w.encode(),'sha256').hexdigest()[:12]
seen=set(masked)
for f in sorted(p.glob('blind-words-a-new-*.tsv')):
 for r in trs(f):seen.add(norm(r['word']))
fresh=[dict(token=tk(d['word']),word=d['word']) for k,d in data.items() if k not in seen]
if len(sys.argv)>1 and fresh:
 random.Random(9714).shuffle(fresh);table('blind-words-a-new-'+sys.argv[1]+'.tsv',['token','word'],fresh)
print('author',len(data),'restored',len(masked.intersection(data.keys())),'unrestored',sorted(masked-set(data)),'new-unissued',len(fresh),'drops',len(drops))



