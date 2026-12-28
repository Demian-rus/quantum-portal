'use strict';
// GAMEPLAY 01 / original mode conditions. Human judgement, offline; no microphone, audio samples or lyrics.
// Source of truth for these rules, not a generated derivative of the v2 catalog.
const QuipGameplayModes = (() => {
  const freeze = Object.freeze;
  const rows = [];

  const levels = {e:'easy',m:'medium',h:'hard'};
  const prefixes = {mime:'mime',draw:'draw',blitz:'blitz',sing:'sing',guess:'guess'};
  const groups = {mime:'gestures',draw:'draw',blitz:'blitz',sing:'sing',guess:'guesser'};
  function item(kind,number,slug,title,tier,family,text,criterion,extra={}) {
    const id = 'gp-'+prefixes[kind]+'-'+slug;
    const row = freeze({
      id, title, number, family, actor:kind==='guess'?'guesser':'performer',
      text, criterion, severity:levels[tier], enabled:true,
      modes:freeze(kind==='guess'?['talk','mime','draw','sing']:[kind]),
      groups:freeze([groups[kind],...(extra.groups||[])]),
      requires:freeze({...(extra.requires||{})}), mechanic:extra.mechanic||'static',
      ...(extra.alternative?{alternative:freeze(extra.alternative)}:{})
    });
    rows.push(row);
  }
  // Motor alternatives are real, observable instructions. Both main instruction and
  // alternative stay available after reload; neither requires standing or touching a partner.
  const alt = (family,text,criterion)=>({family,text,criterion});
  const oneMotion = alt('comfortable-gesture','Если это неудобно, повторяй одно удобное движение.','Один и тот же жест вместо серии разных.');
  const concrete = {requires:{object:true}};
  const event = {requires:{event:true}};
  const traces = {requires:{traceable:true}};
  const m = (...x)=>item('mime',...x);
  m(1,'freeze-frames','Стоп-кадр','m','pose-count','Покажи до трёх неподвижных поз. Переходы не подсказывают.','От одной до трёх поз с заметной остановкой; между ними нет разыгранного действия.');
  m(2,'rewind','Перемотка','h','reverse-action','Начни с результата. Покажи действие в обратном порядке.','Видны финал и хотя бы один предшествующий ему шаг, показанный позже.',event);
  m(3,'loop','Петля','m','gesture-loop','Выбери одно движение и только повторяй его.','Движение повторяется; второго жеста или новой сцены нет.');
  m(4,'invisible','Невидимый предмет','e','object-use','Показывай, как пользуются предметом, не очерчивая его форму.','Есть жест использования; руки не рисуют силуэт предмета.',concrete);
  m(5,'fingers','Кукольный театр','h','gesture-area','Устрой пальчиковый театр: историю показывают только пальцы.','Корпус и лицо не передают подсказки; смысл показывают пальцы.',{alternative:oneMotion});
  m(6,'three-moves','Три движения','e','gesture-budget','Покажи не больше трёх разных движений. Повторять их можно.','От одного до трёх различимых жестов; четвёртого нет.');
  m(7,'photo','Фотография','h','pose-count','Прими одну позу и не меняй её до ответа.','После выбора позы нет перехода в новую; дыхание и удобная поправка положения не считаются.');
  m(8,'aftermath','После события','m','aftermath','Покажи, что осталось после события. Само действие не разыгрывай.','Видно последствие; причина не показана напрямую.',traces);
  m(9,'giant','Великан','e','relative-size','Представь, что предмет раз в десять больше тебя. Покажи его масштаб.','Есть наглядное сравнение с собой: например, взгляд далеко вверх или широкий жест.',concrete);
  m(10,'pocket','Лилипут','e','relative-size','Покажи объект таким крошечным, будто он целиком уместился бы на ладони.','Масштаб обозначен относительно ладони; затем он остаётся маленьким.',concrete);
  m(11,'mirror','Зеркало','m','mirrored-movement','Двигай обеими руками зеркально: одна повторяет другую.','Подсказывающие движения обеих рук симметричны.',{alternative:oneMotion});
  m(12,'silent-scene','Немое кино','m','mini-scene','Сыграй короткую немую сцену: начало и заметный финал.','Есть два различимых момента истории, без речи, звуков и перемещения по комнате.');
  m(13,'zero-g','Невесомость','m','drift','После каждого воображаемого толчка медленно продолжай движение, словно плывёшь.','Есть плавный остаточный дрейф; хватит кисти или головы, вставать не надо.');
  m(14,'lag','Плохой интернет','e','stop-motion','После каждого короткого движения замри на один счёт.','Действие разбито видимыми паузами; двигаться можно сидя.');
  m(15,'fright','Испуг','e','reaction','Показывай реакцию на пугающий объект, а не сам объект.','Исполнитель хотя бы раз отстранился или показал испуг, не изображая объект напрямую.',concrete);
  const d=(...x)=>item('draw',...x);
  d(1,'inverted','Вверх ногами','m','page-orientation','Рисуй вверх ногами относительно себя; лист не поворачивай.','Верх изображения направлен к художнику. Зритель может сесть напротив.',{requires:{upright:true}});
  d(2,'half','Половина','e','part-view','Нарисуй только левую или правую половину объекта.','Другая половина не дорисована и не обведена.',concrete);
  d(3,'squares','Квадраты','m','drawing-geometry','Составь весь рисунок только из квадратов.','Каждая фигура — отдельный квадрат; дуг, диагональных деталей и букв нет.');
  d(4,'dots','Точки','h','mark-type','Составь рисунок из отдельных точек. Не соединяй их.','Каждая отметка — точка, виден просвет между соседями.');
  d(5,'curves','Только кривые','m','drawing-geometry','Рисуй только плавными кривыми, без прямых участков.','Нет намеренных прямых отрезков.');
  d(6,'two-shapes','Две фигуры','h','drawing-geometry','Составь изображение ровно из двух геометрических фигур.','Два элементарных замкнутых контура, без третьей фигуры и дополнительных штрихов.');
  d(7,'detail','Одна деталь','m','part-view','Нарисуй одну узнаваемую деталь вместо целого объекта.','Виден один характерный фрагмент, а не весь предмет.',concrete);
  d(8,'traces','Следы','m','context-trace','Изобрази следы или последствия. Сам объект рисовать нельзя.','На листе остался результат присутствия объекта или события, без прямого изображения ответа.',traces);
  d(9,'before-after','До и после','m','storyboard','Два кадра: что было до действия и что стало после.','В двух картинках видно изменение; букв, цифр и поясняющих жестов нет.',event);
  d(10,'mirror','Симметрия','m','draw-symmetry','Выбери ось и сделай обе стороны рисунка зеркальными.','У основных элементов есть зеркальные пары либо они лежат на оси.',{requires:{symmetric:true}});
  d(11,'no-cross','Без пересечений','h','stroke-crossing','Линии не пересекаются. Соединять их концами можно.','Ни одна линия не проходит поперёк другой; стыки концов разрешены.');
  d(12,'mini','Миниатюра','e','drawing-scale','Наметь квадрат около 3 × 3 см. Весь рисунок помести внутри.','Масштаб оценивается на глаз, линейка не нужна; рамка не считается частью объекта.',{alternative:alt('draw-no-retrace','Если мелко рисовать неудобно, рисуй крупно, не обводя линии повторно.','Нет повторного обведения.')});
  d(13,'outline','Силуэт','m','outline','Рисуй только внешний силуэт, без линий внутри него.','Проведена лишь внешняя граница; внутренних деталей нет.',concrete);
  d(14,'comic','Комикс','h','storyboard','Покажи действие в трёх последовательных кадрах без подписей.','Три изображения: начало, развитие, финал.',event);
  d(15,'zigzag','Ломаные','m','drawing-geometry','Каждый штрих — ломаная: хотя бы один угол и смена направления.','Каждый штрих состоит минимум из двух прямых участков под углом.');
  d(16,'apart','Раздельные детали','e','detached-parts','Нарисуй детали отдельно, оставляя просвет между ними.','Две или больше частей одного объекта не касаются друг друга.',concrete);
  const b=(...x)=>item('blitz',...x);
  b(1,'one-first','Одно слово вначале','e','hint-length','Первую подсказку к каждой карточке дай одним словом.','На каждой из трёх карточек до первой попытки прозвучало ровно одно слово.');
  b(2,'one-hint','Одна подсказка','m','hint-budget','Одна законченная подсказка на карточку, затем только попытки ответа.','После первой подсказки исполнитель не даёт второй к тому же слову; перенос не обнуляет лимит.');
  b(3,'fresh-first','Новое начало','e','cross-card-vocabulary','Начни новую карточку не с того слова, с которого начал предыдущую.','Первые слова соседних карточек различаются, словоформа того же слова не заменяет новое.');
  b(4,'initial-pair','Две буквы','h','initial-filter','Две начальные буквы запрещены до конца серии.','Ни одно слово исполнителя за серию не начинается с выбранных букв.',{groups:['letters'],mechanic:'blitz-initial-pair'});
  b(5,'no-numbers','Без чисел','e','number-filter','Не называй чисел: ни числительных, ни порядковых номеров.','За всю серию в подсказках нет «два», «первый» и других числовых обозначений.');
  b(6,'mime-middle','Слова · жесты · слова','m','blitz-sequence','Карточки: слова → жесты → слова. На второй не издавай звуков.','У каждой из трёх исходных карточек свой способ; после переноса способ сохраняется.',{groups:['gestures'],mechanic:'blitz-card-methods'});
  b(7,'noun-verb','Существительное или глагол','h','parts-of-speech','Для трёх карточек: существительные → глаголы → существительные.','Используются только указанные части речи; при переносе карточка сохраняет своё правило.',{groups:['speech'],mechanic:'blitz-card-grammar'});
  b(8,'switch-method','Смена способа','h','blitz-sequence','Меняй способ после каждого успеха по показанному порядку.','После каждого угаданного слова включён следующий способ. При переносе стадия не меняется.',{groups:['draw'],mechanic:'blitz-success-methods'});
  b(9,'five','Пять слов','m','hint-budget','На каждую карточку не больше пяти слов подсказки суммарно.','Считаются и служебные слова; при переносе уже сказанное не обнуляется.');
  // #10 is exactly #6 for a three-card round; never gets a second ticket in the pool.
  b(11,'no-transfer','Без пропусков','m','blitz-transfer','Идите по порядку. Перенос карточки недоступен.','Три исходные карточки решены по порядку, без переноса.',{mechanic:'blitz-transfer-zero'});
  b(12,'one-transfer','Один перенос','e','blitz-transfer','Одно слово можно перенести в конец. Отгадать всё равно нужно все три.','Не более одного переноса за серию; последнее слово перенести нельзя.',{mechanic:'blitz-transfer-one'});
  b(13,'silent-start','Немой старт','m','blitz-timed-method','Первые 10 секунд — только жесты, затем объясняй словами.','Правило одно на серию: до отметки 10 секунд — без звуков, после — только слова.',{groups:['gestures'],mechanic:'blitz-timed-method'});
  b(14,'link','Сцепка','h','cross-card-vocabulary','Закончи подсказку словом, с которого начнёшь подсказку к следующей карточке.','На переходе между карточками последнее и первое слово совпадают.');
  const sing=(...x)=>item('sing',...x);
  sing(1,'meow','Мяу','e','vocal-syllable','Напевай только на слог «мяу», без слов песни.','В исполнении нет других слогов или слов.');
  sing(2,'lullaby','Колыбельная','e','vocal-style','Напевай как колыбельную: мягко, негромко и ровно.','Используется тихая плавная подача без громких акцентов; вокальное мастерство не оценивается.');
  sing(3,'slow','Полтемпа','m','tempo','Напевай примерно вдвое медленнее обычного.','Темп на слух заметно замедлен от начала до конца; метроном не нужен.');
  sing(4,'short','Один фрагмент','h','vocal-budget','Один фрагмент до пяти секунд. Потом слушай ответы молча.','Был один короткий фрагмент, без повторного вступления.');
  sing(5,'middle','С середины','m','vocal-entry','Начни внутри песни: пропусти её вступление и первую фразу.','Первым прозвучал узнаваемый внутренний фрагмент, не начало.');
  sing(6,'verse','Без припева','h','song-section','Выбери подходящую песню с припевом. Исполняй только куплет.','В выбранной песне есть отдельный припев, но он не был исполнен.',{requires:{verse:true}});
  sing(7,'tap-alternate','Голос и ритм','m','vocal-rhythm','Одну фразу напой, следующую простучи. Затем чередуй.','После каждой фразы меняется способ; можно тихо отбивать ритм пальцем.',{alternative:alt('voice-tap','Если стучать неудобно, отбивай вторую фразу голосом на одной высоте.','При второй фразе сохраняется ритм, но не высота мелодии.')});
  sing(8,'rhythm','Только ритм','h','vocal-rhythm','Передай только ритм подходящей песни, без мелодии и слов.','Слышен ритм без слов и изменений высоты; можно отбить пальцем либо голосом.',{requires:{rhythm:true}});
  sing(9,'instrument','Инструмент','e','vocal-style','Изобрази мелодию голосом как труба, без слов и инструмента.','Голос имитирует инструмент, слова не произносятся.');
  sing(10,'styles','Меняй манеру','h','vocal-style','После неверного ответа смени манеру: мягко → отрывисто → певуче. Потом снова мягко.','На каждую неверную попытку приходится ровно один переход в указанном цикле.');
  const g=(...x)=>item('guess',...x);
  g(1,'three','Снайпер','e','guess-attempts','Назови не больше трёх вариантов ответа за ход.','Не более трёх попыток назвать решение. Уточнение без версии ответа не является попыткой.');
  g(2,'final','Последнее слово','h','guess-attempts','Назови один окончательный ответ. Второй попытки нет.','Произнесён ровно один вариант решения; уточнения без предполагаемого ответа допустимы.');
  g(3,'patience','Терпение','m','guess-time','Первые 10 секунд после старта слушай. Ответ можно назвать позже.','До истечения 10 секунд игрового времени отгадывающий не назвал версию ответа.',{requires:{time:true}});
  g(4,'no-questions','Без вопросов','e','guess-questions','Называй версии ответа, не задавая уточняющих вопросов.','Все реплики — версии решения; запросов дополнительной информации не было.');
  g(5,'interval','Пять секунд','h','guess-time','Между двумя попытками ответа должно пройти пять секунд игрового времени.','Первую версию можно назвать сразу; следующая не раньше чем через пять секунд.',{requires:{time:true}});
  g(6,'sentence','Полный ответ','m','guess-phrasing','Каждую версию высказывай полным предложением.','Каждая попытка содержит завершённое высказывание, а не одно слово.');
  g(7,'listen','Без перебивания','e','guess-turn','Дождись конца подсказки или показа, затем называй ответ.','Ответ не перебивает речь или показ. Исполнитель обозначает конец паузой.');
  g(8,'silent','Молчун','h','guess-attempts','Не говори ничего до своего единственного окончательного ответа.','До финального ответа нет вопросов, предварительных версий или комментариев.');
  g(9,'two-questions','Два вопроса','m','guess-questions','До двух уточняющих вопросов. Попытки назвать ответ не входят в лимит.','Задано не более двух информационных вопросов; версии ответа считались отдельно.');
  g(10,'confidence','Уверенность','e','guess-phrasing','Каждую попытку начни: «Я уверен, что это…» или «Я уверена, что это…».','Перед каждой версией прозвучало одно из указанных вступлений.');
  // Conservative, explicit cue traits. Unclassified != suitable. These lists
  // constrain optional rules, and never enter the dictionary, game history or UI.
  const norm=s=>typeof s==='string'?s.normalize('NFC').trim().toLocaleUpperCase('ru-RU'):'';
  const words=s=>new Set(s.split('|'));
  const objects=words('КАРАНДАШ|СУНДУК|ПРИЩЕПКА|КОЛЕСО|АВТОБУС|ТРАКТОР|ВАГОН|ТОПОР|САПОГ|ПИЛА|ЛЕЙКА|ШТОПОР|ФОНАРЬ|ЧАЙНИК|МОЛОТОК|ПУГОВИЦА|СТУЛ|СТОЛ|ДОМ|ЗОНТ|ВЕЛОСИПЕД|КРУЖКА|КЛЮЧ|ХОЛОДИЛЬНИК|ТЕЛЕВИЗОР|ЛАМПА|ГИТАРА|ПИАНИНО|САМОЛЁТ|ЛОДКА|СКОВОРОДА|ЧЕМОДАН|НОЖНИЦЫ|ЧАШКА|КОВШИК|РЮКЗАК|ШАРФ|ЕЛЬ|ЁЛКА');
  const events=words('ПРЫЖОК|БЕГ|ПЛАВАНИЕ|ТАНЕЦ|ПОЛЁТ|ВЗЛЁТ|ПОСАДКА|ВЗРЫВ|ПОВОРОТ|УБОРКА|МЫТЬЁ|СТИРКА|ПЕРЕЕЗД|СТРОЙКА|РАСКОПКИ|ПОЖАР|ДОЖДЬ|ГРОЗА|НАВОДНЕНИЕ|СНЕГОПАД|АРЕСТ|ГОНКА|КОСИТЬ|БЕЖАТЬ|РЫБАЛКА|ВЫПЕЧКА|УРОЖАЙ|ПОДЪЁМ|СПУСК|ПАДЕНИЕ|ВЫСТРЕЛ|СБОРКА|ПОПЫТКА К БЕГСТВУ|ПОДГОТОВКА К ПРАЗДНИКУ');
  const symmetric=words('БАБОЧКА|ОЧКИ|СЕРДЦЕ|ЛИСТ|САМОЛЁТ|ГИТАРА|ВАЗА|БАНТ|МАСКА|КОЛЕСО|СНЕЖИНКА|ЕЛЬ|ЁЛКА|ЦВЕТОК|ТАРЕЛКА|РАКЕТА|ЗВЕЗДА|ГРИБ|ЗОНТ|КРУГ|КВАДРАТ|ДОМ'.toLocaleUpperCase('ru-RU'));
  const upright=words('ДОМ|ЁЛКА|ЕЛЬ|ЧАЙНИК|СТУЛ|СТОЛ|ЛЕЙКА|КРУЖКА|ХОЛОДИЛЬНИК|ТЕЛЕВИЗОР|ГРИБ|ЛАМПА|ГИТАРА|ПИАНИНО|САМОЛЁТ|АВТОБУС|ТРАКТОР|ЛОДКА|РАКЕТА|ЧАШКА|СНЕГОВИК|ПИНГВИН|ЖИРАФ|ПОРТРЕТ|ДЕРЕВО|ПИРАМИДА|ЗАМОК|БАШНЯ|ЗОНТ|ЧЕЛОВЕК|МАЯК');
  // Facts about the structure or rhythmic recognisability of songs already
  // associated with a theme by the shipped dictionary. Never expose a track or
  // its evidence to players; nobody is asked to reproduce a specified passage.
  const verseTitles=words('СПОКОЙНАЯ НОЧЬ|Я СВОБОДЕН|ГРУППА КРОВИ|ЗВЕЗДА ПО ИМЕНИ СОЛНЦЕ|ПОЗОВИ МЕНЯ С СОБОЙ|ХОЧУ ПЕРЕМЕН|БЕЛЫЕ РОЗЫ|САНСАРА|MY HEART WILL GO ON|DANCING QUEEN|WE WILL ROCK YOU|MONEY, MONEY, MONEY|JUST DANCE|BAD ROMANCE|ROLLING IN THE DEEP');
  const rhythmTitles=words('WE WILL ROCK YOU|SEVEN NATION ARMY|EYE OF THE TIGER|ANOTHER ONE BITES THE DUST|BAD GUY|BILLIE JEAN|STAYIN\' ALIVE');
  // A concrete bounded route in packs whose newer song rows use compact
  // provenance rather than a full examples object (including Russian-language games).
  const rhythmThemes=words('РОК|РОК-Н-РОЛЛ|МАРШ|КАНКАН|ТАНГО|ЛЕЗГИНКА|ВАЛЬС|ROCK|TANGO|WALTZ');
  function hasTrack(card,allowed){return (card?.meta?.examples||[]).some(e=>allowed.has(norm(e.title)));}
  function hasTrait(c,key){
    const t=norm(c?.text),meta=c?.meta||{},obj=meta.concreteObject===true||objects.has(t);
    if(key==='object')return obj;
    if(key==='event')return meta.action===true||events.has(t);
    if(key==='traceable')return obj||meta.action===true||events.has(t);
    if(key==='upright')return upright.has(t);
    if(key==='symmetric')return symmetric.has(t);
    if(key==='verse')return c?.type==='song'&&(meta.hasChorus===true||hasTrack(c,verseTitles));
    if(key==='rhythm')return c?.type==='song'&&(meta.rhythmRecognisable===true||hasTrack(c,rhythmTitles)||rhythmThemes.has(t));
    return false;
  }
  const poolIDs=new WeakMap();
  function inMode(c,mode,ctx){
    if(!c||!ctx.match?.modes?.includes(mode))return false;
    // The pinned mix may use a different difficulty/eligibility mask for each
    // mode. Query the actual production pool; type=word alone is not evidence.
    if(typeof editorialPool==='function'&&typeof editorialSelection==='function'&&editorialSelection(ctx.match.contentPack)){
      const pool=editorialPool(ctx.match,mode,ctx.difficulty);
      if(!poolIDs.has(pool))poolIDs.set(pool,new Set(pool.map(r=>r.id)));
      return poolIDs.get(pool).has(c.id);
    }
    // For non-editorial callers only explicit per-method metadata is accepted.
    return Array.isArray(c.meta?.compatibleMethods)&&c.meta.compatibleMethods.includes(mode);
  }
  function stageMethodsOK(c,mode,ctx){return inMode(c,mode,ctx);}
  function eligible(row,ctx){
    if(!row||!ctx||!row.modes.includes(ctx.methodId||ctx.modeId)||ctx.modeId==='approx')return false;
    if(ctx.modeId==='secret'&&row.actor==='guesser')return false; // a pre-reveal clue could disclose the chosen method
    if(row.requires?.time&&(ctx.match?.duration||0)<30)return false;
    for(const key of Object.keys(row.requires||{}))if(key!=='time'&&!hasTrait(ctx.card,key))return false;
    const cards=ctx.blitzCards||[];
    if(row.mechanic==='blitz-card-methods'){
      return cards.length===3&&cards.every((c,i)=>stageMethodsOK(c,i===1?'mime':'talk',ctx));
    }
    if(['blitz-success-methods','blitz-timed-method'].includes(row.mechanic)){
      const secondary=row.mechanic==='blitz-success-methods'?'draw':'mime';
      return cards.length===3&&cards.every(c=>stageMethodsOK(c,'talk',ctx)&&stageMethodsOK(c,secondary,ctx));
    }
    if(row.id==='gp-guess-two-questions')return ['talk','sing'].includes(ctx.methodId||ctx.modeId);
    // In a silent or paper-only mode the performer cannot answer clarification questions.
    if(row.id==='gp-guess-no-questions')return ['talk','sing'].includes(ctx.methodId||ctx.modeId);
    return true;
  }
  function sampledPair(rng){
    const words=typeof QuipGameplayWords==='undefined'?null:QuipGameplayWords;
    if(!words||typeof words.sampleInitialPair!=='function')throw Error('Missing GAMEPLAY 01 letter parameters');
    return words.sampleInitialPair(rng);
  }
  function makeParams(row,rng){
    switch(row.mechanic){
      case 'blitz-initial-pair': return {letters:sampledPair(rng)};
      case 'blitz-card-methods': return {methods:['talk','mime','talk']};
      case 'blitz-success-methods': return {methods:rng()<.5?['talk','draw','talk']:['draw','talk','draw']};
      case 'blitz-card-grammar': return {parts:['noun','verb','noun']};
      case 'blitz-timed-method': return {silentSeconds:10};
      case 'blitz-transfer-one': return {maxTransfers:1};
      case 'blitz-transfer-zero': return {maxTransfers:0};
      default: return {};
    }
  }
  const names={talk:'слова',mime:'жесты',draw:'рисунок'};
  function project(row,params){
    let text=row.text;
    if(row.mechanic==='blitz-initial-pair')text='Всю серию нельзя начинать слова на '+params.letters.join(' и ')+'.';
    if(row.mechanic==='blitz-success-methods')text='После успеха смени способ: '+params.methods.map(x=>names[x]).join(' → ')+'.';
    if(row.alternative)text+=' '+row.alternative.text;
    return {text,criterion:row.criterion+(row.alternative?' Альтернатива: '+row.alternative.criterion:''),params,...(row.alternative?{alternative:row.alternative}:{})};
  }
  function materialize(row,ctx,rng=Math.random){
    return eligible(row,ctx)?project(row,makeParams(row,rng)):null;
  }
  function validParams(row,p){
    if(!p||Array.isArray(p)||typeof p!=='object')return false;
    const only=(k)=>Object.keys(p).length===1&&Object.prototype.hasOwnProperty.call(p,k);
    const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
    switch(row.mechanic){
      case 'blitz-initial-pair': {
        if(!only('letters')||!Array.isArray(p.letters)||p.letters.length!==2||new Set(p.letters).size!==2)return false;
        const w=typeof QuipGameplayWords==='undefined'?null:QuipGameplayWords;
        return !!w?.parameterSets?.two.some(pair=>same(pair,p.letters));
      }
      case 'blitz-card-methods': return only('methods')&&same(p.methods,['talk','mime','talk']);
      case 'blitz-success-methods': return only('methods')&&(same(p.methods,['talk','draw','talk'])||same(p.methods,['draw','talk','draw']));
      case 'blitz-card-grammar': return only('parts')&&same(p.parts,['noun','verb','noun']);
      case 'blitz-timed-method': return only('silentSeconds')&&p.silentSeconds===10;
      case 'blitz-transfer-one': return only('maxTransfers')&&p.maxTransfers===1;
      case 'blitz-transfer-zero': return only('maxTransfers')&&p.maxTransfers===0;
      default:return Object.keys(p).length===0;
    }
  }
  function validateSnapshot(row,ctx,condition){
    if(!condition||!eligible(row,ctx)||!validParams(row,condition.params))return false;
    const check=project(row,condition.params);
    const a=condition.alternative,b=row.alternative;
    const sameAlt=(!a&&!b)||(a&&b&&a.text===b.text&&a.family===b.family&&a.criterion===b.criterion&&Object.keys(a).length===3);
    return !!sameAlt&&condition.text===check.text&&condition.criterion===check.criterion;
  }
  function conditionWith(c,mechanic){
    return c?.modeId==='blitz'&&Array.isArray(c.conditions)?c.conditions.find(x=>x.mechanic===mechanic):null;
  }
  function blitzSkip(c){
    if(conditionWith(c,'blitz-transfer-zero'))return {allowed:false,label:'Без пропусков',limited:true};
    if(conditionWith(c,'blitz-transfer-one')){
      const unused=c.blitzIndex===c.blitzCorrect, another=c.blitzQueue?.length>1;
      return {allowed:unused&&another,label:!unused?'Перенос использован':another?'Перенести':'Последнее слово',limited:true};
    }
    return {allowed:true,label:'Пропустить',limited:false};
  }
  // The three original indices plus an optional single transfer define a tiny,
  // finite state space. Validate it without replaying RNG, timer or UI events.
  function validBlitzProgress(c){
    const limit=conditionWith(c,'blitz-transfer-zero')?0:conditionWith(c,'blitz-transfer-one')?1:null;
    if(limit===null)return true;
    const {blitzIndex:index,blitzCorrect:correct,blitzQueue:q}=c;
    if(!Number.isInteger(correct)||correct<0||correct>3||!Number.isInteger(index)||index<correct||index>correct+limit||
       !Array.isArray(q)||q.length!==3-correct)return false;
    const original=[0,1,2],same=queue=>queue.length===q.length&&queue.every((id,i)=>id===q[i]);
    if(index===correct)return same(original.slice(correct));
    // Exactly one transfer; if it happened after two successes only a single
    // word remained, so that path was never a possible move.
    for(let successesBefore=0;successesBefore<=Math.min(correct,1);successesBefore++){
      const left=original.slice(successesBefore);
      if(same(left.slice(1).concat(left[0]).slice(correct-successesBefore)))return true;
    }
    return false;
  }
  function blitzHint(c,remainingMs,phase){
    if(!c||c.modeId!=='blitz'||!c.blitzQueue?.length)return '';
    const original=c.blitzQueue[0],solved=c.blitzCorrect||0;
    let condition=conditionWith(c,'blitz-card-methods');
    if(condition)return 'Сейчас: '+names[condition.params.methods[original]]+'.';
    condition=conditionWith(c,'blitz-success-methods');
    if(condition)return 'Сейчас: '+names[condition.params.methods[solved]]+'.';
    if(conditionWith(c,'blitz-card-grammar'))return 'Сейчас: только '+(original===1?'глаголы.':'существительные.');
    condition=conditionWith(c,'blitz-timed-method');
    if(condition){
      const seconds=condition.params.silentSeconds,elapsed=phase==='play'?Math.max(0,c.seconds*1000-(Number.isFinite(remainingMs)?remainingMs:c.seconds*1000)):0;
      return elapsed<seconds*1000?'Сейчас: жесты. До слов '+Math.ceil(seconds-elapsed/1000)+' с.':'Сейчас: слова.';
    }
    return '';
  }
  return freeze({rows:freeze(rows),eligible,materialize,validateSnapshot,blitzSkip,blitzHint,validBlitzProgress});
})();
if(typeof globalThis!=='undefined')globalThis.QuipGameplayModes=QuipGameplayModes;
if(typeof module==='object'&&module.exports)module.exports=QuipGameplayModes;
