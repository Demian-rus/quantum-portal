'use strict';
// Reviewed presentation metadata only. Never used to select, validate, award or persist a condition.
const QuipModifierCards=(()=>{
 const normalize=s=>String(s??'').toLocaleUpperCase('ru').replace(/Ё/g,'Е').replace(/[^А-ЯA-Z0-9]+/g,' ').trim();
 const words=s=>String(s).toLocaleUpperCase('ru').match(/[А-ЯЁ]+/gu)||[];
 const examples=[
 ['Зонт','Его раскрывают во время дождя'],['Луна','Светит ночью'],['Снег','Белый, холодный, быстро тает'],['Книга','На страницах написаны истории'],
 ['Кошка','Ловит мышей'],['Собака','Лает и виляет хвостом'],['Солнце','Греет землю'],['Лёд','Замёрзшая вода'],['Ветер','Качает ветки'],['Река','Течёт к морю'],
 ['Лошадь','На ней ездят верхом'],['Пчела','Собирает сладкий нектар'],['Рыба','Плавает под водой'],['Часы','Показывают время'],['Карандаш','Им пишут'],
 ['Мыло','Им моют руки'],['Молоток','Им забивают гвозди'],['Лампа','Даёт свет'],['Термос','Сохраняет тепло'],['Мяч','Прыгает по полу'],
 ['Дождь','Льётся с неба'],['Роза','Цветок с шипами'],['Гриб','Растёт в лесу'],['Пылесос','Убирает пыль'],['Шапка','Греет голову'],
 ['Санки','Едут с горы'],['Ключ','Открывает замок'],['Дверь','Ведёт в комнату'],['Лист','Зеленеет весной'],['Лодка','Плывёт по реке'],
 ['Игла','Шьют нитью'],['Хлеб','Едят утром'],['Сыр','Едят с хлебом'],['Утка','Крякает'],['Жаба','Прыгает'],['Лиса','Рыжая'],
 ['Сова','Ухает'],['Слон','Большой хобот'],['Кит','Огромный'],['Огонь','Жжёт'],['Ёж','Колючий'],['Буря','Шумит'],['Туча','Серая'],
 ['Мороз','Щиплет щёки'],['Песня','Её поют'],['Газета','Её читают'],['Чай','Тёплый напиток'],['Море','Волны'],['Ночь','Темно'],
 ['Гора','Высокая'],['Лимон','Кислый'],['Аромат','Запах'],['Цветы','Пахнут'],['Берёза','Белый ствол'],['Гитара','Звучит'],['Соль','Солёная'],
 ['Айсберг','Плывущий лёд'],['Телефон','Звонит'],['Фонарь','Освещает дорогу'],['Лыжи','Скользят'],['Компот','Сладкий'],['Диван','На нём сидят'],
 ['Фен','Сушит'],['Кровать','На ней спят'],['Колокольчик','Звенит'],['Зебра','Полосатая'],['Бочка','Ёмкость'],['Ворона','Каркает'],
 ['Жираф','Длинная шея'],['Червяк','Ползёт'],['Улитка','Медленная'],['Дом','Жилище'],['Пчёлы','Жужжат'],['Тень','Темнеет'],
 ['Бант','Украшение'],['Горох','Зелёный'],['Ручей','Бежит'],['Рюкзак','Носят на спине'],['Медведь','Спит зимой'],['Лестница','Ступени']
 ];
 // Pairs of primary examples for each allowed starting letter. Also useful in the prohibition bank.
 const startBank={
 В:[['Дверь','Ведёт в комнату'],['Птица','Высоко летает']],
 Д:[['Лампа','Даёт свет'],['Месяц','Долго виден ночью']],
 Е:[['Санки','Едут с горы'],['Книга','Её читают']],
 З:[['Мороз','Зимой щиплет щёки'],['Телефон','Звонит в кармане']],
 И:[['Карандаш','Им пишут'],['Ложка','Используют за обедом']],
 К:[['Ветер','Качает ветки'],['Мяч','Круглый и упругий']],
 Л:[['Кошка','Ловит мышей'],['Самолёт','Летает над землёй']],
 М:[['Гриб','Мокнет под дождём'],['Лимон','Много кислого сока']],
 Н:[['Кровать','На ней спят'],['Луна','Ночью светит']],
 О:[['Ключ','Открывает замок'],['Кит','Огромный и водный']],
 П:[['Рыба','Плавает под водой'],['Мяч','Прыгает по полу']],
 Р:[['Цветок','Растёт в саду'],['Утюг','Разглаживает одежду']],
 С:[['Пчела','Собирает нектар'],['Луна','Светит ночью']],
 Т:[['Река','Течёт к морю'],['Чай','Тёплый напиток']],
 У:[['Сова','Ухает ночью'],['Пылесос','Убирает пыль']],
 Ч:[['Мёд','Часто кладут в чай'],['Календарь','Числа и месяцы']]
 };
 // For alternating starts, each pair has two coherent sequences about one independent teaching word.
 const alternates={
 'КС':[['Мяч','Круглый','Скачет','Катится'],['Зонт','Купол','Спасает от дождя','Крепкая ручка']],
 'МП':[['Лодка','Маленькая','Плывёт','Может перевозить людей'],['Ручка','Маленькая','Пишет','Много чернил']],
 'ТН':[['Луна','Тускло светит','Ночью видна','То круглая, то тонкая'],['Чай','Тёплый напиток','Наливают в чашку','Терпкий вкус']],
 'ВО':[['Ключ','Вставляют в замок','Открывает дверь','Вращают рукой'],['Шапка','В мороз надевают','Очень тёплая','Вязаная']],
 'ПС':[['Луна','Появляется ночью','Светит','Похожая на круг'],['Лодка','Плывёт','Среди волн','Перевозит людей']],
 'ОК':[['Зонт','Открывают в дождь','Купол над головой','От воды защищает'],['Мяч','Округлый','Катится','Отскакивает от пола']],
 'ЧД':[['Чайник','Часто на кухне','Даёт горячую воду','Чаще с ручкой'],['Книга','Читают вечером','Держат в руках','Читают по страницам']],
 'ИЕ':[['Книга','Интересная история','Её читают','Из бумаги'],['Ложка','Используют за столом','Ею едят суп','Из металла']],
 'РУ':[['Пылесос','Работает от электричества','Убирает пыль','Ревёт при работе'],['Река','Рядом берега','Уходит к морю','Разливается весной']],
 'ЛЗ':[['Снег','Лежит на земле','Зимой падает','Лёгкие хлопья'],['Кошка','Ловит мышей','Зелёные глаза','Ласково мурлычет']],
 'ДП':[['Лампа','Даёт свет','Помогает читать','Дома на столе'],['Мяч','Дети играют','Прыгает','Держат руками']],
 'УВ':[['Пылесос','Убирает пыль','Включают в розетку','У него шланг'],['Сова','Ухает','Видит ночью','Улетает бесшумно']]
 };
 const bank=[...examples,...Object.values(startBank).flat()];
 function excluded(c){return [...new Set([c?.word,...(c?.blitzWords||[])].map(normalize).filter(Boolean))];}
 function safe(text,c){const value=' '+normalize(text)+' ';return !excluded(c).some(w=>value.includes(' '+w+' '));}
 function sample(rows,c,predicate=()=>true){
   return rows.find(row=>predicate(row)&&safe(row.join(' '),c));
 }
 const lesson=row=>row?'Для «'+row[0]+'»: «'+row.slice(1).join('» → «')+'».':'';
 function dynamic(r,c){
  const p=r.params||{},a=p.letters||[],s=a.join(', '),kind=r.id;
  const startBan=kind==='g01-initial-one'||kind==='g01-initial-two'||kind==='g01-initial-three'||kind==='gp-blitz-initial-pair'||kind==='g01-opponent-letter';
  if(kind==='gp-blitz-switch-method'){
   const names={talk:'слова',draw:'рисунок',mime:'жесты'},m=(p.methods||['talk','draw','talk']).map(x=>names[x]);
   return ['После успеха: '+m.join(' → '),'После каждого угаданного слова переключайся на следующий способ. При переносе стадия не меняется.','Первая попытка — '+m[0]+', после успеха — '+m[1]+', после следующего — '+m[2]+'.'];
  }
  if(kind==='g01-opponent-letter'&&!p.selected)return ['Соперники выбирают букву','Выберите одну из указанных букв до открытия ответа. Исполнитель не сможет начинать слова с неё.','Выбрана «'+(p.choices?.[0]||'К')+'»: первое слово каждой подсказки и остальные слова не начинаются на неё.'];
  if(startBan){
   const letters=kind==='g01-opponent-letter'?[p.selected]:a,ls=letters.join(', ');
   const paired=c?.conditions?.some(x=>x.id==='v2-hands-still');
   const row=sample(bank,c,row=>words(row[1]).every(w=>!letters.includes(w[0])));
   return ['Не начинай слова на '+ls+(kind==='gp-blitz-initial-pair'?' весь Блиц':''),'Ни одно слово подсказки не начинается с '+ls+'. В середине слова эти буквы разрешены.'+(kind==='gp-blitz-initial-pair'?' Правило действует всю серию.':''),lesson(row)+(paired?' Объясняй без жестов.':'')];
  }
  if(kind==='v2-no-r'||kind==='g01-no-vowel'||kind==='g01-no-either'){
   const letters=a.length?a:['Р'],ls=letters.join(', '),paired=c?.conditions?.some(x=>x.id==='v2-nouns-only');
   const row=paired?sample([['Осень','Лес, листья, дождь'],['Зима','Снег, лёд, санки']],c,row=>words(row[1]).every(w=>letters.every(l=>!w.includes(l)))):sample(bank,c,row=>words(row[1]).every(w=>letters.every(l=>!w.includes(l))));
   return ['Без '+ls+' в любом месте слова','Ни в одном произнесённом слове не должно быть '+ls+'.'+(kind==='g01-no-vowel'?' Е и Ё различаются.':''),lesson(row)];
  }
  if(kind==='g01-no-ending'){
   const row=sample(bank,c,row=>words(row[1]).every(w=>!a.includes(w.at(-1))));
   return ['Не заканчивай слова на '+s,'Последняя буква каждого слова подсказки, включая служебные, не должна совпадать с '+s+'.',lesson(row)];
  }
  if(kind==='g01-clue-initial'){
   return ['Начинай подсказку на '+s,'Первое слово каждой самостоятельной подсказки начинается с '+s+'. Другие слова свободны.',lesson(sample(startBank[a[0]]||[],c))];
  }
  if(kind==='g01-alternate-initials'){
   return ['Начинай по очереди: '+a.join(' → '),'Первое слово каждой реплики следует циклу '+a.join(' → ')+' → '+a[0]+'.',lesson(sample(alternates[a.join('')]||[],c))];
  }
  return null;
 }
 function staticExample(entry,c){
   const candidates=entry[2].map(e=>{const [key,example]=e.includes('~')?e.split('~'):[null,e];return [key,example]});
   const selected=candidates.find(([k,e])=>safe((k||'')+' '+e,c));
   if(!selected)return ''; // Fail closed rather than show the active answer.
   return (selected[0]?'Для «'+selected[0]+'»: ':'')+selected[1];
 }
 function describe(r,c={}){
  if(!r)return null;
  let card=dynamic(r,c),entry=QUIP_MODIFIER_CARD_DATA[r.id];
  if(!card&&entry)card=[entry[0],entry[1],staticExample(entry,c)];
  if(!card)return null;
  if(r.id==='gp-mime-loop'&&c.conditions?.some(x=>x.id==='v2-neutral-face'))card[2]+=' Сохраняй нейтральное выражение лица.';
  if(r.id==='v2-nouns-only'&&c.conditions?.some(x=>x.id==='v2-no-r'))card[2]=lesson(sample([['Осень','Лес, листья, дождь'],['Зима','Снег, лёд, санки']],c));
  if(r.id==='v2-hands-still'&&c.conditions?.some(x=>x.id==='g01-initial-one'))card[2]=dynamic(c.conditions.find(x=>x.id==='g01-initial-one'),c)[2];
  if(['v2-straight','v2-other-hand'].includes(r.id)&&c.conditions?.some(x=>x.id!==r.id&&['v2-straight','v2-other-hand'].includes(x.id)))card[2]=safe('Неведущей рукой нарисуй ромб из прямых отрезков.',c)?'Неведущей рукой нарисуй ромб из прямых отрезков.':'Неведущей рукой начерти треугольник прямыми линиями.';
  return {title:card[0],rule:card[1],example:card[2],actor:r.actor||'performer'};
 }
 function roundRules(c){
   if(!c||!c.complication&&!c.conditions?.length)return [];
   if(c.modifierVersion===3)return Array.isArray(c.conditions)?c.conditions:[];
   if(c.modifierVersion===2&&c.complicationId){
     const old=QUIP_MODIFIERS_V2.find(r=>r.id===c.complicationId);
     if(old&&(old.text===c.complication||CONDITION_PRESENTATION[c.complicationId]?.sources.includes(c.complication)))return [{id:old.id,actor:old.actor,params:old.id==='v2-no-r'?{letters:['Р']}:{}}];
   }
   return [];
 }
 function short(c){
  const rs=roundRules(c);
  return rs.length?rs.map(r=>describe(r,c)?.title||'').filter(Boolean).join(' · '):c?.complication||'';
 }
 function historical(text){const row=QUIP_MODIFIERS_V2.find(r=>r.text===text||CONDITION_PRESENTATION[r.id]?.sources.includes(text));return row?describe({...row,params:row.id==='v2-no-r'?{letters:['Р']}:{}})?.title||text:text;}
 return Object.freeze({describe,roundRules,short,historical,excluded,normalize});
})();
