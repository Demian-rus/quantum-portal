'use strict';
// IDs and registry versions are independent of card difficulty and rulesVersion.
const QUIP_MODIFIER_VERSION=1;
// Repeated texts in different tiers remain separate weighted entries, as before.
const QUIP_MODIFIERS=Object.freeze([
 {"id":"talk-easy-001","text":"Говори шёпотом.","severity":"easy","modes":["talk"],"enabled":true},
 {"id":"talk-easy-002","text":"Говори как ведущий новостей.","severity":"easy","modes":["talk"],"enabled":true},
 {"id":"talk-easy-003","text":"Улыбайся во время объяснения.","severity":"easy","modes":["talk"],"enabled":true},
 {"id":"talk-easy-004","text":"Объясняй как экскурсовод.","severity":"easy","modes":["talk"],"enabled":true},
 {"id":"talk-easy-005","text":"Говори как сказочник.","severity":"easy","modes":["talk"],"enabled":true},
 {"id":"talk-easy-006","text":"Объясняй очень торжественно.","severity":"easy","modes":["talk"],"enabled":true},
 {"id":"mime-easy-001","text":"Показывай как робот.","severity":"easy","modes":["mime"],"enabled":true},
 {"id":"mime-easy-002","text":"Показывай очень медленно.","severity":"easy","modes":["mime"],"enabled":true},
 {"id":"mime-easy-003","text":"Показывай словно на большой сцене.","severity":"easy","modes":["mime"],"enabled":true},
 {"id":"mime-easy-004","text":"Добавь забавную эмоцию.","severity":"easy","modes":["mime"],"enabled":true},
 {"id":"mime-easy-005","text":"Показывай как сонный человек.","severity":"easy","modes":["mime"],"enabled":true},
 {"id":"draw-easy-001","text":"Рисуй огромными линиями.","severity":"easy","modes":["draw"],"enabled":true},
 {"id":"draw-easy-002","text":"Используй только один цвет.","severity":"easy","modes":["draw"],"enabled":true},
 {"id":"draw-easy-003","text":"Начни рисунок с круга.","severity":"easy","modes":["draw"],"enabled":true},
 {"id":"draw-easy-004","text":"Нельзя использовать ластик.","severity":"easy","modes":["draw"],"enabled":true},
 {"id":"draw-easy-005","text":"Нарисуй забавную рамку.","severity":"easy","modes":["draw"],"enabled":true},
 {"id":"sing-easy-001","text":"Пой как оперный певец.","severity":"easy","modes":["sing"],"enabled":true},
 {"id":"sing-easy-002","text":"Пой как колыбельную.","severity":"easy","modes":["sing"],"enabled":true},
 {"id":"sing-easy-003","text":"Пой словно на стадионе.","severity":"easy","modes":["sing"],"enabled":true},
 {"id":"sing-easy-004","text":"Пой очень радостно.","severity":"easy","modes":["sing"],"enabled":true},
 {"id":"sing-easy-005","text":"Напевай на слог «ла».","severity":"easy","modes":["sing"],"enabled":true},
 {"id":"yesno-easy-001","text":"Не больше пятнадцати вопросов.","severity":"easy","modes":["yesno"],"enabled":true},
 {"id":"yesno-easy-002","text":"Начни с вопроса о персонаже.","severity":"easy","modes":["yesno"],"enabled":true},
 {"id":"yesno-easy-003","text":"Первый вопрос должен быть о времени.","severity":"easy","modes":["yesno"],"enabled":true},
 {"id":"yesno-easy-004","text":"Первый вопрос должен быть о месте.","severity":"easy","modes":["yesno"],"enabled":true},
 {"id":"blitz-easy-001","text":"Каждую подсказку начинай с «Представь».","severity":"easy","modes":["blitz"],"enabled":true},
 {"id":"blitz-easy-002","text":"Говори как ведущий телеигры.","severity":"easy","modes":["blitz"],"enabled":true},
 {"id":"blitz-easy-003","text":"Объясняй с улыбкой.","severity":"easy","modes":["blitz"],"enabled":true},
 {"id":"talk-medium-001","text":"Объясняй шёпотом.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-002","text":"Говори как ведущий новостей.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-003","text":"Нельзя использовать прилагательные.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-004","text":"Нельзя произносить «это» и «вот».","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-005","text":"Каждую подсказку начни со слова «Представь».","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-006","text":"Объясняй как злодей из фильма.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-007","text":"Произноси только короткие предложения.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-008","text":"Говори как спортивный комментатор.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-009","text":"Нельзя использовать слово «очень».","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-010","text":"Говори как экскурсовод.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-011","text":"Объясняй исключительно вопросами.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"talk-medium-012","text":"Говори медленно и торжественно.","severity":"medium","modes":["talk"],"enabled":true},
 {"id":"mime-medium-001","text":"Одна рука за спиной.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-002","text":"Показывай только сидя.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-003","text":"Двигайся как в замедленной съёмке.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-004","text":"Показывай как робот.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-005","text":"Нельзя использовать мимику.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-006","text":"Можно двигать только верхней частью тела.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-007","text":"Играй крайне преувеличенно.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-008","text":"Каждые пять секунд замирай.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-009","text":"Показывай только одной рукой.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"mime-medium-010","text":"Нельзя вставать с места.","severity":"medium","modes":["mime"],"enabled":true},
 {"id":"draw-medium-001","text":"Рисуй неведущей рукой.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-002","text":"Не отрывай ручку от бумаги.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-003","text":"Максимум пять линий.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-004","text":"Используй только круги и прямые линии.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-005","text":"Нельзя пользоваться ластиком.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-006","text":"Начни рисовать с закрытыми глазами.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-007","text":"Разрешены только геометрические фигуры.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-008","text":"Рисуй одной непрерывной линией.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-009","text":"Делай рисунок максимально маленьким.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"draw-medium-010","text":"Нельзя рисовать лица.","severity":"medium","modes":["draw"],"enabled":true},
 {"id":"sing-medium-001","text":"Пой как оперный певец.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-002","text":"Пой как колыбельную.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-003","text":"Напевай без слов.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-004","text":"Пой максимально тихо.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-005","text":"Пой как рок-звезда.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-006","text":"Пой будто выступаешь на стадионе.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-007","text":"Пой как робот.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-008","text":"Напевай только на слог «ла».","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-009","text":"Пой как грустную балладу.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"sing-medium-010","text":"Пой очень быстро.","severity":"medium","modes":["sing"],"enabled":true},
 {"id":"yesno-medium-001","text":"Не больше десяти вопросов.","severity":"medium","modes":["yesno"],"enabled":true},
 {"id":"yesno-medium-002","text":"Не больше восьми вопросов.","severity":"medium","modes":["yesno"],"enabled":true},
 {"id":"yesno-medium-003","text":"Нельзя спрашивать о профессии.","severity":"medium","modes":["yesno"],"enabled":true},
 {"id":"yesno-medium-004","text":"Нельзя спрашивать о стране происхождения.","severity":"medium","modes":["yesno"],"enabled":true},
 {"id":"yesno-medium-005","text":"Нельзя спрашивать о поле персонажа.","severity":"medium","modes":["yesno"],"enabled":true},
 {"id":"yesno-medium-006","text":"Отвечающий может дать лишь одно уточнение.","severity":"medium","modes":["yesno"],"enabled":true},
 {"id":"yesno-medium-007","text":"Нельзя спрашивать о возрасте.","severity":"medium","modes":["yesno"],"enabled":true},
 {"id":"yesno-medium-008","text":"Не называй категорию персонажа перед стартом.","severity":"medium","modes":["yesno"],"enabled":true},
 {"id":"blitz-medium-001","text":"Нельзя использовать слово «это».","severity":"medium","modes":["blitz"],"enabled":true},
 {"id":"blitz-medium-002","text":"Объясняй максимально короткими фразами.","severity":"medium","modes":["blitz"],"enabled":true},
 {"id":"blitz-medium-003","text":"Разрешены только существительные.","severity":"medium","modes":["blitz"],"enabled":true},
 {"id":"blitz-medium-004","text":"Объясняй как диктор новостей.","severity":"medium","modes":["blitz"],"enabled":true},
 {"id":"blitz-medium-005","text":"Без прилагательных.","severity":"medium","modes":["blitz"],"enabled":true},
 {"id":"blitz-medium-006","text":"Нельзя повторять подсказки.","severity":"medium","modes":["blitz"],"enabled":true},
 {"id":"talk-hard-001","text":"Нельзя использовать прилагательные и указательные местоимения.","severity":"hard","modes":["talk"],"enabled":true},
 {"id":"talk-hard-002","text":"Объясняй исключительно вопросами.","severity":"hard","modes":["talk"],"enabled":true},
 {"id":"talk-hard-003","text":"Не используй глаголы.","severity":"hard","modes":["talk"],"enabled":true},
 {"id":"talk-hard-004","text":"Произнеси максимум три слова в каждой подсказке.","severity":"hard","modes":["talk"],"enabled":true},
 {"id":"talk-hard-005","text":"Каждую фразу начинай на следующую букву алфавита.","severity":"hard","modes":["talk"],"enabled":true},
 {"id":"talk-hard-006","text":"Не называй категории объектов.","severity":"hard","modes":["talk"],"enabled":true},
 {"id":"mime-hard-001","text":"Держи обе ноги неподвижно.","severity":"hard","modes":["mime"],"enabled":true},
 {"id":"mime-hard-002","text":"Показывай только одной рукой и без мимики.","severity":"hard","modes":["mime"],"enabled":true},
 {"id":"mime-hard-003","text":"Каждые три секунды замирай.","severity":"hard","modes":["mime"],"enabled":true},
 {"id":"mime-hard-004","text":"Показывай только сидя с закрытым одним глазом.","severity":"hard","modes":["mime"],"enabled":true},
 {"id":"mime-hard-005","text":"Запрещено изображать форму предмета руками.","severity":"hard","modes":["mime"],"enabled":true},
 {"id":"draw-hard-001","text":"Рисуй, не отрывая карандаш от бумаги и неведущей рукой.","severity":"hard","modes":["draw"],"enabled":true},
 {"id":"draw-hard-002","text":"Не больше трёх линий.","severity":"hard","modes":["draw"],"enabled":true},
 {"id":"draw-hard-003","text":"Нельзя изображать людей и лица.","severity":"hard","modes":["draw"],"enabled":true},
 {"id":"draw-hard-004","text":"Рисуй только прямыми отрезками.","severity":"hard","modes":["draw"],"enabled":true},
 {"id":"draw-hard-005","text":"Первые десять секунд рисуй с закрытыми глазами.","severity":"hard","modes":["draw"],"enabled":true},
 {"id":"sing-hard-001","text":"Напевай только с закрытым ртом.","severity":"hard","modes":["sing"],"enabled":true},
 {"id":"sing-hard-002","text":"Напевай только на одном звуке.","severity":"hard","modes":["sing"],"enabled":true},
 {"id":"sing-hard-003","text":"Пой без слов и без смены темпа.","severity":"hard","modes":["sing"],"enabled":true},
 {"id":"sing-hard-004","text":"Чередуй две ноты, не больше.","severity":"hard","modes":["sing"],"enabled":true},
 {"id":"yesno-hard-001","text":"Только семь вопросов на весь раунд.","severity":"hard","modes":["yesno"],"enabled":true},
 {"id":"yesno-hard-002","text":"Нельзя спрашивать ни о профессии, ни об эпохе.","severity":"hard","modes":["yesno"],"enabled":true},
 {"id":"yesno-hard-003","text":"Нельзя задавать вопросы про происхождение персонажа.","severity":"hard","modes":["yesno"],"enabled":true},
 {"id":"yesno-hard-004","text":"На вопросы отвечай только «да» и «нет», без объяснений.","severity":"hard","modes":["yesno"],"enabled":true},
 {"id":"blitz-hard-001","text":"Не используй прилагательные и жесты.","severity":"hard","modes":["blitz"],"enabled":true},
 {"id":"blitz-hard-002","text":"Запрещено повторять слова в подсказках.","severity":"hard","modes":["blitz"],"enabled":true},
 {"id":"blitz-hard-003","text":"Каждая подсказка максимум два слова.","severity":"hard","modes":["blitz"],"enabled":true},
 {"id":"blitz-hard-004","text":"Запрещено использовать местоимения.","severity":"hard","modes":["blitz"],"enabled":true}
].map(entry=>Object.freeze({...entry,modes:Object.freeze(entry.modes)})));
function getModifierPool(mode,difficulty,registry=QUIP_MODIFIERS){
 const tiers={easy:['easy'],medium:['easy','medium'],hard:['easy','medium','hard']}[difficulty];
 if(!tiers)throw Error('Unknown modifier difficulty: '+difficulty);
 return registry.filter(entry=>entry.enabled&&entry.modes.includes(mode)&&tiers.includes(entry.severity));
}
function chooseModifier({modeId,methodId,difficulty,complications},random=Math.random){
 if(modeId!=='secret'&&(!complications||random()>=.35))return null;
 const pool=getModifierPool(methodId,difficulty);
 if(!pool.length)throw Error('No applicable modifier: '+methodId+'/'+difficulty);
 return pool[Math.floor(random()*pool.length)];
}

// Selection policies are independent of score rules and the immutable catalog.
const QUIP_MODIFIER_SELECTION_VERSION=3;
const QUIP_MODIFIER_SELECTION_POLICIES=Object.freeze({
 1:Object.freeze({defaultChance:20,minChance:10,maxChance:100,step:5,recentLimit:5}),
 2:Object.freeze({defaultChance:20,minChance:10,maxChance:100,step:5,recentLimit:5}),
 3:Object.freeze({defaultChance:20,minChance:10,maxChance:100,step:5,recentLimit:5})
});
function normalizeModifierText(text){
 return String(text).normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function modifierSelectionPolicy(match){
 if(match.modifierSelectionVersion==null){
  if(match.modifierChance!=null||match.modifierRecent!=null)throw Error('Missing QUIP modifier selection version');
  return null;
 }
 const policy=QUIP_MODIFIER_SELECTION_POLICIES[match.modifierSelectionVersion];
 if(!policy||!Number.isInteger(match.modifierChance)||match.modifierChance<policy.minChance||match.modifierChance>policy.maxChance||
  (match.modifierChance-policy.minChance)%policy.step||!Array.isArray(match.modifierRecent)||match.modifierRecent.length>policy.recentLimit||
  match.modifierRecent.some(entry=>!entry||typeof entry.id!=='string'||typeof entry.key!=='string'))
  throw Error('Unsupported QUIP modifier selection policy/state');
 if(match.modifierSelectionVersion===2&&(match.modifierCatalogVersion!==2||match.taskHistoryVersion!==1))throw Error('Unsupported V2 modifier catalog/history');
 if(match.modifierSelectionVersion===3&&(match.modifierCatalogVersion!==3||match.taskHistoryVersion!==1||!match.modifierSettings||JSON.stringify(match.modifierSettings)!==JSON.stringify(sanitizeModifierSettings(match.modifierSettings))))throw Error('Unsupported V3 modifier catalog/settings');
 return policy;
}
function sanitizeModifierChance(value){
 const policy=QUIP_MODIFIER_SELECTION_POLICIES[QUIP_MODIFIER_SELECTION_VERSION];
 const number=value==null?NaN:Number(value);
 return Number.isFinite(number)?Math.max(policy.minChance,Math.min(policy.maxChance,policy.step*Math.round(number/policy.step))):policy.defaultChance;
}
function choosePartyModifier(match,request,random=Math.random,registry=QUIP_MODIFIERS){
 const policy=modifierSelectionPolicy(match);
 if(!policy)return {modifier:chooseModifier(request,random),recent:null};
 if(match.modifierSelectionVersion===3)return QuipGameplayModifiers.select(match,request,random);
 if(match.modifierSelectionVersion===2)return chooseV2PartyModifier(match,request,random);
 const recent=match.modifierRecent;
 const roll=()=>{const value=random();if(!Number.isFinite(value)||value<0||value>=1)throw Error('Invalid QUIP modifier random value');return value;};
 if(!modeConfigForGame(match,request.modeId).usesModifiers||
  request.modeId!=='secret'&&(!request.complications||roll()>=match.modifierChance/100))return {modifier:null,recent};
 const pool=getModifierPool(request.methodId,request.difficulty,registry);
 if(!pool.length)throw Error('No applicable modifier: '+request.methodId+'/'+request.difficulty);
 let candidates=[];
 // Release the oldest restriction first. At most recentLimit + 1 bounded passes.
 for(let dropped=0;dropped<=recent.length;dropped++){
  const blocked=recent.slice(dropped);
  candidates=pool.filter(entry=>!blocked.some(previous=>previous.id===entry.id||previous.key===normalizeModifierText(entry.text)));
  if(candidates.length)break;
 }
 const modifier=candidates[Math.floor(roll()*candidates.length)];
 return {modifier,recent:[...recent,{id:modifier.id,key:normalizeModifierText(modifier.text)}].slice(-policy.recentLimit)};
}
