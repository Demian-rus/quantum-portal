#!/usr/bin/env python3
"""Create Excel input only from final reviewed files and actual QA receipts."""
import collections,csv,json,pathlib,sys,gzip
R=pathlib.Path(__file__).parent;app=R.parent/'quip-ce04'/'party-game';d=app/'content/expansion04';p=d/'reviewed-source.json';assert p.exists(),'final payload missing'
source=json.load(p.open());assert len(source['rows'])==3730
before=json.load((R/'qa.v134.summary.json').open());after=json.load((R/'qa.v135.summary.json').open());assert [before['counts']['general']['unique'],after['counts']['general']['unique']]==[26270,30000];assert [before['singleEligible'],after['singleEligible']]==[16349,20079]
read=lambda p:list(csv.DictReader(p.open(encoding='utf-8-sig',newline=''),delimiter='\t')) if p.exists() else []
words=read(d/'reviewed-words.tsv');assert len(words)==3730 and {x['id'] for x in words}=={x[0] for x in source['rows']}
newIds={x[0] for x in source['rows']};tracks=source['tracks'];trackset={(x['artist'].casefold(),x['title'].casefold(),x['year']) for x in tracks};admit=source['sing'];tests=json.load((R/'final-test-receipts.json').open());assert tests['finalSHA'] and tests['ciComplete'];
summary=[['Показатель','Было v134','Стало v135','Изменение'],['Общий словарь',26270,30000,3730],['Одиночные слова',16349,20079,3730],['Напой RU',before['singUnion']['sing//ru'],after['singUnion']['sing//ru'],after['singUnion']['sing//ru']-before['singUnion']['sing//ru']],['Напой EN',before['singUnion']['sing//en'],after['singUnion']['sing//en'],after['singUnion']['sing//en']-before['singUnion']['sing//en']],['Напой смешанный',before['singUnion']['sing//mix'],after['singUnion']['sing//mix'],after['singUnion']['sing//mix']-before['singUnion']['sing//mix']],['Новые permission','',len(admit),'Не все увеличивают общую колоду'],['Из них новые word ID','',sum(x[0] in newIds for x in admit),'Учитываются один раз'],['Различные подтверждённые треки 1995–2015','',len(trackset),'Трек с разными словами считается один раз'],['Дополнительные примеры на прежние темы','',sum(x['classification']=='already-singing example' for x in tracks),'+0 к словарю'],['Версия','quip@9','quip@10','v135'],['SHA кандидата','34c3306554dccb751d3cb0880fd3cf386bdd6457',tests['finalSHA'],'Main/Pages без изменений'],['Ограничение','Редакторская симуляция, не человеческий опрос','В облаке, не физический телефон','']]
for mode in ['sing','secret/sing']:
 for tier in ['easy','medium','hard']:
  key=('sing//'+tier+'/ru') if mode=='sing' else ('secret/sing/'+tier+'/ru');a=before['sing'][key];b=after['sing'][key];summary.append([mode+' RU '+tier,a,b,b-a])
wordRows=[['ID','Слово','Категория','Подборки','Волна','Авторская смысловая опора','Рецензент','Независимая причина']]+[[x['id'],x['word'],x['category'],x['themes'],x['wave'],x['author_reason'],x['reviewers'],x['review_reason']] for x in words]
difficulty=[['ID','Слово','Слова','Жесты','Нарисуй','Блиц','Секретка','Изменения независимой оценки','Обоснование']]+[[x['id'],x['word'],x['talk'],x['mime'],x['draw'],x['blitz'],x['secret'],x['changes'],x['review_reason']] for x in words]
blind=[['Слово/токен','Режим','Сценка/ассоциация','Первый ответ','Альтернативы','Точный ответ','Решение','Рецензент']]
for x in read(d/'blind-review.tsv'):
 blind.append([x.get('word') or x.get('token'),x.get('mode'),x.get('clue'),x.get('guess') or x.get('first_title'),x.get('alternatives'),x.get('exact'),x.get('decision'),x.get('reviewer')])
assert len(blind)>1,'No blind evidence'
legacy=json.load((R/'qa.legacy-duplicate-clusters.json').open());dups=[['Тип','Слово','Сопоставление','ID','Сигнал','Решение','Причина','Рецензент']]
for x in read(d/'duplicate-decisions.tsv'):dups.append(['Новая проверка',x.get('word'),x.get('other'),x.get('other_ids'),x.get('signal'),x.get('decision') or x.get('status'),x.get('reason'),x.get('reviewer')])
for x in legacy:
 dups.append(['Историческое межтиповое совпадение',str(x.get('key','')) if isinstance(x,dict) else str(x),'',json.dumps(x,ensure_ascii=False),'межтиповой','оставлено исторически','Старые ID не удаляются','QA'])
reject=[['Слово','Волна','Причина']]+[[x.get('word'),x.get('wave'),x.get('reason')] for x in read(d/'rejected-candidates.tsv')]
themes=[['Подборка','Было','Стало','Прирост']]
for key,v in before['counts'].items():
 if key=='general':continue
 b=v['unique'];a=after['counts'][key]['unique'];themes.append([key,b,a,a-b])
assert len(themes)==39
songrows=[['Тема','ID','Исполнитель','Название','Год','Язык','Класс','Уровень','Форма названия','Слепая ассоциация','Подтверждение выпуска','Источник выпуска','Признак популярности','Источник популярности','Ранее записанный пример']]
for x in tracks:songrows.append([x['word'],x['id'],x['artist'],x['title'],x['year'],x['language'],x['classification'],x['difficulty'],x.get('titleForm') or x.get('titleWord'),x.get('blindEvidence') or x.get('blindFirstTitle') or x.get('blindProvenance'),x.get('releaseEvidence'),x['releaseSource'],x['popularityEvidence'],x['popularitySource'],x.get('previousSource',False)])
access=[['ID','Слово','Слова','Жесты','Рисунок','Блиц','Секретка','Напой RU','Одиночный фильтр']];singIDs={x[0]:x[2] for x in admit}
for x in source['rows']:access.append([x[0],x[1],x[3][0],x[3][1],x[3][2],x[3][5],x[4],singIDs.get(x[0],''),'Да'])
testRows=[['Проверка','Результат','Доказательство/точный параметр','Ограничение']]+[[x['name'],x['result'],x.get('evidence'),x.get('limitation','')] for x in tests['checks']];assert len(testRows)>1
out={'summary':summary,'words':wordRows,'difficulty':difficulty,'blind':blind,'duplicates':dups,'rejected':reject,'themes':themes,'songs':songrows,'access':access,'tests':testRows};(R/'report-data.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf-8');print({k:len(v)-1 for k,v in out.items()})
