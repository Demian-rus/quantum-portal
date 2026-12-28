'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const W=require('../gameplay01-words.js'),by=id=>W.rows.find(r=>r.id===id);
const ctx={methodId:'talk',modeId:'talk',difficulty:'easy',settings:{opponentChoice:true},match:{teamFormat:{format:'teams-2x2'}},card:{type:'word',text:'ХОЛОДИЛЬНИК',difficulty:'easy'}};
const corpus={
 'Холодильник':[
 'Шкаф на кухне, где прохладно даже в жару.','Шкаф с холодом для мяса и молока.',
 'В нём хранят еду.','Там низкая температура.','Дверца с резиновой полоской плотно прилегает к корпусу.','Если оставить дверь открытой, молоко согреется.',
 'За этой дверцей стоят кастрюли.','И мясо, и сыр останутся свежими.','К обеду там уже остыл суп.','Летом в нём остужают напитки.',
 'Молоко в нём долго не киснет.','На кухне этот шкаф тихонько гудит.','Открой дверцу — зажжётся лампочка.',
 'Под полкой для яиц есть ящики для овощей.','Рядом с морозилкой лежат свежие овощи.','Ставь внутрь бутылку, и напиток остынет.',
 'У него внутри полки, ящики и лампочка.','Часто к его двери лепят магниты.','Жужжит на кухне даже ночью.','Гудит и охлаждает еду.','Большой белый шкаф даёт холод.','А внутри холодно, даже если на кухне стоит жара.'],
 'Зонт':[
 'Он укроет в дождь.','С ним и в ливень идёшь сухим.',
 'В дождь над головой раскрывают купол.','Дождь стекает с натянутой ткани.','Если идёт дождь, над головой появляется переносная крыша.',
 'За ручку держат крышу от дождя.','И ветер, и ливень испытывают его спицы на прочность.','Кнопка раскрывает купол одним щелчком.',
 'Ливень не страшен, пока эта вещь над головой.','Мокрую ткань сушат в раскрытом виде.','На спицах натянута непромокаемая ткань.',
 'Он сложен тростью, но раскрывается над головой.','При дожде несут маленькую крышу.','Ручка бывает похожа на крюк.',
 'С ним лужи под ногами, а причёска сухая.','Ткань на спицах спасает от ливня.','У ручки есть ремешок для запястья.',
 'Чехол снимают, когда начинается дождь.','А когда ливень стихает, складывают спицы.','Широкий купол даёт тень.','Я держу над собой купол, чтобы не промокнуть.'],
 'Карандаш':[
 'Им пишут, а линию можно смахнуть.','Грифель, дерево, линия.','Похож на мелок, но одет в дерево.','Заточи остриё: штрих выходит тоньше.','Деревянная трубочка, внутри графит.',
 'Внутри дерева тёмный стержень.','Деревянный корпус заостряют перед рисунком.','Если линия побледнела, пора взять точилку.',
 'Заострённый кончик оставляет серый след.','Им рисуют линии без чернил.','Когда остриё тупится, снимают стружку.',
 'Ластик легко убирает его след.','Мягкий грифель даёт более тёмную линию.','На бумаге остаётся серый штрих.',
 'Он становится короче после каждой заточки.','Проведи кончиком по бумаге, останется тонкая черта.',
 'Рисунок таким стержнем легко стереть.','Стержень внутри деревянной оболочки.','Точилка снимает с него завиток дерева.',
 'У художника в пенале несколько таких разной твёрдости.','Чем мягче грифель, тем темнее штрих.','Буквы можно стереть ластиком.','Форму набрасывают им до красок.','Хрупкое остриё ломается при падении.','Графит пачкает пальцы.'],
};
const tokens=line=>line.normalize('NFC').toLocaleUpperCase('ru').match(/[А-ЯЁ]+/gu)||[];
function matches(k,a,line,step=0){
 const words=tokens(line);assert(words.length);switch(k){
 case 'one':case 'two':case 'three':case 'opponent':return words.every(w=>!a.includes(w[0]));
 case 'contains':case 'vowel':case 'either':return words.every(w=>a.every(ch=>!w.includes(ch)));
 case 'end':return words.every(w=>!a.includes(w.at(-1)));
 case 'start':return words[0][0]===a[0];
 case 'alternate':return words[0][0]===a[step%2];}
 throw new Error(k);
}
test('same data module in Node and offline browser; 33 Cyrillic letters with three independent position ratings',()=>{
 const context=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../gameplay01-words.js'),'utf8'),context);
 assert.equal(context.QuipGameplayWords.rows.length,35);assert.equal(context.QuipGameplayWords.alphabet.map(r=>r.letter).join(''),'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ');
 assert.equal(new Set(W.rows.map(r=>r.id)).size,35);assert.equal(W.rows.filter(r=>r.family==='letters').length,10);
 assert(W.rows.every(r=>r.title&&r.criterion&&r.actor==='performer'&&r.modes.length&&r.groups.length));
 for(const r of W.alphabet)for(const p of ['initial','any','ending'])assert(['0','1','2','c'].includes(r[p]),r.letter+':'+p);
 for(const ch of 'ЪЫЬ')assert.equal(W.alphabet.find(r=>r.letter===ch).initial,'0');
 for(const ch of 'ЪЬ')assert.equal(W.alphabet.find(r=>r.letter===ch).any,'0');
 assert(!matches('three',['К','М','П'],'В нём хранят еду. Внутри всегда прохладно'));
 assert(matches('three',['К','М','П'],'В нём хранят еду. Там низкая температура.'));
 assert(matches('vowel',['Е'],'Лёд колол руки'));assert(!matches('vowel',['Е'],'Белый лёд'));
});
test('every reviewed set can be pronounced for each of three real cards; impossible or trivial bans cannot roll',()=>{
 for(const r of W.rows.filter(x=>x.parameter))for(const a of W.parameterSets[r.parameter]){
   assert.equal(new Set(a).size,a.length);
   for(const l of a){const row=W.alphabet.find(x=>x.letter===l);assert(row);
     if(['one','two','three','opponent'].includes(r.parameter)){assert.notEqual(row.initial,'0');if(a.length===1||r.parameter==='opponent')assert.notEqual(row.initial,'c');}
     if(['contains','vowel','either'].includes(r.parameter))assert.notEqual(row.any,'0');
     if(r.parameter==='end')assert.notEqual(row.ending,'0');if(['start','alternate'].includes(r.parameter))assert.equal(row.clueStart,true);
   }
   for(const [card,clues] of Object.entries(corpus)){
     // Opponents choose just one letter, not all three. Every individual option must work.
     const cases=r.parameter==='opponent'?a.map(letter=>[letter]):[a];
     for(const vs of cases)for(const step of r.parameter==='alternate'?[0,1]:[0]){
       assert(clues.some(c=>matches(r.parameter,vs,c,step)),r.parameter+': '+vs+' : '+card+' (step '+step+')');
     }
   }
   // Even the lighter bans must exclude at least one plausible clue rather than award a free point.
   if(!['opponent','start','alternate'].includes(r.parameter))assert(Object.values(corpus).flat().some(c=>!matches(r.parameter,a,c)),r.parameter+': vacuous '+a);
 }
});
test('exact snapshot text, params and eligibility are pinned; opponent choice is secret-safe, limited, irreversible',()=>{
 for(const row of W.rows){const c={...ctx,card:{text:row.requiresCard==='trace'?'Карандаш':row.requiresCard==='opposite'?'День':'Холодильник',type:'word',difficulty:'easy'}};
   const n=row.parameter?W.parameterSets[row.parameter].length:1;
   for(let i=0;i<n;i++){
     const snap={id:row.id,...W.materialize(row,c,()=>(i+.5)/n)};
     assert(W.validateSnapshot(row,c,JSON.parse(JSON.stringify(snap))),row.id);
     assert(!W.validateSnapshot(row,c,{...snap,text:'изменено'}));
     assert(!W.validateSnapshot(row,c,{...snap,alternative:{text:'Не согласованное правило'}}));
     assert(!W.validateSnapshot(row,c,{...snap,params:{...snap.params,surprise:1}}));
     if(row.parameter==='opponent'){
       assert(!snap.text.includes('Холодильник'));assert.equal(W.chooseLetter(snap,'Ъ'),null);
       for(const ch of snap.params.choices){const final=W.chooseLetter(snap,ch);assert.equal(snap.params.selected,null);assert.equal(final.params.selected,ch);assert(W.validateSnapshot(row,c,final));assert.equal(W.chooseLetter(final,ch),null);}
     }
   }
 }
 assert(!W.eligible(by('g01-opponent-letter'),{...ctx,match:{}}));
 assert(!W.eligible(by('g01-opponent-letter'),{...ctx,settings:{opponentChoice:false}}));
 for(const id of ['g01-initial-three','g01-no-either','g01-alternate-initials'])assert(!W.eligible(by(id),{...ctx,card:{...ctx.card,difficulty:'hard'}}));
 assert(!W.eligible(by('g01-initial-three'),{...ctx,cardTier:'hard',card:{...ctx.card,difficulty:'easy'}}));
 assert(!W.eligible(by('g01-advert'),{...ctx,card:{text:'Сожаление',type:'word',categories:['everyday']}}));
 assert(!W.eligible(by('g01-opposite'),{...ctx,card:{text:'Стол',type:'word'}}));
 assert(!W.eligible(by('g01-no-category'),{...ctx,card:{text:'Лук',type:'word'}}));
 assert(!W.eligible(by('v2-no-r'),{...ctx,methodId:'approx'}));
 assert.equal(by('v2-long-words').severity,'hard');assert(W.familiarForPair({type:'word',text:'Зонт'}));
 assert(!W.familiarForPair({type:'word',text:'Апория'}));
});
test('all 35 variants reachable on actual dictionary cards and accepted in their mode, or rejected by their specific trait',()=>{
 const cards=require('../content/cards/legacy-word.json');
 for(const r of W.rows){
   const real=cards.find(card=>W.eligible(r,{...ctx,card}));assert(real,'no eligible actual card for '+r.id);
   assert(W.materialize(r,{...ctx,card:real},()=>0));
   assert(!W.eligible(r,{...ctx,methodId:'draw',card:real}));
 }
});
test('the reviewed nouns/no-Р pair has real, reachable current hard-tier talk cards and original clue witnesses',()=>{
 const h=require('../scripts/game-simulation.cjs').createSimulation(616);const hard=JSON.parse(h.eval("newGame();JSON.stringify(editorialPool(game,'talk','hard').map(x=>({text:x.text,type:x.type})))"));
 const reviewed=fs.readFileSync(path.resolve(__dirname,'../docs/gameplay01/WORDS.md'),'utf8').split('### Проверка пары на реальном сложном пуле v8')[1].split('\n').filter(l=>/^\|[А-ЯЁа-яё]+\|[^|]+\|$/u.test(l)&&!l.startsWith('|Ответ|'));
 assert.equal(reviewed.length,10);
 for(const l of reviewed){const [,word,clue]=l.split('|');const card=hard.find(c=>c.text.toLocaleLowerCase('ru')===word.toLocaleLowerCase('ru'));assert(card,word+' отсутствует в hard');assert(W.familiarForPair(card));assert(!/р/iu.test(clue),clue);}
});
