'use strict';
// GP01 rule source (new matches only). No speech recognition, DOM access, shuffled
// global state or dictionary mutation. Text and parameters travel in the round snapshot.
const QuipGameplayWords=(()=>{
  // Each position is evaluated separately. 1 = lighter ban, 2 = ordinary ban,
  // c = only as a companion to a meaningful initial ban, 0 = not offered.
  // Last column: tested natural beginning of a complete clue (not every spoken word).
  const alphabet=Object.freeze([
    ['А','2','2','2',false],['Б','1','1','0',false],['В','2','2','0',true],
    ['Г','1','0','0',false],['Д','1','1','0',true],['Е','c','2','2',true],
    ['Ё','0','0','0',false],['Ж','1','0','0',false],['З','1','0','0',true],
    ['И','2','2','2',true],['Й','0','0','1',false],['К','2','2','1',true],
    ['Л','1','1','0',true],['М','2','1','2',true],['Н','2','2','1',true],
    ['О','2','2','2',true],['П','2','2','0',true],['Р','1','1','1',true],
    ['С','2','2','0',true],['Т','1','2','2',true],['У','1','1','2',true],
    ['Ф','c','0','0',false],['Х','c','0','0',false],['Ц','0','0','0',false],
    ['Ч','c','0','0',true],['Ш','c','0','0',false],['Щ','0','0','0',false],
    ['Ъ','0','0','0',false],['Ы','0','1','1',false],['Ь','0','0','0',false],
    ['Э','c','0','0',false],['Ю','0','0','1',false],['Я','c','1','2',false],
  ].map(([letter,initial,any,ending,clueStart])=>Object.freeze({letter,initial,any,ending,clueStart})));
  const guide=Object.freeze({
    positions:'Считаем буквы в написании произнесённых слов, а не звуки. Е и Ё различаются по словарному написанию: в слове «лёд» есть Ё, но нет Е. Никакой записи голоса.',
    words:'Предлоги, союзы, частицы и местоимения тоже слова. При подсчёте слов часть, написанная через дефис, не отделяется; дефис не буква. Исключения прямо названы в правиле.',
    clue:'Подсказка — одна законченная реплика объясняющего. Для обязательного начала и чередования проверяют первое слово каждой реплики, а не начало каждого слова. Название ответа и однокоренные слова по-прежнему запрещены.',
    chain:'Ищи справа налево последнюю букву последнего слова предыдущей подсказки, пропуская Ъ, Ы, Ь и Й. Если пригодной буквы в этом слове нет, возьми предыдущее слово; если и его нет, начни цепочку заново.',
  });
  const letters=str=>[...str], tier=which=>alphabet.filter(r=>which(r)).map(r=>r.letter);
  const initials=tier(r=>['1','2'].includes(r.initial)), starts=tier(r=>r.clueStart);
  const lists={
    one:initials.map(l=>[l]),
    two:'МП СВ ДЛ КБ ТН РГ ПХ КШ ВЧ МФ СЯ ПЕ НЭ ЖУ ЗД ИТ АЛ ОГ'.split(' ').map(letters),
    three:'СКВ КМП БГТ АДЛ ЗНУ ЖМП ВЛХ КЧР МСФ ИТШ ДПЕ НРЯ КПЭ ОГТ'.split(' ').map(letters),
    contains:tier(r=>r.any!=='0'&&!'АЕЁИОУЫЭЮЯ'.includes(r.letter)).map(l=>[l]),
    vowel:tier(r=>r.any!=='0'&&'АЕЁИОУЫЭЮЯ'.includes(r.letter)).map(l=>[l]),
    start:starts.map(l=>[l]),
    either:'ЛМ РБ ДВ КР ТБ НМ КД ПБ СЛ'.split(' ').map(letters),
    end:tier(r=>r.ending!=='0').map(l=>[l]),
    alternate:'КС МП ТН ВО ПС ОК ЧД ИЕ РУ ЛЗ ДП УВ'.split(' ').map(letters),
    opponent:'БГД ЖЗЛ РТУ ВКМ НПС АИО'.split(' ').map(letters),
  };
  Object.values(lists).forEach(l=>{l.forEach(Object.freeze);Object.freeze(l);});Object.freeze(lists);
  const letterDefs=[
    ['g01-initial-one','Одно начало','easy','one'],
    ['g01-initial-two','Два начала','medium','two'],
    ['g01-initial-three','Три начала','hard','three'],
    ['v2-no-r','Без согласной','medium','contains'],
    ['g01-no-vowel','Без гласной','medium','vowel'],
    ['g01-clue-initial','Начало реплики','medium','start'],
    ['g01-no-either','Без двух букв','hard','either'],
    ['g01-no-ending','Запрет окончания','medium','end'],
    ['g01-alternate-initials','Чередование','hard','alternate'],
    ['g01-opponent-letter','Буква соперников','medium','opponent'],
  ];
  // Predicate tags concern the card, not the presentation family. Narrow
  // semantic conditions fail closed for an unreviewed/ambiguous prompt.
  const restrictions={
    object:'зонт карандаш чайник холодильник компас гитара самовар скрипка подушка ложка вилка нож стул стол диван кровать молоток топор отвёртка пила чемодан рюкзак валенки санки лыжи коньки ведро лопата лейка термос кружка кастрюля часы шапка куртка одеяло свитер фонарик телефон смартфон микроскоп телескоп бинокль пылесос велосипед самокат скейтборд зеркало расчёска полотенце тапочки чайная\u00a0ложка'.split(' '),
    category:'карандаш холодильник термос чайник молоток топор пила отвёртка гитара скрипка пианино виолончель кларнет арфа балалайка барабан кошка собака белка олень тигр медведь жираф зебра верблюд ласточка сова синица яблоко груша банан мандарин лимон морковь огурец капуста репа стол стул диван кровать самокат велосипед трамвай автобус куртка свитер шапка нарцисс тюльпан ромашка сосна берёза'.split(' '),
    trace:'карандаш мел ластик кисть пила молоток отвёртка лопата метла лыжи санки коньки велосипед трактор бульдозер автомобиль собака кошка волк заяц медведь дождь снег ветер гроза метель град пожар наводнение землетрясение чайник утюг швейная\u00a0машина'.split(' '),
    opposite:'день ночь свет тьма мрак жара холод тепло мороз лето зима начало конец вход выход верх низ север юг запад восток друг враг победа поражение радость грусть смех плач добро зло правда ложь тишина шум любовь ненависть жизнь смерть встреча разлука подъём спуск'.split(' '),
  };
  const tidy=x=>typeof x==='string'?x.normalize('NFC').toLocaleLowerCase('ru').replace(/\s+/gu,' ').trim():'';
  const sets=Object.fromEntries(Object.entries(restrictions).map(([k,a])=>[k,new Set(a.map(tidy))]));
  // Added only to this pair (not semantic eligibility elsewhere). Witnesses for
  // the real editorial hard pool live in WORDS.md and the entries are tested.
  const pairOnly=new Set('мартышка брусника оттоманка мормышка кумыс шиитаке фаянс меренга клёст канифоль'.split(' '));
  const familiarForPair=card=>(sets.object.has(tidy(card?.text))||pairOnly.has(tidy(card?.text)))&&card?.type!=='phrase'&&card?.type!=='idiom';
  function cardHas(card,key){
    if(!key)return true;
    if(!card||card.type&&card.type!=='word')return false;
    return sets[key]?.has(tidy(card.text))===true;
  }
  // title, tier, family, group, printed instruction, human scoring criterion, trait.
  const speech=[
    ['g01-telegram','Телеграмма','medium','word-budget','speech','Объясни за 10 слов на весь ход.','Не более десяти слов суммарно во всех репликах; предлоги и частицы тоже считаются.'],
    ['g01-one-clue','Один шанс','medium','clue-budget','speech','Дай одну законченную подсказку и молчи.','После первой законченной реплики не было дополнений, уточнений или повторов.'],
    ['g01-chain','Цепочка','hard','speech-chain','speech','Новую подсказку начни с последней пригодной буквы предыдущей.','Каждая следующая реплика начинается с нужной буквы. Конечные Ъ, Ы, Ь, Й пропускай справа налево.'],
    ['g01-short-words','Коротышки','medium','word-length','speech','В каждом слове не больше пяти букв.','Все слова, в том числе служебные, длиной от одной до пяти букв.'],
    ['v2-long-words','Длинные слова','hard','word-length','speech','Каждое слово — от шести букв.','В каждом произнесённом слове не менее шести букв, без исключения для союзов и предлогов.'],
    ['g01-past','Прошлое','medium','verb-tense','speech','В каждой фразе нужен глагол. Все глаголы — в прошедшем времени.','В каждой законченной реплике есть глагол; нет настоящего, будущего времени или инфинитивов.'],
    ['g01-future','Будущее','medium','verb-tense','speech','В каждой фразе нужен глагол будущего времени.','Все глаголы в будущем времени. Допустимо «будет + инфинитив»; отдельный инфинитив не подходит.'],
    ['g01-plurals','Множество','medium','parts-of-speech','speech','Существительные — только во множественном числе.','Ни одного существительного в единственном числе. На остальные части речи запрет не распространяется.'],
    ['g01-no-negative','Без отрицаний','easy','negative-words','speech','Не произноси отдельные слова «не», «нет», «ни», «никогда».','Ни одного из четырёх слов. Части слов, например «неделя», разрешены.'],
    ['g01-no-category','Без категории','medium','definition','speech','Не называй родовой класс ответа.','Не прозвучало общее название класса, к которому относится ответ; разрешены признаки и отличия.','category'],
    ['g01-three-associations','Три ассоциации','medium','clue-budget','speech','Назови три слова-ассоциации и дальше молчи.','До ответа названы три отдельных слова, не предложение; после третьего не было подсказок.'],
    ['g01-downside','Обратная сторона','medium','perspective','story','Назови только недостатки и неудобства.','Есть хотя бы одно неудобство; ни одного преимущества или нейтрального описания.','object'],
    ['g01-advert','Реклама','easy','sales-story','story','Предложи купить и назови одно преимущество.','До ответа прозвучали предложение купить и хотя бы одно преимущество.','object'],
    ['g01-refund','Жалоба','easy','sales-story','story','Попроси вернуть деньги и объясни причину.','До ответа прозвучали требование возврата и конкретная причина недовольства.','object'],
    ['g01-instructions','Инструкция','medium','procedure','story','Дай минимум два шага. Каждый начни с действия.','Есть два последовательных шага, каждый начат глаголом действия; название не выдано.','object'],
    ['g01-vanish','Катастрофа','medium','consequences','story','Представь, что это исчезло. Что изменится?','Названы исчезновение без самого ответа и конкретное последствие исчезновения.','object'],
    ['g01-traces','Детектив','medium','traces','story','Опиши только улики и следы, которые остались после этого.','Хотя бы один наблюдаемый след; сам объект, действующее лицо и процесс не описаны.','trace'],
    ['g01-witness','Свидетель','easy','narrative','story','Расскажи о происшествии с участием ответа.','Есть событие и его результат, а ответ участвует в этом событии и не назван.','object'],
    ['g01-no-synonyms','Без синонимов','medium','definition','speech','Не называй прямые синонимы ответа.','Не было слова, которое могло бы заменить сам ответ в том же значении. Ассоциации разрешены.'],
    ['g01-no-repeat','Без повторов','hard','hint-repetition','speech','Не повторяй значимые слова, даже в другой форме.','Существительные, глаголы, прилагательные и наречия не повторялись в другой или той же форме. Служебные слова разрешены.'],
    ['g01-one-word','По одному','medium','clue-budget','speech','Одно слово — потом жди попытки ответа или «дальше».','Между двумя подсказками обязательно была попытка ответа либо просьба продолжить. Каждая подсказка — одно слово.'],
    ['g01-ladder','Лестница','hard','word-budget','speech','Подсказки из 1, 2, 3 слов. Затем снова с одного.','Каждая законченная реплика имеет положенную по порядку длину: 1 → 2 → 3 → 1.'],
    ['g01-effects','Последствия','medium','consequences','story','Опиши только результаты действия или использования.','Назван хотя бы один результат; о внешности объекта и способе действия объясняющий не говорил.','object'],
    ['g01-first-sight','Первое знакомство','easy','perspective','story','Опиши только то, что видно, будто не знаешь назначения.','Указан наблюдаемый признак; назначение вещи, её действие и имя не названы.','object'],
    ['g01-opposite','Противоположность','medium','contrast','speech','Начни с понятия, противоположного ответу.','Первое слово первой подсказки — прямое противоположное понятие; дальше объясняй как обычно.','opposite'],
  ];
  const rows=[
    ...letterDefs.map(([id,title,severity,parameter])=>({id,title,severity,parameter,family:'letters',groups:['letters'],actor:'performer',
      modes:id==='v2-no-r'?['talk','blitz']:['talk'],text:title,criterion:'Правило проверяется по буквам русских слов.',
      ...(parameter==='opponent'?{mechanic:'opponent-letter'}:{})})),
    ...speech.map(([id,title,severity,family,group,text,criterion,requiresCard])=>({id,title,severity,family,actor:'performer',modes:['talk'],groups:[group],text,criterion,...(requiresCard?{requiresCard}:{})}))
  ];
  for(const row of rows){Object.freeze(row.modes);Object.freeze(row.groups);Object.freeze(row);}Object.freeze(rows);
  const byID=new Map(rows.map(r=>[r.id,r]));
  function eligible(row,ctx){
    if(!row||!ctx||!row.modes.includes(ctx.methodId))return false;
    if(row.parameter==='opponent'&&(!(ctx.match?.teamFormat?.format==='teams-2x2'||ctx.match?.teamProjectionVersion)||ctx.settings?.opponentChoice!==true))return false;
    // A hard round is not always a hard word: card tier can be chosen independently.
    const hardCard=(ctx.cardTier??ctx.card?.difficulty??ctx.difficulty)==='hard';
    if(hardCard&&['three','either','alternate'].includes(row.parameter))return false;
    return cardHas(ctx.card,row.requiresCard);
  }
  function draw(pool,rng){const n=rng();if(!Number.isFinite(n)||n<0||n>=1)throw new RangeError('GP01: неверное случайное число');return pool[Math.floor(n*pool.length)].slice();}
  function sampleInitialPair(rng=Math.random){return draw(lists.two,rng);}
  function render(row,p){
    if(!row.parameter)return {text:row.text,criterion:row.criterion,params:{}};
    const a=p.letters||[],str=a.join(', '),q=p.choices?.join(' / '),l=p.selected;
    const texts={
      one:[`Не начинай слова на ${str}.`,'Ни одного слова с запрещённой начальной буквой, включая предлоги и частицы.'],
      two:[`Не начинай слова ни на одну из букв: ${str}.`,'Ни одно слово не началось с одной из двух указанных букв.'],
      three:[`Не начинай слова ни на одну из букв: ${str}.`,'Ни одно слово не началось с одной из трёх указанных букв.'],
      contains:[`Не произноси слова с буквой ${str}.`,'Эта буква не встречается в написании ни одного произнесённого слова.'],
      vowel:[`Избегай слов с гласной ${str}.`,'Гласной нет ни в одном произнесённом слове, в том числе без ударения. Е и Ё различаются.'],
      start:[`Каждую подсказку начни с буквы ${str}.`,'Первое слово каждой самостоятельной подсказки начинается с указанной буквы. Другие слова свободны.'],
      either:[`Не произноси слова с буквами ${str}.`,'В каждом слове отсутствуют обе указанные буквы.'],
      end:[`Не заканчивай слова на ${str}.`,'Ни у одного слова, включая служебные, последняя буква не совпадает с указанной.'],
      alternate:[`Начинай подсказки по очереди: ${a[0]} → ${a[1]} → ${a[0]}.`,'Первые слова самостоятельных реплик следуют показанному циклу с его первой буквы.'],
      opponent:l?[`Соперники выбрали ${l}: не начинай слова на ${l}.`,'После передачи телефона ни одно произнесённое слово не началось с выбранной буквы.']:
        [`Соперники выбирают букву: ${q}.`,'Выбор фиксируется до открытия ответа; выбранная буква запрещена в начале любого слова.'],
    };
    return {text:texts[row.parameter][0],criterion:texts[row.parameter][1],params:p};
  }
  function materialize(row,ctx,rng=Math.random){
    if(!eligible(row,ctx))return null;
    if(!row.parameter)return render(row,{});
    const v=draw(lists[row.parameter],rng);
    return render(row,row.parameter==='opponent'?{choices:v,selected:null}:{letters:v});
  }
  const exactKeys=(obj,expected)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join('|')===expected.sort().join('|');
  function validateSnapshot(row,ctx,snap){
    if(!snap||snap.id!==row?.id||Object.hasOwn(snap,'alternative')||!eligible(row,ctx))return false;
    const p=snap.params,opponent=row.parameter==='opponent';
    if(!row.parameter){if(!exactKeys(p,[]))return false;}
    else{
      if(!exactKeys(p,opponent?['choices','selected']:['letters']))return false;
      const a=opponent?p.choices:p.letters;
      if(!Array.isArray(a)||!lists[row.parameter].some(b=>b.length===a.length&&b.every((v,n)=>v===a[n])))return false;
      if(opponent&&p.selected!==null&&!a.includes(p.selected))return false;
    }
    const expected=render(row,p);return snap.text===expected.text&&snap.criterion===expected.criterion;
  }
  function chooseLetter(snapshot,letter){
    if(!snapshot||snapshot.id!=='g01-opponent-letter'||snapshot.params?.selected!==null)return null;
    const choices=snapshot.params?.choices;
    if(!Array.isArray(choices)||!lists.opponent.some(a=>a.length===choices.length&&a.every((v,n)=>v===choices[n]))||!choices.includes(letter))return null;
    return {...snapshot,...render(byID.get(snapshot.id),{choices:[...choices],selected:letter})};
  }
  return Object.freeze({rows,alphabet,guide,eligible,materialize,validateSnapshot,chooseLetter,sampleInitialPair,familiarForPair,
    // These are static reviewed parameter domains, not history, weights or extra rules.
    parameterSets:lists});
})();
if(typeof globalThis!=='undefined')globalThis.QuipGameplayWords=QuipGameplayWords;
if(typeof module!=='undefined'&&module.exports)module.exports=QuipGameplayWords;
