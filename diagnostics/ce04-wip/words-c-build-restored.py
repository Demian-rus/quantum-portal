from pathlib import Path
import csv,gzip,json,sys,re,unicodedata,hashlib,io
w=Path(__file__).parent
n=lambda s:''.join(ch for ch in unicodedata.normalize('NFKC',s).casefold().replace('ё','е') if ch.isalnum())
archive={r['key'] for r in json.load(gzip.open(w/'qa.history.json.gz'))};ban=set(archive)
# Once frozen for independent review, keep the author's row even if another wave later proposes the same term.
# The final single canonical ID is chosen by the parent only after both reviews.
masked={n(row['word']) for mf in w.glob('blind-words-c-recovery-*.tsv') for row in csv.DictReader(open(mf),delimiter='\t')}
for p in [w/'qa.semantic-deny.tsv',*sorted(w.glob('words-b-restored-*.tsv')),w/'words-a.tsv',w/'words-b.tsv',w/'words-d.tsv']:
 if p.exists():
  for r in csv.DictReader(open(p),delimiter='\t'):
   wd=r.get('word') or r.get('слово') or r.get('Слово')
   if wd:
    k=n(wd)
    if p.name=='qa.semantic-deny.tsv' or k not in masked:ban.add(k)
# Filter out obvious rare specialist terms, inappropriate concepts and doublets before independent QA.
narrow='апофема эксикатор флексия генезис бериллий ниобий аппроксимация кинетика термопара обтачка галун пригонка рондат фал рангоут реторта бюретка слоевище клекотать чехлить ограждение рифмоваться хрипеть водоснабжение адресат бельведер диагональный налево'.split()
ban.update(map(n,narrow))
rows={};partmap={};blocked=[]
for src in sorted(w.glob('words-c-recovered-*.part')):
 for line in src.read_text().splitlines():
  if not line:continue
  if line.startswith('# '):
   cat,theme=line[2:].split();cat='everyday' if cat=='society' else cat;continue
  for x in line.split('|'):
   if ':' not in x:continue
   tok,clue=x.split(':',1);word,levels=tok.strip().split('~');word=word.upper();k=n(word)
   if k in ban or k in rows or not re.fullmatch('[А-ЯЁ]+',word):blocked.append((word,'prior/semantic/duplicate/specialist'));continue
   assert len(levels)==4 and all(c in '0123' for c in levels) and clue
   rows[k]=[word,cat,*levels,'' if theme=='-' else theme,clue];partmap[k]=src.stem
def save(p,fields,table):
 stream=io.StringIO();s=csv.writer(stream,delimiter='\t',lineterminator='\n');s.writerow(fields);s.writerows(table);tmp=p.with_suffix(p.suffix+'.tmp');tmp.write_text(stream.getvalue());tmp.replace(p)
def blind(c):return [hashlib.sha256(('ce04c|'+c).encode()).hexdigest()[:12],c]
save(w/'words-c.tsv',['word','category','talk','mime','draw','blitz','themes','rationale'],rows.values())
save(w/'blind-words-c.tsv',['token','word'],[blind(v[0]) for v in rows.values()])
for i in range(1,20):
 group=[blind(v[0]) for k,v in rows.items() if partmap[k]==f'words-c-recovered-{i:02}']
 mask=w/f'blind-words-c-recovery-{i:02}.tsv'
 if group and not mask.exists():save(mask,['token','word'],group)
print('proposed after exclusion',len(rows),'removed',len(blocked),'per file',{f:sum(v==f for v in partmap.values()) for f in set(partmap.values())})

