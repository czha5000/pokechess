function bootBattleApp(){
'use strict';
const {Game,MECHANICS,CARDS,skillBranches,HEROES,TACTICS,RELICS,RELIC_BY_ID,MISSIONS,fitsRelic,distance,validBuild}=window.DeployGame;
const $=id=>document.getElementById(id),canvas=$('board');
const logbook=window.BattleHistory;
let game=new Game(),selected=-1,aim={x:370,y:155},hover=false,mode='card',preview=null;
game.setTactic('tactical');
game.trackActions=!!logbook;
window.wenshouCanUpdate=()=>game.phase!=='battle';
let replacements=new Set(),shown='',acc=0,uiTime=0,toastUntil=0,toastText='',dragging=false;
let touchMode=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0,touchTargeted=false;
let dodgeDrag=null,dodgePreview=null,firstTap=null;
function tapHero(drag,e){
 if(game.arena!=='clearing'){game.escape(drag.id);notice(game.message);return;}
 const old=firstTap;
 firstTap=null;
 if(game.paused||game.phase!=='battle'||e.timeStamp-drag.started>450)return;
 if(old&&old.id===drag.id&&drag.started-old.at<=400&&
    Math.hypot(old.x-e.clientX,old.y-e.clientY)<40){
  if(!game.brace(drag.id)&&!game.isBraced(game.mains.find(h=>h.id===drag.id)))notice(game.message);
 }else firstTap={id:drag.id,at:e.timeStamp,x:e.clientX,y:e.clientY};
}
let lockedCaster=null,cardDrag=null,ignoreCardClick=0,replaceSkill=null;let loadoutHero=1;
const beginHome=$('begin').parentElement,startDock=document.createElement('div');startDock.id='start-dock';document.querySelector('.command').prepend(startDock);
if(logbook){
 const button=document.createElement('button');button.type='button';button.textContent='战斗记录';button.className='history-open';button.dataset.history='';
 startDock.append(button);
 document.addEventListener('click',e=>{if(e.target.closest('[data-history]'))logbook.open();});
}
if($('mode-tabs'))$('mode-tabs').after($('party-picker'));
const draftPresets={toxincraft:'孢毒接力',shieldcraft:'积盾反击',tactical:'攻防取舍',voltghost:'麻痹追击'};
const presetButtons=Object.keys(draftPresets).map(id=>document.querySelector('[data-tactic="'+id+'"]')).filter(Boolean);
for(const b of presetButtons)b.dataset.presetName=b.textContent;
const moreTactics=document.createElement('button');moreTactics.id='more-tactics';moreTactics.textContent='更多配招';$('tactics').append(moreTactics);moreTactics.onclick=()=>{const expanded=$('tactics').dataset.expanded!=='true';$('tactics').dataset.expanded=String(expanded);moreTactics.textContent=expanded?'收起配招':'更多配招';};
const picker=document.createElement('div');picker.id='caster-picker';picker.hidden=true;document.body.append(picker);
function hidePicker(){picker.hidden=true;}
function showPicker(slot,rect){
 const choices=game.casters(game.hand[slot]).units,c=game.cards[game.hand[slot]];
 picker.innerHTML='<small>滑过头像选择施法者，再拖向战场</small><div>'+choices.map(u=>'<button data-caster="'+u.id+'">'+portrait(u.hero)+' '+u.name+(u.busy?' · 蓄力':u.stun>0?' · 控制':'')+'</button>').join('')+'</div>';
 picker.style.left=Math.max(8,Math.min(innerWidth-248,rect.left))+'px';picker.style.top=Math.max(8,rect.top-83)+'px';picker.hidden=choices.length<2;picker.style.top=Math.max(8,rect.top-picker.offsetHeight-8)+'px';
}
document.documentElement.classList.toggle('touch-ui',touchMode);
$('help-toggle').textContent='规则';document.querySelector('nav').prepend($('help-toggle'));
let toastOrder=null,actionError=false;
function notice(s,order=null,failed=false){
 toastOrder=order;actionError=failed;toastText=s;toastUntil=performance.now()+(failed?1450:2600);
}

const skillDrawings={"sidestep":"<path d=\"M18 72Q40 20 66 42L54 52M66 42L63 27\"/><path d=\"M20 51L30 38M30 76L40 63\"/><ellipse cx=\"73\" cy=\"66\" rx=\"12\" ry=\"18\"/>","tackle":"<path d=\"M12 35H38M8 52H31M17 70H38\"/><path d=\"M40 32L67 24L83 47L75 73L48 76L34 54Z\"/><path d=\"M83 32L92 23M88 54H97M83 74L92 84\"/>","spark":"<path d=\"M13 70L52 30L42 56L86 22L63 66L79 59L57 85\"/><path d=\"M15 36L31 22M12 51L23 40\"/>","fire":"<path d=\"M66 13L73 34L95 35L78 49L84 71L65 58L46 71L51 49L34 35L57 34Z\"/><path d=\"M14 53L38 43M12 72L41 56M28 85L48 68\"/>","meteor":"<path d=\"M10 30L85 44L98 54L85 65L10 78Z\"/><ellipse cx=\"22\" cy=\"54\" rx=\"9\" ry=\"25\"/><path d=\"M85 23V35M85 75V88M64 14L71 30M65 82L70 72\"/>","ember":"<path d=\"M12 62L35 39L49 55L65 39L88 61L72 82L51 66L30 82Z\"/><path d=\"M50 14V32M35 21L40 31M65 21L60 31\"/>","retreat":"<path d=\"M12 73L35 51L27 47L65 19L52 44L76 38L46 81L51 62Z\"/><path d=\"M70 65L90 45M77 78L92 62\"/>","snare":"<path d=\"M18 22L36 40L48 25L62 40L82 22L78 48H22ZM22 56H78L82 82L62 67L48 82L36 67L18 82Z\"/>","waterneedle":"<path d=\"M14 79L35 38L85 17L62 66Z\"/><path d=\"M31 65L72 29M12 46L23 35M50 85L62 73\"/>","tide":"<path d=\"M15 53C15 11 85 11 85 51C85 87 30 87 30 53C30 30 66 30 66 51C66 67 43 67 43 52\"/><path d=\"M13 53L24 43M13 53L5 40\"/>","shell":"<path d=\"M50 14L82 28V52Q77 77 50 89Q23 77 18 52V28Z\"/><path d=\"M24 54Q37 40 50 54T77 54M50 23V45\"/>","spring":"<path d=\"M35 85V39H65V85ZM27 39L50 13L73 39M43 50H57M43 64H57\"/><path d=\"M12 61V79M4 70H20M85 47V65M76 56H94\"/>","rush":"<path d=\"M10 78Q32 36 58 53Q40 25 66 21Q88 18 85 40Q75 59 91 77Z\"/><path d=\"M31 66L70 39M58 39H70V51\"/>","lure":"<circle cx=\"50\" cy=\"27\" r=\"15\"/><path d=\"M50 42V78M23 48H77M50 78L29 91M50 78L72 91M38 16L26 7M63 16L75 7\"/>","needle":"<path d=\"M58 12L29 54H48L37 89L78 40H58Z\"/><path d=\"M16 28L30 35M16 74L27 67\"/>","bolt":"<path d=\"M15 31Q9 14 28 16Q45 1 58 18Q82 8 86 31Z\"/><path d=\"M54 36L34 62H53L41 91L78 54H58L70 36\"/>","gale":"<path d=\"M12 31H64Q85 31 80 16Q74 7 63 16M8 49H78Q100 49 85 66M16 69H51Q75 69 67 86Q56 99 46 83\"/>","flight":"<path d=\"M50 77Q15 74 10 20L37 38L32 20L50 43L68 20L63 38L90 20Q85 74 50 77Z\"/><path d=\"M50 83V96\"/>","mend":"<path d=\"M30 78Q10 41 72 15Q87 68 30 78ZM29 83L68 25M42 58L64 55M47 47V32\"/><path d=\"M77 72V94M66 83H88\"/>","pack":"<path d=\"M8 28L22 39L37 27L44 57L25 77L7 58ZM55 28L68 39L85 27L94 57L74 77L55 58\"/><path d=\"M16 51L23 55M31 51L25 55M64 51L71 55M80 51L73 55\"/>","venom":"<path d=\"M17 82L37 48L77 16L62 55Z\"/><circle cx=\"28\" cy=\"24\" r=\"8\"/><circle cx=\"78\" cy=\"72\" r=\"11\"/><circle cx=\"53\" cy=\"84\" r=\"5\"/>","vine":"<path d=\"M25 91Q7 56 44 49Q84 42 67 11M75 91Q93 56 56 49Q16 42 33 11\"/><path d=\"M28 62L13 65M72 62L87 65M39 36L26 28M60 35L75 27\"/>","blossom":"<path d=\"M50 53C8 48 8 14 36 21L50 40C50 4 86 8 78 33L59 50C94 43 98 81 70 78L52 60C60 92 24 98 22 73Z\"/><circle cx=\"50\" cy=\"53\" r=\"9\"/>","harvest":"<circle cx=\"35\" cy=\"63\" r=\"17\"/><circle cx=\"61\" cy=\"67\" r=\"17\"/><circle cx=\"49\" cy=\"43\" r=\"17\"/><path d=\"M48 26L63 12M67 24Q90 28 86 55L75 42\"/>","grit":"<path d=\"M18 39L40 24L62 34L72 60L48 84L24 70ZM40 24L38 58L24 70M38 58L62 34M38 58L48 84\"/><path d=\"M72 17L86 28L79 40M11 17L20 25\"/>","rockrush":"<circle cx=\"61\" cy=\"52\" r=\"28\"/><path d=\"M50 28L45 53L62 76M45 53L86 43M8 31H29M6 51H23M13 73H31\"/>","shieldstrike":"<path d=\"M50 16L79 28L74 60L57 78L50 57L59 45L46 38L41 16M35 22L18 30L23 64L40 83L37 58L27 50L36 43\"/><path d=\"M68 78L87 92M83 65L96 68\"/>","bulwark":"<path d=\"M9 78L32 29L44 47L60 13L92 78Z\"/><path d=\"M23 78V57L50 68L78 57V78L50 94Z\"/>","thunderwave":"<path d=\"M49 17L32 49H49L40 77L67 40H52L64 17\"/><path d=\"M22 24Q5 48 22 76M78 24Q95 48 78 76\"/>","electroball":"<circle cx=\"50\" cy=\"51\" r=\"27\"/><path d=\"M54 25L36 53H52L43 77L65 47H51L62 25M9 43L21 38M79 66L92 61M40 8L47 19M63 82L68 95\"/>","voltswitch":"<path d=\"M17 34Q48 5 79 32L68 32M79 32L77 18M83 68Q52 97 21 70L33 70M21 70L23 84M55 33L38 53H54L45 72L65 48H51Z\"/>","shadowpin":"<path d=\"M30 17L71 17L61 44L50 86L39 44Z\"/><ellipse cx=\"50\" cy=\"83\" rx=\"31\" ry=\"7\"/>","shadowball":"<circle cx=\"51\" cy=\"52\" r=\"25\"/><path d=\"M20 43Q7 17 37 22M63 23Q92 11 83 43M80 65Q95 90 64 83M36 81Q8 92 20 61\"/><path d=\"M37 48L45 53M63 48L55 53\"/>","hex":"<path d=\"M50 12L86 50L50 88L14 50ZM26 50Q50 25 74 50Q50 75 26 50Z\"/><circle cx=\"50\" cy=\"50\" r=\"9\"/><path d=\"M12 13L24 25M76 76L88 88M12 88L24 76M76 25L88 13\"/>","substitute":"<path d=\"M24 83V43L17 16L40 31H60L83 16L76 43V83L62 74L50 85L38 74Z\"/><path d=\"M34 49H42M58 49H66M39 65L50 70L61 65\"/>"};
const skillPalette={"water":"#70d8ff","lightning":"#ffe36a","ghost":"#c5a3ff","spore":"#c5a6ed","plant":"#a7ec94","earth":"#efbd8e","wind":"#b5f5dc","wings":"#d4edf9","normal":"#ffe7b1","fox":"#ffe7b1","turtle":"#70d8ff"};
Object.assign(skillDrawings,{shieldbash:'<path d="M18 20L58 14L70 45L48 80L18 58Z"/><path d="M66 20L86 38L71 44M74 60L92 66M70 79L82 93"/>',toxinjet:'<path d="M15 76L25 40L55 22L72 44L48 75Z"/><circle cx="81" cy="24" r="7"/><circle cx="83" cy="59" r="6"/>',proliferate:'<circle cx="30" cy="54" r="18"/><circle cx="70" cy="34" r="12"/><circle cx="75" cy="73" r="14"/><path d="M49 50L60 40M49 62L59 68M14 19H34M24 9V29"/>',toxinburst:'<circle cx="50" cy="50" r="21"/><path d="M50 5V22M50 78V95M5 50H22M78 50H95M17 17L30 30M70 70L83 83M17 83L30 70M70 30L83 17"/>'});
skillDrawings.poisonseed='<path d="M48 86Q4 65 44 37Q91 60 48 86Z M44 37Q11 32 14 14Q40 11 44 37Q46 9 79 12Q78 35 44 37Z"/><circle cx="82" cy="56" r="8"/><circle cx="76" cy="80" r="5"/>';
function skillRole(c){return c.poison||c.poisonGrow||c.poisonBurst||c.harvest?'poison':c.shieldBash||c.shieldStrike?'convert':c.type==='shield'?'guard':['heal','healfield'].includes(c.type)?'heal':c.type==='dash'?'move':c.stun||c.control||c.pull||c.push?'control':['lure','pack'].includes(c.type)?'support':'attack';}
const roleLook={attack:{color:'#ffbd79',name:'伤害',shape:'<path d="M50 4L94 50L50 96L6 50Z"/>'},guard:{color:'#83dfff',name:'护盾',shape:'<path d="M50 4L90 20V53Q85 81 50 96Q15 81 10 53V20Z"/>'},poison:{color:'#d5a0ff',name:'中毒',shape:'<path d="M50 3Q91 51 88 65Q82 96 50 96Q18 96 12 65Q9 51 50 3Z"/>'},convert:{color:'#ffd667',name:'兑现',shape:'<path d="M8 22H70V8L96 35L70 61V47H8ZM92 78H30V92L4 65L30 39V53H92Z"/>'},heal:{color:'#9befa5',name:'治疗',shape:'<path d="M34 6H66V34H94V66H66V94H34V66H6V34H34Z"/>'},move:{color:'#e9e6ff',name:'位移',shape:'<path d="M10 16L43 50L10 84H50L88 50L50 16Z"/>'},control:{color:'#82bfff',name:'控制',shape:'<path d="M14 8H86V92H14Z"/>'},support:{color:'#a6e6ce',name:'支援',shape:'<circle cx="50" cy="50" r="45"/>'}};
const illustrations={
 spark:'<path fill="#ffc456" stroke="#fff3bc" stroke-width="3" d="M20 83 85 26 77 52 154 12 100 77 108 53 65 104 69 69Z"/><path stroke="#ffe39c" stroke-width="4" d="M26 46 59 24M102 102l50-35"/>',
 fire:'<path stroke="#f8ad67" stroke-width="7" d="M14 96 92 49M34 109l72-44M20 70l63-38"/><path d="m112 10 10 30 34 1-25 21 8 31-28-18-27 19 8-32-24-19 32-3Z" fill="#ffdc70" stroke="#fff5b4" stroke-width="4"/><path fill="#ffffee" d="m113 30 5 17 18 1-15 10 4 17-14-10-14 10 4-17-14-10 19-1Z"/>',
 meteor:'<path d="M13 106 12 66 160 15 43 109Z" fill="#ff7833"/><path d="M17 102 15 75 160 15 35 103Z" fill="#ffca43"/><path d="M20 86 162 14 31 96Z" fill="#fff8ca"/><g fill="none" stroke="#fff3aa" stroke-width="4" transform="rotate(-28 86 58)"><ellipse cx="79" cy="60" rx="11" ry="41"/><ellipse cx="103" cy="60" rx="8" ry="30"/></g>',
 ember:'<path d="M90 105Q37 82 44 27L90 12 136 27Q143 82 90 105Z" fill="#65c7ee" stroke="#cdffff" stroke-width="4"/><path d="m55 49 19-4 16 13 16-13 19 4-35 34Z" fill="#e3fff9"/><path fill="#e2fffb" d="m91 20 4 10 10 4-10 4-4 11-4-11-11-4 11-4Z"/>',
 vine:'<g fill="none" stroke="#a8f3e5" stroke-width="6"><path d="M38 18Q154 90 64 102T101 10M126 108Q41 33 99 24T90 95"/></g><path d="m50 36 3-20 14 29m59 32 17 2-26-27" fill="#e9ffc1"/>',
 harvest:'<path fill="#a8eba2" d="M83 39Q51 38 54 12Q86 7 89 36Q104 3 132 20Q126 36 83 39"/><g stroke="#ffe7ff" stroke-width="4" fill="#b073e8"><circle cx="69" cy="65" r="22"/><circle cx="112" cy="58" r="21"/><circle cx="93" cy="84" r="22"/></g><path d="M11 97Q112 97 161 18Q140 89 11 97" fill="#fffccd"/>',

 needle:`<path d="M18 105Q74 89 155 22" stroke="#e0f9b1" stroke-width="5" fill="none"/><path d="M49 86Q26 49 82 50Q89 72 49 86M80 65Q76 22 116 34Q117 51 80 65" fill="#9cdb70" stroke="#e7f1aa" stroke-width="2"/><path d="m112 45 43-23-21 42-4-20Z" fill="#fff8c4"/><path d="m28 95 85-49M47 108l76-52" stroke="#b7f1bf" stroke-width="2" opacity=".5"/><circle cx="124" cy="26" r="3" fill="#f5efae"/>`,
 venom:`<path d="M18 95Q45 21 103 56T164 38" stroke="#d9b6f5" stroke-width="18" stroke-linecap="round" fill="none"/><path d="M22 92Q53 33 103 61T160 44" stroke="#f2d0f6" stroke-width="4" fill="none"/><path d="M115 32q-18-27-22 0a11 11 0 0022 0M153 82q-24-37-30 0a15 15 0 0030 0" fill="#bd8fe6" stroke="#ecd1fa" stroke-width="2"/><circle cx="70" cy="88" r="8" fill="#a7cbe1"/><circle cx="50" cy="27" r="4" fill="#ead0ff"/>`,
 growth:`<path d="M88 105Q89 64 68 51M88 88q25-49 46-45" fill="none" stroke="#c0d29c" stroke-width="5"/><ellipse cx="69" cy="49" rx="27" ry="20" fill="#b08ad5" stroke="#e3c7f2" stroke-width="2"/><ellipse cx="135" cy="43" rx="18" ry="14" fill="#ab77cd" stroke="#dfb9ee" stroke-width="2"/><ellipse cx="90" cy="22" rx="12" ry="10" fill="#c3a3e5"/><path d="M60 49q10-21 20-5M127 42q7-13 13-4" stroke="#f5e5ff" stroke-width="4" stroke-linecap="round" fill="none"/><path d="m40 67-11 8m100-55 8-9m18 57 12 8" stroke="#c2e6a4" stroke-width="2"/><circle cx="42" cy="31" r="4" fill="#e0f3ac"/>`,
 bloom:`<path d="M90 112V62" stroke="#a7d99a" stroke-width="5"/><path d="M88 96q-48 0-39-31 34 5 39 31M92 86q35-38 49-16-13 27-49 16" fill="#84c69a" stroke="#bde7ad" stroke-width="2"/><g fill="#f5dbb4" stroke="#fff2cf" stroke-width="2"><ellipse cx="90" cy="35" rx="12" ry="22"/><ellipse cx="73" cy="49" rx="12" ry="22" transform="rotate(-65 73 49)"/><ellipse cx="107" cy="49" rx="12" ry="22" transform="rotate(65 107 49)"/><ellipse cx="79" cy="65" rx="12" ry="20" transform="rotate(-145 79 65)"/><ellipse cx="101" cy="65" rx="12" ry="20" transform="rotate(145 101 65)"/></g><circle cx="90" cy="52" r="12" fill="#e9c969"/><path d="M40 101Q13 47 52 17M139 101q28-54-11-84" stroke="#cbe8d0" stroke-width="2" opacity=".6" fill="none"/>`
};

function cardPicture(id){
 const c=game.cards[id],color=roleLook[skillRole(c)].color;
 const study={venom:'needle',toxinjet:'venom',proliferate:'growth',blossom:'bloom'}[id];
 const shape=study?illustrations[study]:id==="needle"?null:illustrations[id];
 const image=shape||'<g transform="translate(40 8) scale(1.04)" fill="'+color+'" fill-opacity=".75" stroke="#fff8d8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+skillDrawings[id]+'</g>';
 return '<svg class="card-picture" viewBox="0 0 180 120" aria-hidden="true"><path d="M0 97L103 23 26 97 130 0 0 106 M56 120 180 46 114 103 180 81 180 120" fill="'+color+'" opacity=".15"/><path d="m46 30 2 6 6 2-6 2-2 6-2-6-6-2 6-2 M142 75l2 7 7 2-7 2-2 7-2-7-7-2 7-2" fill="#fff6cb"/>'+image+'</svg>';
}
function skillArt(id){const c=game.cards[id],look=roleLook[skillRole(c)],color=look.color;return '<svg class="skill-art" viewBox="0 0 100 100" aria-hidden="true"><g fill="'+color+'" fill-opacity=".16" stroke="'+color+'" stroke-opacity=".6" stroke-width="2">'+look.shape+'</g><g transform="translate(14 14) scale(.72)" fill="'+color+'" fill-opacity=".32" stroke="'+color+'" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+skillDrawings[id]+'</g></svg>';}
skillDrawings.toxicmist='<circle cx="29" cy="49" r="18"/><circle cx="78" cy="29" r="12"/><circle cx="78" cy="75" r="12"/><path d="M51 43L60 34M51 56L60 65M20 22L17 13M13 68L7 75"/>';
skillDrawings.poisonseed='<path d="M50 15C20 25 18 60 50 70C82 60 80 25 50 15Z"/><path d="M50 40V90M50 75L30 62M50 82L72 68"/><circle cx="22" cy="30" r="5"/><circle cx="78" cy="30" r="5"/>';
function handEffect(c,echo){const s=echo?.45:1,n=v=>Math.round(v*s),d=v=>Math.round(v*s*game.power);if(c.poisonSeed)return '毒 +'+Math.max(1,Math.floor(c.poison*s))+' · 后续+'+(2*Math.max(1,Math.floor(c.poison*s)));if(c.poisonCopy)return '毒 +'+Math.floor(c.poison*s)+' · 扩散';if(c.poisonGrow)return c.growthFactor===3?(echo?'毒 +90%':'毒 ×3'):echo?'增殖 45%':'毒 ×2 +'+c.growBonus;if(c.poisonBurst)return d(c.burstBase)+' + 毒×'+Number((c.poisonBurst*s*game.power).toFixed(2));if(c.allySetupBonus)return d(c.damage)+' · 同伴 +'+d(c.allySetupBonus);if(c.harvest)return '消耗毒层 → 伤害';if(c.shieldStrike)return c.retainShield?'留盾 ½ · 援盾×3':'耗盾 · 援盾×3';if(c.shieldBash)return '盾越厚 · 伤越高';if(c.doubleShield)return '叠盾 ×'+(1+s)+' +'+n(c.amount);if(c.type==='shield')return '盾 +'+n(c.amount);if(c.type==='heal')return '治疗 +'+n(c.amount)+(c.allyShield?' / 盾+'+n(c.allyShield):'');if(c.poison)return '毒 +'+Math.max(1,Math.floor(c.poison*s))+(c.doubleTarget?' · 双目标':c.holdPoison?' · 锁层':'层');if(c.type==='healfield')return '每秒治疗 '+n(c.amount)+' / '+c.life+'秒';if(c.type==='firefield')return '每秒伤害 '+d(c.amount);if(c.type==='lure')return '诱饵 '+n(c.hp)+'生命';if(c.type==='pack')return '召唤 2只';if(c.type==='dash')return '位移'+(c.damage?' / '+d(c.damage)+'伤':c.shield?' / 盾+'+n(c.shield):'');if(c.stun)return '打断 '+(c.stun*s).toFixed(1)+'秒';if(c.control)return '牵制 '+(c.control*s).toFixed(1)+'秒';if(c.centerDamage)return '中心 '+d(c.centerDamage)+' / 溅射 '+d(c.damage);if(c.damage)return (c.single?'单体 ':'范围 ')+d(c.damage)+'伤';return roleLook[skillRole(c)].name;}
const portraitNames=['squirtle','eevee','zapdos','bulbasaur','golem','pikachu','gengar'];
function portrait(i){return '<img class="pokemon-portrait" src="assets/portraits/'+portraitNames[i]+'.png" alt="" draggable="false">';}
function skillSummary(c){
 if(c.doubleTarget)return '双目标 · 各附毒 '+c.poison+' 层';if(c.poison&&!c.damage&&!c.poisonCopy&&!c.poisonSeed)return '单体中毒 '+c.poison+' 层'+(c.holdPoison?' · 6秒锁层':'');if(c.poisonSeed)return '毒+'+c.poison+' · 2秒/4秒各+'+c.poison;if(c.poisonCopy)return '毒 +'+c.poison+' · 同步毒层';if(c.poisonGrow)return c.growthFactor===3?'毒层 ×3':'毒层 ×2 +'+c.growBonus;if(c.poisonBurst)return c.burstBase+' + 毒×'+c.poisonBurst+' · 留毒';if(c.allySetupBonus)return c.damage+' · 同伴异常 +'+c.allySetupBonus;if(c.shieldBash)return c.damage+' + 盾×'+(c.bashRate||.5)+' · 留盾';if(c.shieldStrike)return c.damage+' + 盾×1.5 / 援盾×3';if(c.harvest)return c.damage+' + 毒×'+(c.harvestRate||2)+' · 清毒';if(c.doubleShield)return '盾×2 + '+c.amount;if(c.centerDamage)return '中心 '+c.centerDamage+' / 溅射 '+c.damage;
 if(c.type==='shield')return '护盾 +'+c.amount;if(c.type==='heal')return '治疗 +'+c.amount+(c.allyShield?' · 盾+'+c.allyShield:'');if(c.type==='healfield')return '治疗 '+c.amount+'/秒';if(c.type==='firefield')return '持续伤害 '+c.amount+'/秒';if(c.type==='dash')return '位移'+(c.damage?' · '+c.damage+'伤':'')+(c.shield?' · 盾+'+c.shield:'');if(c.type==='lure')return '诱饵 · '+c.hp+'生命';
 if(c.type==='pack')return '召唤 2只 · '+(c.life||10)+'秒';return (c.single?'单体 ':'范围 ')+(c.damage||0)+'伤'+(c.poison?' · 毒+'+c.poison:c.stun?' · 打断':c.control?' · 牵制':c.allySetupBonus?' · 同伴增伤':'');
}
function cardDescription(c,echo=false){
 const s=echo?.45:1,n=value=>Number((value*s).toFixed(2)),damage=n((c.damage||0)*game.power);
 if(c.quickDodge)return '1灵能＋本牌 · 立即位移'+(echo?59.5:85)+' · 可拖角色触发';
 if(c.centerRadius)return '中心单体 '+n(c.centerDamage*game.power)+' · 其余溅射 '+damage+(c.expose?' · 中心易伤'+n(c.expose)+'秒':'');
 if(c.poisonSeed)return handEffect(c,echo)+'层 · 2秒/4秒补毒，收割不移除毒种';if(c.poisonCopy)return handEffect(c,echo)+' · 最近另一名敌人补到同层，不覆盖更高层数';if(c.poisonGrow||c.poisonBurst)return handEffect(c,echo)+' · 需先叠毒，保留毒层和跳毒计时';if(c.shieldBash)return skillSummary(c);
 if(c.poison&&!c.damage)return handEffect(c,echo)+' · 无直接伤害';
 if(c.type==='blast')return (c.doubleTarget?'双目标各 ':c.single?'单体伤害 ':'范围伤害 ')+damage+(c.poison?' · 中毒'+Math.max(1,Math.floor(c.poison*(echo?.45:1)))+'层':'')+(c.harvest?' · 清毒，每层追加'+n((c.harvestRate||2)*game.power):'')+(c.shieldStrike?' · 自加盾×'+n(1.5*game.power)+'，援盾×'+n(3*game.power):'')+(c.stun?' · 控制 '+n(c.stun)+' 秒':c.push?' · 击退 '+n(c.push):c.pull?' · 聚拢 '+n(c.pull):'')+(c.allySetupBonus?' · 同伴标记至多 +'+n(c.allySetupBonus*game.power):'')+(c.control?' · '+(c.controlKind==='paralysis'?'麻痹':'牵制')+'35% / '+n(c.control)+'秒':'')+(c.burn?' · 灼烧 '+n(c.burn*game.power)+'/s':'');
 if(c.doubleShield)return '已有盾增加'+n(100)+'% · 再增加'+n(c.amount)+'盾';
 if(c.type==='shield')return (c.singleAlly?'单体':'区域')+'增加护盾 '+n(c.amount)+' · 可累加';
 if(c.type==='heal')return '区域治疗 '+n(c.amount)+(c.allyShield?' · 护盾 '+n(c.allyShield):'');
 if(c.type==='healfield')return '每秒治疗 '+n(c.amount)+' · '+c.life+' 秒 · 全队限1个';
 if(c.type==='firefield')return '火区 '+n(c.amount*game.power)+'/s · 灼烧 '+n(c.burn*game.power)+'/s · '+c.life+' 秒';
 if(c.type==='dash')return '自身跃迁'+(c.damage?' · 伤害 '+damage:'')+(c.heal?' · 回复 '+n(c.heal):'')+(c.shield?' · 护盾 '+n(c.shield):'');
 if(c.type==='lure')return n(c.hp)+' 生命诱饵 · '+c.life+' 秒';
 if(c.type==='pack')return '两只风速狗 · '+n(75)+' 生命 / '+n(13)+' 攻击 · '+(c.life||10)+' 秒';
 return c.desc;
}
function coopDescription(c){
 const delay=game.refillDelay(c);
 const refill=game.arena!=='clearing'?'':delay?'出牌后此槽 '+delay+' 秒补牌。':'出牌时立即补齐所有等待中的手牌。';
 return (c.upgradeName?'强化「'+c.upgradeName+'」'+c.upgradeText+'。':'')+refill+(c.ruleNotes||'');
}
function mechanismPanel(ids){const keys=[...new Set(ids.flatMap(id=>game.cards[id].mechanisms||[]))];return '<details class="mechanism-panel"><summary>状态机制说明 · 层数 / 持续 / 触发与消耗</summary><p>以下为基础数值；遗物与残响可改变伤害、效力和部分时长。元素属性不自动附加状态，以技能明示效果为准。</p>'+keys.map(k=>'<article><b>'+MECHANICS[k].name+'</b><p>'+MECHANICS[k].text+'</p></article>').join('')+'</details>';}

// One silhouette per relic. Use the same symbol in camp, inventory and the short proc cue.
const relicArt={
 power:['#ffc188','M23 4 9 23 18 23 14 36 31 16 22 16Z'],
 flow:['#86e8ee','M20 4C16 11 8 17 8 23a12 12 0 0 0 24 0C32 17 24 11 20 4ZM14 23q0 6 6 6'],
 vital:['#abe995','M20 36V18M20 23Q2 23 5 8Q20 8 20 23ZM20 18Q20 4 35 5Q35 20 20 18ZM12 36h16'],
 counterflow:['#89d6fd','M20 4 33 9V19Q32 29 20 36Q8 29 7 19V9ZM23 12 15 21H22L18 28'],
 dew:['#9be6e6','M14 5H26V10H24V15Q39 28 27 35H13Q1 28 16 15V10H14ZM16 10H24M10 24Q16 21 20 24T30 24M16 30H21'],
 feather:['#b9f8d5','M5 35 26 14M11 29Q6 9 34 5L31 17 23 20 28 22Q21 32 11 29ZM17 22 17 15'],
 mirror:['#98d7ff','M15 25 6 34 9 37 18 28M10 17a12 12 0 1 0 24 0 12 12 0 1 0-24 0M16 17 22 11M18 22 27 13'],
 twin:['#ffd287','M14 7Q19 7 19 13L21 22H5L8 13Q8 7 14 7ZM11 26H15M25 13Q31 11 32 19L35 28H20L22 23M25 32H29M13 7V4M27 13V9'],
 amber:['#e5b5fa','M20 3 32 12 29 30 20 37 8 27 9 12ZM9 12 23 14 32 12M23 14 20 37M9 12 17 29 29 30M20 3 23 14'],
 spore:['#d6a6ff','M5 22Q6 7 20 7Q34 7 35 22Q21 26 5 22ZM16 24 14 34H26L24 24M12 17 15 14M24 13 27 16M6 30 7 31M32 31 33 30'],
 anvil:['#9be0fa','M6 18 17 7 24 14 13 25ZM17 26 28 15 35 22 24 33ZM15 25 26 14M7 6 10 9M31 31 34 34'],
 arc:['#ffe492','M4 20 13 9 21 20 13 31ZM19 20 27 9 36 20 27 31ZM20 3V8M20 32V37'],
 prism:['#ffc08a','M4 15 12 6H28L36 15 20 35ZM4 15H36M12 6 20 35 28 6M20 2V10M3 32 8 27M32 27 37 32'],
 chime:['#f2d591','M17 8Q17 2 20 2Q23 2 23 8M7 28Q11 25 11 16Q11 8 20 8Q29 8 29 16Q29 25 33 28H7ZM16 33Q20 38 24 33M5 10 3 16M35 10 37 16']
};
function relicIcon(id){
 const [color,path]=relicArt[id];
 return '<span class="relic-icon" style="--gem:'+color+'"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="'+path+'" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg></span>';
}
function relicValue(value,unit){return Number(value.toFixed(1))+' '+unit;}
function relicShelf(recap=false){
 if(!game.relics.length||game.arena!=='clearing')return '';
 const totals=recap||game.phase==='battle'?game.battleLedger?.relicLog:null;
 const items=game.relics.map(id=>{
  const r=RELIC_BY_ID[id],log=totals?.[id];
  const note=log?'本场 '+log.count+' 次 · '+relicValue(log.total,log.unit):
   !fitsRelic(r,game.partyCards,game.cards)?'当前配招未匹配':totals&& !['vital','flow','power'].includes(id)?'本场未触发':'';
  return '<div class="relic-row">'+relicIcon(id)+'<span><b>'+r.name+'</b> <em>'+note+'</em><small>'+r.desc+'</small></span></div>';
 }).join('');
 return '<details class="relic-shelf" '+(game.phase==='battle'?'open':'')+'><summary>携带遗物 · '+game.relics.map(id=>RELIC_BY_ID[id].name).join(' / ')+'</summary>'+items+'</details>';
}
function relicGuide(){
 if(game.arena!=='clearing')return '';
 return '<details class="relic-shelf relic-guide"><summary>遗物图鉴 · '+RELICS.length+' 件</summary>'+
  (game.growth?'<p>开局随机一件。首关宝箱、第三关先击败首领再破封印，均可选一件或治疗。</p>':'<p>每次过关随机展示三件，选择一件或治疗。已获得的遗物留到本次旅程结束。</p>')+
  RELICS.map(r=>{
   const tag=game.relics.includes(r.id)?'已携带':!fitsRelic(r,game.partyCards,game.cards)?'当前配招不出':r.tag;
   return '<div class="relic-row">'+relicIcon(r.id)+'<span><b>'+r.name+'</b> <em>'+tag+'</em><small>'+r.desc+'</small></span></div>';
  }).join('')+'</details>';
}
function relicCamp(healButtons){
 const choices=game.rewardRelics.map(r=>'<button type="button" data-relic="'+r.id+'" class="relic-choice" style="--gem:'+relicArt[r.id][0]+'">'+
  '<span class="relic-tag">'+r.tag+'</span>'+relicIcon(r.id)+'<b>'+r.name+'</b><small>'+r.desc+'</small></button>').join('');
 return '<div class="camp-title"><div><span>'+(game.lootSource||'营地 · '+(game.wave+1)+' / '+(game.missionCount-1))+'</span><h2>选择一件遗物</h2></div><small>本次旅程生效<br>下一关 · '+MISSIONS[game.wave+1].name+'</small></div>'+
  '<div class="relic-draft">'+choices+'</div>'+
  (healButtons?'<div class="camp-heal"><span>或放弃遗物<br>治疗一只 · 25%</span>'+healButtons+'</div>':'')+relicShelf(true);
}
function relicFeedback(show){
 const el=$('relic-feedback');if(!el)return;
 const proc=game.lastRelic;
 el.hidden=!show||!proc||game.time-proc.at>1.55;
 if(el.hidden)return;
 if(el._proc!==proc){
  el._proc=proc;
  el.innerHTML=relicIcon(proc.id)+'<b>'+RELIC_BY_ID[proc.id].name+'</b><span>+'+relicValue(proc.value,proc.unit)+'</span>';
 }
}
// Keep branches and replacement choices on the same sheet. Only the second tap commits.
let offerFocus=-1;
function skillDraft(){
 const offer=game.skillOffers[offerFocus];
 const name=id=>game.cards[id].name;
 const owners=id=>game.activeHeroes.filter(h=>game.loadouts[h].includes(id)).map(h=>HEROES[h].name).join(' / ');
 const tile=(id,attr,tag,title,detail,cost=game.cards[id].cost)=>{
  const c=game.cards[id],color=roleLook[skillRole(c)].color;
  return '<button type="button" class="draft-tile" '+attr+' style="--tone:'+color+'"><span class="draft-type">'+tag+'</span><span class="draft-cost">'+cost+'费</span>'+cardPicture(id)+'<b>'+title+'</b><small>'+detail+'</small></button>';
 };
 let title,note,items;
 if(!offer){
  title='选择一项技能奖励';
  note=game.lootSource?'随后开启'+game.lootSource:'下一关 · '+MISSIONS[game.wave+1].name;
  items=game.skillOffers.map(({id,kind,owner},i)=>{
   const learn=kind==='learn',c=game.cards[id];
   return tile(id,'data-offer="'+i+'"',(learn?'学习 · '+HEROES[owner].name:'强化 · '+owners(id)),name(id),
    learn?skillSummary(c)+(c.upgradeName?' · '+c.upgradeName:''):skillBranches(id).map(b=>b.name).join(' / ')+' · 二选一');
  });
 }else if(offer.kind==='upgrade'){
  const {id}=offer,c=game.cards[id];
  title='强化「'+name(id)+'」';
  note=owners(id)+' · '+skillSummary(c)+(game.partyCards.filter(k=>k===id).length>1?' · 两张同时强化':'');
  items=skillBranches(id).map((b,i)=>{
   const changed={...game.cards,[id]:{...c,...b.patch}};
   const lost=game.relics.map(k=>RELIC_BY_ID[k]).filter(r=>fitsRelic(r,game.partyCards,game.cards)&&!fitsRelic(r,game.partyCards,changed));
   const warning=lost.length?' · '+lost.map(r=>r.name).join('、')+'将失效':'';
   return tile(id,'data-branch="'+i+'"','路线 '+(i?'B':'A'),b.name,b.text+warning,b.patch.cost??c.cost);
  });
 }else{
  const {id,owner}=offer,c=game.cards[id];
  title=HEROES[owner].name+'学习「'+name(id)+'」';
  note=c.cost+' 费 · '+cardDescription(c)+(c.upgradeName?' · '+c.upgradeText:'');
  items=game.loadouts[owner].map(out=>{
   const valid=game.canReplace(owner,out,id),old=game.cards[out];
   const next=game.partyCards.slice();next[next.indexOf(out)]=id;
   const lost=game.relics.map(k=>RELIC_BY_ID[k]).filter(r=>fitsRelic(r,game.partyCards,game.cards)&&!fitsRelic(r,next,game.cards));
   return tile(out,'data-forget="'+out+'"'+(valid?'':' disabled'),!valid?'需保留':lost.length?'遗物会失效':'替换',name(out),!valid?'全队最后一招施毒':lost.length?lost.map(r=>r.name).join(' / '):skillSummary(old));
  });
 }
 const control=offer?'<button data-draft-back>返回三选一</button>':'<button data-draft-skip>跳过奖励</button>';
 const help=!offer?'点选查看详情，牌库保持 8 张':offer.kind==='upgrade'?'点选一条路线，本局同名牌同步生效':'射程 '+game.cards[offer.id].range+' · 前摇 '+game.cards[offer.id].wind+' 秒 · 点旧招替换';
 return '<section class="skill-draft"><div class="camp-title"><div><span>第 '+(game.wave+1)+' 关 · '+game.mission.name+'完成</span><h2>'+title+'</h2></div>'+control+'</div>'+
  '<div class="draft-guide"><b>'+note+'</b><small>'+help+'</small></div><div class="draft-grid" style="--columns:'+items.length+'">'+items.join('')+'</div></section>';
}
function journeyRecap(){
 if(!game.growthLog.length)return '';
 return '<details class="relic-shelf"><summary>本局配招变化 · '+game.growthLog.length+' 关</summary>'+
 game.growthLog.map(a=>'<p>第 '+(a.wave+1)+' 关　'+(a.kind==='skip'?'跳过奖励':a.kind==='learn'?HEROES[a.owner].name+' · '+CARDS[a.choice].name+' → '+game.cards[a.id].name:'强化 '+CARDS[a.id].name+' · '+game.cards[a.id].upgradeName)+'</p>').join('')+'</details>';
}
function growthUI(setup,opening){
 if(game.arena!=='clearing')return;
 const locked=game.growth&&game.wave>0;
 if(document.body.dataset.journey!==String(game.growth)){
  document.body.dataset.journey=String(game.growth);
  for(const b of presetButtons)b.textContent=game.growth?draftPresets[b.dataset.tactic]:b.dataset.presetName;
 }
 if(!setup&&!opening){$('mode-tabs').hidden=true;$('growth-note').hidden=true;$('starter-relic').hidden=true;return;}
 $('tactics').hidden=!setup||locked;
 $('mode-tabs').hidden=!setup||!!game.wave;
 $('mission-picker').hidden=!setup||game.growth;
 for(const el of $('mode-tabs').children)el.setAttribute('aria-pressed',String((el.dataset.run==='growth')===game.growth));
 moreTactics.hidden=game.growth;
 $('tactics').dataset.expanded=game.growth?'false':String(moreTactics.textContent==='收起配招');
 $('tactics').querySelector('span').hidden=game.growth;
 for(let i=0;i<2;i++)$('roster-'+i).disabled=locked;
 $('party-picker').querySelector('small').textContent=!game.growth?'每只携带 4 招，合成 8 张牌库。拖动角色调整站位。':
   locked?'双兽已锁定 · 仍可拖动调整站位':'选定双兽后锁队 · 开局随机遗物，战后技能三选一';
 const note=$('growth-note');
 note.hidden=!setup||!game.escalatingBoss;
 if(!note.hidden){
  const line=game.wave===2?'先击败首领再破封印，可额外拿遗物或治疗。':'首领大招后升温，闪避也会叠层。打断或完整格挡清零。';
  if(note.textContent!==line)note.textContent=line;
 }
 const banner=$('starter-relic');
 banner.hidden=!(opening&&game.growth&&game.wave===0);
 if(!banner.hidden&&banner.dataset.starter!==game.relics[0]){
  const r=RELIC_BY_ID[game.relics[0]];
  banner.dataset.starter=r.id;
  banner.innerHTML=relicIcon(r.id)+'<div><b>初始遗物 · '+r.name+'</b><small>'+r.desc+'</small></div>';
 }
}
function battleRecap(){
 const l=game.battleLedger;if(!l)return '';const n=x=>Math.round(x),last=l.deaths.at(-1)||[...l.hits].sort((a,b)=>b.damage-a.damage)[0],d=l.damage,s=l.spent;
 const braceSummary=l.braces?'<p>主动防御 '+l.braces+' 次　减免 '+n(l.prevented||0)+' 点伤害</p>':'';
 const defense=game.defenseTrial?'<p>灵核剩余 '+Math.ceil(game.core.hp)+' / '+game.core.max+'　守核破招 '+(l.breaks||0)+' 次，其中双兽接力 '+(l.links||0)+' 次</p>':'';
 const enemy=l.enemy,amount=x=>x>0&&x<.1?'&lt;0.1':Number((x||0).toFixed(1)),enemyRecap=enemy?'<p class="recap-enemy">本场敌方出手：普攻 '+enemy.basic.count+' 次（主力扣血 '+amount(enemy.basic.hp)+' / 吸盾 '+amount(enemy.basic.shield)+'）；已完成伤害大招 '+enemy.special.count+' 次（主力扣血 '+amount(enemy.special.hp)+' / 吸盾 '+amount(enemy.special.shield)+'）。</p><small>次数含对其他目标的出手，大招落空也计；不计吟唱、打断及死亡前未完成的蓄力。扣血/吸盾仅统计我方主力，不含灵核、诱饵或召唤物；每场重新计数。</small>':'';
 return '<details class="battle-recap" '+(game.phase==='reward'&&game.arena==='clearing'?'':'open')+'><summary>本场复盘 · '+l.time.toFixed(0)+'秒</summary><div class="recap-heroes">'+l.heroes.map(r=>'<div><b>'+r.name+'</b><strong>'+n(r.entry)+' → '+n(r.exit??game.mains.find(u=>u.hero===r.hero)?.hp??0)+' HP</strong><small>承伤 '+n(r.damage)+' · 盾吸收 '+n(r.absorbed)+' · 实际治疗 '+n(r.healed)+'</small></div>').join('')+'</div><p>灵能投入：进攻 '+s.offense+' / 保护 '+s.defense+' / 闪避 '+s.dodge+' / 捕获 '+s.capture+'</p><p>有效伤害：普攻 '+n(d.basic)+' / 技能 '+n(d.skill)+' / 毒 '+n(d.poison)+' / 持续与其他 '+n(d.other)+'</p>'+(last?'<p class="recap-hit">'+(last.dead?'倒下事件：':'近期最大受击：')+last.time.toFixed(1)+'秒 '+last.target+' ← '+last.source+' · '+last.move+' −'+n(last.damage)+' HP</p>':'<p>本场主力没有受到生命伤害。</p>')+(game.arena!=='clearing'&&game.relics.includes('counterflow')?'<p>反击蓄能器：触发 '+(l.relicTriggers||0)+' 次，实际返还 '+(l.relicEnergy||0).toFixed(1)+' 灵能；自然回能 ×0.8</p>':'')+braceSummary+defense+enemyRecap+'<small>按实际扣血/吸收统计，不含过量伤害；受击摘要保留最近12次，不推断最佳策略。</small></details>';
}
function reset(wave=0,growth=game.growth){offerFocus=-1;firstTap=null;dodgeDrag=null;dodgePreview=null;
 lockedCaster=null;cardDrag=null;replaceSkill=null;hidePicker();
 logbook?.save(game,true);
 game=new Game({growth});game.trackActions=!!logbook;game.setTactic('tactical');game.wave=wave;selected=-1;mode='card';preview=null;shown='';acc=0;toastText='';touchTargeted=false;replacements.clear();
 $('overlay').hidden=true;$('inspect').close();$('mission-select').value=String(wave);ui();
}
function select(i){
 if(game.phase==='battle'&&!game.hand[i])return;
 if(game.phase==='battle'&&game.cancelOrder(i)){notice(game.message);selected=-1;hidePicker();ui();return;}
 if(game.phase==='setup'&&!game.activeHeroes.includes(i))return;
 if(game.phase==='opening'){
  if(replacements.has(i))replacements.delete(i);
  else if(replacements.size<2)replacements.add(i);
  else notice('起手最多换两张；先取消一张。');
 }else if(game.phase==='setup'||game.phase==='battle'){
  delete aim.lockId;selected=selected===i&&mode==='card'?-1:i;mode='card';preview=null;hover=true;touchTargeted=false;lockedCaster=null;hidePicker();
  if(game.phase==='battle'&&selected>=0){const choices=game.casters(game.hand[selected]).units;lockedCaster=choices.length===1?choices[0].id:null;if(choices.length>1){const card=document.querySelector('[data-slot="'+i+'"]');if(card)showPicker(i,card.getBoundingClientRect());}}
  if(game.phase==='battle'&&selected>=0){const c=game.cards[game.hand[selected]],u=game.mains.find(u=>u.hero===c?.owner);if(u?.hp>0)aim={x:Math.min(900,u.x+(['heal','shield','healfield'].includes(c.type)?0:120)),y:u.y};}
 }
 ui();
}
function enemyAt(point){return game.units.filter(u=>u.side&&u.hp>0&&distance(u,point)<45).sort((a,b)=>distance(a,point)-distance(b,point))[0];}
function updatePreview(){
 dodgePreview=dodgeDrag?game.dodgePreview(dodgeDrag.id,aim.x,aim.y):null;
 if(game.phase!=='battle'){preview=null;return;}
 if(mode==='capture')preview=game.capturePreview(enemyAt(aim)?.id);
 else if(selected>=0)preview=game.commandPreview(selected,aim.x,aim.y,lockedCaster||undefined,aim.lockId,cardDrag?.order);
 else preview=null;
}
function place(editing){
 if(game.phase==='setup'&&selected>=0){
  if(game.place(selected,aim.x,aim.y)){notice(HEROES[selected].name+'已就位');selected=game.activeHeroes.find(i=>!game.placed[i])??-1;}else notice(game.message);
 }else if(game.phase==='battle'){
  if(mode==='capture'){
   const target=enemyAt(aim);
   if(!target){notice('这里没有可捕获的目标，不扣费。');return;}
   if(target&&preview?.target?.id!==target.id){preview=game.capturePreview(target.id);notice(target.name+' · 成功率 '+Math.round(preview.probability*100)+'%，再次点击确认。');return;}
   const result=game.capture(preview?.target?.id);notice(game.message);if(result){mode='card';selected=-1;preview=null;}
  }else if(selected>=0){
   if(game.commandCast(selected,aim.x,aim.y,preview?.casterId,preview?.lockId,editing)){notice(game.message,game.orderForSlot(selected));selected=-1;preview=null;touchTargeted=false;}
   else {notice(game.message+(editing?' · 保留原指令':''),null,true);abandonCard();updatePreview();}
  }
 }
 ui();
}
function threatened(u){return !!game.incoming(u,game.arena==='clearing'?0:18);}
function canBlockWarning(u){const danger=game.incoming(u);return !!danger&&danger.loss<=.01;}
function dodgeTiming(u){
 if(game.arena!=='clearing'||!u||u.hp<=0||game.availableEnergy>=game.dodgeCost(u)||game.paused||u.stun>0)return '';
 const hit=game.incoming(u);
 if(!hit?.loss)return '';
 const price=game.dodgeCost(u);
 let wait=(price-game.availableEnergy)/game.naturalRegen;
 // A price drop before impact may make an escape affordable sooner than regen alone.
 for(let i=1;u.restAt&&i<price;i++){
  const rest=u.restAt-game.time+(i-1)*game.restInterval;
  wait=Math.min(wait,Math.max(rest,(price-i-game.availableEnergy)/game.naturalRegen));
 }
 // Never promise a last-frame escape on the same tick as impact.
 return wait+1/60<hit.wait?(Math.ceil(wait*10)/10).toFixed(1)+'s 可闪':'回能不及';
}
function displayHp(n){return n>0?Math.max(1,Math.round(n)):0;}
function partyUI(){
 if(dodgeDrag?.portrait)return;
 const key=game.hand.join()+Math.floor(game.availableEnergy)+game.damageCarry.join()+game.orders.length+game.paused+game.phase+'|'+(game.phase==='setup'?game.wounds.join()+game.tactic+game.activeHeroes.join():game.mains.map(u=>displayHp(u.hp)+':'+Math.ceil(u.shield)+':'+game.dodgeCost(u)+':'+game.isBraced(u)+':'+!!u.busy+':'+(u.stun>0)+':'+threatened(u)+':'+canBlockWarning(u)+':'+dodgeTiming(u)+':'+displayHp(u.hp-(game.incoming(u)?.loss||0))+':'+(u.lastImpact&&game.time-u.lastImpact.at<1.5?u.lastImpact.at:'')).join());
 if($('party').dataset.key===key)return;$('party').dataset.key=key;
 $('party').innerHTML=HEROES.map((h,i)=>{
  const u=game.mains.find(u=>u.hero===i),dead=u&&u.hp<=0;
  const state=!game.activeHeroes.includes(i)?'候补 · 战前可换':game.phase==='setup'?(Math.ceil(game.journeyHP(i))+' / '+game.journeyMax(i)+(game.wounds[i]?' · 带伤':'')+' · 4招'):dead?'倒下 · 留下残响':u?displayHp(u.hp)+' / '+u.max+(u.shield>0?' · '+(game.wardInfo(u)?'援盾 ':'盾 ')+Math.ceil(u.shield)+(u.shieldTime>0?' · '+Math.ceil(u.shieldTime)+'s后衰减':' · 衰减中'):'')+(u.busy?' · 施法中':u.stun>0?' · 被控制':''):'';
  if(!game.activeHeroes.includes(i))return '';
  const danger=game.phase==='battle'&&threatened(u),guarded=danger&&canBlockWarning(u),incoming=game.incoming(u),impact=u?.lastImpact&&game.time-u.lastImpact.at<1.5?u.lastImpact:null;
  const evade=u&&!dead?(danger?game.escapePreview(u.id):game.dodgePreview(u.id,u.x+20,u.y)):null;const ready=evade?.valid;
  const warned=game.arena==='clearing'&&danger&&!dead;
  const live=game.arena==='clearing'&&game.phase==='battle'&&u&&!dead;
  const cost=game.dodgeCost(u),braced=game.isBraced(u);
  const title=braced?'防御中':warned?(guarded?'盾可挡':ready?'点此闪避':game.availableEnergy<cost?(dodgeTiming(u)||'闪避不足'):'无法闪避'):h.name;
  const badge=live?'<b class="evade-fee" data-fee="'+cost+'">闪'+cost+'</b>':'<b class="hero-index">'+(game.activeHeroes.indexOf(i)+1)+'</b>';
  const shortState=warned?displayHp(u.hp)+'→'+displayHp(u.hp-incoming.loss):
   game.arena==='clearing'&&u&&!dead?(u.shield>0?displayHp(u.hp)+'  ⛨'+Math.ceil(u.shield):displayHp(u.hp)+' / '+u.max):state;
  return '<button class="hero-status '+(dead?'fallen':'')+(danger?' threatened':'')+(guarded?' guarded':'')+(braced?' braced':'')+'" data-dodge-hero="'+i+'" '+(game.phase!=='battle'||dead?'disabled':'')+' aria-label="'+h.name+'，'+state+'。'+(live?'闪避 '+cost+' 费，双击场上角色防御 1 费':'拖头像到战场闪避')+'"><span class="hero-sigil">'+portrait(i)+badge+'</span><span class="hero-copy"><b>'+title+(impact?' <mark class="hero-impact">'+(impact.hp>0?'−'+Math.ceil(impact.hp):'⛨ 挡下')+'</mark>':'')+'</b><small>'+shortState+'</small><span class="hero-health"><i style="width:'+(u?Math.max(0,u.hp/u.max)*100:100)+'%"></i></span><em>'+(danger&&!guarded?(incoming?'血−'+Math.ceil(incoming.loss)+' · ':'范围边缘 · '):'')+(guarded?'◈ 可挡 · 留盾反击':dead?'残响支援':ready?(danger?'点按避险 · '+cost+'费':'拖动移位 · 1费'):evade?.reason||'待命')+'</em></span></button>';
 }).join('');
}
function responseCues(intent,boss){
 const siege=game.siegeBoss;
 for(const el of $('hand').querySelectorAll('[data-slot]')){
  const slot=+el.dataset.slot,id=game.hand[slot],c=game.cards[id];
  if(!c)continue;
  const cue=el.querySelector('.effect-cue');
  let text='',kind='';
  if(!game.orderForSlot(slot)&&(siege||boss?.recovery>0&&(c.cost>=3&&(c.damage||c.poisonBurst)||c.controlKind==='paralysis'&&!boss.recoveryExtended))){
   const guard=c.type==='shield'||c.allyShield;
   const choices=game.casters(id).units;
   const target=guard?choices.find(h=>!h.busy):boss;
   if(target){
    const p=game.commandPreview(slot,target.x,target.y);
    if(p.valid){
     const delay=game.impactDelay(c,p)+1/60;
     if(siege){
      const action=game.siegeResponse(c,p,p.casterId);
      if(action&&action!=='repeat'){
       if(delay>=intent.wait){text='来不及';kind='late';}
       else{
        text=(guard?'加盾':'打首领')+(action==='break'?'破招':'接力');
        kind=action;
       }
      }
     }else if(delay<boss.recovery){
      const scale=p.echo?.45:1;
      text=c.poisonBurst?'硬直 · 毒×'+(c.poisonBurst+1):c.shieldStrike&&p.caster.shield>0?(c.retainShield?'碎甲 · 留盾½':'碎甲 · 留盾⅓'):
       c.centerDamage?'中心 ×1.8':c.controlKind==='paralysis'?'硬直 +'+Number((1.5*scale).toFixed(2))+'秒':'打首领 ×1.5';
      kind='break';
     }
    }
   }
  }
  if((kind||el.dataset.response)&&(kind!==el.dataset.response||text!==cue.textContent)){
   el.dataset.response=kind;
   cue.textContent=text||handEffect(c,game.casters(id).echo);
  }
 }
}
function ui(){
 if(game.paused||game.phase!=='battle')firstTap=null;
 const setup=game.phase==='setup',opening=game.phase==='opening',battle=game.phase==='battle';
 document.body.dataset.phase=game.phase;document.body.dataset.wave=String(game.wave);
 startDock.hidden=!setup;const beginParent=setup?startDock:beginHome;if($('begin').parentElement!==beginParent)beginParent.append($('begin'));
 document.body.classList.toggle('is-paused',game.paused);
 document.body.classList.toggle('is-aiming',selected>=0||!!dodgeDrag||mode==='capture');
 const intents=battle?game.units.map(u=>game.enemyIntent(u)).filter(Boolean).sort((a,b)=>Number(!!b.locked)-Number(!!a.locked)||Number(b.inRange)-Number(a.inRange)||a.readyIn-b.readyIn||(a.actor.lastSpecialAt??-1)-(b.actor.lastSpecialAt??-1)):[],intent=intents[0];
 $('danger').hidden=!intent||game.arena==='clearing';
 if(intent){$('danger-status').textContent=intent.locked?'落点已锁定 · 可打断':'下一次行动 · 预计';$('danger-name').textContent=intent.actor.name+' · '+intent.name;$('danger-detail').textContent=(intent.locked?'目标：':'预计目标：')+intent.targetName+' · '+(intent.damage?Math.round(intent.damage)+'伤害':'强化同伴');$('danger-time').textContent=intent.locked?Math.max(0,intent.wait).toFixed(1)+'s':intent.inRange?'≥'+intent.readyIn.toFixed(1)+'s':'接近后';$('danger-fill').style.width=(intent.locked?Math.min(100,Math.max(0,1-intent.wait/intent.wind)*100):Math.max(0,1-intent.readyIn/intent.cooldown)*100)+'%';$('danger').classList.toggle('urgent',!!intent.locked&&intent.wait<.6);$('danger').classList.toggle('forecast',!intent.locked);}
 const label={setup:'战前布阵',opening:'选择起手',battle:'实时交战',reward:'营地休整',victory:'旅程完成',defeat:'挑战失败'};
 $('phase').textContent=game.paused?(game.pauseSource==='tactical'?'思考 '+Math.ceil(game.pauseRemaining)+'s':'保护暂停'):label[game.phase];
 $('core').hidden=game.arena==='clearing'&&game.wave!==0;
 $('core').textContent='灵核 '+Math.ceil(game.core.hp)+' / '+game.core.max;
 $('wave').textContent=(game.wave+1)+' / '+game.missionCount+' · '+game.mission.name;
 $('time').textContent=Math.ceil(game.mission.limit-game.waveTime)+'s';
 $('field-note').textContent=game.wave===1?game.mission.goal+' · '+(game.control||0).toFixed(1)+'/14s':game.mission.goal;
 if(game.arena==='clearing'){
  if(battle)$('field-note').textContent=game.wave===1?'占点 '+game.control.toFixed(1)+'/14s':game.wave===2?(game.growth&&game.eliteDefeated?'精英已败 · 击破封印':'击破封印'):game.finale?'决战 · 击败首领':'守卫灵核';
  if(opening)$('field-note').textContent=['点头像闪避 · 双击场上角色防御',game.growth?'大招每层约 +12 伤 · 打断或全挡清零':'击破护链或用毒绕过 · 占点 14 秒',game.growth?'直接破封印过关 · 先败首领得遗物或治疗':'躲开烈焰 · 集火右下封印',game.growth?'终焰约 78 → 114 伤 · 打断或全挡清零':'决战 · 击败首领即可获胜'][game.wave];
 }
 if(battle&&!game.finale)$('field-note').textContent+=' · 敌方剩余 '+game.units.filter(u=>u.side&&u.hp>0&&u.kind!=='seal').length+'/'+game.encounterCount;
 $('formation').hidden=!setup;$('battle-controls').hidden=setup;
 const lockedHit=game.arena==='clearing'&&battle&&intent?.locked&&intent.damage>0;
 const boss=game.arena==='clearing'&&battle?game.supportBoss():null;
 if(!lockedHit&&boss?.heat)$('field-note').textContent+=' · 首领 ↑'+boss.heat;
 const siege=lockedHit&&intent.kind==='siege';
 const preparing=boss?.siegeNext&&!lockedHit&&['warm','soon'].includes(game.threatMeters().get(boss.id)?.state);
 const slowed=game.regenSlowed;
 document.body.classList.toggle('has-telegraph',!!lockedHit);
 $('field-note').classList.toggle('locked-hit',!!lockedHit);
 $('field-note').classList.toggle('safe-hit',!!lockedHit&&!slowed&&!siege);
 $('field-note').classList.toggle('siege-ready',!!preparing);
 if(preparing)$('field-note').textContent='即将攻核 · 留两只的牌或 3 费重招';
 if(lockedHit){
  const threatenedMains=game.mains.filter(u=>game.incoming(u));
  const cover=threatenedMains.length>0;
  const braced=threatenedMains.length===1&&game.isBraced(threatenedMains[0],intent.wait);
  const response=mode==='card'&&selected>=0?game.responsePreview(preview,intent):'';
  const partner=siege&&intent.firstCaster&&game.mains.find(h=>h.hp>0&&h.id!==intent.firstCaster);
  const result=siege?(partner?'1/2 · 换'+partner.name:'双兽接力 / 3费+'):braced?'已防 · 扣血 '+Math.round(game.incoming(threatenedMains[0]).loss):slowed?Math.round(intent.damage)+' 伤':cover?'盾可挡':'主力安全';
  const title=siege?'灵核 −'+Math.ceil(intent.damage):intent.name;
  $('field-note').textContent=title+'  '+(Math.ceil(intent.wait*10)/10).toFixed(1)+'s  ·  '+(response||result);
 }
 $('intel').hidden=!setup;$('quick').hidden=!setup;$('loadout').hidden=false;$('mission-picker').hidden=!setup;
 $('tactics').hidden=!setup;$('party-picker').hidden=!setup;$('party-mode').value=String(game.activeHeroes.length);for(let j=0;j<3;j++){const el=$('roster-'+j);el.parentElement.hidden=j>=game.activeHeroes.length;el.value=String(game.activeHeroes[j]??0);for(const option of el.options)option.disabled=game.activeHeroes.includes(+option.value)&&+option.value!==game.activeHeroes[j];}
 document.querySelectorAll('[data-tactic]').forEach(b=>{const on=b.dataset.tactic===game.tactic;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});
 const title=game.growth&&setup?'本局配招'+(game.relics.length?' · 遗物 '+game.relics.length:''):game.arena==='clearing'&&game.relics.length?(battle?'牌组':'配招')+' · 遗物 '+game.relics.length:game.arena==='clearing'&&battle?'牌组':'配招面板';if($('loadout').textContent!==title)$('loadout').textContent=title;
 if(setup)$('mission-select').value=String(game.wave);
 growthUI(setup,opening);
 $('begin').hidden=!(setup||opening);$('begin').disabled=setup&&(canvas.dataset.ready!=='true'||game.activeHeroes.some(i=>!game.placed[i]));
 $('begin').textContent=opening?(replacements.size?'换 '+replacements.size+' 张并开战 →':'保留起手并开战 →'):'查看起手 →';
 $('pause').disabled=!battle||(!game.paused&&game.pauseRemaining<=0);$('pause').textContent=game.paused?(game.pauseSource==='tactical'?'继续 · '+Math.ceil(game.pauseRemaining)+'s':'继续战斗'):game.pauseRemaining>0?'思考 · '+Math.ceil(game.pauseRemaining)+'s':'思考已用完';$('pause').title='每场共12秒思考时间；切到后台或竖屏的保护暂停不计时。';
 $('touch-controls').hidden=!(touchMode&&battle&&mode==='capture');
 $('confirm-target').disabled=!touchTargeted||!preview?.valid||game.paused;
 $('confirm-target').textContent=!touchTargeted?'先点战场选择目标':game.paused?'继续战斗后确认':mode==='capture'?'确认捕获 · 3 灵能':'确认施放 · '+(game.cards[game.hand[selected]]?.cost||0)+' 灵能';
 $('toast').textContent=performance.now()<toastUntil&&(!toastOrder||game.orders.includes(toastOrder))?toastText:'';
 if(opening)$('toast').textContent='';
 relicFeedback(battle&&!lockedHit&&!game.paused&&!cardDrag&&!dodgeDrag);
 $('toast').classList.toggle('action-error',actionError);
 if(game.arena==='clearing'&&battle&&!actionError&&(/已选 |施放 ·|闪避 · 消耗/.test(toastText)||intents.some(i=>i.locked)))$('toast').textContent='';
 if(setup){
  $('hint').textContent=selected>=0?'摆放 '+HEROES[selected].name+' · 点击左侧陆地':'上场主力已就位 · 可以查看起手';
  $('detail').textContent='敌情：'+game.enemyIntel.map(e=>e.name).join('、')+'。上场 '+game.activeHeroes.length+' 只，每只 4 招，共享 '+game.partyCards.length+' 张牌库；四张随机手牌。';
  if(game.arena==='clearing')$('detail').textContent=['点头像闪避，双击场上角色防御。菱形亮留两只的牌或 3 费重招。',game.growth?'回能改为每 2.9 秒 1 费。可用毒绕过紫色护链。':'紫色护链减免直伤。击破支援或用毒绕过。','远程烈焰锁定落点。击破右下封印即可获胜。','击败首领即可获胜。蓄怒敌人可打断或先击破。'][game.wave];
  const key=JSON.stringify(game.placed)+'|'+selected+'|'+game.activeHeroes.join();
  if($('formation').dataset.key!==key){$('formation').dataset.key=key;$('formation').innerHTML=HEROES.map((h,i)=>!game.activeHeroes.includes(i)?'':'<button class="beast '+(selected===i?'selected':'')+'" data-hero="'+i+'" aria-pressed="'+(selected===i)+'"><span class="icon">'+h.icon+'</span><span><b>'+h.name+'</b><small>'+h.desc+' · '+(game.placed[i]?'已就位':'待摆放')+'</small></span></button>').join('');}
 }else{
  const c=game.cards[game.hand[selected]];
  if(opening){$('hint').textContent='一次起手换牌 · 已选 '+replacements.size+' / 2';$('detail').textContent='点击不想保留的手牌。换掉的牌不会立刻抽回，确认后开战。';}
  else if(mode==='capture'&&battle){
   const p=preview,t=p?.target;
   $('hint').textContent=t?t.name+(t.capturable?(t.hp/t.max>.5?' · 需削弱至半血':' · 捕获成功率 '+Math.round(p.probability*100)+'% · 3 灵能'):' · 不可捕获'):'捕获模式 · 点击野生纹兽';
   $('detail').textContent=t&&!p.valid?p.reason:game.paused?'已暂停，预览后按空格继续。':'先削弱至半血以下；确认即判定，队伍不停火，失败也扣费。';
  }else if(c&&battle){
   const p=preview;
   $('hint').textContent=c.name+' · '+handEffect(c,p?.echo)+' · '+((p?.echo?'残响 · ':'')+(p?.caster?.name||'无可用施法者'))+(p?.caster?' · 射程 '+Math.round(p.range):'');
   $('detail').textContent=p&&!p.valid?p.reason:p?.approach?p.reason:game.paused?(touchMode?'已暂停，可调整落点；点右上角继续后再确认。':'已暂停，选好落点后按空格继续。'):cardDescription(c,p?.echo)+' · 前摇 '+c.wind+' 秒'+(p?.echo?' · 残响效力 45%':'')+(touchMode?' · 拖到落点松手施放；拖回手牌取消':' · Esc 取消');
  }else{$('hint').textContent=game.paused?'战术暂停 · 可查看手牌':'拖手牌到战场释放';$('detail').textContent=game.arena==='clearing'?'点头像闪避 · 双击角色防御':'拖角色闪避 · 仅消耗1灵能';}
  if(dodgePreview){$('hint').textContent=dodgePreview.caster?.name+' · 拖动闪避';$('detail').textContent=dodgePreview.valid?'松手消耗'+dodgePreview.cost+'灵能 · 无无敌/护盾':dodgePreview.reason;}
 $('energy').textContent=(Math.floor(game.availableEnergy*10)/10).toFixed(1)+' / '+game.maxEnergy+(game.reservedEnergy?'（预留 '+game.reservedEnergy+'）':'');$('energy-fill').style.width=Math.max(0,game.availableEnergy)/game.maxEnergy*100+'%';$('regen').textContent='每'+(1/game.naturalRegen).toFixed(1)+'秒 +1';
 const endangered=game.arena==='clearing'&&battle?game.mains.filter(h=>game.incoming(h)?.loss>0):[];
 const escapeFee=Math.max(1,...endangered.map(h=>game.dodgeCost(h)));
 const spend=dodgeDrag?(dodgePreview?.cost??1):mode==='capture'?3:cardDrag?.order?0:game.cards[game.hand[selected]]?.cost||0;
 $('energy-reserved').style.left=game.availableEnergy/game.maxEnergy*100+'%';$('energy-reserved').style.width=game.reservedEnergy/game.maxEnergy*100+'%';
 $('energy-spend').style.left=Math.max(0,game.availableEnergy-spend)/game.maxEnergy*100+'%';$('energy-spend').style.width=Math.min(spend,game.availableEnergy)/game.maxEnergy*100+'%';
 $('energy-budget').textContent=spend?(game.availableEnergy<spend?'不足 ':'本次 ')+spend+' · 余 '+Math.max(0,game.availableEnergy-spend).toFixed(1):game.reservedEnergy?'斜纹为移动施法预留':'每格 1 灵能';
 if(game.arena==='clearing'){
  const refund=dodgeDrag?game.orders.filter(o=>o.casterId===dodgeDrag.id).reduce((n,o)=>n+game.cards[o.card].cost,0):0;
  const left=game.availableEnergy+refund-spend, budget=$('energy-budget'),row=$('energy').closest('.energy-row');
  const missing=left<0, risk=spend>0&&!dodgeDrag&&left>=0&&left<escapeFee;
  row.style.setProperty('--escape-band',escapeFee/game.maxEnergy*100+'%');
  row.style.setProperty('--bar-full',game.maxEnergy/Math.max(.01,game.availableEnergy)*100+'%');
  row.classList.toggle('slow-regen',slowed);
  row.classList.toggle('spend-last',risk||missing);
  const guarding=endangered.some(h=>game.isBraced(h));
  const idle=slowed?(guarding?'已防 · 回能减半':game.availableEnergy<1?'缺 1 费 · 回能减半':'双击防 1 · 回能减半'):game.availableEnergy<1?'回能中':'双击角色防 1';
  budget.textContent=missing?'缺 '+Math.ceil(-left)+' 费':dodgeDrag?(game.incoming(dodgePreview?.caster)?'闪避':'移位')+' −'+spend:spend?'余 '+Math.floor(left)+(risk?' · 不足闪避':' 费'):idle;
 }
  $('deck-info').textContent='抽 '+game.deck.length+' / 弃 '+game.discard.length+' / 施 '+game.pending.length;
  $('capture').disabled=!battle;$('capture').classList.toggle('selected',mode==='capture');$('capture').setAttribute('aria-pressed',String(mode==='capture'));
  $('capture').textContent=game.captureCooldown>0?'捕获冷却 '+game.captureCooldown.toFixed(1)+'s':game.arena==='clearing'?'捕获 · 3':'捕获 · 3 灵能'+(touchMode?'':' [C]');
  const hints=game.hand.map((_,i)=>battle?game.comboHint(i):null);
  const handKey=escapeFee+'|'+game.orders.map(o=>o.id).join()+'|'+hints.map(h=>h?.text||'').join()+'|'+game.hand.join()+'|'+selected+'|'+Math.floor(game.availableEnergy)+'|'+game.phase+'|'+[...replacements].join()+'|'+game.mains.map(u=>u.hp<=0?'dead':u.busy?'busy':'ready').join();
  if(!cardDrag&&$('hand').dataset.key!==handKey){
   $('hand').dataset.key=handKey;$('hand').innerHTML=game.hand.map((id,i)=>{
    const c=game.cards[id];if(!c)return '<button class="card refilling" disabled data-refill="'+i+'" aria-label="补牌中"><span class="refill-clock"></span></button>';
    const echo=game.casters(id).echo,replace=replacements.has(i),isSelected=i===selected&&mode==='card';
    const queued=game.orderForSlot(i),locked=false,hint=hints[i];
    const names=game.activeHeroes.filter(j=>game.loadouts[j].includes(id)).map(j=>HEROES[j].name).join(' / ');
    return '<button data-slot="'+i+'" data-role="'+skillRole(c)+'" style="--role-color:'+roleLook[skillRole(c)].color+'" data-kind="'+c.type+'" '+(locked||!battle&&!opening?'disabled':'')+' aria-pressed="'+(opening?replace:isSelected)+'" class="card '+(hint?'combo-ready ':'')+(queued?'queued ':'')+(isSelected?'selected ':'')+(echo?'echo ':'')+(replace?'replace ':'')+(queued?'':game.availableEnergy<c.cost?'poor':battle&&game.arena==='clearing'&&game.availableEnergy-c.cost<escapeFee?'last-pip':'')+'"><span class="owner">'+(queued?'靠近中':names.includes(' / ')?'共享':names)+(echo?' · 残响':'')+(opening&&replace?' · 换掉':'')+'</span><span class="cost">'+c.cost+'</span>'+(game.arena==='clearing'?cardPicture(id):skillArt(id))+'<b>'+c.name+'</b><span class="effect-cue">'+handEffect(c,echo)+'</span><span class="key">'+(i+1)+'</span></button>';
   }).join('');
  }
 }
 if(game.arena==='clearing'&&battle){
  if(!cardDrag)responseCues(intent,boss);
  for(const o of game.orders){
   const el=$('hand').querySelector('[data-slot="'+o.slot+'"]');
   if(!el)continue;
   const eta=game.orderETA(o),badge=el.querySelector('.owner'),cue=el.querySelector('.effect-cue');
   const label=eta===null?'追赶中':'约'+eta.toFixed(1)+'秒出手';
   if(badge.textContent!==label)badge.textContent=label;
   if(cue.textContent!=='点取消 · 拖改目标')cue.textContent='点取消 · 拖改目标';
  }
  for(const el of $('hand').querySelectorAll('[data-refill]')){
   const timer=game.refilling[+el.dataset.refill];
   if(!timer)continue;
   const remaining=Math.max(0,timer.until-game.time),clock=el.firstElementChild;
   const label=(Math.ceil(remaining*10)/10).toFixed(1);
   if(clock.textContent!==label){
    clock.textContent=label;
    clock.style.setProperty('--progress',(1-remaining/timer.delay)*360+'deg');
   }
  }
 }
 const actionState=battle?(dodgePreview||preview):null;
 document.body.dataset.aimState=actionState?(!actionState.valid?'blocked':actionState.approach?'approach':'ready'):'';
 if(actionState&&!actionState.valid){
  const c=game.cards[game.hand[selected]],missing=c?Math.ceil(c.cost-game.availableEnergy):0;
  $('hint').textContent=missing>0&&!dodgePreview?'还差 '+missing+' 灵能':actionState.reason||'这个落点不能施放';
 }else if(actionState?.approach)$('hint').textContent+=' · 先接近再施放';
 partyUI();$('log').textContent=game.message;
 const latest=game.coopEvents[game.coopEvents.length-1],live=game.units.filter(u=>u.hp>0);
 $('coop-preview').textContent=battle&&mode==='card'&&preview?.coop?.text?(preview.valid?'配合预览 · ':'')+preview.coop.text+'（命中时重判）':'';
 $('teamwork').hidden=!(setup||opening||battle);
 $('teamwork-count').textContent=setup?(game.activeHeroes.length===2?'双兽接力':'三兽协作'):'配合 '+game.stats.cooperations+(game.activeHeroes.length===3?' · 三兽 '+game.stats.trios:'');
 $('teamwork-state').textContent=setup||opening?(TACTICS[game.tactic]?.guide||'试试推荐配招：聚敌焚场 / 护送突袭。每张技能仍可独立使用。'):
  latest&&game.time-latest.time<5?latest.text:
  '援盾 '+game.mains.filter(u=>u.hp>0&&game.wardInfo(u)).length+' · 牵制 '+live.filter(u=>game.active(u.controlTag)).length+' · 灼烧 '+live.filter(u=>game.active(u.burn)).length+' · 破绽 '+live.filter(u=>game.active(u.breach)).length+' · 看目标倒计时接力';
 const key=game.phase+game.wave+game.skillReward+game.wounds.join()+game.damageCarry.join()+game.campHealUsed;
 if(!battle)hidePicker();
 if(['reward','victory','defeat'].includes(game.phase)&&shown!==key){
  logbook?.save(game);
   shown=key;selected=-1;mode='card';$('overlay').hidden=false;
  const stats=journeyRecap()+(logbook?'<button class="history-open" type="button" data-history>战斗记录 · 最近三场</button>':'')+battleRecap()+'<p class="stats">旅程累计：出牌 '+game.stats.played+' · 配合 '+game.stats.cooperations+(game.activeHeroes.length===3?' · 三兽合击 '+game.stats.trios:'')+' · 收服 '+game.stats.captures+' · 治疗 '+Math.round(game.stats.healed)+'</p>';
  const captures=game.captured.length?'<p>收服记录：'+game.captured.map(u=>u.name).join('、')+'（暂未开放换队）</p>':'';
  if(game.phase==='reward'){
   const healButtons=HEROES.map((h,i)=>{
    if(!game.wounds[i]&&!game.damageCarry[i])return '';
    const {before,after,max}=game.campPreview(i);
    return '<button data-heal="'+i+'"><b>治疗 '+h.name+'</b><small>生命 '+Math.ceil(before)+' → '+Math.ceil(after)+' / '+max+(game.wounds[i]?' · 清除伤势':'')+'</small></button>';
   }).join('');
   if(game.skillReward)$('sheet').innerHTML=skillDraft()+stats+captures;
   else if(game.arena==='clearing')$('sheet').innerHTML=relicCamp(healButtons)+stats+captures;
   else $('sheet').innerHTML='<span class="eyebrow">CAMP / '+(game.wave+1)+'</span><h2>'+game.mission.name+' · 完成</h2><p>损血带入下一关。<strong>治疗一只（恢复 '+(game.arena==='clearing'?25:40)+'% 最大生命）或选一件遗物。</strong></p><div class="choices">'+healButtons+game.rewardRelics.map(r=>'<button data-relic="'+r.id+'"><b>'+r.name+'</b><small>'+r.desc+'</small></button>').join('')+'</div>'+stats+captures;

  }else $('sheet').innerHTML='<span class="eyebrow">'+(game.phase==='victory'?'JOURNEY COMPLETE':'TRY ANOTHER HAND')+'</span><h2>'+(game.phase==='victory'?(game.finale?'决战告捷，旅程完成':'裂隙已封，旅程完成'):'这次没能守住')+'</h2><p>'+game.message+'</p>'+relicShelf(true)+stats+captures+'<button data-retry="true" class="primary">再试一局 →</button>';
 $('overlay').scrollTop=0;
 }
}
function inspect(kind){
 if(kind==='loadout'&&!game.activeHeroes.includes(loadoutHero))loadoutHero=game.activeHeroes[0];
 if(game.phase==='battle'&&!game.requestPause()){notice(game.message);return;}
 $('inspect').dataset.kind=kind;drawInspect();if(!$('inspect').open)$('inspect').showModal();$('inspect').scrollTop=0;ui();
}
const buildKey='wenshou-deploy-builds-v1';
function readBuilds(){try{const data=JSON.parse(localStorage.getItem(buildKey)||'[]');return Array.from({length:3},(_,i)=>Array.isArray(data)&&validBuild(data[i])?data[i]:null);}catch{return [null,null,null];}}
function buildPanel(){return '<section class="build-panel"><b>我的配招 · 仅保存在当前浏览器</b><p>保存上场角色与全部角色的技能；载入使用推荐站位，不改变伤势或遗物。</p>'+readBuilds().map((b,i)=>'<div class="build-row"><span>槽 '+(i+1)+' · '+(b?b.activeHeroes.map(h=>HEROES[h].name).join('＋'):'空')+'</span><button data-build-save="'+i+'">'+(b?'覆盖保存':'保存当前')+'</button><button data-build-load="'+i+'" '+(!b?'disabled':'')+'>载入</button></div>').join('')+'<p id="build-status" role="status"></p></section>';}
function feeCurve(){
 if(game.arena!=='clearing')return '';
 const counts=[0,0,0,0,0];
 for(const id of game.partyCards)counts[game.cards[id].cost-1]++;
 return '<div class="fee-curve" aria-label="当前费用分布">'+counts.map((n,i)=>'<span><b>'+(i+1)+'费</b> ×'+n+'</span>').join('')+
  '<small>推荐 2 / 2 / 2 / 1 / 1</small></div>';
}
function drawInspect(){
 if($('inspect').dataset.kind==='intel'){$('inspect-title').textContent='战前敌情 · '+game.mission.name;$('inspect-body').innerHTML='<p>'+game.mission.goal+'</p>'+(game.escalatingBoss?'<p>首领大招每次结算后升温一层，躲开也会升温。每层约多 12 伤，最多 3 层。打断大招或用盾完整挡下可清零。双击防御先减伤，剩余伤害全由盾吸收也算完整格挡。自然回能为每 2.9 秒 1 费。</p>':'')+'<p>固定开场1名首领＋1名随从，无后续增援。击杀随从会永久降低本场压力。封印是任务目标，不计入敌人数。</p><div class="intel-list">'+game.enemyIntel.map(e=>'<article><b>'+e.name+'</b><p>'+e.advice+'</p></article>').join('')+'</div><button id="intel-to-loadout">'+(game.growth?'查看本局配招':'据此调整配招')+' →</button>';return;}

 const config=!game.growth&&$('inspect').dataset.kind==='loadout'&&game.phase==='setup';
 $('inspect-title').textContent=config?'战前配招 · 每只携带 4 招':'共享牌库 · '+game.partyCards.length+' 张（含同名副本）';

 if(!config){$('inspect-body').innerHTML=relicShelf()+(game.growth?feeCurve()+'<p>开局每只四招，战后可以学习或强化一招。同名牌共享强化。第三关先击败首领再破封印，可额外拿遗物或治疗。</p>':'')+'<p>共享牌库：元素、身体特征或专属条件决定可学技能，装备后才能正常施放。同名牌可选任一存活装备者。</p><div class="skill-list">'+game.partyCards.map(id=>{const c=game.cards[id];return '<div class="deck-entry">'+skillArt(id)+'<small>'+game.activeHeroes.filter(i=>game.loadouts[i].includes(id)).map(i=>HEROES[i].name).join(' / ')+'</small><b>'+c.name+' · '+c.cost+' 灵能</b><small>'+cardDescription(c)+' · 前摇 '+c.wind+'秒 · 射程 '+c.range+'</small><small>机制：'+coopDescription(c)+'</small></div>';}).join('')+'</div>'+mechanismPanel(game.partyCards)+(game.growth?relicGuide():'');return;}
 if(!HEROES[loadoutHero])loadoutHero=game.activeHeroes[0];
 const h=HEROES[loadoutHero],slots=game.loadouts[loadoutHero],choice=replaceSkill?.owner===loadoutHero?replaceSkill.id:null;
 const tile=(id,equipped)=>{const c=game.cards[id];return '<button class="loadout-tile '+(choice===id?'chosen':'')+'" data-skill="'+id+'" data-skill-owner="'+loadoutHero+'" aria-pressed="'+(choice===id)+'" title="'+c.desc+'">'+skillArt(id)+'<b>'+c.name+'</b><span class="loadout-cost">'+c.cost+'</span><small>'+skillSummary(c)+'</small></button>';};
 const tab=i=>'<button data-loadout-hero="'+i+'" aria-pressed="'+(i===loadoutHero)+'" class="'+(i===loadoutHero?'selected':'')+'">'+portrait(i)+HEROES[i].name+'</button>';
 $('inspect-body').innerHTML='<div class="loadout-tabs">'+game.activeHeroes.map(tab).join('')+'<details class="reserve-roster" '+(!game.activeHeroes.includes(loadoutHero)?'open':'')+'><summary>候补宝可梦</summary><div>'+HEROES.map((_,i)=>i).filter(i=>!game.activeHeroes.includes(i)).map(tab).join('')+'</div></details></div><h3>'+h.name+' · 携带 4 招 · 共享池 '+game.partyCards.length+' 张</h3>'+feeCurve()+relicShelf()+'<div class="loadout-slots">'+slots.map(id=>tile(id,true)).join('')+'</div><p class="loadout-note">'+(choice?'将替换「'+game.cards[choice].name+'」：选择下方新招':'点一个携带槽，再从下方选新招。闪避和防御不占槽。')+'</p>'+(choice?'<div class="selected-skill-rules"><b>'+game.cards[choice].name+'</b><p>'+cardDescription(game.cards[choice])+'</p><small>射程 '+game.cards[choice].range+' · 前摇 '+game.cards[choice].wind+'秒</small><p>'+coopDescription(game.cards[choice])+'</p></div>':'')+'<div class="loadout-options">'+h.skills.filter(id=>!slots.includes(id)).map(id=>tile(id,false)).join('')+'</div>'+mechanismPanel(h.skills)+relicGuide()+buildPanel();

}
function point(e,ground=!!dodgeDrag||!!game.cards[game.hand[selected]]?.quickDodge){if(window.battleView){
 const c=mode==='card'&&game.phase==='battle'&&game.cards[game.hand[selected]];
 return window.battleView.point(e.clientX,e.clientY,!ground,c?.single?1:c?.singleAlly?0:null);
 }const r=canvas.getBoundingClientRect(),s=Math.min(r.width/1000,r.height/500);return {x:(e.clientX-r.left-(r.width-1000*s)/2)/s,y:(e.clientY-r.top-(r.height-500*s)/2)/s};}
// Fixed portraits disambiguate overlapping creatures without changing dodge rules.
$('party').addEventListener('pointerdown',e=>{
 firstTap=null;
 const b=e.target.closest('[data-dodge-hero]');if(!b||b.disabled||e.button!==0||dodgeDrag||game.phase!=='battle')return;
 if(cardDrag)abandonCard();
 const u=game.mains.find(u=>u.hero===+b.dataset.dodgeHero);if(!u||u.hp<=0)return;
 e.preventDefault();aim={x:u.x,y:u.y};dodgeDrag={id:u.id,pointer:e.pointerId,portrait:true,client:{x:e.clientX,y:e.clientY},moved:false};selected=-1;mode='card';hover=true;hidePicker();$('party').setPointerCapture(e.pointerId);updatePreview();ui();
});
$('party').addEventListener('pointermove',e=>{if(!dodgeDrag?.portrait||dodgeDrag.pointer!==e.pointerId)return;aim=point(e);dodgeDrag.moved ||= Math.hypot(e.clientX-dodgeDrag.client.x,e.clientY-dodgeDrag.client.y)>8;updatePreview();});
function onBattlefield(e,r){
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return false;
 if(game.arena!=='clearing')return true;
 const el=document.elementFromPoint(e.clientX,e.clientY);
 return !el?.closest('.command,.party,header,dialog,.overlay');
}
function finishPortraitDodge(e,cancel=false){
 if(!dodgeDrag?.portrait||dodgeDrag.pointer!==e.pointerId)return;
 const drag=dodgeDrag,r=canvas.getBoundingClientRect();dodgeDrag=null;dodgePreview=null;
 if($('party').hasPointerCapture(e.pointerId))$('party').releasePointerCapture(e.pointerId);
 if(!cancel&&drag.moved&&onBattlefield(e,r)){aim=point(e,true);const ok=game.dodge(drag.id,aim.x,aim.y);notice(game.message,null,!ok);}
 else if(!cancel&&!drag.moved){const ok=game.escape(drag.id);notice(game.message,null,!ok);}
 else if(drag.moved)notice('已取消闪避',null,true);
 ui();
}
$('party').addEventListener('pointerup',e=>finishPortraitDodge(e));
$('party').addEventListener('pointercancel',e=>finishPortraitDodge(e,true));
$('hand').addEventListener('pointerdown',e=>{
 firstTap=null;
 const b=e.target.closest('[data-slot]');if(!b||dodgeDrag||cardDrag||game.phase!=='battle'||e.button!==0)return;
 // A second drag edits this exact reservation. Only a tap on release cancels it.
 const order=game.orderForSlot(+b.dataset.slot);
 e.preventDefault();delete aim.lockId;const previousSlot=selected;selected=+b.dataset.slot;mode='card';preview=null;hover=true;
 const choices=game.casters(game.hand[selected]).units;lockedCaster=choices.length===1?choices[0].id:previousSlot===selected&&choices.some(u=>u.id===lockedCaster)?lockedCaster:null;
 if(order)lockedCaster=order.casterId;
 hidePicker();cardDrag={order,at:performance.now(),pointer:e.pointerId,slot:selected,card:game.hand[selected],x:e.clientX,y:e.clientY,moved:false};
 $('hand').setPointerCapture(e.pointerId);ui();if(!order&&choices.length>1)showPicker(selected,b.getBoundingClientRect());
});
$('hand').addEventListener('pointermove',e=>{
 if(!cardDrag||e.pointerId!==cardDrag.pointer)return;
 cardDrag.moved ||= Math.hypot(e.clientX-cardDrag.x,e.clientY-cardDrag.y)>8;
 if(!lockedCaster&&!picker.hidden)for(const b of picker.querySelectorAll('[data-caster]')){const r=b.getBoundingClientRect();if(onBattlefield(e,r)){lockedCaster=b.dataset.caster;b.classList.add('selected');break;}}
 aim=point(e);hover=true;updatePreview();
});
function finishDrag(e,cancel=false){
 if(!cardDrag||e.pointerId!==cardDrag.pointer)return;
 const drag=cardDrag;cardDrag=null;ignoreCardClick=performance.now()+400;
 if($('hand').hasPointerCapture(e.pointerId))$('hand').releasePointerCapture(e.pointerId);
 const r=canvas.getBoundingClientRect(),inside=onBattlefield(e,r);
 drag.moved ||= Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8;
 if(drag.order){
  const o=drag.order;
  if(game.orderForSlot(drag.slot)!==o||game.hand[drag.slot]!==drag.card){
   notice('原指令已结束',null,true);
  }else if(cancel||drag.moved&&!inside||game.paused){
   game.recordAction('保留',o,cancel?'操作中断':game.paused?'已暂停':'拖回界面');
   notice('保留原指令',null,true);
  }else if(!drag.moved){
   game.cancelOrder(drag.slot);notice('已取消靠近 · 未扣费',null,true);
  }else{
   aim=point(e);preview=game.commandPreview(drag.slot,aim.x,aim.y,o.casterId,aim.lockId,o);
   place(o);
  }
  abandonCard();updatePreview();
 }else if(!cancel&&drag.moved&&inside&&game.hand[drag.slot]===drag.card){aim=point(e);updatePreview();place();}
 else if(drag.moved||cancel){
  game.recordAction('取消',{card:drag.card,casterId:lockedCaster},cancel?'操作中断':'拖回手牌 · 未扣费');
  selected=-1;preview=null;notice(cancel?'已取消':'已退回手牌，不消耗灵能');
 }
 if(drag.moved||cancel)hidePicker();ui();
}
$('hand').addEventListener('pointerup',e=>finishDrag(e));
$('hand').addEventListener('pointercancel',e=>finishDrag(e,true));
function abandonCard(){
 if(cardDrag){
  const id=cardDrag.pointer;cardDrag=null;
  if($('hand').hasPointerCapture(id))$('hand').releasePointerCapture(id);
  ignoreCardClick=performance.now()+400;
 }
 selected=-1;lockedCaster=null;preview=null;mode='card';touchTargeted=false;hidePicker();
}
function moveHeroDrag(e,drag){
 const ground=point(e,true),u=game.mains.find(h=>h.id===drag.id);
 drag.moved ||= Math.hypot(e.clientX-drag.client.x,e.clientY-drag.client.y)>8;
 if(!drag.moved||!u)return;
 // Project the finger's displacement, so grabbing a head or a foot yields the same direction.
 const dx=ground.x-drag.ground.x,dy=ground.y-drag.ground.y;
 const scale=Math.max(1,12.1/Math.max(.01,Math.hypot(dx,dy)));
 aim={x:u.x+dx*scale,y:u.y+dy*scale};
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0||dodgeDrag)return;
 if(game.phase==='battle'){
  const picked=window.battleView?.hero(e.clientX,e.clientY),ground=point(e,true);
  const u=game.mains.find(h=>h.hp>0&&h.id===picked)||game.mains.filter(h=>h.hp>0&&distance(h,ground)<36).sort((a,b)=>distance(a,ground)-distance(b,ground))[0];
  if(u){
   e.preventDefault();
   const tap=cardDrag?null:{slot:selected,mode,caster:lockedCaster,card:game.hand[selected]};
   abandonCard();aim={x:u.x,y:u.y};hover=true;
   dodgeDrag={id:u.id,pointer:e.pointerId,started:e.timeStamp,client:{x:e.clientX,y:e.clientY},tap,ground,moved:false};
   canvas.setPointerCapture(e.pointerId);updatePreview();ui();return;
  }
 }
 if(cardDrag)return;
 aim=point(e);hover=true;canvas.focus({preventScroll:true});updatePreview();
 if(e.pointerType==='touch'&&game.phase==='battle'&&mode==='capture'){
  touchMode=true;document.documentElement.classList.add('touch-ui');touchTargeted=true;updatePreview();ui();return;
 }
 if(game.phase==='setup'){
  const hit=game.placed.findIndex((p,i)=>game.activeHeroes.includes(i)&&p&&distance(p,aim)<30);
  if(hit>=0){selected=hit;dragging=true;canvas.setPointerCapture(e.pointerId);ui();return;}
 }
 place();
});
canvas.addEventListener('pointermove',e=>{
 if(dodgeDrag){
  if(dodgeDrag.portrait||dodgeDrag.pointer!==e.pointerId)return;
  moveHeroDrag(e,dodgeDrag);
 }else{if(cardDrag)return;aim=point(e);}
 hover=true;updatePreview();
});
canvas.addEventListener('pointerup',e=>{
 if(dodgeDrag&&!dodgeDrag.portrait&&dodgeDrag.pointer===e.pointerId){
  const drag=dodgeDrag;moveHeroDrag(e,drag);dodgeDrag=null;dodgePreview=null;
  if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  const tap=drag.tap;
  if(drag.moved){
   firstTap=null;
   const r=canvas.getBoundingClientRect();
   // A captured pointer can end over the HUD even though the canvas still receives it.
   if(onBattlefield(e,r)){
    const ok=game.dodge(drag.id,aim.x,aim.y);notice(game.message,null,!ok);
   }else notice('已取消闪避',null,true);
  }else if(tap?.mode==='capture'){
   mode='capture';aim=point(e);touchTargeted=true;updatePreview();
  }else if(tap?.slot>=0&&tap.card&&game.hand[tap.slot]===tap.card){
   // A tap can still place an ally shield. A drag never pays for the selected card.
   selected=tap.slot;lockedCaster=tap.caster;aim=point(e);updatePreview();place();
  }else if(tap)tapHero(drag,e);
  ui();return;
 }
 if(dragging){aim=point(e);dragging=false;place();}
});
canvas.addEventListener('pointercancel',()=>{firstTap=null;dragging=false;dodgeDrag=null;dodgePreview=null;});
canvas.addEventListener('pointerleave',()=>{if(!dragging&&!dodgeDrag&&!touchMode)hover=false;});
canvas.addEventListener('contextmenu',e=>{e.preventDefault();selected=-1;mode='card';preview=null;lockedCaster=null;hidePicker();ui();});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.run){
  const growth=b.dataset.run==='growth';
  if(game.phase==='setup'&&!game.wave&&growth!==game.growth)reset(0,growth);
  return;
 }
 if(game.skillReward&&b.closest('.skill-draft')){
  if(b.hasAttribute('data-offer'))offerFocus=+b.dataset.offer;
  else if(b.hasAttribute('data-draft-back'))offerFocus=-1;
  else{
   const ok=b.hasAttribute('data-draft-skip')?game.skipSkill():
    game.takeSkill(offerFocus,b.hasAttribute('data-branch')?+b.dataset.branch:b.dataset.forget);
   if(!ok)return;
   offerFocus=-1;selected=-1;
   $('overlay').hidden=game.phase!=='reward';
  }
  shown='';ui();return;
 }
 if(b.id==='intel-to-loadout'){inspect('loadout');return;}
 if(b.dataset.buildSave!==undefined&&game.phase==='setup'){const slots=readBuilds();slots[+b.dataset.buildSave]=game.exportBuild();try{localStorage.setItem(buildKey,JSON.stringify(slots));drawInspect();$('build-status').textContent='已保存到槽 '+(+b.dataset.buildSave+1);}catch{$('build-status').textContent='浏览器未允许保存；当前配招仍可继续使用。';}return;}
 if(b.dataset.buildLoad!==undefined&&game.phase==='setup'){const saved=readBuilds()[+b.dataset.buildLoad],loaded=game.arena==='clearing'&&saved?.activeHeroes.length>2?{...saved,activeHeroes:saved.activeHeroes.slice(0,2)}:saved;if(game.applyBuild(loaded)){replaceSkill=null;selected=-1;drawInspect();$('build-status').textContent=loaded!==saved?'已载入前两只主力，原三兽存档保留；可继续调整角色。':'已载入，可继续按敌情调整。';ui();}else{drawInspect();$('build-status').textContent='保存内容无效，请重新保存。';}return;}
 if(b.dataset.hero!==undefined)select(+b.dataset.hero);
 if(b.dataset.tactic&&game.setTactic(b.dataset.tactic)){selected=-1;notice(game.growth?'已选双兽 · '+game.activeHeroes.map(i=>HEROES[i].name).join(' / '):'已选 '+TACTICS[b.dataset.tactic].name+' · 可以调整站位，起手仍随机');ui();}
 if(b.dataset.slot!==undefined&&performance.now()>ignoreCardClick)select(+b.dataset.slot);
 if(b.dataset.caster){lockedCaster=b.dataset.caster;hidePicker();picker.querySelectorAll('[data-caster]').forEach(el=>el.classList.toggle('selected',el===b));updatePreview();ui();}
 if(b.dataset.heal!==undefined&&game.healWound(+b.dataset.heal)){shown='';$('overlay').hidden=true;selected=-1;ui();}
 if(b.dataset.relic&&game.choose(b.dataset.relic)){shown='';$('overlay').hidden=true;selected=-1;ui();}
 if(b.dataset.retry)reset();
 if(b.dataset.loadoutHero!==undefined){loadoutHero=+b.dataset.loadoutHero;replaceSkill=null;drawInspect();$('inspect').scrollTop=0;return;}
 if(b.dataset.skill){const id=b.dataset.skill,owner=+b.dataset.skillOwner;let swapped=false;if(game.loadouts[owner].includes(id))replaceSkill={owner,id};else if(replaceSkill?.owner===owner&&game.swapSkill(owner,replaceSkill.id,id)){replaceSkill=null;swapped=true;}drawInspect();if(swapped){$('inspect').scrollTop=0;const tile=$('inspect-body').querySelector('.loadout-slots [data-skill="'+id+'"]');if(tile){tile.classList.add('just-equipped');tile.focus({preventScroll:true});}}ui();}
});
$('party-mode').onchange=e=>{const ids=game.activeHeroes.slice(0,+e.target.value);if(ids.length<+e.target.value)ids.push(HEROES.findIndex((_,i)=>!ids.includes(i)));game.setParty(ids);game.quick();selected=-1;ui();};
for(let j=0;j<3;j++){$('roster-'+j).innerHTML=HEROES.map((h,i)=>'<option value="'+i+'">'+h.name+'</option>').join('');$('roster-'+j).onchange=e=>{const ids=[...game.activeHeroes];ids[j]=+e.target.value;game.setParty(ids);game.quick();selected=-1;ui();};}
$('quick').onclick=()=>{game.quick();selected=-1;ui();};
$('begin').onclick=()=>{
 if(game.phase==='setup'&&game.start()){toastUntil=0;selected=-1;replacements.clear();ui();}
 else if(game.phase==='opening'&&game.openBattle([...replacements])){selected=-1;replacements.clear();ui();}
};
$('pause').onclick=()=>{game.pause();ui();};$('restart').onclick=()=>reset();
$('mission-select').onchange=e=>reset(+e.target.value);
$('capture').onclick=()=>{if(game.phase==='battle'){mode=mode==='capture'?'card':'capture';selected=-1;preview=null;hover=true;touchTargeted=false;updatePreview();ui();}};
$('confirm-target').onclick=()=>{if(touchTargeted)place();};
$('cancel-target').onclick=()=>{selected=-1;mode='card';preview=null;touchTargeted=false;ui();};
$('intel').onclick=()=>inspect('intel');$('loadout').onclick=()=>inspect('loadout');$('deck-info').onclick=()=>inspect('deck');$('close-inspect').onclick=()=>$('inspect').close();
$('help-toggle').onclick=()=>{if(game.phase==='battle'&&!game.requestPause()){notice(game.message);return;}$('inspect-title').textContent='战斗规则';$('inspect-body').innerHTML=$('help').innerHTML;$('inspect').dataset.kind='help';if(!$('inspect').open)$('inspect').showModal();ui();};
document.addEventListener('keydown',e=>{
 if(e.repeat||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||$('inspect').open||$('history-dialog')?.open)return;
 if(e.code==='Space'){e.preventDefault();game.pause();ui();}
 else if(e.key==='Escape'){dodgeDrag=null;dodgePreview=null;selected=-1;mode='card';preview=null;ui();}
 else if(e.key.toLowerCase()==='c')$('capture').click();
 else if(/^[1-4]$/.test(e.key)){const i=+e.key-1;if(game.phase==='setup'){if(game.activeHeroes[i]!==undefined)select(game.activeHeroes[i]);}else select(i);}
 else if(e.target===canvas&&e.key.startsWith('Arrow')){
  e.preventDefault();delete aim.lockId;aim.x=Math.max(105,Math.min(905,aim.x+(e.key==='ArrowRight'?25:e.key==='ArrowLeft'?-25:0)));aim.y=Math.max(55,Math.min(445,aim.y+(e.key==='ArrowDown'?25:e.key==='ArrowUp'?-25:0)));hover=true;updatePreview();
 }else if(e.target===canvas&&e.key==='Enter'){e.preventDefault();place();}
});
document.addEventListener('visibilitychange',()=>{firstTap=null;cardDrag=null;hidePicker();dodgeDrag=null;dodgePreview=null;if(document.hidden&&game.phase==='battle'){game.suspend();logbook?.save(game,true);ui();}});
let pauseClock=0;
function frame(now,delta){const pauseDelta=pauseClock?Math.max(0,(now-pauseClock)/1000):0;pauseClock=now;
 const portrait=touchMode&&innerHeight>innerWidth&&innerWidth<700;
 document.querySelector('main').inert=portrait;
 if(portrait&&game.phase==='battle'){firstTap=null;cardDrag=null;hidePicker();game.suspend();dodgeDrag=null;dodgePreview=null;}
 const dt=Math.min(.06,Math.max(0,delta/1000||0));
 if(!document.hidden&&!portrait&&game.tickPause(pauseDelta)){$('inspect').close();notice(game.message);ui();}
 if(game.phase==='battle'&&!game.paused){
  const slow=game.arena==='clearing'&&cardDrag&&now-cardDrag.at>150?Math.min(dt*.4,game.pauseRemaining):0;
  game.pauseRemaining-=slow;acc+=dt-slow;while(acc>=1/60){game.step(1/60);acc-=1/60;}}else acc=0;
 updatePreview();uiTime+=dt;if(uiTime>.1){ui();uiTime=0;}
}
ui();
try{
 const renderer=window.createBattleRenderer(canvas,frame,()=>({game,selected,aim,hover,preview,mode,touchMode,dodgePreview}),message=>{if(game.phase==='battle')game.suspend();dodgeDrag=null;dodgePreview=null;notice(message);ui();});
 window.wenshouRenderDiagnostics=renderer.diagnostics;
 window.addEventListener('pagehide',()=>logbook?.save(game,true));
 window.addEventListener('pagehide',e=>{if(!e.persisted)renderer.destroy();},{once:true});
}catch(error){$('hint').textContent='战场加载失败，请刷新重试';$('detail').textContent=error.message;$('begin').disabled=true;console.error(error);}
}
if(window.createBattleRenderer)bootBattleApp();else window.addEventListener('battle-renderer-ready',bootBattleApp,{once:true});

