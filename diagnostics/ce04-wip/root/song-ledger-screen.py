import json,gzip,collections,re,unicodedata,pathlib,sys
r=pathlib.Path(__file__).parent
norm=lambda s:''.join(c for c in unicodedata.normalize('NFKC',str(s)).casefold().replace('ё','е') if c.isalnum())
reach=json.load(gzip.open(r/'qa.v134.reachable.json.gz','rt'));single=set(json.load(gzip.open(r/'qa.v134.single.json.gz','rt')));sing=json.load(gzip.open(r/'qa.v134.sing.json.gz','rt'));ru=set(sing['sing//ru']);en=set(sing['sing//en']);ids={q['id']:q for q in reach};by=collections.defaultdict(list)
for q in reach:
 if q.get('text'):by[norm(q['text'])].append(q['id'])
paths=list(r.glob('songs-early.restore-validated*.json'))+list(r.glob('songs-early.restore-extra*.json'))+[r/'songs-late.final.json'];entries=[];rem=[];tracks=set()
for p in paths:
 if not p.exists():continue
 for q in json.load(open(p)):
  w=q['word'];y=q['year'];k=norm(w);a=q.get('existingId') or q.get('availableCardId');match=by[k];cls=None
  if not (isinstance(y,int) and 1995<=y<=2015 and q.get('language')=='ru' and q.get('releaseSource') and q.get('popularitySource') and q.get('popularityEvidence')):rem.append((p.name,w,q.get('title'),'missing metadata'));continue
  if a in ru and norm(ids[a]['text'])==k:cls='extra';active=a
  elif a in single and norm(ids[a]['text'])==k and not set(match)&en:cls='admission';active=a
  elif set(match)&ru:cls='extra';active=sorted(set(match)&ru)[0]
  elif set(match)&single and not set(match)&en:cls='admission';active=sorted(set(match)&single)[0]
  elif 'new' in q.get('classification','') and ('word' in q.get('classification','')):cls='new_word_pending';active=None
  else:rem.append((p.name,w,q['title'],'not compatible with reachable active v134 IDs'));continue
  if not re.fullmatch('[А-ЯЁа-яё]+(?:-[А-ЯЁа-яё]+)*',w):rem.append((p.name,w,q['title'],'not single word'));continue
  t=(norm(q['artist']),norm(q['title']),y);tracks.add(t)
  entries.append({**q,'rootScreen':cls,'activeId':active,'sourcefile':p.name})
print({'verified_tracks_unique':len(tracks),'linked_records':len(entries),'class':dict(collections.Counter(x['rootScreen'] for x in entries)),'new_permissions_distinct':len({x['activeId'] for x in entries if x['rootScreen']=='admission'}),'pending_new_words':len({norm(x['word']) for x in entries if x['rootScreen']=='new_word_pending'}),'rejected_or_archive':len(rem)})
(r/'songs-screen.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2));(r/'songs-screen-rejected.json').write_text(json.dumps(rem,ensure_ascii=False,indent=2))
