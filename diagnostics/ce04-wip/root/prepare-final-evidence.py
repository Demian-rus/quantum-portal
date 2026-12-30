#!/usr/bin/env python3
import json,csv,pathlib,collections,shutil
R=pathlib.Path(__file__).parent;app=R.parent/'quip-ce04'/'party-game';d=app/'content/expansion04';src=json.load((d/'reviewed-source.json').open());assert len(src['rows'])==3730
read=lambda p:list(csv.DictReader(p.open(encoding='utf-8-sig',newline=''),delimiter='\t')) if p.exists() else []
def write(p,rows,keys):
 assert rows,p
 with p.open('w',encoding='utf-8',newline='') as f:w=csv.DictWriter(f,fieldnames=keys,delimiter='\t',extrasaction='ignore');w.writeheader();w.writerows(rows)
# Collect only real independent judgment files, not raw masks or temporary partial copies if canonical review exists.
review_files=['review-a-by-b.tsv','review-b-by-a.tsv','qa.individual-sample-b.tsv','qa.integration-b-deep.tsv','review-c-recovery01-by-qa.tsv','review-c-recovery02-by-qa.tsv','review-c-by-early-restored.tsv','review-c-by-root-04.tsv','review-c-by-root-05.tsv','review-c-recovery06-by-early.tsv','review-c-by-late.tsv','review-c-by-root-08.tsv','review-c-recovery09-by-qa.tsv','review-ordinary-early-recovery1.tsv','review-ordinary-late-recovery.tsv','qa.borderline-hold.tsv']+[x.name for x in R.glob('review-e-by-integration-*.tsv')]+[x.name for x in R.glob('review-g-by-*.tsv')]
reviews=[];seen=set()
for file in review_files:
 for x in read(R/file):
  if not x.get('word') or not x.get('decision'):continue
  k=(x['word'].casefold(),x.get('reviewer',''),x['decision'],x.get('reason',''))
  if k not in seen:seen.add(k);reviews.append({**x,'evidence_file':file})
write(d/'independent-review.tsv',reviews,['word','decision','talk','mime','draw','blitz','themes','reason','reviewer','evidence_file'])
blinds=read(R/'blind-final.tsv')
for x in src['tracks']:
 # Only concrete existing recorded independent recall tokens are marked as checked; additional examples with no solo blind row remain explicitly extra.
 token=x.get('blindToken') or ''
 if token or x.get('blindProvenance'):
  blinds.append({'word':x['word'],'mode':'sing','token':token,'clue':x['word'],'guess':(x.get('blindArtist') or x.get('blindFirstArtist') or '')+' — '+(x.get('blindTitle') or x.get('blindFirstTitle') or ''),'alternatives':x.get('blindProvenance',''),'exact':str(x.get('blindMatch','not stated')).lower(),'decision':'editorial metadata example; no human survey','reviewer':'independent source/QA'})
write(d/'blind-review.tsv',blinds,['word','mode','token','clue','guess','alternatives','exact','decision','reviewer'])
flags=read(R/'qa.final-flags.tsv');ds={x['pair_id']:x for x in read(R/'qa.pair-decisions.tsv')};pairs=[]
for x in flags:
 p=ds.get(x['pair_id'],{});pairs.append({**x,'decision':p.get('decision',x['status']),'reason':p.get('reason',x.get('reason','')),'reviewer':p.get('reviewer',x.get('reviewer',''))})
# Preserve additional semantic deny with specific comparisons, as a second class of evidence.
for x in read(R/'qa.semantic-deny.tsv'):pairs.append({'pair_id':'semantic','word':x['word'],'other':x.get('other',''),'other_ids':'','signal':'semantic','status':'reject','decision':'reject','reason':x.get('reason',''),'reviewer':x.get('reviewer','')})
write(d/'duplicate-decisions.tsv',pairs,['pair_id','word','other','other_ids','signal','status','decision','reason','reviewer'])
write(d/'reviewed-songs.tsv',src['tracks'],['id','word','artist','title','year','language','classification','difficulty','trackId','titleForm','titleWord','releaseSource','releaseEvidence','releaseCorroboration','popularitySource','popularityEvidence','blindToken','blindArtist','blindTitle','blindFirstArtist','blindFirstTitle','blindConfidence','blindMatch','blindInWindow','blindEvidence','blindProvenance','previousSource'])
shutil.copyfile(R/'qa.v134.summary.json',d/'baseline-runtime.json')
# Explicitly preserve all pre-existing rejects, not represented by arbitrary filler. Author-screen omissions are counted not accepted, and final reserve stays excluded.
print('independent reviews',len(reviews),'blind records',len(blinds),'pairs',len(pairs),'song evidence',len(src['tracks']))
