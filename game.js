(() => {
'use strict';
const LANES = [155, 345];
const ENEMY_CADENCE={basic:3.2,bossBasic:4,openingBasic:1.6,openingBossBasic:2.2,tellGap:5,telegraphsPerBasic:4};
// Equal ready times use the same stable order as the live cast arbitration.
const leastRecentCast=(a,b)=>(a.lastSpecialAt??-1)-(b.lastSpecialAt??-1);
const PLAYER_BASIC_INTERVAL=1.8;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Legacy spell IDs are preserved for saved-build compatibility; displayed names and mechanics are current.
const CARDS = {
 sidestep:{owner:0,name:'闪避',icon:'闪',cost:1,range:85,r:0,wind:0,type:'dash',quickDodge:true,desc:'立即位移至多85 · 消耗手牌与1灵能',coop:'拖角色快捷使用；无无敌、伤害或护盾，不制造援盾破绽'},
 thunderwave:{owner:5,name:'电磁波',icon:'麻',cost:2,range:260,r:40,wind:.25,type:'blast',single:true,damage:12,stun:.4,control:4,desc:'单体12伤害 · 打断0.4秒 · 牵制减速35%，4秒',coop:'为同伴祸不单行创造窗口；自己的电球不吃自己标记'},
 electroball:{owner:5,name:'电球',icon:'电',cost:3,range:280,r:45,wind:.45,type:'blast',single:true,damage:46,allySetupBonus:50,desc:'单体46伤害 · 同伴毒层/牵制追加至多24',coop:'接妙蛙种子孢毒或耿鬼影缚；毒层另按原规则消费1层'},
 voltswitch:{owner:5,name:'伏特替换',icon:'跃',cost:2,range:220,r:45,wind:.2,type:'dash',damage:22,desc:'自身突进 · 落点22伤害 · 不自动换人',coop:'带同伴援盾移动至少45并命中，制造破绽供同伴追击'},
 shadowpin:{owner:6,name:'影缚',icon:'缚',cost:1,range:260,r:35,wind:.2,type:'blast',single:true,damage:8,control:3,desc:'单体8伤害 · 牵制减速35%，3秒 · 不打断',coop:'低费铺垫同伴电球；自身祸不单行不吃这层协作加成'},
 shadowball:{owner:6,name:'暗影球',icon:'影',cost:2,range:300,r:40,wind:.35,type:'blast',single:true,damage:44,desc:'单体44伤害',coop:'消费同伴孢毒或援盾突袭破绽，适合稳定追击'},
 hex:{owner:6,name:'祸不单行',icon:'咒',cost:4,range:290,r:45,wind:.65,type:'blast',single:true,damage:60,allySetupBonus:80,desc:'单体60伤害 · 同伴毒层/牵制追加至多42',coop:'同伴先挂毒或电磁波，命中时仍有效才追加；自己影缚不触发'},
 substitute:{owner:6,name:'替身',icon:'替',cost:2,range:230,r:175,wind:.3,type:'lure',hp:55,life:4,desc:'55生命替身 · 吸引近敌4秒 · 不回血',coop:'为同伴高费技能争取施法窗口；全队只保留一个诱饵'} ,
 venom:{owner:3,name:'孢针',icon:'芽',cost:1,range:290,r:45,wind:.2,type:'blast',single:true,damage:10,poison:1,desc:'单体10伤害 · 孢毒1层；最多3层，6秒，每层每秒2伤害',coop:'同伴直接伤害技能消耗1层孢毒，追加12伤害；普攻不消耗'},
 vine:{owner:3,name:'缠根',icon:'藤',cost:2,range:260,r:65,wind:.3,type:'blast',damage:26,pull:40,control:3,desc:'范围26伤害 · 聚拢40 · 牵制减速35%，3秒',coop:'聚拢和减速，帮助同伴命中高费技能'},
 blossom:{owner:3,name:'共生芽',icon:'✿',cost:3,range:250,r:70,wind:.25,type:'heal',amount:12,allyShield:20,desc:'区域治疗12 · 护盾20，可累加',coop:'为同伴续航并授盾，可接位移破绽或隆隆岩碎甲击'},
 harvest:{owner:3,name:'毒果收割',icon:'果',cost:3,range:280,r:45,wind:.5,type:'blast',single:true,damage:45,harvest:true,desc:'单体45伤害 · 消耗全部孢毒，每层额外10伤害',coop:'自己兑现毒层，或把毒层留给同伴低费技能接力'},
 grit:{owner:4,name:'砾甲',icon:'岩',cost:1,range:220,r:55,wind:.15,type:'shield',amount:16,desc:'区域友军护盾16，可累加',coop:'同伴带盾位移可制造破绽；也可先给自己蓄盾'},
 rockrush:{owner:4,name:'滚岩突袭',icon:'滚',cost:2,range:200,r:55,wind:.25,type:'dash',damage:24,shield:12,desc:'自身突进 · 落点24伤害 · 自身护盾12',coop:'携同伴援盾突进至少45，可制造破绽让同伴追击'},
 shieldstrike:{owner:4,name:'碎甲击',icon:'砾',cost:3,range:160,r:50,wind:.55,type:'blast',single:true,damage:55,shieldStrike:true,desc:'单体55伤害 · 命中消耗自身全部盾，每盾追加1.5伤害',coop:'杰尼龟或妙蛙种子授盾，再碎甲击；消耗防御换取爆发'},
 bulwark:{owner:4,name:'山岳守护',icon:'山',cost:4,range:230,r:80,wind:.4,type:'shield',amount:65,desc:'区域友军增加65护盾，可累加',coop:'承受高压或为同伴援盾突袭准备资源；护盾可累加'},
 waterneedle:{owner:0,name:'水针',icon:'滴',cost:1,range:250,r:40,wind:.15,type:'blast',single:true,damage:22,desc:'单体22伤害 · 低费接力',coop:'接孢毒或同伴制造的破绽，单体也有价值'},
 needle:{owner:2,name:'雷针',icon:'针',cost:1,range:280,r:40,wind:.15,type:'blast',single:true,damage:20,desc:'单体20伤害 · 不附带眩晕',coop:'低费消费同伴孢毒或破绽；打断仍需落雷'},

 spark:{owner:1,name:'佯攻',icon:'闪',cost:1,range:300,r:35,wind:.15,type:'blast',single:true,damage:22,desc:'单体22伤害 · 无元素附伤',coop:'低费消费同伴孢毒或破绽；本招不生成标记'},
 tackle:  {owner:0,name:'撞击',icon:'➜',cost:2,range:210,r:60,wind:.2,type:'dash',damage:32,desc:'自身突进 · 落点伤害 32'},
 tide:    {owner:0,name:'回潮牵引',icon:'≈',cost:2,range:240,r:100,wind:.35,type:'blast',damage:34,pull:65,control:3,coop:'聚拢并减速，帮助同伴命中技能',desc:'伤害 34 · 向落点聚拢 65 · 牵制减速 35%'},
 shell:   {owner:0,name:'潮汐护甲',icon:'◈',cost:2,range:240,r:95,wind:.1,type:'shield',amount:45,coop:'授予同伴援盾；同伴突进可消耗至多 20 盾制造破绽',desc:'区域友军获得 45 护盾 · 6 秒'},
 spring:  {owner:0,name:'生命图腾',icon:'✣',cost:4,range:260,r:95,wind:.4,type:'healfield',amount:4,life:6,desc:'范围每秒治疗 4 · 6 秒 · 全队同时仅1个图腾'},
 rush:    {owner:0,name:'踏浪',icon:'↗',cost:2,range:235,r:65,wind:.15,type:'dash',damage:25,shield:25,desc:'自身跃迁 · 落点伤害 25 / 护盾 25'},
 lure:    {owner:0,name:'影子替身',icon:'◎',cost:1,range:265,r:175,wind:.3,type:'lure',hp:45,life:5,desc:'45 生命诱饵 · 吸引近敌 5 秒'},
 fire:{owner:1,name:'高速星星',icon:'星',cost:2,range:320,r:55,wind:.3,type:'blast',single:true,damage:50,desc:'单体50伤害 · 无灼烧',coop:'接同伴孢毒或援盾突袭制造的破绽'},
 meteor:{owner:1,name:'破坏光线',icon:'光',cost:5,range:360,r:100,wind:.9,type:'blast',damage:56,centerDamage:160,centerRadius:35,desc:'中心最近单体160 · 其余溅射56 · 前摇0.9秒',coop:'同伴牵制、聚拢或打断后，再投入5费；落点判定不追踪'},
 ember:{owner:1,name:'帮助',icon:'援',cost:3,range:300,r:70,wind:.25,type:'shield',amount:55,desc:'区域友军护盾55，可累加',coop:'给同伴援盾，接特殊位移制造破绽，或供隆隆岩碎甲击消耗'},
 retreat:{owner:1,name:'电光一闪',icon:'闪',cost:2,range:235,r:30,wind:.1,type:'dash',damage:25,desc:'自身突进 · 落点25伤害 · 不回血',coop:'带同伴援盾突进至少45距离，制造破绽后交给同伴追击'},
 snare:{owner:1,name:'咬住',icon:'牙',cost:2,range:160,r:35,wind:.3,type:'blast',single:true,damage:26,stun:.9,desc:'单体26伤害 · 打断0.9秒',coop:'短射程打断敌人大招，为同伴创造施法窗口'},
 bolt:    {owner:2,name:'落雷',icon:'ϟ',cost:3,range:330,r:80,wind:.4,type:'blast',damage:40,stun:1,desc:'范围伤害 40 · 眩晕 1 秒'},
 gale:    {owner:2,name:'逐风',icon:'彡',cost:2,range:280,r:90,wind:.3,type:'blast',damage:24,push:75,spread:100,detonate:12,coop:'击退逼近的敌人保护后排，或用直接命中消费同伴孢毒与破绽',desc:'范围伤害 24 · 击退 75'},
 flight:  {owner:2,name:'掠空',icon:'↟',cost:2,range:300,r:75,wind:.15,type:'dash',shield:25,desc:'自身跃迁 · 获得 25 护盾'},
 mend:    {owner:2,name:'羽息',icon:'✧',cost:2,range:260,r:85,wind:.1,type:'heal',amount:18,desc:'区域友军立刻回复 18 生命'},
 pack:    {owner:2,name:'风速狗',icon:'双',cost:4,range:250,r:38,wind:.5,type:'pack',desc:'召唤两只风速狗 · 10 秒 / 最多 4 只'}
};

Object.assign(CARDS.bulwark,{doubleShield:true,desc:'区域友军已有护盾翻倍，再增加65护盾'});
Object.assign(CARDS.meteor,{expose:4,desc:'中心最近单体160，附加4秒易伤；其余溅射56。易伤使直接伤害提高25%'});
Object.assign(CARDS.venom,{damage:4,poison:3,desc:'单体4伤害 · 附加3层中毒，无层数上限'});
Object.assign(CARDS.harvest,{cost:2,wind:.4,damage:10,desc:'命中消耗全部毒层，造成10＋毒层×2伤害'});
Object.assign(CARDS.shieldstrike,{name:'碎甲重击',range:230,wind:.7,damage:40,desc:'通常耗尽护盾，造成40＋自加盾×1.5＋同伴授盾×3伤害，首领硬直时保留三分之一护盾'});
Object.assign(CARDS.shell,{amount:26,wind:.2,desc:'区域友军各增加26护盾，可累加'});
Object.assign(CARDS.grit,{name:'岩甲',singleAlly:true,desc:'一个友方增加16护盾，可累加'});
Object.assign(CARDS,{
 shieldbash:{owner:0,name:'盾击',icon:'盾',cost:2,range:180,r:40,wind:.4,type:'blast',single:true,damage:12,shieldBash:true,desc:'单体12＋自身当前护盾×0.5伤害，不消耗护盾'},
 toxinjet:{owner:3,name:'毒液喷射',icon:'毒',cost:2,range:270,r:40,wind:.35,type:'blast',single:true,damage:0,poison:7,desc:'单体附加7层中毒，无直接伤害'},
 toxicmist:{owner:3,name:'毒性扩散',icon:'雾',cost:3,range:270,r:40,wind:.45,type:'blast',single:true,damage:0,poison:4,poisonCopy:true,desc:'目标加4层毒，再将最近的另一名敌人的毒补到同层，不降低已有毒层'},
 proliferate:{owner:3,name:'毒性增殖',icon:'增',cost:4,range:280,r:40,wind:.4,type:'blast',single:true,damage:0,poisonGrow:true,growBonus:7,desc:'已有中毒才能施放，命中时毒层翻倍后再加7，不重置计时'},
 poisonseed:{owner:6,name:'毒种',icon:'种',cost:1,range:270,r:40,wind:.3,type:'blast',single:true,damage:0,poison:2,poisonSeed:2,desc:'立即加2层毒；2秒、4秒后各加2层。重复施放独立补毒；收割不移除毒种'},
 toxinburst:{owner:6,name:'毒性催发',icon:'催',cost:5,range:280,r:40,wind:.3,type:'blast',single:true,damage:0,poisonBurst:3,burstBase:100,desc:'已有中毒才能施放，立即造成100＋当前毒层×3的伤害，不减层，不重置计时'}
});

const HEROES = [
 {kind:'turtle',name:'杰尼龟',hp:270,atk:11,range:40,speed:43,icon:'◈',desc:'承伤 / 保护',skills:['tide','shell','spring','rush','lure']},
 {kind:'fox',name:'伊布',hp:135,atk:18,range:230,speed:49,icon:'星',desc:'普通系 / 接力追击',skills:['fire','meteor','ember','retreat','snare']},
 {kind:'bird',name:'闪电鸟',hp:120,atk:14,range:245,speed:58,icon:'羽',desc:'控制 / 机动支援',skills:['bolt','gale','flight','mend','pack']},
 {kind:'sprout',name:'妙蛙种子',hp:150,atk:10,range:225,speed:46,icon:'芽',desc:'孢毒 / 牵制 / 共生',skills:['venom','vine','blossom','harvest']},
 {kind:'badger',name:'隆隆岩',hp:245,atk:12,range:42,speed:40,icon:'岩',desc:'援盾 / 护甲转伤',skills:['grit','rockrush','shieldstrike','bulwark']},
 {kind:'pikachu',name:'皮卡丘',hp:125,atk:12,range:225,speed:58,icon:'电',desc:'电系 / 控制接力',skills:['needle','thunderwave','electroball','voltswitch','bolt']},
 {kind:'gengar',name:'耿鬼',hp:145,atk:14,range:235,speed:48,icon:'影',desc:'幽灵 / 条件爆发',skills:['shadowpin','shadowball','hex','substitute']}
];
HEROES[0].skills.push('shieldbash');HEROES[4].skills.push('shieldbash');HEROES[3].skills.push('toxinjet','proliferate','toxicmist');HEROES[6].skills.push('toxinburst','harvest','poisonseed','toxicmist');
HEROES.forEach(h=>h.skills.push('tackle'));
HEROES[1].skills.push('spark');HEROES[0].skills.push('waterneedle');HEROES[2].skills.push('needle');
// Traits constrain learning; loadouts constrain normal casting.
const requirements={thunderwave:'lightning',electroball:'lightning',voltswitch:'lightning',shadowpin:'ghost',shadowball:'ghost',hex:'ghost',substitute:'ghost',venom:'spore',vine:'plant',blossom:'plant',harvest:null,toxinjet:'spore',toxicmist:'poison',proliferate:'spore',toxinburst:'ghost',poisonseed:'ghost',shieldbash:null,grit:'earth',rockrush:'earth',shieldstrike:'earth',bulwark:'earth',waterneedle:'water',needle:'lightning',spark:'normal',fire:'normal',meteor:'normal',ember:'normal',snare:'fox',tide:'water',shell:'water',spring:'water',rush:'water',lure:'turtle',retreat:'fox',bolt:'lightning',gale:'wind',flight:'wings',mend:'wings',pack:'wind'};
const traitSets=[['water','turtle'],['normal','fox'],['lightning','wind','wings'],['plant','spore','poison'],['earth'],['lightning'],['ghost','poison']];
HEROES.forEach((h,i)=>h.traits=traitSets[i]);
Object.entries(CARDS).forEach(([id,c])=>c.requires=requirements[id]||null);
function canLearn(hero,id){return !!HEROES[hero]&&!!CARDS[id]&&HEROES[hero].skills.includes(id)&&(!CARDS[id].requires||HEROES[hero].traits.includes(CARDS[id].requires));}
// Presets only change legal loadouts and placement. They never arrange the hand.
const TACTICS = {
 tempo:{party:[1,3],name:'轻重配招',roles:['承伤 / 保护','普通系 / 接力追击','控制 / 支援'],guide:'低费技能接力，高费技能兑现；正常随机抽牌。',loadouts:[['prepare','tide','shell','lure'],['spark','step','meteor','ember'],['step','gale','bolt','prepare']]},
 shared:{name:'公共撞击',roles:['撞击 / 授盾','撞击 / 追击','撞击 / 接力'],guide:'三只都带撞击：牌库有三张，任一张均可选择存活装备者。拖过头像再拖到目标。',loadouts:[['tackle','shell','tide','spring'],['tackle','fire','ember','retreat'],['tackle','bolt','gale','mend']]},
 wildfire:{name:'援盾接力',roles:['授盾 / 保护','普通系 / 突进','击退 / 保护'],guide:'同伴授盾，伊布突进制造破绽，再由同伴追击。',loadouts:[['tide','shell','spring','lure'],['fire','ember','snare','retreat'],['gale','flight','bolt','mend']]},
 escort:{name:'护送突袭',roles:['授盾 / 接应','接力追击','带盾突进 / 破甲'],guide:'杰尼龟给同伴援盾 → 闪电鸟掠空突进制造破绽 → 伊布直接伤害技追击。注意三者射程。',loadouts:[['shell','tide','spring','rush'],['fire','meteor','snare','retreat'],['flight','bolt','gale','mend']]}
};
Object.values(TACTICS).forEach(t=>{t.loadouts.push(['venom','vine','blossom','step'],['grit','rockrush','shieldstrike','step']);t.roles.push('孢毒 / 共生','援盾 / 碎甲');});
TACTICS.shared.loadouts[3]=['tackle','venom','blossom','vine'];TACTICS.shared.loadouts[4]=['tackle','grit','shieldstrike','bulwark'];TACTICS.shared.guide='上场精灵都装备撞击，任意撞击牌可选存活装备者；同伴授盾后突进，再由另一只追击。';
TACTICS.toxin={name:'孢毒接力',roles:[],party:[2,3],guide:'妙蛙种子孢针 → 闪电鸟雷针消费毒层；共生芽 → 短跃制造破绽 → 同伴追击。',loadouts:[['waterneedle','tide','shell','step'],['spark','fire','meteor','step'],['needle','gale','bolt','step'],['venom','vine','blossom','step'],['grit','rockrush','shieldstrike','step']]};
TACTICS.armor={name:'援盾碎甲',roles:[],party:[0,4],guide:'杰尼龟护甲 → 隆隆岩碎甲击；或带盾滚岩突袭 → 杰尼龟水针追击。',loadouts:[['waterneedle','shell','tide','step'],['spark','fire','meteor','step'],['needle','gale','bolt','step'],['venom','vine','blossom','step'],['grit','rockrush','shieldstrike','step']]};
const retiredSkills=['prepare','plan','step','sidestep'];
function upgradeLoadout(ids,hero){const legal=ids.filter(id=>canLearn(hero,id));const result=[];for(const id of ids){if(canLearn(hero,id)){result.push(id);continue;}const replacement=HEROES[hero].skills.find(c=>!legal.includes(c)&&!result.includes(c));if(replacement)result.push(replacement);}return result;}
Object.values(TACTICS).forEach(t=>t.loadouts=t.loadouts.map(upgradeLoadout));
TACTICS.tempo.loadouts=[['waterneedle','tide','shell','lure'],['spark','fire','meteor','ember'],['needle','gale','bolt','mend'],['venom','vine','blossom','harvest'],['grit','rockrush','shieldstrike','bulwark']];
TACTICS.wildfire={...TACTICS.wildfire,name:'援盾接力',party:[0,1],guide:'杰尼龟潮汐护甲 → 伊布电光一闪突进 → 杰尼龟水针追击；至少45距离且落点命中。',loadouts:[['waterneedle','shell','tide','rush'],['spark','retreat','fire','ember'],['needle','gale','bolt','flight'],['venom','vine','blossom','harvest'],['grit','rockrush','shieldstrike','bulwark']]};
TACTICS.tempo.roles=['承伤 / 保护','普通系 / 接力追击','控制 / 支援'];TACTICS.tempo.guide='本配招偏进攻；拖角色闪避只需保留1灵能。';
TACTICS.toxin.guide='孢针 → 雷针接毒；共生芽 → 同伴特殊位移技制造破绽。直接拖角色闪避不制造破绽。';
// Extend existing presets without changing their established parties or hand randomness.
Object.values(TACTICS).forEach(t=>{for(let i=t.loadouts.length;i<HEROES.length;i++)t.loadouts.push(HEROES[i].skills.slice(0,4));});
TACTICS.voltghost={name:'电影接力',party:[5,6],roles:[],guide:'耿鬼影缚 → 皮卡丘电球；皮卡丘电磁波 → 耿鬼祸不单行。只有同伴标记能加成，留灵能应对大招。',loadouts:HEROES.map(h=>h.skills.slice(0,4))};
TACTICS.venomhex={name:'毒影追击',party:[3,6],roles:[],guide:'妙蛙种子孢针 → 耿鬼暗影球低费接毒，或积攒4费祸不单行；替身争取施法窗口。',loadouts:HEROES.map(h=>h.skills.slice(0,4))};
TACTICS.tactical={name:'攻防取舍',party:[1,3],roles:[],guide:'护盾、输出和闪避共享灵能。拖角色使用手中闪避牌；预留1费与手牌，或选择承伤抢杀。损血带到下关，营地治疗与遗物二选一。',loadouts:HEROES.map(h=>[...h.skills.slice(0,3),'sidestep'])};
TACTICS.tactical.loadouts[0]=['waterneedle','shell','tide','rush'];TACTICS.tactical.loadouts[1]=['spark','fire','meteor','ember'];
Object.values(TACTICS).forEach(t=>t.loadouts=t.loadouts.map(upgradeLoadout));
TACTICS.tactical.guide='输出、防御和闪避共享灵能。闪避按疲劳耗1至3费，不占手牌。首领硬直时瞄准中心打出破坏光线。';
const RELICS = [
 {id:'counterflow',name:'反击蓄能器',tag:'格挡',desc:'用盾完整挡下大招返 2 费，同一招只返一次。',fits:c=>c.type==='shield'||c.allyShield||c.shield},
 {id:'power',name:'雷火铭文',tag:'强攻',desc:'技能伤害和自然毒伤提高 20%。'},
 {id:'flow',name:'灵能泉眼',tag:'回能',desc:'自然回能速度提高 25%，灵能上限不变。'},
 {id:'vital',name:'生命枝芽',tag:'生存',desc:'全队生命上限 +35，立刻各恢复 10 生命，保留伤势。'},
 {id:'dew',name:'晨露瓶',tag:'先手',desc:'每场开局多 2 费，灵能上限不变。'},
 {id:'feather',name:'逐风羽',tag:'闪避',desc:'每只主力每场首次成功闪避不涨疲劳。照常扣费。'},
 {id:'mirror',name:'回光镜',tag:'防御',desc:'主动防御接住攻击后，自身获得 14 点盾。'},
 {id:'twin',name:'双生铃',tag:'换手',desc:'出牌后 5 秒内换同伴出 3 费以上牌，返 1 费。冷却 8 秒。',fits:c=>c.cost>=3},
 {id:'amber',name:'凝毒琥珀',tag:'长毒',desc:'同一目标每跳毒两次，第二次不掉层。清毒后重计。',fits:c=>c.poison},
 {id:'spore',name:'孢子荚',tag:'起毒',desc:'直接向未中毒目标施毒时额外叠 3 层。扩散副目标和毒种后续无效。',fits:c=>c.poison},
 {id:'anvil',name:'同心扣',tag:'援盾',desc:'给同伴加盾时，额外给予 8 点援盾。自加盾无效。',fits:c=>c.type==='shield'||c.allyShield},
 {id:'arc',name:'共鸣石',tag:'追击',desc:'另一只主力兑现 ✦ 同伴追击时，额外造成 18 基础伤害。',fits:c=>c.poison||c.control},
 {id:'prism',name:'裂星棱镜',tag:'重击',desc:'每轮首领硬直期间，首次用 3 费以上技能造成伤害时，额外增加 30 伤害。',fits:c=>c.cost>=3&&(c.damage||c.poisonBurst)},
 {id:'chime',name:'断咏钟',tag:'打断',desc:'用眩晕打断一次敌人蓄力，返 1 费。空放无效。',fits:c=>c.stun}
];
const RELIC_BY_ID=Object.fromEntries(RELICS.map(r=>[r.id,r]));
function fitsRelic(r,ids,catalog=CARDS){
 const cards=ids.map(id=>catalog[id]);
 return (!r.fits||cards.some(r.fits))&&(r.id!=='arc'||cards.some(c=>c.damage));
}
// Roll once on victory. Loot never consumes the deck or combat RNG stream.
function draftRelics(g){
 const owned=new Set(g.relics),previous=new Set(g.previousOffers);
 const loot={randomState:(g.seed^Math.imul(g.wave+1,0x9e3779b9))>>>0};
 const pool=RELICS.filter(r=>!owned.has(r.id)&&fitsRelic(r,g.partyCards,g.cards));
 const result=[];
 function take(test){
  const list=pool.filter(r=>!result.includes(r.id)&&test(r));
  const fresh=list.filter(r=>!previous.has(r.id)),picks=fresh.length?fresh:list;
  if(!picks.length)return;
  result.push(picks[Math.floor(Game.prototype.random.call(loot)*picks.length)].id);
 }
 take(r=>r.fits);
 take(r=>!r.fits);
 while(result.length<3&&result.length<pool.length)take(()=>true);
 return result;
}
const MISSIONS = [
 {id:'guard',name:'溪口守卫',goal:'击败首领与一名随从，守住灵核',limit:150},
 {id:'occupy',name:'夺取风眼',goal:'主力占据风眼累计 14 秒，敌人在圈内时停计',limit:150,x:660,y:155,r:88,required:14},
 {id:'break',name:'摧毁裂隙',goal:'推进并摧毁右下方封印',limit:150,x:825,y:345},
 {id:'hunt',name:'林地决战',goal:'击败首领即可获胜，留意蓄怒冲撞',limit:150}
];
const ENEMIES = {
 raider:{name:'索罗亚克',kind:'raider',hp:100,atk:8,range:33,speed:45,capturable:true},
 brute:{name:'风速狗',kind:'brute',hp:195,atk:10,range:42,speed:34,capturable:true},
 archer:{name:'耿鬼',kind:'archer',hp:95,atk:8,range:150,speed:37,capturable:true},
 rage:{name:'风速狗',kind:'brute',trait:'rage',hp:170,atk:8,range:42,speed:34,capturable:true},
 crystal:{name:'风速狗',kind:'brute',trait:'crystal',hp:155,atk:8,range:42,speed:30,capturable:true},
 regen:{name:'索罗亚克',kind:'raider',trait:'regen',hp:140,atk:8,range:33,speed:38,capturable:true},
 guard:{name:'风速狗',kind:'brute',trait:'guard',hp:180,atk:8,range:42,speed:32,capturable:true},
 priest:{name:'耿鬼',kind:'archer',trait:'priest',hp:105,atk:6,range:150,speed:35,capturable:true},
 ambush:{name:'索罗亚克',kind:'raider',trait:'ambush',hp:115,atk:7,range:33,speed:48,capturable:true},
 boss:{name:'喷火龙',kind:'boss',hp:650,atk:12,range:50,speed:30,capturable:false}
};

const ENEMY_MOVEMENT={
 chase:{name:'近战',stop:38,resume:48},
 charger:{name:'冲锋',stop:130,resume:155,retreat:80},
 boss:{name:'近战',stop:55,resume:64},
 ranged:{name:'远程',stop:205,resume:235,retreat:135},
 sentry:{name:'守卫',stop:75,resume:120,leash:160},
 guard:{name:'护卫',stop:130,resume:155,retreat:80,leash:160}
};
function enemyMovement(u){return ENEMY_MOVEMENT[u.kind==='boss'?'boss':u.trait==='crystal'?'ranged':u.trait==='guard'?'guard':u.trait==='regen'?'sentry':u.kind==='archer'?'ranged':u.kind==='brute'?'charger':'chase'];}

const WAVE_PLANS=[
 [[0,'boss',0,760,155],[0,'archer',1,850,345]],
 [[0,'boss',0,760,155],[0,'priest',1,850,345]],
 [[0,'boss',1,760,345],[0,'crystal',0,850,155]],
 [[0,'boss',0,668,155],[0,'rage',1,830,350]]
];
TACTICS.shieldcraft={name:'积盾与兑现',party:[0,4],roles:[],guide:'护盾可累加，盾击保留护盾。碎甲重击平时耗尽盾，首领硬直时保留三分之一。',loadouts:HEROES.map(h=>h.skills.slice(0,4))};TACTICS.shieldcraft.loadouts[0]=['waterneedle','shell','shieldbash','rush'];TACTICS.shieldcraft.loadouts[4]=['grit','bulwark','shieldbash','shieldstrike'];
TACTICS.toxincraft={name:'叠毒与催发',party:[3,6],roles:[],guide:'双份扩散可破招。增殖翻倍再加7层，催发留到首领硬直可多结算一倍毒层伤害。',loadouts:HEROES.map(h=>h.skills.slice(0,4))};TACTICS.toxincraft.loadouts[3]=['venom','toxinjet','proliferate','toxicmist'];TACTICS.toxincraft.loadouts[6]=['poisonseed','toxinburst','toxicmist','substitute'];
const ENEMY_INFO={raider:'近战消耗：保护脆弱后排。',brute:'中距蓄力冲撞，收招后拉开；受击追击攻击者12秒，可侧移或打断。',archer:'延迟轰炸锁定落点：离开预警圈。',rage:'每8秒蓄怒强化大招：优先击破，或留控制打断。',crystal:'远程晶焰轰击，贴近会拉开；4秒内4次直接命中破甲，破甲后爆发。',regen:'4秒未受伤开始回血：孢毒或持续进攻压制回血。',guard:'护链保护附近同伴：击杀护卫或击退拉开连接。',priest:'吟唱后护链减免65%直接技能伤害。先击破支援，或用毒与反击绕开护链。',ambush:'标记远程主力位置后突袭：保留位移躲落点。',boss:'硬甲抵挡85%普攻，技能或持续伤害命中后破甲4秒。留灵能闪避或格挡。'};
Object.values(CARDS).forEach(c=>{c.tags=[];if(c.poison||c.harvest||c.poisonGrow||c.poisonBurst)c.tags.push('孢毒');if(c.shieldStrike)c.tags.push('护甲转伤');if(c.single)c.tags.push('单体');if(c.burn)c.tags.push('点燃');if(c.stun)c.tags.push('打断');if(c.type==='dash')c.tags.push('位移');if(c.centerDamage)c.tags.push('单体爆发');if(c.type==='firefield'||c.type==='blast'&&!c.centerDamage&&!c.single)c.tags.push('范围压制');if(c.type==='shield'||c.type==='lure'||c.shield)c.tags.push('保护');if(c.type==='heal'||c.type==='healfield'||c.heal)c.tags.push('治疗');if(c.spread||c.pull||c.push||c.control||c.allySetupBonus)c.tags.push('协作');if(c.type==='pack')c.tags.push('召唤');});

// Shared vocabulary describes actual mechanics, not prescribed skill combinations.
// Shift the output budget toward committed cards; energy, healing and shield conversion stay unchanged.
for(const c of Object.values(CARDS)){
 const old=c.damage,center=c.centerDamage;if(c.allySetupBonus)c.allySetupBonus=Math.round(c.allySetupBonus*1.4);
 if(old>0){c.damage=Math.round(old*1.4);c.desc=c.desc.replace(new RegExp('(?<![0-9.])'+old+'(?![0-9.])','g'),String(c.damage));}
 if(center){c.centerDamage=Math.round(center*1.4);c.desc=c.desc.replace(String(center),String(c.centerDamage));}
}
// Bonuses apply on impact, never on a preview or the hit that opens recovery.
CARDS.toxinburst.recoveryNote='首领硬直中，毒层倍率由3升至4，保留毒层。';
CARDS.shieldstrike.recoveryNote='首领硬直中，按全部盾量结算伤害，保留三分之一护盾。';
CARDS.thunderwave.recoveryNote='首领硬直中施加麻痹可延长1.5秒，每次硬直限一次。';
CARDS.meteor.recoveryNote='首领硬直中，中心命中的基础伤害额外提高20%，溅射不变。';
CARDS.rush.desc='自身跃迁 · 落点伤害 '+CARDS.rush.damage+' / 护盾 '+CARDS.rush.shield;
const MECHANICS={
 relay:{name:'同伴追击',text:'施加中毒、麻痹或牵制时留下6秒追击机会。另一只主力首次直接伤害技能命中，追加本招基础伤害50%（至少16）；按残响及遗物效力缩放，不消耗毒层或减速。每次施加、每个目标只可兑现一次，再次施加刷新而不叠存。与技能专属异常增伤取较高值，不重复加算。普攻和持续跳伤不兑现。'},
 poison:{name:'中毒',text:'无层数上限。每2秒造成当前层数的伤害，随后减1层；叠毒不重置计时，不同来源共同累加。普攻和普通技能不消耗毒层。残响施毒层数按效力折算并向下取整，至少1层。'},
 paralysis:{name:'麻痹',text:'移动速度降低35%，持续时间见技能。不叠加；再次施加会覆盖来源和剩余时长。与牵制共用一个减速状态，二者互相覆盖，不叠加减速。麻痹本身不停止攻击或施法；短暂无法行动由技能另列的眩晕提供。'},
 control:{name:'牵制',text:'移动速度降低35%，不叠加。持续时间见技能；再次施加覆盖来源和剩余时长。与麻痹互相覆盖。单独的牵制不打断施法。'},
 stun:{name:'眩晕／打断',text:'持续期间不能移动、普攻或施法，并打断正在蓄力的技能。重复眩晕保留较长剩余时间，不相加；已飞出的投射物保留。'},
 setup:{name:'异常增伤',text:'命中时目标带有另一只主力施加的中毒、麻痹或牵制，追加技能注明的伤害。同一命中只追加一次，多种状态不重复加算，自己的状态不触发。增伤不消耗状态或毒层。'},
 shield:{name:'护盾／援盾',text:'护盾累加，优先吸收伤害。4秒未获盾后，每秒衰减当前盾量的10%。同伴授予部分是援盾，自身新增盾不会冒充援盾。'},
 breach:{name:'破绽',text:'携带援盾使用位移技能，实际移动至少45且落点有敌人，消耗至多20护盾，施加5秒破绽。另一只主力的直接技能命中消耗破绽，追加至多24伤害，按消耗盾量缩放。基础闪避不产生破绽。'},
 harvest:{name:'收割',text:'命中消耗全部毒层，每层追加2伤害，不限制施毒者。未命中不消耗。'},
 armor:{name:'护甲转伤',text:'盾击按自身当前盾量追加50%伤害，不耗盾。碎甲重击消耗护盾，命中硬直首领可保留三分之一。自加的盾每点转为1.5伤害，同伴授予的盾每点转为3伤害。均以实际命中时盾量计算。'},
 displacement:{name:'位移／推拉',text:'自身位移受技能射程及合法落点限制。击退将敌人推离施法来源，聚拢将敌人拉向落点；地形会限制实际距离。位移本身不提供无敌。'},
 heal:{name:'治疗',text:'恢复生命但不超过当前生命上限。即时治疗见技能数值；持续治疗按每秒结算，不清除战后伤势。'},
 lure:{name:'诱饵',text:'引导附近敌人的后续选敌，已有蓄力落点不会因此改变。持续时间或生命耗尽后消失；全队同时只保留一个。'},
 summon:{name:'召唤',text:'生成两只自动战斗的风速狗，存在10秒，全队最多4只。它们不计入上场主力，也不延迟全主力倒下的失败判定。'}
};
function describeMechanisms(c){
 const keys=[],notes=[];if(c.poison||c.control||c.damage){keys.push('relay');notes.push(c.poison||c.control?'施加状态后留下6秒同伴追击机会。':'可兑现同伴追击：基础伤害+50%（至少16），不消耗毒层。');}c.controlKind=c.control?(c.requires==='lightning'?'paralysis':'control'):null;
 if(c.poison){keys.push('poison');notes.push('施加中毒'+c.poison+'层；无上限，不重置结算计时。');if(c.poisonSeed)notes.push('2秒、4秒后各追加'+c.poison+'层；每次毒种独立计时，收割不移除毒种。');}
 if(c.poisonCopy)notes.push('命中后将最近的另一名敌人补到相同层数，不降低已有毒层，不复制毒种。残响同步层数按45%折算。');
 if(c.doubleShield)notes.push('先按命中时已有护盾额外增加100%，再加本招护盾；残响按效力缩减增加量。');
 if(c.expose)notes.push('中心目标易伤4秒：受到直接伤害提高25%，不叠层，不提高中毒或灼烧。');
 if(c.shieldBash){keys.push('armor','shield');notes.push('按命中时盾量追加'+((c.bashRate||.5)*100)+'%伤害，不消耗护盾。');}
 if(c.poisonGrow||c.poisonBurst){keys.push('poison');notes.push(c.poisonGrow?c.growthFactor===3?'毒层变为3倍，残响增加当前毒层的90%，向下取整。':'毒层翻倍再加7层，残响只增加（当前毒层＋7）×45%，向下取整。':'一次造成'+c.burstBase+'＋毒层×'+c.poisonBurst+'的伤害，保留层数和自然计时。');}
 if(c.control){keys.push(c.controlKind);notes.push('施加'+(c.controlKind==='paralysis'?'麻痹':'牵制')+c.control+'秒：移动减速35%，不叠加。');}
 if(c.stun){keys.push('stun');notes.push('眩晕'+c.stun+'秒，并打断蓄力。');}
 if(c.allySetupBonus){keys.push('setup');notes.push('异常增伤：同伴施加的中毒／麻痹／牵制满足条件，额外+'+c.allySetupBonus+'伤害，不随状态数量叠加。');}
 if(c.harvest){keys.push('harvest','poison');notes.push('收割全部毒层，每层+'+(c.harvestRate||2)+'伤害；可消费自身毒层。');}
 if(c.shieldStrike){keys.push('armor','shield');notes.push('护甲转伤，'+(c.retainShield?'保留一半盾':'通常耗尽盾')+'，自加盾×1.5，同伴授盾×3。');}
 if(c.type==='shield'||c.shield||c.allyShield){keys.push('shield');notes.push('护盾可累加；4秒未获盾后开始逐步衰减。');}
 if(c.type==='dash'&&!c.quickDodge){keys.push('displacement','breach');notes.push('携援盾位移至少45并命中落点，可消耗至多20盾施加5秒破绽。');}
 if(c.pull||c.push)keys.push('displacement');
 if(c.type==='heal'||c.type==='healfield')keys.push('heal');
 if(c.type==='lure')keys.push('lure');if(c.type==='pack')keys.push('summon');
 if(c.damage){keys.push('poison','breach');if(!c.harvest)notes.push('直接命中可消费同伴破绽，不会消耗毒层。');}
 c.mechanisms=[...new Set(keys)];if(c.recoveryNote)notes.push(c.recoveryNote);c.ruleNotes=notes.join(' ');
}
Object.values(CARDS).forEach(describeMechanisms);
CARDS.thunderwave.desc='单体'+CARDS.thunderwave.damage+'伤害 · 眩晕0.4秒 · 麻痹4秒（移动减速35%）';
CARDS.electroball.desc='单体'+CARDS.electroball.damage+'伤害 · 异常增伤+'+CARDS.electroball.allySetupBonus+'（要求同伴施加的异常）';
CARDS.hex.desc='单体'+CARDS.hex.damage+'伤害 · 异常增伤+'+CARDS.hex.allySetupBonus+'（要求同伴施加的异常）';

function validBuild(b){return !!b&&b.version===1&&Array.isArray(b.activeHeroes)&&[2,3].includes(b.activeHeroes.length)&&new Set(b.activeHeroes).size===b.activeHeroes.length&&b.activeHeroes.every(i=>Number.isInteger(i)&&!!HEROES[i])&&Array.isArray(b.loadouts)&&[3,5,HEROES.length].includes(b.loadouts.length)&&b.loadouts.every((ids,i)=>Array.isArray(ids)&&ids.length===4&&new Set(ids).size===4&&ids.every(id=>canLearn(i,id)||retiredSkills.includes(id)));}
// A run starts with a functional pair. Finishing moves and utility compete for four slots.
const STARTERS=[
 ['waterneedle','shell','shieldbash','rush'],
 ['spark','fire','meteor','ember'],
 ['needle','gale','bolt','flight'],
 ['venom','vine','blossom','harvest'],
 ['grit','rockrush','shieldbash','shieldstrike'],
 ['needle','thunderwave','electroball','voltswitch'],
 ['poisonseed','shadowpin','shadowball','hex']
];
function skillBranches(id){
 const c=CARDS[id];
 const branch=(name,text,patch)=>({name,text,patch});
 const light=()=>branch('轻巧','消耗 '+c.cost+' → '+(c.cost-1)+' 费',{cost:c.cost-1});
 const reach=()=>branch('远投','射程 '+c.range+' → '+(c.range+100),{range:c.range+100});
 const wide=()=>branch('广域','半径 '+c.r+' → '+(c.r+40),{r:c.r+40});
 const damage=()=>{const n=Math.round(c.damage*1.5);return branch('强击','基础伤害 '+c.damage+' → '+n,{damage:n});};
 const shield=n=>branch('坚壁','护盾 '+c.amount+' → '+n,{amount:n});
 switch(id){
  case 'venom':return [branch('浓毒','中毒 3 → 6 层',{poison:6}),branch('双针','同时命中最近的另一名敌人',{doubleTarget:true})];
  case 'toxinjet':return [branch('浓缩','中毒 7 → 11 层',{poison:11}),branch('凝滞','6 秒内自然毒伤照常结算，不掉层',{holdPoison:6})];
  case 'proliferate':return [branch('裂变','毒层直接变为 3 倍，取消额外 7 层',{growthFactor:3,growBonus:0}),light()];
  case 'toxinburst':return [branch('剧变','100 + 毒层 ×6，首领硬直时 ×7',{poisonBurst:6}),branch('传染','击杀时将全部毒层加给最近的另一名敌人',{transfer:true})];
  case 'poisonseed':return [branch('深植','起手和后续每次施毒 2 → 3 层',{poison:3}),reach()];
  case 'toxicmist':return [branch('浓雾','先加 7 层毒，再扩散',{poison:7}),light()];
  case 'harvest':return [branch('丰收','每层毒的伤害 2 → 4，仍清毒',{harvestRate:4}),light()];
  case 'meteor':return [branch('聚焦','中心伤害 224 → 300',{centerDamage:300}),branch('星雨','溅射 78 → 145，半径 +35',{damage:145,r:c.r+35})];
  case 'shieldstrike':return [branch('留甲','每次保留一半护盾，仍按全盾结算',{retainShield:.5}),damage()];
  case 'shieldbash':return [branch('重盾','盾量转伤倍率 0.5 → 1，仍留盾',{bashRate:1}),light()];
  case 'grit':return [shield(28),branch('并肩','落点范围内所有友方获得盾',{singleAlly:false})];
  case 'bulwark':return [shield(95),light()];
  case 'shell':return [shield(40),wide()];
  case 'ember':return [shield(75),light()];
  case 'blossom':return [branch('荆甲','护盾 20 → 42，治疗不变',{allyShield:42}),wide()];
  case 'mend':return [branch('覆羽','治疗时额外给予 18 盾',{allyShield:18}),wide()];
  case 'spring':return [branch('长流','持续时间 6 → 9 秒',{life:9}),wide()];
  case 'lure':case 'substitute':return [branch('坚韧','替身生命 +45',{hp:c.hp+45}),branch('纠缠','吸引时间 +2 秒',{life:c.life+2})];
  case 'pack':return [branch('长驱','持续时间 10 → 16 秒',{life:16}),light()];
  case 'thunderwave':case 'bolt':case 'snare':return [branch('震荡','眩晕时间 +0.7 秒',{stun:+(c.stun+.7).toFixed(1)}),c.single?light():wide()];
  case 'hex':case 'electroball':return [branch('共振','同伴异常追加伤害 +60',{allySetupBonus:c.allySetupBonus+60}),light()];
  case 'vine':case 'tide':return [branch('漩涡','聚拢距离 +45',{pull:c.pull+45}),wide()];
  case 'gale':return [branch('逆风','击退距离 +50',{push:c.push+50}),light()];
  case 'shadowpin':return [branch('锁影','牵制时间 3 → 6 秒',{control:6}),damage()];
 }
 if(c.type==='dash')return [branch('护身','位移落地时自身护盾 +25',{shield:(c.shield||0)+25}),branch('飞跃','位移射程 +85',{range:c.range+85})];
 return [damage(),c.cost>1?light():reach()];
}
function upgradedSkill(id,index){
 const b=skillBranches(id)[index],base=CARDS[id];
 const c={...base,...b.patch,name:base.name+'⁺',upgradeName:b.name,upgradeText:b.text};
 if(c.transfer||c.poisonBurst===6)c.recoveryNote='首领硬直时毒层倍率额外 +1。';
 if(c.retainShield)c.recoveryNote='普通命中与硬直命中均保留一半护盾。';
 describeMechanisms(c);
 return c;
}
function lootPicker(seed){
 const rng={randomState:seed>>>0};
 return list=>list[Math.floor(Game.prototype.random.call(rng)*list.length)];
}
class Game {
 constructor({arena = 'bridges',growth=false,seed = (Date.now() ^ Math.floor(Math.random()*1e9)) >>> 0} = {}) {
  this.arena=arena;this.seed=seed; this.randomState=seed; this.phase='setup'; this.paused=false;this.pauseSource=null;this.pauseRemaining=12; this.wave=0;
  this.time=0; this.waveTime=0; this.maxEnergy=8;this.openingEnergy=arena==='clearing'?4:6;this.energy=this.openingEnergy;this.baseRegen=arena==='clearing'?1/2.7:.5;this.regen=this.baseRegen; this.power=1; this.serial=0;
  this.core={id:'core',x:65,y:250,hp:260,max:260,side:0,kind:'core'};
  this.units=[]; this.mains=[]; this.fields=[]; this.effects=[]; this.pending=[];this.orders=[];
  this.activeHeroes=[0,1,2];this.placed=HEROES.map(()=>null); this.loadouts=HEROES.map(h=>h.skills.slice(0,4));
  this.growth=growth&&arena==='clearing';this.skillOffers=[];this.growthLog=[];this.upgradedCards=null;this.lootSource='';
  if(this.growth){this.activeHeroes=[1,3];this.loadouts=STARTERS.map(row=>row.slice());}
  this.tactic=null;this.coopEvents=[];this.coopSeen=new Set();
  this.hand=[]; this.refilling=[]; this.deck=[]; this.discard=[]; this.mulliganUsed=false;
  this.damageCarry=HEROES.map(()=>0);this.relics=[];this.relicOffers=[];this.previousOffers=[];this.lastRelic=null; this.wounds=HEROES.map(()=>false); this.captured=[]; this.captureCooldown=0;
  this.stats={played:0,damage:0,healed:0,lured:0,captureAttempts:0,captures:0,cooperations:0,trios:0,coopDamage:0};
  this.message='七只候选精灵，上场两或三只，每只四招。';
 }
 get cards(){return this.upgradedCards||CARDS;}
 get skillReward(){return this.growth&&this.phase==='reward'&&this.skillOffers.length>0;}
 // Rewards have a private RNG stream. Inspecting the alternatives cannot reroll a hand.
 draftSkills(){
  const pick=lootPicker(this.seed^Math.imul(this.wave+1,0x874e1c59));
  const offers=[],available=[...new Set(this.partyCards)].filter(id=>!this.cards[id].upgradeName);
  const upgrade=pick(available);
  offers.push({kind:'upgrade',id:upgrade});
  for(const owner of this.activeHeroes){
   const choices=HEROES[owner].skills.filter(id=>canLearn(owner,id)&&!this.loadouts[owner].includes(id)&&
    !offers.some(a=>a.id===id)&&this.loadouts[owner].some(out=>this.canReplace(owner,out,id)));
   if(choices.length)offers.push({kind:'learn',owner,id:pick(choices)});
   else offers.push({kind:'upgrade',id:pick(available.filter(id=>!offers.some(o=>o.id===id)))});
  }
  return offers;
 }
 canReplace(owner,out,id){
  if(!this.activeHeroes.includes(owner)||!canLearn(owner,id)||!this.loadouts[owner].includes(out)||this.loadouts[owner].includes(id))return false;
  const next=this.activeHeroes.flatMap(i=>this.loadouts[i].map(k=>i===owner&&k===out?id:k)).map(k=>this.cards[k]);
  return next.some(c=>c.poison)||!next.some(c=>c.poisonGrow||c.poisonBurst||c.harvest);
 }
 takeSkill(index,choice){
  if(!this.skillReward||!Number.isInteger(index))return false;
  const offer=this.skillOffers[index];
  if(!offer)return false;
  const {kind,owner,id}=offer;
  if(kind==='learn'){
   if(!this.canReplace(owner,choice,id))return false;
   this.loadouts[owner][this.loadouts[owner].indexOf(choice)]=id;
  }else{
   if(![0,1].includes(choice)||!this.partyCards.includes(id)||this.cards[id].upgradeName)return false;
   // Same-name copies share an upgrade, just as they share the choice of caster.
   this.upgradedCards={...this.cards,[id]:upgradedSkill(id,choice)};
  }
  this.growthLog.push({...offer,choice,wave:this.wave});
  return this.completeDraft();
 }
 skipSkill(){
  if(!this.skillReward)return false;
  this.growthLog.push({kind:'skip',wave:this.wave});
  return this.completeDraft();
 }
 completeDraft(){
  this.skillOffers=[];
  if(!this.lootSource)return this.leaveCamp();
  // Filter relics only after the new skill or its changed energy cost has been applied.
  this.relicOffers=draftRelics(this);
  return true;
 }
 // A skill hit opens the shell for both partners. Passive hits cannot refresh it.
 shellClosed(u){return this.arena==='clearing'&&u.kind==='boss'&&!(u.openUntil>this.time);}
 wardLink(u){
  if(!this.supportTrial||u.kind!=='boss'||!(u.linkUntil>this.time)||u.counterUntil>this.time)return null;
  return this.units.find(v=>v.id===u.linkOwner&&v.hp>0&&distance(v,u)<=420)||null;
 }
 get escalatingBoss(){return this.growth&&this.wave>0;}
 get supportTrial(){return this.arena==='clearing'&&this.wave===1;}
 get defenseTrial(){return this.arena==='clearing'&&this.wave===0;}
 get coreActive(){return this.arena!=='clearing'||this.wave===0;}
 get siegeBoss(){return this.defenseTrial?this.units.find(u=>u.hp>0&&u.side&&u.special?.kind==='siege'):null;}
 supportBoss(){return this.units.find(u=>u.side&&u.kind==='boss'&&u.hp>0)||null;}
 supportChantTarget(){const boss=this.supportBoss();return boss&&(boss.empoweredUntil||0)<=this.time?boss:null;}
 openCounterWindow(u){u.recoveryExtended=false;u.prismUsed=false;u.recovery=4;u.counterUntil=this.time+4;this.nextThreatAt=Math.max(this.nextThreatAt||0,u.counterUntil);}
 get encounterCount(){return WAVE_PLANS[this.wave].length;}
 get enemyIntel(){return [...new Set(WAVE_PLANS[this.wave].map(w=>w[1]))].map(id=>({id,name:ENEMIES[id].name,advice:id==='boss'&&this.arena==='clearing'?['焰弹和轰击灵核交替。守核时两只各命中或授盾一次，或用 3 费以上重招直接破招','守点重锤 / 远程焰弹','远程烈焰','决战只需击败首领，或先打断蓄怒冲撞'][this.wave]+' · '+ENEMY_INFO[id]:enemyMovement(ENEMIES[id]).name+' · '+ENEMY_INFO[id]}));}
 exportBuild(){return {version:1,activeHeroes:[...this.activeHeroes],loadouts:this.loadouts.map(a=>[...a])};}
 applyBuild(b){if(this.growth||this.phase!=='setup'||!validBuild(b))return false;this.activeHeroes=[...b.activeHeroes].sort();this.loadouts=HEROES.map((h,i)=>upgradeLoadout(b.loadouts[i]||h.skills.slice(0,4),i));this.tactic=null;this.quick();return true;}
 get partyCards(){return this.activeHeroes.flatMap(i=>this.loadouts[i]);}
 setParty(ids){
  if(this.growth&&(this.wave||ids?.length!==2))return false;
  if(this.phase!=='setup'||!Array.isArray(ids)||![2,3].includes(ids.length)||new Set(ids).size!==ids.length||ids.some(i=>!Number.isInteger(i)||!HEROES[i]))return false;
  this.activeHeroes=[...ids].sort();if(this.growth)this.tactic=null;if(this.activeHeroes.some(i=>!this.placed[i]))this.quick();return true;
 }
 get rewardRelics(){
  if(this.arena==='clearing')return this.relicOffers.map(id=>RELIC_BY_ID[id]);
  return RELICS.slice(0,4).filter(r=>!this.relics.includes(r.id)).map(r=>r.id==='counterflow'?{...r,desc:r.desc+'自然回能 −20%。'}:r.id==='vital'?{...r,desc:'上场主力最大生命 +35'}:r);
 }
 triggerRelic(id,value,unit){
  const l=this.battleLedger;if(!l)return;
  const row=l.relicLog[id]??={count:0,total:0,unit};
  row.count++;row.total+=value;
  this.lastRelic={id,value,unit,at:this.time};
 }
 relicRefund(id,amount){
  const gain=Math.max(0,Math.min(amount,this.maxEnergy-this.energy));
  this.energy+=gain;this.battleLedger.relicEnergy+=gain;
  this.triggerRelic(id,gain,'费');
 }
 get missionCount(){return this.arena==='clearing'?MISSIONS.length:3;}
 get finale(){return this.arena==='clearing'&&this.mission.id==='hunt';}
 get mission(){return MISSIONS[this.wave];}
 random(){let t=this.randomState+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}
 shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 unit(spec,x,y,side=0){return {...spec,id:'u'+(++this.serial),x,y,side,max:spec.hp,lane:y<250?0:1,attack:.5,stun:0,flash:0,shield:0,shieldTime:0,busy:null,hold:0,dodgeCooldown:0};}
 valid(x,y,zone='any'){return Number.isFinite(x)&&Number.isFinite(y)&&x>=105&&x<=905&&y>=55&&y<=445&&(zone!=='home'||x<=405)&&(this.arena==='clearing'||!(x>430&&x<570&&Math.min(...LANES.map(l=>Math.abs(y-l)))>38));}
 fail(message){this.message=message;return false;}
 place(i,x,y){
  if(this.phase!=='setup'||!HEROES[i]||!this.activeHeroes.includes(i)||!this.valid(x,y,'home'))return this.fail('请放在左侧部署区。');
  if(this.placed.some((p,j)=>p&&this.activeHeroes.includes(j)&&i!==j&&distance(p,{x,y})<48))return this.fail('纹兽之间需要留一点空间。');
  this.placed[i]={x,y};return true;
 }
 quick(){if(this.phase==='setup'){this.placed=HEROES.map(()=>null);const points=this.arena==='clearing'?[{x:360,y:130},{x:280,y:360},{x:370,y:250}]:[{x:375,y:155},{x:265,y:155},{x:355,y:345}];this.activeHeroes.forEach((id,j)=>this.placed[id]={...points[j]});}} 
 setTactic(id){
  const tactic=TACTICS[id];if(this.phase!=='setup'||!tactic)return false;
  if(this.growth&&(this.wave||tactic.party?.length!==2))return false;
  if(tactic.party)this.setParty(tactic.party);this.tactic=id;
  if(!this.growth)this.loadouts=tactic.loadouts.map(a=>[...a]);
  this.quick();if(this.arena!=='clearing'&&this.activeHeroes.every(i=>i<3))this.placed.splice(0,3,{x:370,y:190},{x:265,y:155},{x:345,y:290});
  this.message=this.growth?'双兽各带四招，查看起手时随机获得一件遗物。':tactic.guide+' 起手仍然随机，可继续调整阵型与配招。';return true;
 }
 swapSkill(owner,outId,inId){
  if(this.growth||this.phase!=='setup'||!canLearn(owner,inId)||this.loadouts[owner].includes(inId))return false;
  const i=this.loadouts[owner].indexOf(outId);if(i<0)return false;
  this.loadouts[owner][i]=inId;this.tactic=null;return true;
 }
 start(){
  if(this.phase!=='setup'||this.activeHeroes.some(i=>!this.placed[i]||this.loadouts[i].length!==4||new Set(this.loadouts[i]).size!==4||this.loadouts[i].some(id=>!canLearn(i,id))))return false;
  if(this.growth&&!this.wave&&!this.relics.length){
   const pool=RELICS.filter(r=>fitsRelic(r,this.partyCards,this.cards));
   this.applyRelic(lootPicker(this.seed^0x742b31ac)(pool).id);
  }
  this.eliteDefeated=false;
  this.mains=this.activeHeroes.map(i=>{
   const p=this.placed[i];
   const max=this.journeyMax(i),u=this.unit({...HEROES[i],hp:max,hero:i},p.x,p.y);u.hp=this.journeyHP(i);if(this.arena==='clearing')u.range=Math.max(120,u.range);return u;
  });
  this.units=[...this.mains];this.fields=[];this.effects=[];this.pending=[];this.orders=[];this.discard=[];this.coopEvents=[];this.coopSeen.clear();
  this.refilling=[];this.deck=this.shuffle(this.partyCards);this.hand=this.deck.splice(0,4);
  this.phase='opening';this.mulliganUsed=false;this.waveTime=0;this.energy=Math.min(this.maxEnergy,this.openingEnergy+(this.relics.includes('dew')?2:0));this.control=0;
  this.core.hp=this.core.max;this.captureCooldown=0;this.nextThreatAt=0;this.seal=null;
  this.message='最多选择两张换掉，或直接保留。确认后立刻开战。';return true;
 }
 openBattle(slots=[]){
  if(this.phase!=='opening'||this.mulliganUsed||!Array.isArray(slots)||slots.length>2||new Set(slots).size!==slots.length||slots.some(i=>!Number.isInteger(i)||i<0||i>3))return false;
  const removed=slots.map(i=>this.hand[i]);
  for(const i of slots)this.hand[i]=this.deck.shift();
  this.deck.push(...removed);this.shuffle(this.deck);this.mulliganUsed=true;
  this.phase='battle';this.paused=false;this.pauseSource=null;this.pauseRemaining=12;
  this.battleLedger={enemy:{basic:{count:0,hp:0,shield:0},special:{count:0,hp:0,shield:0}},heroes:this.mains.map(u=>({hero:u.hero,name:u.name,entry:u.hp,damage:0,absorbed:0,healed:0})),spent:{offense:0,defense:0,dodge:0,capture:0},damage:{basic:0,skill:0,poison:0,other:0},hits:[],deaths:[],relicEnergy:0,relicTriggers:0,relicLog:{},time:0};
  if(this.trackActions)Object.defineProperty(this.battleLedger,'actions',{value:[]});
  this.lastRelic=null;
  if(this.relics.includes('dew'))this.triggerRelic('dew',this.energy-this.openingEnergy,'费');
  const waves=WAVE_PLANS[this.wave];
  this.schedule=waves.map(([t,k,l,x,y])=>({t,k,l,x,y}));
  // The default formation should see the full orange cue before the opening cast.
  if(this.arena==='clearing'&&this.wave===0)this.schedule.find(e=>e.k==='boss').x=690;
  if(this.supportTrial)Object.assign(this.schedule.find(e=>e.k==='priest'),{x:620,y:360});
  if(this.arena==='clearing'&&this.wave===2){
   for(const entry of this.schedule)Object.assign(entry,entry.k==='boss'?{x:646,y:352}:{x:858,y:124});
  }
  if(this.wave===2){this.seal=this.unit({kind:'seal',name:'裂隙封印',hp:this.activeHeroes.length===2?400:530,atk:0,range:0,speed:0},this.mission.x,this.mission.y,1);this.units.push(this.seal);}
  this.message=this.mission.goal+'。上场主力全倒下立即失败。';return true;
 }
 spawn(k,l){const spec={...ENEMIES[k]};if(this.finale&&k==='boss')spec.hp=1100;if(this.activeHeroes.length===2){spec.hp=Math.round(spec.hp*.8);spec.atk*=.85;}const u=this.unit(spec,900,LANES[l],1);u.lastHurt=this.time;u.attack=u.kind==='boss'?ENEMY_CADENCE.openingBossBasic:ENEMY_CADENCE.openingBasic;if(this.supportTrial)u.specialCooldown=k==='boss'?6:k==='priest'?0:2;this.units.push(u);return u;}
 refillDelay(c){return this.arena==='clearing'?(c.cost===1?2:c.cost===2?1:0):0;}
 refill(){
  for(let i=0;i<4;i++)if(!this.hand[i]){
   if(this.refilling[i]?.until>this.time+1e-8)continue;
   this.refilling[i]=null;
   if(!this.deck.length&&this.discard.length)this.deck=this.shuffle(this.discard.splice(0));
   if(this.deck.length)this.hand[i]=this.deck.shift();
  }
 }
 casters(id){
  const owners=this.mains.filter(u=>canLearn(u.hero,id)&&this.loadouts[u.hero].includes(id));
  const alive=owners.filter(u=>u.hp>0),echo=owners.length>0&&!alive.length;
  return {echo,units:echo?this.mains.filter(u=>u.hp>0):alive};
 }
 // Keep history out of cloned combat forecasts and balance simulations.
 recordAction(kind,p={},detail='',cost=0,damage=0,shield=0){
  const rows=this.battleLedger?.actions;
  if(!rows||this.phase!=='battle')return;
  const t=+this.waveTime.toFixed(3),target=this.units.find(u=>u.id===p.lockId);
  const actor=p.actor||this.mains.find(h=>h.id===p.casterId)?.name||'';
  const card=this.cards[p.card]?.name||p.move||'';
  const point=Number.isFinite(p.x)&&Number.isFinite(p.y)?Math.round(p.x)+', '+Math.round(p.y):'';
  const name=target?.name||p.target||p.lockId||(point?'落点 '+point:'');
  const id=p.orderId||p.id||'';
  // Combine adjacent field ticks within one second, without merging separate casts.
  if(kind==='持续伤害'){
   const last=rows.at(-1);
   if(last?.kind===kind&&last.id===id&&last.targetId===p.lockId&&last.card===card&&Math.floor(t)===Math.floor(last.t)){
    last.damage+=damage;last.shield+=shield;return;
   }
  }
  rows.push({t,kind,id,actor,card,target:name,targetId:p.lockId,point,detail,cost,damage,shield,
   reserved:this.reservedEnergy,energy:+this.energy.toFixed(2)});
 }
 get reservedEnergy(){return (this.orders||[]).reduce((n,o)=>n+this.cards[o.card].cost,0);}
 // Multiple exposed allies share one penalty. Full cover or a clean exit ends it.
 get regenSlowed(){
  return this.arena==='clearing'&&this.phase==='battle'&&this.mains.some(h=>h.hp>0&&this.incoming(h)?.loss>0);
 }
 get naturalRegen(){return this.regen*(this.regenSlowed ? .5 : 1);}
 get availableEnergy(){return this.energy-this.reservedEnergy;}
 // Single-target abilities follow one unit ID. Never silently reacquire after a KO.
 actionCue(point,text){
  if(this.arena!=='clearing'||!point)return;
  this.effects.push({kind:'action',text,x:point.x,y:point.y,life:1.25,max:1.25});
 }
 lockTarget(c,point){
  if(this.arena!=='clearing'||!(c.single||c.singleAlly))return null;
  const candidates=this.units.filter(t=>t.hp>0&&!!t.side===!!c.single);
  if(point.lockId)return candidates.find(t=>t.id===point.lockId)||null;
  return candidates.filter(t=>distance(t,point)<=c.r)
   .sort((a,b)=>distance(a,point)-distance(b,point)||a.id.localeCompare(b.id))[0]||null;
 }
 followTarget(p){
  if(!p.lockId)return true;
  const t=this.units.find(u=>u.id===p.lockId&&u.hp>0);
  if(!t)return false;
  p.x=t.x;p.y=t.y;
  return true;
 }
 skillTargets(c,point){
  const targets=this.units.filter(u=>u.side&&u.hp>0&&(point.lockId?u.id===point.lockId:distance(u,point)<=c.r));
  if(!c.single||!targets.length)return targets;
  const primary=targets.sort((a,b)=>distance(a,point)-distance(b,point)||a.id.localeCompare(b.id))[0];
  const other=c.doubleTarget&&this.copyTarget(primary);
  return other?[primary,other]:[primary];
 }
 meteorTarget(c,point){return this.units.filter(u=>u.side&&u.hp>0&&distance(u,point)<=c.centerRadius).sort((a,b)=>distance(a,point)-distance(b,point)||a.id.localeCompare(b.id))[0];}
 orderForSlot(slot){return this.orders.find(o=>o.slot===slot);}
 approachPath(caster,point,range){
  if(!caster.speed)return null;
  const ghost={...caster},path=[{x:ghost.x,y:ghost.y}];
  for(let i=0;i<2400&&distance(ghost,point)>range-.5;i++){
   this.move(ghost,point,.05);if(!this.valid(ghost.x,ghost.y))return null;
   if(distance(path[path.length-1],ghost)>15)path.push({x:ghost.x,y:ghost.y});
  }
  if(distance(ghost,point)>range)return null;path.push({x:ghost.x,y:ghost.y});return path;
 }
 commandPreview(slot,x,y,casterId,lockId,editing){
  const p=this.preview(slot,x,y,casterId,lockId,editing);
  if(!p.outOfRange)return p;
  const path=this.approachPath(p.caster,p,p.range);
  return {...p,valid:!!path,reason:path?'靠近后施放，轻点取消，拖动改目标':'没有可达的施法位置',approach:!!path,path};
 }
 // Only the original order can reuse its reserved energy and its busy caster.
 commandCast(slot,x,y,casterId,lockId,editing){
  const p=this.commandPreview(slot,x,y,casterId,lockId,editing);
  if(this.paused||!p.valid){
   const reason=this.paused?'已暂停，继续后再出牌。':p.reason;
   this.recordAction('拒绝',{card:this.hand[slot],casterId:p.casterId,x,y,lockId},reason+(editing?' · 保留原指令':''));
   return this.fail(reason);
  }
  const c=this.cards[this.hand[slot]];
  if(editing){
   const same=editing.lockId?editing.lockId===p.lockId:distance(editing,p)<1;
   Object.assign(editing,{x:p.x,y:p.y,lockId:p.lockId,path:p.path,closing:undefined});
   this.recordAction(same?'继续靠近':'改目标',editing);
   if(p.approach){
    this.message=c.name+(same?' · 继续靠近':' · 已更改目标');
    return true;
   }
   this.releaseOrder(editing);
  }
  if(!p.approach)return this.cast(slot,p.x,p.y,p.casterId,p.lockId,editing?.id);
  const o={id:'o'+(++this.serial),slot,card:this.hand[slot],casterId:p.casterId,x:p.x,y:p.y,lockId:p.lockId,path:p.path};
  this.orders.push(o);p.caster.busy=o.id;
  this.recordAction('靠近',o,'预留 '+c.cost+' 费');
  this.message=p.caster.name+'正在靠近 · '+c.name+'（轻点取消，拖动改目标）';return true;
 }
 orderETA(o){
  const u=this.mains.find(h=>h.id===o.casterId),c=this.cards[o.card];
  if(!u||!c)return null;
  const left=Math.max(0,distance(u,o)-c.range*(this.casters(o.card).echo?.7:1));
  const speed=o.closing??(u.speed*(this.active(u.controlTag)?.65:1));
  return left&&speed<=0?null:c.wind+(left?left/speed:0);
 }
 releaseOrder(o){
  this.orders=this.orders.filter(q=>q!==o);
  const u=this.mains.find(u=>u.id===o.casterId);if(u?.busy===o.id)u.busy=null;
 }
 cancelOrder(slot,reason='手动取消'){
  const o=this.orderForSlot(slot);if(!o)return false;
  this.releaseOrder(o);
  this.recordAction('取消',o,reason+' · 未扣费');
  this.message='移动施法已取消，灵能预留已释放。';return true;
 }
 tickOrders(dt){
  for(const o of [...this.orders]){
   const u=this.mains.find(u=>u.id===o.casterId);
   const before=u&&distance(u,o);
   const reason=!u||u.hp<=0?'施法者倒下':u.stun>0?'施法者被控制':this.hand[o.slot]!==o.card?'手牌变更':!this.followTarget(o)?'目标离场':'';
   if(reason){
    this.cancelOrder(o.slot,reason);this.actionCue(u,'取消靠近 · 未扣牌费');continue;
   }
   const range=this.cards[o.card].range*(this.casters(o.card).echo?.7:1);
   if(distance(u,o)<=range){
    this.releaseOrder(o);
    if(!this.cast(o.slot,o.x,o.y,u.id,o.lockId,o.id)){
     this.recordAction('取消',o,this.message+' · 未扣费');
     this.actionCue(u,'取消施法 · 未扣牌费');
    }
    continue;
   }
   const d=distance(u,o),stop=Math.max(0,range-2);
   const destination=this.arena==='clearing'?{x:o.x+(u.x-o.x)/d*stop,y:o.y+(u.y-o.y)/d*stop}:o;
   if(o.lockId)o.path=[{x:u.x,y:u.y},destination];
   this.move(u,destination,dt);
   // Smooth the measured closing speed, including slow effects and a moving target.
   if(dt>0){
    const rate=Math.max(-u.speed,Math.min(u.speed*3,(before-distance(u,o))/dt));
    o.closing=(o.closing??u.speed)+(rate-(o.closing??u.speed))*Math.min(1,dt*6);
   }
  }
 }
 comboHint(slot){
  const c=this.cards[this.hand[slot]];if(!c||this.orderForSlot(slot)||this.availableEnergy<c.cost)return null;
  for(const u of this.casters(this.hand[slot]).units){
   if(u.busy||u.stun>0)continue;
   for(const t of this.units.filter(t=>t.side&&t.hp>0)){
    if(c.shieldStrike&&this.wardInfo(u)&&this.preview(slot,t.x,t.y,u.id).valid)return {text:'援盾碎甲',casterId:u.id,targetId:t.id};
    if(c.damage&&this.relayMark(t,u.id)&&this.preview(slot,t.x,t.y,u.id).valid)return {text:'✦ 同伴追击',casterId:u.id,targetId:t.id};
    if(c.allySetupBonus&&this.setupMark(t,u.id)&&this.preview(slot,t.x,t.y,u.id).valid)return {text:'接同伴标记',casterId:u.id,targetId:t.id};
    if((c.harvest||c.poisonGrow||c.poisonBurst)&&this.active(t.poison)&&this.preview(slot,t.x,t.y,u.id).valid)return {text:c.harvest?'收割毒层':c.poisonGrow?'增殖毒层':'催发毒伤',casterId:u.id,targetId:t.id};
    const mark=c.spread?this.active(t.burn)&&t.burn:c.type==='firefield'?this.active(t.controlTag)&&t.controlTag:c.damage?this.active(t.breach)&&t.breach:null;
    if(mark&&mark.sourceId!==u.id&&this.preview(slot,t.x,t.y,u.id).valid)return {text:c.spread?'接灼烧':c.type==='firefield'?'接牵制':'追破绽',casterId:u.id,targetId:t.id};
   }
  }return null;
 }
 preview(slot,x,y,preferredId,lockId,editing){
  const queued=this.orderForSlot(slot);
  if(editing){
   if(queued!==editing||this.hand[slot]!==editing.card)return {valid:false,reason:'原指令已结束'};
   preferredId=editing.casterId;
  }
  const id=this.hand[slot],c=this.cards[id],point={x,y,lockId};
  if(!c)return {valid:false,reason:'此手牌位正在补牌。'};
  if(c.quickDodge){const units=this.casters(id).units,unit=preferredId?units.find(u=>u.id===preferredId):units.slice().sort((a,b)=>distance(a,point)-distance(b,point))[0];return unit?this.dodgePreview(unit.id,x,y,slot):{valid:false,reason:'没有存活的主力可以施法。'};}
  const target=this.lockTarget(c,point);
  if(target){
   point.lockId=target.id;point.x=x=target.x;point.y=y=target.y;
  }
  const {echo,units:available}=this.casters(id),range=c.range*(echo?.7:1);
  const eligible=available.filter(u=>!u.busy&&u.stun<=0&&distance(u,point)<=range);
  const stable=eligible.find(u=>u.id===preferredId);
  const first=this.siegeBoss?.special.firstCaster;
  const relay=first&&eligible.find(u=>u.id!==first&&this.siegeResponse(c,point,u.id)==='break');
  const caster=preferredId?available.find(u=>u.id===preferredId):relay||eligible.sort((a,b)=>distance(a,point)-distance(b,point))[0]||available[0];
  let reason='';
  if(this.phase!=='battle')reason='战斗开始后可施放。';
  else if(queued&&!editing)reason='该手牌已预留，点击取消移动施法。';
  else if(!this.valid(x,y))reason=this.arena==='clearing'?'落点需要在草地战区内。':'落点需要是陆地或石桥。';
  else if(this.arena==='clearing'&&(c.single||c.singleAlly)&&!target)reason=c.single?'请瞄准敌人':'请瞄准友方';
  else if(!caster)reason='没有存活的主力可以施法。';
  else if(caster.busy&&caster.busy!==editing?.id)reason=caster.name+'正在施法。';
  else if(caster.stun>0)reason=caster.name+'被控制，暂时不能施法。';
  else if(c.type==='pack'&&this.units.filter(u=>u.kind==='wolf'&&u.hp>0).length>2)reason='风速狗最多同时存在 4 只。';
  else if((c.poisonGrow||c.poisonBurst)&&!this.skillTargets(c,point).some(t=>this.active(t.poison)&&t.poison.stacks>=1))reason='目标中毒层数不足。';
  else if(!editing&&this.availableEnergy<c.cost)reason='灵能不足：需要 '+c.cost+' 点。';
  const outOfRange=!reason&&distance(caster,point)>range;
  if(outOfRange)reason='超出射程，可下达靠近施法指令。';
  const coop=caster?this.coopPreview(c,caster,point,echo?.45:1):{text:'',targets:[],links:[]};
  return {valid:!reason,reason,outOfRange,casterId:caster?.id,caster,echo,range,card:id,x,y,lockId:point.lockId,coop};
 }
 cast(slot,x,y,expectedCasterId,lockId,orderId){
  if(this.paused)return this.fail('已暂停，继续战斗后再出牌。');
  const p=this.preview(slot,x,y,expectedCasterId,lockId);
  if(expectedCasterId&&p.casterId!==expectedCasterId)return this.fail('施法者已变化，请看新的高亮后再次确认。');
  if(!p.valid)return this.fail(p.reason);
  const id=this.hand[slot],c=this.cards[id],caster=p.caster;
  if(c.quickDodge)return this.dodge(caster.id,x,y,slot);
  this.energy-=c.cost;if(this.battleLedger)this.battleLedger.spent[['shield','heal','healfield','lure'].includes(c.type)?'defense':'offense']+=c.cost;this.hand[slot]=null;this.stats.played++;
  if(this.relics.includes('twin')){
   const ledger=this.battleLedger,prev=ledger.lastCast;
   if(c.cost>=3&&prev&&prev.id!==caster.id&&this.time-prev.at<=5&&this.time>=(ledger.bellReady||0)){
    this.relicRefund('twin',1);ledger.bellReady=this.time+8;
   }
   ledger.lastCast={id:caster.id,at:this.time};
  }
  // Only a paid cast starts a wait. Orders can still be cancelled for free.
  const delay=this.refillDelay(c);
  if(delay)this.refilling[slot]={delay,until:this.time+delay};
  else if(this.arena==='clearing'&&c.cost>=3)this.refilling=[];
  const action={id:'s'+(++this.serial),orderId,card:id,casterId:caster.id,echo:p.echo,potency:p.echo?.45:1,x:p.x,y:p.y,lockId:p.lockId,r:c.r,stage:'windup',wait:c.wind,total:c.wind};
  caster.busy=action.id;this.pending.push(action);this.refill();
  this.recordAction('出牌',action,p.echo?'残响':'',c.cost);
  // The played card enters discard only after resolving or being interrupted.
  this.message=caster.name+(p.echo?'承接残响 · ':'施放 · ')+c.name;return true;
 }
 capturePreview(id){
  const target=this.units.find(u=>u.id===id),probability=target?.capturable?Math.min(.85,.15+.7*(1-target.hp/target.max)):0;
  let reason='';
  if(this.phase!=='battle')reason='战斗中才能捕获。';
  else if(!target||target.hp<=0||target.captured)reason='目标已离场，不扣费。';
  else if(!target.side||!target.capturable)reason='只能捕获野生纹兽；守卫与封印不可捕获。';
  else if(target.hp/target.max>.5)reason='先将目标削弱至半血以下，再尝试捕获。';
  else if(this.captureCooldown>0)reason='捕获冷却 '+this.captureCooldown.toFixed(1)+' 秒。';
  else if(this.availableEnergy<3)reason='捕获需要 3 点灵能。';
  return {valid:!reason,reason,target,probability,cost:3};
 }
 capture(id){
  if(this.paused)return this.fail('已暂停，继续战斗后再捕获。');
  const p=this.capturePreview(id);if(!p.valid)return this.fail(p.reason);
  this.energy-=p.cost;if(this.battleLedger)this.battleLedger.spent.capture+=p.cost;this.captureCooldown=1.2;this.stats.captureAttempts++;
  const success=this.random()<p.probability;
  this.recordAction('捕获',{lockId:id},success?'成功':'挣脱',p.cost);
  if(success){p.target.captured=true;p.target.hp=0;this.captured.push({name:p.target.name,kind:p.target.kind});this.stats.captures++;}
  this.effects.push({kind:'capture',x:p.target.x,y:p.target.y,r:45,text:success?'收服成功':'挣脱了',life:1.2,max:1.2});
  this.message=p.target.name+(success?'已收服，已收入本次旅程的收服记录。':'挣脱了！消耗 3 灵能，队伍仍正常交战。');
  return {success,probability:p.probability};
 }
 heal(u,n){if(u.hp<=0)return;const amount=Math.min(u.max-u.hp,n);u.hp+=amount;this.stats.healed+=amount;const row=this.battleLedger?.heroes.find(r=>r.hero===u.hero);if(row)row.healed+=amount;}
 active(mark){return mark&&mark.until>this.time;}
 recoveringBoss(u){return this.arena==='clearing'&&u?.kind==='boss'&&u.recovery>0;}
 burstDamage(c,u,potency){
  const ticks=c.poisonBurst+(this.recoveringBoss(u)?1:0);
  return (c.burstBase+u.poison.stacks*ticks)*potency*this.power;
 }
 extendRecovery(u,potency){
  if(!this.recoveringBoss(u)||u.recoveryExtended||u.hp<=0)return;
  const extra=1.5*potency;
  u.recovery+=extra;u.recoveryExtended=true;
  if(u.counterUntil>this.time){
   u.counterUntil+=extra;
   this.nextThreatAt=Math.max(this.nextThreatAt,u.counterUntil);
  }
 }
 growthLayers(u,potency){
  const c=this.cards.proliferate;
  return Math.max(1,Math.floor((u.poison.stacks*((c.growthFactor||2)-1)+c.growBonus)*potency));
 }
 copyTarget(u){
  return this.units.filter(t=>t.side&&t.hp>0&&t!==u&&t.kind!=='seal')
   .sort((a,b)=>distance(a,u)-distance(b,u)||a.id.localeCompare(b.id))[0];
 }
 armorDamage(u){const aid=Math.min(u.shield,this.wardInfo(u)?.amount||0);return (u.shield-aid)*1.5+aid*3;}
 wardInfo(u){return u.shield>0&&u.ward?.amount>0&&u.ward.sourceId!==u.id?u.ward:null;}
 grantShield(u,amount,sourceId){
  if(!(amount>0)||u.hp<=0)return;
  if(!u.side&&u.hero!==undefined&&sourceId!==u.id&&this.relics.includes('anvil')&&this.mains.some(h=>h.id===sourceId)){
   amount+=8;this.triggerRelic('anvil',8,'盾');
  }
  u.shield+=amount;u.shieldTime=4;
  if(sourceId!==u.id)u.ward={sourceId,amount:Math.min(u.shield,(u.ward?.amount||0)+amount),until:Infinity};
 }
 applyBurn(u,burn){
  if(u.hp<=0)return;
  if(!this.active(u.burn)||burn.dps>=u.burn.dps)u.burn={...burn,until:this.time+4};
 }
 cooperate(kind,target,sourceIds,key){
  const ids=[...new Set(sourceIds)].filter(id=>this.mains.some(u=>u.id===id));
  if(ids.length<2||this.coopSeen.has(key))return;
  this.coopSeen.add(key);this.stats.cooperations++;if(ids.length===3)this.stats.trios++;
  const names=ids.map(id=>this.mains.find(u=>u.id===id).name);
  const event={kind,targetId:target.id,sourceIds:ids,key,time:this.time,text:names.join(' → ')+' · '+kind};
  this.coopEvents.push(event);if(this.coopEvents.length>8)this.coopEvents.shift();
  this.effects.push({kind:'coop',x:target.x,y:target.y,r:40,text:ids.length===3?'三兽合击':kind,life:1.4,max:1.4});
 }
 applyPoison(u,p,amount=Math.max(1,Math.floor((this.cards[p.card]?.poison||3)*p.potency))){
  if(u.hp<=0||amount<=0)return;
  if(!p.delayedPoison)this.markRelay(u,p);
  const old=this.active(u.poison)?u.poison:null;
  if(!old&&!p.delayedPoison&&!p.copied&&this.relics.includes('spore')){amount+=3;this.triggerRelic('spore',3,'层');}
  const holdUntil=Math.max(old?.holdUntil||0,this.cards[p.card]?.holdPoison?this.time+this.cards[p.card].holdPoison*p.potency:0);
  u.poison={holdUntil,skipNext:old?.skipNext||false,sourceId:p.casterId,token:p.id,stacks:(old?.stacks||0)+amount,strength:p.potency,until:Infinity,nextTick:old?.nextTick??(p.poisonAt??this.time)+2};}

 // Process both clocks chronologically; seed additions precede damage on equal timestamps.
 tickPoison(u){
  while(u.hp>0&&this.phase==='battle'){
   const seed=(u.poisonSeeds||[]).filter(s=>s.remaining>0).sort((a,b)=>a.nextTick-b.nextTick)[0];
   const addAt=seed?.nextTick??Infinity,damageAt=this.active(u.poison)?u.poison.nextTick:Infinity;
   if(Math.min(addAt,damageAt)>this.time+1e-9)break;
   if(addAt<=damageAt){this.applyPoison(u,{...seed,delayedPoison:true,poisonAt:addAt});seed.nextTick+=2;seed.remaining--;}
   else{const poison=u.poison;poison.nextTick+=2;this.hit(u,poison.stacks*this.power,{x:u.x,y:u.y,side:0,feedbackType:'poison'});
    const preserve=this.relics.includes('amber')&&poison.skipNext;
    if(this.relics.includes('amber'))poison.skipNext=!poison.skipNext;
    if(preserve)this.triggerRelic('amber',1,'层');
    else if(damageAt>poison.holdUntil+1e-9||!poison.holdUntil)poison.stacks=Math.max(0,poison.stacks-1);
    if(!poison.stacks)u.poison=null;
   }
  }
  if(u.poisonSeeds)u.poisonSeeds=u.hp>0?u.poisonSeeds.filter(s=>s.remaining>0):[];
 }
 markRelay(u,p){if(u.hp>0&&u.kind!=='seal')u.relay={sourceId:p.casterId,token:p.id,strength:p.potency,until:this.time+6};}
 relayMark(u,casterId){return this.active(u.relay)&&u.relay.sourceId!==casterId?u.relay:null;}
 setupMark(u,casterId){return [u.poison,u.controlTag].find(m=>this.active(m)&&m.sourceId!==casterId);}
 skillHit(u,base,p,source){
  const poison=u.poison,c=this.cards[p.card],setup=c?.allySetupBonus&&this.setupMark(u,p.casterId),relay=c?.damage>0&&this.relayMark(u,p.casterId);
  if(u.hp>0&&(setup||relay)){
   const setupExtra=setup?c.allySetupBonus*Math.min(setup.strength??1,p.potency)*this.power:0;
   const baseDamage=c.centerDamage&&p.primaryTargetId===u.id?c.centerDamage:c.damage;
   const relayExtra=relay?Math.max(16,baseDamage*.5)*Math.min(relay.strength,p.potency)*this.power:0;
   const arc=relay&&this.relics.includes('arc')?18*Math.min(relay.strength,p.potency)*this.power:0;
   if(arc)this.triggerRelic('arc',arc,'伤');
   const extra=Math.max(setupExtra,relayExtra)+arc,mark=relay||setup;
   if(relay)u.relay=null;
   this.stats.coopDamage+=Math.max(0,Math.min(u.hp,base+extra)-Math.min(u.hp,base));base+=extra;
   this.cooperate(setupExtra>=relayExtra?'异兽协攻':'同伴追击',u,[mark.sourceId,p.casterId],p.id+':setup:'+u.id);
  }
  if(u.hp>0&&this.active(poison)&&poison.stacks>0&&poison.lastProc!==p.id&&c?.harvest){
   const stacks=poison.stacks,extra=stacks*(c.harvestRate||2)*p.potency*this.power;
   poison.lastProc=p.id;poison.stacks-=stacks;if(!poison.stacks)u.poison=null;this.stats.coopDamage+=poison.sourceId!==p.casterId?Math.max(0,Math.min(u.hp,base+extra)-Math.min(u.hp,base)):0;
   this.cooperate('孢毒接力',u,[poison.sourceId,p.casterId],p.id+':poison:'+u.id);base+=extra;
   this.effects.push({kind:'text',text:'孢毒兑现 +'+Math.round(extra),x:u.x,y:u.y-30,life:1,max:1});
  }

  const mark=u.breach;
  if(u.hp>0&&this.active(mark)&&mark.sourceId!==p.casterId){
   const extra=24*mark.strength*p.potency*this.power;
   this.stats.coopDamage+=Math.max(0,Math.min(u.hp,base+extra)-Math.min(u.hp,base));
   u.breach=null; // Consume once, before damage can kill the target or finish combat.
   this.cooperate('接力追击',u,[mark.helperId,mark.sourceId,p.casterId],mark.token+':follow:'+u.id);
   base+=extra;
  }
  this.hit(u,base,{...source,attackerId:p.casterId,direct:true,feedbackType:'skill',hitToken:p.id,heavy:c?.cost>=3});
 }
 coopPreview(c,caster,point,potency){
  const targets=this.skillTargets(c,point),links=[];
  let highlighted=[],notes=[];
  if(c.damage){const marked=targets.filter(u=>this.relayMark(u,caster.id));highlighted.push(...marked);if(marked.length)notes.push('同伴追击：本招基础伤害+50%（至少16），每个机会只兑现一次');}
  if(c.centerRadius){const center=this.meteorTarget(c,point);if(center)highlighted.push(center);notes.push(center?'中心重击 '+center.name+' '+Math.round(c.centerDamage*potency*this.power)+'；其他目标溅射 '+Math.round(c.damage*potency*this.power):'中心35范围内无目标，仅造成外围溅射；命中时重判');}
  if(c.harvest||c.poisonGrow||c.poisonBurst){const poisoned=targets.filter(u=>this.active(u.poison));highlighted.push(...poisoned);notes.push(c.harvest?'消耗全部毒层，每层追加'+(c.harvestRate||2)+'伤害':c.poisonGrow?(poisoned.length?'增加 '+this.growthLayers(poisoned[0],potency)+' 层中毒':'需先叠毒'):(poisoned.length?'立即造成 '+Math.round(this.burstDamage(c,poisoned[0],potency))+' 伤害，保留毒层':'需先叠毒'));}
  if(c.allySetupBonus){const marked=targets.filter(u=>this.setupMark(u,caster.id));highlighted.push(...marked);notes.push(marked.length?'可接同伴标记，追加至多 '+Math.round(c.allySetupBonus*potency*this.power)+' 伤害；命中时重判':'需要同伴的孢毒或牵制；自己的标记不追加协攻伤害');}
  if(c.poisonCopy&&targets[0]){
   const other=this.copyTarget(targets[0]);
   if(other)highlighted.push(other);
   notes.push(other?'同步毒层至'+other.name+'，不降低已有毒层':'没有其他敌人，只给目标叠毒');
  }
  if(c.shieldStrike)notes.push('按当前盾量可追加 '+Math.round(this.armorDamage(caster)*potency*this.power)+' 伤害');
  const name=id=>this.mains.find(u=>u.id===id)?.name||'同伴';
  if(c.type==='shield'){
   const friends=this.mains.filter(u=>u.hp>0&&u.id!==caster.id&&distance(u,point)<=c.r);
   highlighted=friends;notes.push(friends.length?'援护 '+friends.map(u=>u.name).join('、')+'：带盾突进可制造破绽':'瞄准同伴授予援盾；自身护盾不触发协作');
   for(const u of friends)links.push({from:caster,to:u});
  }
  if(c.quickDodge)return {text:'消耗一张闪避牌与1灵能；不获得无敌或援盾破绽',targets:[],links:[]};
  if(c.type==='dash'){
   const ward=this.wardInfo(caster);
   if(ward&&distance(caster,point)>=45&&targets.length){
    notes.push(name(ward.sourceId)+'援盾 → 消耗 '+Math.min(20,caster.shield,ward.amount).toFixed(0)+' 盾，使 '+targets.length+' 个目标暴露破绽 5 秒');highlighted=targets;
    links.push({from:this.mains.find(u=>u.id===ward.sourceId),to:caster});
   }else notes.push(!ward?'同伴援盾 + 至少 45 距离突进，可使落点敌人暴露破绽':distance(caster,point)<45?'位移至少 45 才能突袭；原地施放不会消耗援盾':'援盾已就绪；落点附近无敌人，不消耗援盾');
  }
  if(c.pull){
   highlighted=targets;notes.push('聚拢 '+targets.length+' 个目标并减速，方便同伴命中高费技能');
   for(const u of targets)links.push({from:u,to:this.shiftPoint(u,point,-c.pull*potency)});
  }
  if(c.type==='firefield'){
   const held=targets.filter(u=>this.active(u.controlTag)&&u.controlTag.sourceId!==caster.id);
   highlighted=held;notes.push(held.length?'同伴牵制 '+held.length+' 个目标：火区伤害 +35%':'把火区铺到同伴牵制的敌人脚下，可提高伤害');
  }
  if(c.spread){
   const burning=targets.filter(u=>this.active(u.burn)&&u.burn.sourceId!==caster.id);
   highlighted=[...burning];notes.push(burning.length?'可借 '+name(burning[0].burn.sourceId)+'的火势爆燃 +'+(c.detonate*potency*this.power).toFixed(0)+' 并扩散；按箭头检查击退方向':'击退保护同伴，或消费同伴孢毒与破绽；按箭头检查方向');
   for(const u of targets)links.push({from:u,to:this.shiftPoint(u,caster,c.push*potency)});
   const receivers=new Set();
   for(const origin of burning){const landing=this.shiftPoint(origin,caster,c.push*potency);for(const t of this.units.filter(t=>t.side&&t.hp>0&&t.id!==origin.id)){
    const position=targets.includes(t)?this.shiftPoint(t,caster,c.push*potency):t;
    if(distance(position,landing)<=c.spread&&(!this.active(t.burn)||t.burn.dps<origin.burn.dps*potency)){receivers.add(t.id);highlighted.push(t);links.push({from:landing,to:position});}
   }}if(burning.length)notes.push('预计扩散 '+receivers.size+' 个目标');
  }
  const breaches=c.damage?targets.filter(u=>this.active(u.breach)&&u.breach.sourceId!==caster.id):[];
  if(breaches.length){highlighted.push(...breaches);notes.push('可追击 '+breaches.length+' 个破绽目标（每目标一次，最多 +'+(24*potency*this.power).toFixed(0)+' 伤害）');}
  if(!notes.length&&c.damage)notes.push('命中同伴制造的破绽可追加追击；仍受自身射程限制');
  return {text:notes.join('；'),targets:[...new Set(highlighted.map(u=>u.id))],links:links.filter(l=>l.from&&l.to)};
 }
 guardFor(target){return this.units.find(e=>e.hp>0&&e.side===target.side&&e.trait==='guard'&&e.guardTarget===target.id&&e.guardBank>0&&distance(e,target)<=150);}
 tickTrait(u,dt){
  if(u.trait==='rage'){u.rageClock=(u.rageClock||0)+dt;if(u.rageClock>=8){u.rageClock-=8;u.rage=Math.min(3,(u.rage||0)+1);}}
  if(u.trait==='crystal'&&this.time>(u.comboUntil||0)){u.crystalHits=0;u.crystalTokens=new Set();}
  if(u.trait==='regen'&&this.time-(u.lastHurt??this.time)<4)u.regenerating=false;
  else if(u.trait==='regen'){u.regenerating=u.hp<u.max;u.hp=Math.min(u.max,u.hp+6*dt);}
  if(u.trait==='guard'){
   const target=this.units.find(t=>t.id===u.guardTarget&&t.hp>0&&distance(u,t)<=150);
   if(!target){u.guardTarget=null;u.guardBank=0;}
   if(this.time>=(u.guardAt||0)){const t=this.units.filter(t=>t.side===u.side&&t.hp>0&&t.id!==u.id&&t.kind!=='seal'&&distance(u,t)<=150).sort((a,b)=>distance(u,a)-distance(u,b))[0];if(t){u.guardTarget=t.id;u.guardBank=35;u.guardAt=this.time+8;}}
  }
 }
 hit(u,n,source){
  if(this.phase!=='battle'||u.hp<=0)return;
  if(u.side&&n>0&&source?.side===0){
   const exposed=source.direct&&(u.exposedUntil||0)>this.time,counter=this.supportTrial&&u.kind==='boss'&&(u.counterUntil||0)>this.time&&(source.feedbackType==='skill'||source.kind==='firefield');
   if(this.recoveringBoss(u)&&source.heavy){
    n*=1.5;
    if(!u.prismUsed&&this.relics.includes('prism')){
     n+=30;u.prismUsed=true;this.triggerRelic('prism',30,'伤');
    }
   }
   else if(exposed||counter)n*=1.25;
  }
  if(u.side&&n>0){
   if(this.arena==='clearing'&&u.kind==='boss'&&source?.side===0){
    if(source.feedbackType==='skill'||source.feedbackType==='poison'||source.kind==='firefield'||source.feedbackType==='burn')u.openUntil=this.time+4;
    if(source.feedbackType==='skill'&&source.direct&&this.wardLink(u))n*=.35;
   }
   u.lastHurt=this.time;
   if(source?.side===0&&source.direct){const attacker=this.units.find(t=>t.id===(source.attackerId||source.id)&&!t.side&&t.hp>0);if(attacker){u.retaliation={targetId:attacker.id,until:this.time+12};u.advancing=true;}}
   if(u.trait==='crystal'){
    const weak=(u.vulnerableUntil||0)>this.time;n*=weak?1.4:.65;
    if(!weak&&source?.direct){if(this.time>(u.comboUntil||0)){u.crystalHits=0;u.crystalTokens=new Set();}const token=source.hitToken;u.crystalTokens??=new Set();if(!u.crystalTokens.has(token)){if(!u.crystalHits)u.comboUntil=this.time+4;u.crystalTokens.add(token);u.crystalHits=(u.crystalHits||0)+1;if(u.crystalHits>=4){u.vulnerableUntil=this.time+5;u.crystalHits=0;u.crystalTokens.clear();this.effects.push({kind:'text',text:'晶甲破裂 · 虚弱5秒',x:u.x,y:u.y,life:1.3,max:1.3});}}}
   }
   const guard=this.guardFor(u);if(guard){const blocked=Math.min(n,guard.guardBank);guard.guardBank-=blocked;n-=blocked;}
  }
  let mirror=false;
  if(this.arena==='clearing'&&u.hero!==undefined&&source?.side===1&&n>0&&
     (source.direct||source.feedbackType==='enemy-skill')){
   const defended=this.isBraced(u);
   if(defended){
    const taken=this.bracedDamage(u,n);
    if(this.battleLedger)this.battleLedger.prevented=(this.battleLedger.prevented||0)+n-taken;
    n=taken;u.braceUntil=0;mirror=this.relics.includes('mirror');
   }
   if(defended||source.feedbackType==='enemy-skill')this.easeFatigue(u);
  }
  const absorbed=Math.min(u.shield||0,n);if(u.ward)u.ward.amount=Math.max(0,u.ward.amount-absorbed);u.shield=Math.max(0,(u.shield||0)-absorbed);n-=absorbed;
  const done=Math.min(u.hp,n);u.hp=Math.max(0,u.hp-n);u.flash=.13;
  if(this.battleLedger?.actions&&source&&(done>0||absorbed>0)){
   const dot=['burn','poison'].includes(source.feedbackType)||source.kind==='firefield';
   this.recordAction(u.side?(dot?'持续伤害':'命中'):'受击',{
    id:source.hitToken||source.id,orderId:source.orderId,actor:source.name,casterId:source.attackerId||source.sourceId,lockId:u.id,
    card:source.card,move:source.moveName||({poison:'中毒',burn:'灼烧',skill:'技能'}[source.feedbackType]||'普攻')
   },u.hp<=0?'击倒':'',0,done,absorbed);
  }
  if(mirror&&u.hp>0){this.grantShield(u,14,u.id);this.triggerRelic('mirror',14,'盾');}
  if(u.side===1&&source?.side===0){this.stats.damage+=done;if(this.battleLedger){const kind=['skill','poison'].includes(source.feedbackType)?source.feedbackType:source.hitToken?.startsWith('a')?'basic':'other';this.battleLedger.damage[kind]+=done;}}
  const row=!u.side&&u.hero!==undefined?this.battleLedger?.heroes.find(r=>r.hero===u.hero):null;
  if(row&&source?.side===1&&this.battleLedger?.enemy){const kind=source.feedbackType==='enemy-skill'?'special':source.direct&&source.hitToken?.startsWith('a')?'basic':null;if(kind){this.battleLedger.enemy[kind].hp+=done;this.battleLedger.enemy[kind].shield+=absorbed;}}
  // A clean block denies the boss fuel. Only count real hero HP lost to a landed special.
  if(row&&this.arena==='clearing'&&done>0&&source?.kind==='boss'&&source.feedbackType==='enemy-skill'){
   const boss=this.units.find(v=>v.id===source.id&&v.hp>0);
   if(boss){this.grantShield(boss,Math.min(65,done*1.5),boss.id);}
  }
  if(row){row.damage+=done;row.absorbed+=absorbed;if(done>0){const event={time:this.waveTime,target:u.name,source:source?.name||'持续效果',move:source?.moveName||'普通攻击',damage:done,dead:u.hp<=0};this.battleLedger.hits.push(event);if(event.dead)this.battleLedger.deaths.push(event);if(this.battleLedger.hits.length>12)this.battleLedger.hits.shift();}}

  if(!u.side&&u.hero!==undefined&&(done>0||absorbed>=1)){const old=u.lastImpact,merge=old&&this.time-(old.startedAt??old.at)<=.4;u.lastImpact={hp:(merge?old.hp:0)+done,shield:(merge?old.shield:0)+absorbed,startedAt:merge?(old.startedAt??old.at):this.time,at:this.time};}
  if(done>=1||absorbed>=1)this.effects.push({kind:'damage',targetId:u.id,x:u.x,y:u.y,hpDamage:done,shieldDamage:absorbed,feedbackType:source?.feedbackType||'basic',side:u.side,life:.9,max:.9});
  if(n>=1)this.effects.push({kind:'text',x:u.x,y:u.y,text:'−'+Math.ceil(n),life:.6,max:.6});
  if(source)this.effects.push({kind:'line',x:source.x,y:source.y,tx:u.x,ty:u.y,side:source.side,life:.16,max:.16});
  if(this.growth&&this.wave===2&&u.side&&u.kind==='boss'&&u.hp<=0)this.eliteDefeated=true;
  if(this.coreActive&&this.core.hp<=0)this.finish(false,'灵核被摧毁。');
  else if(this.mains.length>0&&this.mains.every(h=>h.hp<=0))this.finish(false,'上场主力全部倒下。');
  else if(this.finale&&u.side&&u.kind==='boss'&&u.hp<=0)this.finish(true,'决战首领已被击败。');
  else if(this.seal&&this.seal.hp<=0)this.finish(true,'裂隙封印已被摧毁。');
 }
 displace(u,x,y){if(!this.valid(x,y))return;u.x=x;u.y=y;u.lane=y<250?0:1;u.hold=2.5;u.manualPosition=true;u.autoPoint=null;}
 shiftPoint(u,source,amount){
  if(u.kind==='seal')return {x:u.x,y:u.y};const d=distance(u,source);if(d<.001)return {x:u.x,y:u.y};
  const sign=Math.sign(amount),length=amount<0?Math.min(-amount,d):amount;
  for(let n=length;n>0;n-=5){const x=u.x+(u.x-source.x)/d*n*sign,y=u.y+(u.y-source.y)/d*n*sign;
   if(this.valid(x,y))return {x,y};}
  return {x:u.x,y:u.y};
 }
 push(u,source,amount){
  const point=this.shiftPoint(u,source,amount);u.x=point.x;u.y=point.y;u.lane=u.y<250?0:1;
 }
 impactDelay(c,p){
  const d=distance(p.caster,p);
  const walk=p.approach?Math.max(0,d-p.range+2)/(p.caster.speed*(this.active(p.caster.controlTag)?.65:1)):0;
  return walk+c.wind+(c.type==='dash'?0:Math.max(.12,Math.min(d,p.range)/700));
 }
 // Estimate from current positions and active shields. Orders, other casts and movement can change it.
 responsePreview(p,intent){
  if(!p?.valid||!p.caster||!intent?.locked||!intent.damage)return '';
  const c=this.cards[p.card],delay=this.impactDelay(c,p);
  const late=delay+1/60>=intent.wait;
  const lateText='来不及 · 约慢 '+Math.max(.1,delay-intent.wait).toFixed(1)+'s';
  if(intent.kind==='siege'){
   const response=this.siegeResponse(c,p,p.casterId);
   if(!response)return c.type==='shield'||c.allyShield?'瞄准主力加盾':'瞄准首领';
   if(response==='repeat')return '换同伴接力';
   return late?lateText:response==='break'?'可破招':'第 1 击 · 同伴接力';
  }
  if(c.type==='shield'||c.allyShield){
   const shields=this.mains.filter(h=>h.hp>0&&this.incoming(h)&&distance(h,p)<=c.r);
   if(!shields.length)return '';
   if(late)return lateText;
   const remaining=shields.map(h=>{
    const shield=h.shield*Math.pow(.9,Math.max(0,delay-h.shieldTime));
    const gain=((c.allyShield||c.amount)+(c.doubleShield?shield:0))*(p.echo?.45:1)+(p.casterId!==h.id&&this.relics.includes('anvil')?8:0);
    return Math.max(0,this.bracedDamage(h,intent.damage,intent.wait)-(shield+gain)*Math.pow(.9,Math.max(0,intent.wait-delay-4)));
   });
   const loss=Math.ceil(remaining.reduce((sum,n)=>sum+n,0));
   return loss?'受盾者仍损 '+loss:'受盾者可全挡';
  }
  if(c.stun&&this.skillTargets(c,p).includes(intent.actor))return late?lateText:'可打断';
  return '';
 }
 // Only the initial impact qualifies. Ticks, basic attacks and empty ground never count.
 siegeResponse(c,point,casterId){
  const boss=this.siegeBoss;
  if(!boss||!this.mains.some(h=>h.id===casterId&&h.hp>0))return null;
  const hit=c.type==='blast'?this.skillTargets(c,point).includes(boss)&&
    (!(c.poisonGrow||c.poisonBurst)||this.active(boss.poison)&&boss.poison.stacks>=1):
    (c.type==='dash'&&c.damage||c.type==='firefield')&&distance(boss,point)<=c.r;
  const guard=(c.type==='shield'||c.allyShield)&&this.mains.some(h=>h.hp>0&&distance(h,point)<=c.r);
  if(!hit&&!guard)return null;
  const first=boss.special.firstCaster;
  return c.cost>=3||c.stun||first&&first!==casterId?'break':first?'repeat':'first';
 }
 registerResponse(boss,p,answer){
  if(!answer||boss!==this.siegeBoss||answer==='repeat')return;
  const cast=boss.special;
  if(answer==='first'){cast.firstCaster=p.casterId;return;}
  const linked=cast.firstCaster&&cast.firstCaster!==p.casterId&&this.cards[p.card].cost<3&&!this.cards[p.card].stun;
  this.restCaster(p.casterId);
  if(linked){
   this.restCaster(cast.firstCaster);
   this.cooperate('双兽破招',boss,[cast.firstCaster,p.casterId],cast.id);
   this.battleLedger.links=(this.battleLedger.links||0)+1;
  }
  boss.special=null;this.openCounterWindow(boss);
  this.stats.interrupts=(this.stats.interrupts||0)+1;
  this.battleLedger.breaks=(this.battleLedger.breaks||0)+1;
  if(!linked)this.effects.push({kind:'text',text:'破招 · 硬直4秒',x:boss.x,y:boss.y,life:1.3,max:1.3});
 }
 resolve(p){
  const c=this.cards[p.card],s=p.potency,source={...p.from,side:0,card:p.card,hitToken:p.id,orderId:p.orderId};
  if(!this.followTarget(p)){this.actionCue(p,'未命中 · 目标离场');return;}
  const siege=this.siegeBoss,answer=siege&&this.siegeResponse(c,p,p.casterId);
  let allies=this.units.filter(u=>u.hp>0&&!u.side&&(p.lockId?u.id===p.lockId:distance(u,p)<=c.r));if(c.singleAlly)allies=allies.sort((a,b)=>distance(a,p)-distance(b,p)).slice(0,1);
  const burning=[],center=c.centerRadius?this.meteorTarget(c,p):null;
  const targets=c.type==='blast'?this.skillTargets(c,p):[];
  if(c.type==='blast'&&!targets.length){this.actionCue(p,'未命中');this.recordAction('未命中',p,'范围内无敌人');}
  for(const u of targets){
   const burn=this.active(u.burn)&&u.burn.sourceId!==p.casterId?{...u.burn}:null;
   const counter=this.recoveringBoss(u),caster=this.mains.find(h=>h.id===p.casterId);
   let armorExtra=0;
   if(c.shieldStrike&&caster?.hp>0){
    const ward=this.wardInfo(caster),keep=c.retainShield||(counter?1/3:0);
    armorExtra=this.armorDamage(caster)*s*this.power;
    caster.shield*=keep;
    if(caster.ward)caster.ward.amount*=keep;
    if(ward)this.cooperate('援盾碎甲',u,[ward.sourceId,p.casterId],p.id+':armor:'+u.id);
   }
   if(c.shieldBash&&caster)armorExtra=caster.shield*(c.bashRate||.5)*s*this.power;
   if(c.poisonGrow||c.poisonBurst){
    if(!this.active(u.poison)){this.actionCue(u,'未生效 · 无毒层');continue;}
    if(c.poisonGrow)u.poison.stacks+=this.growthLayers(u,s);
    else{
     const stacks=u.poison.stacks;
     this.hit(u,this.burstDamage(c,u,s),{...source,attackerId:p.casterId,heavy:true,feedbackType:'skill'});
     const other=c.transfer&&u.hp<=0&&this.phase==='battle'&&this.copyTarget(u);
     if(other)this.applyPoison(other,{...p,copied:true},Math.floor(stacks*s));
    }
    continue;
   }
   const extra=c.detonate&&burn?c.detonate*s*this.power:0;
   if(c.damage>0||armorExtra>0)this.skillHit(u,(u===center?c.centerDamage*(counter?1.2:1):c.damage)*s*this.power+extra+armorExtra,{...p,primaryTargetId:center?.id},source);
   if(extra){this.cooperate('接力爆燃',u,[burn.sourceId,p.casterId],p.id+':detonate:'+u.id);this.effects.push({kind:'text',text:'接力爆燃 +'+Math.round(extra),x:u.x,y:u.y-30,life:1.2,max:1.2});}
   if(c.expose&&u===center&&u.hp>0)u.exposedUntil=Math.max(u.exposedUntil||0,this.time+c.expose*s);
   if(c.stun){
    if(u.special&&u.hp>0&&!u.stun)u.special.interruptBy=p.casterId;
    u.stun=Math.max(u.stun,c.stun*s);
   }
   if(c.push)this.push(u,source,c.push*s);
   if(c.pull)this.push(u,p,-c.pull*s);if(c.control&&u.kind!=='seal'){if(c.controlKind==='paralysis')this.extendRecovery(u,s);u.controlTag={kind:c.controlKind,sourceId:p.casterId,token:p.id,strength:s,until:this.time+c.control*s};this.markRelay(u,p);}
   if(c.poison)this.applyPoison(u,p);
   if(c.poisonCopy&&this.active(u.poison)){
    const other=this.copyTarget(u);
    if(other){
     const missing=Math.floor(u.poison.stacks*s)-(this.active(other.poison)?other.poison.stacks:0);
     this.applyPoison(other,{...p,copied:true},missing);
    }
   }
   if(c.poisonSeed&&u.hp>0)(u.poisonSeeds??=[]).push({id:p.id,card:p.card,casterId:p.casterId,potency:s,nextTick:this.time+2,remaining:c.poisonSeed});
   if(c.burn)this.applyBurn(u,{sourceId:p.casterId,token:p.id,dps:c.burn*s*this.power});
   if(c.spread&&burn&&u.hp>0)burning.push({u,burn});
  }
  // Snapshot origins first. A single wind cast never recursively spreads its own result.
  const spreadTo=new Set();
  for(const {u,burn} of burning)for(const t of this.units.filter(t=>t.side&&t.hp>0&&t.id!==u.id&&distance(t,u)<=c.spread)){
   if(spreadTo.has(t.id)||this.active(t.burn)&&t.burn.dps>=burn.dps*s)continue;
   spreadTo.add(t.id);this.applyBurn(t,{...burn,token:p.id,dps:burn.dps*s});
   const control=this.active(u.controlTag)?u.controlTag:this.active(t.controlTag)?t.controlTag:null;
   this.cooperate('风助火势',t,[control?.sourceId,burn.sourceId,p.casterId],p.id+':spread:'+t.id);
  }
  if(c.spread&&spreadTo.size){this.message='扩散命中 ×'+spreadTo.size;this.effects.push({kind:'text',text:this.message,x:p.x,y:p.y,life:1.4,max:1.4});}
  if(c.type==='heal')allies.forEach(u=>{this.heal(u,c.amount*s);if(c.allyShield)this.grantShield(u,c.allyShield*s,p.casterId);});
  if(c.type==='shield'||c.type==='cycle')allies.forEach(u=>this.grantShield(u,(c.amount+(c.doubleShield?u.shield:0))*s,p.casterId));
  if(c.type==='healfield')this.fields=this.fields.filter(f=>f.kind!=='healfield');
  if(c.type==='healfield'||c.type==='firefield')this.fields.push({id:p.id,card:p.card,orderId:p.orderId,sourceId:p.casterId,kind:c.type,x:p.x,y:p.y,r:c.r,life:c.life,amount:c.amount*s*(c.type==='firefield'?this.power:1),burn:c.burn*s*this.power});
  if(c.type==='lure'){
   this.units.filter(u=>u.kind==='lure').forEach(u=>u.hp=0);
   this.units.push(this.unit({kind:'lure',name:c.name,hp:c.hp*s,atk:0,range:0,speed:0,life:c.life},p.x,p.y));
  }
  if(c.type==='pack')for(const dy of [-15,15]){
   if(this.units.filter(u=>u.kind==='wolf'&&u.hp>0).length>=4)break;
   const y=this.valid(p.x,p.y+dy)?p.y+dy:p.y;
   this.units.push(this.unit({kind:'wolf',name:'风速狗',hp:75*s,atk:13*s,range:30,speed:66,life:c.life||10},p.x,y));
  }
  if(c.type==='dash'){
   const u=this.mains.find(u=>u.id===p.casterId);
   if(u?.hp>0){
    const victims=this.units.filter(t=>t.side&&t.hp>0&&distance(t,p)<=c.r),ward=this.wardInfo(u);
    const spent=ward&&distance(u,p)>=45&&victims.length?Math.min(20,u.shield,ward.amount):0;
    if(spent){u.shield-=spent;ward.amount-=spent;}
    this.displace(u,p.x,p.y);if(c.heal)this.heal(u,c.heal*s);
    if(c.shield)this.grantShield(u,c.shield*s,u.id);
    if(c.damage&&!victims.length){this.actionCue(p,'未命中');this.recordAction('未命中',p,'范围内无敌人');}
    for(const t of victims){
     if(c.damage)this.skillHit(t,c.damage*s*this.power,p,u);
     if(spent&&t.hp>0){
      t.breach={sourceId:u.id,helperId:ward.sourceId,token:p.id,until:this.time+5,strength:spent/20*s};
      this.cooperate('援盾突袭',t,[ward.sourceId,u.id],p.id+':breach:'+t.id);
     }
    }
   }
  }
  if(answer)this.registerResponse(siege,p,answer);
  this.effects.push({kind:p.card,x:p.x,y:p.y,r:c.r,life:.45,max:.45});
 }
 // Bake heat into the telegraph. A locked attack, its preview and its impact use the same number.
 bossAttack(u,spec){
  if(!this.escalatingBoss)return spec;
  const heat=u.heat||0;
  spec.heat=heat;
  spec.damage=[0,56,78,92][this.wave]+14*heat;
  if(heat)spec.name+=' ↑'+heat;
  return spec;
 }
 enemySpec(u){
  // A real, stationary ground target. Only the support encounter keeps a point-blank slam.
  if(this.arena==='clearing'){
   if(u.kind==='boss'){
    if(this.defenseTrial&&u.siegeNext)return {kind:'siege',name:'轰击灵核',wind:4.8,range:1200,r:57,damage:135,cooldown:9};
    const t=this.target(u,false);
    if(this.supportTrial&&t&&!t.objective&&distance(t,this.mission)<=165)
     return this.bossAttack(u,{kind:'slam',name:'重锤砸地',wind:2.7,range:75,r:78,damage:48,cooldown:9});
    if(this.finale)return this.bossAttack(u,{kind:'bomb',name:'终焰',wind:2.8,range:350,r:88,damage:80,cooldown:9});
    return this.bossAttack(u,{kind:'bomb',name:['焰弹','守区焰弹','烈焰爆发'][this.wave],wind:2.8,range:350,r:80,damage:this.wave===2?70:48,cooldown:9});
   }
   if(u.trait==='crystal')return {kind:'bomb',name:'晶焰轰击',wind:2.6,range:305,r:74,damage:32,cooldown:10};
   if(u.kind==='archer'&&!u.trait)return {kind:'bomb',name:'延迟轰炸',wind:2.6,range:305,r:74,damage:36,cooldown:10};
  }
  if(this.supportTrial&&u.trait==='priest')return {kind:'chant',name:'共鸣吟唱',wind:3,range:420,r:180,damage:0,cooldown:14};if(u.trait==='crystal')return {kind:'bomb',name:'晶焰轰击',wind:2.4,range:260,r:48,damage:32,cooldown:10};const kind=u.trait==='priest'?'chant':u.trait==='ambush'?'ambush':u.kind==='brute'?'charge':u.kind==='boss'?'slam':u.kind==='archer'?'bomb':u.kind==='raider'?'strike':null;return kind?{...{strike:{name:'蓄力扑击',wind:2,range:95,r:42,damage:18,cooldown:9},chant:{name:'共鸣吟唱',wind:2.5,range:250,r:180,damage:0,cooldown:12},ambush:{name:'后排伏击',wind:2.2,range:260,r:48,damage:34,cooldown:10},charge:{name:'蓄力冲撞',wind:2,range:190,r:28,damage:38,cooldown:9},slam:{name:'重锤砸地',wind:2.5,range:65,r:65,damage:48,cooldown:9},bomb:{name:'延迟轰炸',wind:2.3,range:240,r:58,damage:36,cooldown:10}}[kind],kind}:null;}
 enemyIntent(u){
  if(!u?.side||u.hp<=0)return null;const spec=this.enemySpec(u);if(!spec)return null;
  if(u.special)return {...u.special,actor:u,targetName:u.special.targetName||'范围目标',readyIn:0,locked:true,inRange:true,damage:this.specialDamage(u.special)};
  let target=spec.kind==='siege'?this.core:this.supportTrial&&u.trait==='priest'?this.supportChantTarget():this.target(u,false);
  if(u.trait==='ambush'&&target?.kind!=='lure')target=this.mains.filter(t=>t.hp>0&&distance(u,t)<=260).sort((a,b)=>b.range-a.range)[0]||target;
  if(!target)return {...spec,actor:u,targetName:this.supportTrial&&u.trait==='priest'&&this.supportBoss()?'等待强化消耗':'寻找目标',readyIn:Math.max(0,u.specialCooldown??2),inRange:false,damage:0};
  const busy=this.units.find(e=>e.hp>0&&e.special),readyIn=Math.max(u.specialCooldown??2,u.stun||0,u.recovery||0,(this.nextThreatAt||0)-this.time,busy?busy.special.wait+ENEMY_CADENCE.tellGap:0,0);
  return {...spec,actor:u,targetName:target.name||'灵核',targetId:target.id,readyIn,inRange:distance(u,target)<=spec.range,damage:this.specialDamage(spec)*(1+(u.rage||0)*.2)*((u.empoweredUntil||0)>this.time?1.25:1)};
 }
 // Forecast the next slot at current positions. No target locks or AI state changes.
 // An interrupted cast still owns its reserved interval until nextThreatAt.
 threatMeters(){
  const meters=new Map(),queue=[];
  if(this.phase!=='battle'||this.arena!=='clearing')return meters;
  let gate=Math.max(0,(this.nextThreatAt||0)-this.time);
  for(const u of this.units){
   if(!u.side||u.hp<=0||!(u.atk>0))continue;
   const spec=u.special||this.enemySpec(u);
   if(!spec)continue;
   const meter={kind:spec.kind,name:spec.name,damage:spec.damage>0,fill:0,state:'waiting',eta:null};
   meters.set(u.id,meter);
   if(u.special){
    Object.assign(meter,{state:'locked',fill:1,eta:0});
    gate=Math.max(gate,u.special.wait+ENEMY_CADENCE.tellGap);
    continue;
   }
   if(u.recovery>0)meter.state='recover';
   if(u.busy||!this.specialTarget(u,this.target(u,false))){
    if(meter.state==='waiting'&&!u.stun)meter.fill=Math.min(.9,Math.max(0,1-(u.specialCooldown??2)/8));
    continue;
   }
   const delay=Math.max(0,u.specialCooldown??2,u.stun||0,u.recovery||0);
   queue.push({u,spec,meter,delay});
  }
  // Only one enemy winds up at a time. A second ready foe waits for the full gap.
  while(queue.length){
   queue.sort((a,b)=>Math.max(a.delay,gate)-Math.max(b.delay,gate)||leastRecentCast(a.u,b.u));
   const {u,spec,meter,delay}=queue.shift();
   const eta=Math.max(delay,gate,meter.damage?1.5-(u.warningKind===spec.kind?u.warningTime:0):0);
   gate=eta+spec.wind+ENEMY_CADENCE.tellGap;
   if(u.recovery>0||u.stun>0)continue;
   // Gold in the last 4s, orange for the final 1.6s. Full only on actual lock.
   meter.eta=eta;
   meter.fill=Math.min(.98,Math.max(0,1-eta/8));
   // Leave enough time to bank three energy from empty, including reaction and travel.
   meter.state=eta<=1.6?'soon':eta<=(spec.kind==='siege'?6.5:4)?'warm':'cool';
  }
  return meters;
 }
 // Accumulate time from the visible queue, never from local cooldown alone.
 // A new target in range, a changed move or a change of queue gets a fresh tell.
 advanceWarnings(dt){
  const meters=this.threatMeters();
  for(const u of this.units){
   if(!u.side)continue;
   const m=meters.get(u.id);
   const kind=m?.state==='soon'&&m.damage?m.kind:null;
   u.warningTime=kind?(kind===u.warningKind?u.warningTime:0)+dt:0;
   u.warningKind=kind;
  }
 }
 canLock(u){
  if(this.arena!=='clearing')return true;
  const spec=this.enemySpec(u);
  return !!spec&&(!spec.damage||u.warningKind===spec.kind&&u.warningTime>=1.5-1e-8);
 }
 specialTarget(u,t){
  if(this.defenseTrial&&u.kind==='boss'&&u.siegeNext)return this.core;
  const spec=this.enemySpec(u);if(this.supportTrial&&u.trait==='priest')t=this.supportChantTarget();if(!spec||!t||t.objective||t.hp<=0)return null;
  if(u.trait==='ambush'&&t.kind!=='lure')t=this.mains.filter(h=>h.hp>0&&this.valid(h.x,h.y)&&distance(u,h)<=260).sort((a,b)=>b.range-a.range)[0]||t;
  if(distance(u,t)>spec.range)return null;
  const motion=enemyMovement(u);if(motion.leash&&u.anchor&&distance(t,u.anchor)>motion.leash&&this.retaliationTarget(u)?.id!==t.id)return null;
  if(spec.kind==='ambush'&&!this.valid(t.x,t.y))return null;
  if(spec.kind==='charge')for(let i=0;i<=20;i++)if(!this.valid(u.x+(t.x-u.x)*i/20,u.y+(t.y-u.y)*i/20))return null;
  return t;
 }
 enemySpecial(u,t,fair=false){
  if(this.supportTrial&&u.trait==='priest')t=this.supportBoss();
  if(!u.side||!this.enemySpec(u)||!t||t.objective||t.hp<=0)return false;
  if(this.time<(this.nextThreatAt||0)||this.units.some(e=>e.hp>0&&e.special))return false;
  t=this.specialTarget(u,t);if(!t)return false;
  if(fair){const ready=this.units.filter(v=>v.side&&v.hp>0&&v.atk>0&&!v.special&&!v.busy&&!(v.stun>0)&&!(v.recovery>0)&&(v.specialCooldown??2)<=0&&this.specialTarget(v,this.target(v,false))).sort(leastRecentCast);if(ready.length&&ready[0]!==u)return false;}
  const spec=this.enemySpec(u),kind=spec.kind;
  if(distance(u,t)>spec.range)return false;
  const p={...spec,kind,id:'e'+(++this.serial),from:{x:u.x,y:u.y},targetId:t.id,targetName:t.name||'灵核',x:['slam','chant'].includes(kind)?u.x:t.x,y:['slam','chant'].includes(kind)?u.y:t.y,wait:spec.wind};
  if(kind==='ambush'&&!this.valid(p.x,p.y))return false;
  if(kind==='charge')for(let i=0;i<=20;i++)if(!this.valid(u.x+(p.x-u.x)*i/20,u.y+(p.y-u.y)*i/20))return false;
  p.rage=u.rage||0;p.damage*=1+p.rage*.2;if(kind!=='chant'&&(u.empoweredUntil||0)>this.time){p.damage*=1.25;u.empoweredUntil=0;}
  if(this.defenseTrial&&u.kind==='boss')u.siegeNext=kind!=='siege';
  u.recoveryExtended=false;u.prismUsed=false;u.special=p;u.lastSpecialAt=this.time;u.specialCooldown=spec.cooldown;this.nextThreatAt=this.time+spec.wind+ENEMY_CADENCE.tellGap;return true;
 }
 specialContains(p,t){
  if(p.kind!=='charge')return distance(p,t)<=p.r;
  const dx=p.x-p.from.x,dy=p.y-p.from.y,d=dx*dx+dy*dy;
  const k=d?Math.max(0,Math.min(1,((t.x-p.from.x)*dx+(t.y-p.from.y)*dy)/d)):0;
  return Math.hypot(t.x-p.from.x-dx*k,t.y-p.from.y-dy*k)<=p.r;
 }
 specialDamage(p){return p.damage*(this.activeHeroes.length===2&&p.kind!=='siege'?.85:1);}
 tickSpecial(u,dt){
  const p=u.special;if(!p)return false;
  if(u.stun>0){
   if(p.heat!==undefined)u.heat=0;
   if(p.interruptBy){this.restCaster(p.interruptBy);if(this.relics.includes('chime'))this.relicRefund('chime',1);}u.special=null;if(u.trait==='rage'){u.rage=0;u.rageClock=0;}u.recovery=4;if(this.supportTrial&&u.kind==='boss'&&p.damage>0)this.openCounterWindow(u);this.stats.interrupts=(this.stats.interrupts||0)+1;this.effects.push({kind:'text',text:'大招打断',x:u.x,y:u.y,life:.8,max:.8});return false;}
  p.wait-=dt;
  // Locked corridor: visibly traverse only at the end of the warning; damage waits for zero.
  if(p.kind==='charge'&&p.wait<.28){const travel=Math.max(0,Math.min(1,1-p.wait/.28));u.x=p.from.x+(p.x-p.from.x)*travel;u.y=p.from.y+(p.y-p.from.y)*travel;}
  if(p.wait>0)return true;
  u.special=null;if(p.damage>0){u.telegraphedAttacks=(u.telegraphedAttacks||0)+1;if(u.telegraphedAttacks%ENEMY_CADENCE.telegraphsPerBasic===0)u.basicCredits=Math.min(1,(u.basicCredits||0)+1);this.stats.enemyTelegraphs=(this.stats.enemyTelegraphs||0)+1;if(this.battleLedger?.enemy)this.battleLedger.enemy.special.count++;}if(u.trait==='rage'){u.rage=0;u.rageClock=0;}
  if(p.kind==='chant'){if(this.supportTrial){const t=this.supportBoss();if(t&&t.id===p.targetId&&distance(t,u)<=420){t.empoweredUntil=this.time+30;t.linkOwner=u.id;t.linkUntil=this.time+30;}}else for(const t of this.units.filter(t=>t.side&&t.hp>0&&t.id!==u.id&&distance(t,u)<=180))t.empoweredUntil=this.time+10;this.effects.push({kind:'text',text:'共鸣 · 下次大招强化',x:u.x,y:u.y,life:1.2,max:1.2});}
  let blocked=false,hits=0,allShielded=true;
  for(const t of this.coreActive?[...this.units,this.core]:this.units){
   if(!p.damage||t.hp<=0||t.side)continue;
   if(!this.specialContains(p,t)){
    // Settle once per completed warning. Re-entry and cancelled casts do not count.
    if(p.evadedBy?.[t.id]!=null){
     if(!t.featherUsed&&this.relics.includes('feather')){
      t.featherUsed=true;this.triggerRelic('feather',1,'次');
     }else{
      t.fatigue=Math.min(2,(t.fatigue||0)+1);
      t.restAt=p.evadedBy[t.id]+this.restInterval;
     }
    }
    continue;
   }
   const damage=this.bracedDamage(t,this.specialDamage(p));
   hits++;
   if((t.shield||0)<damage)allShielded=false;
   if(t.hero!==undefined&&t.shield>=damage)blocked=true;
   this.hit(t,this.specialDamage(p),{...u,moveName:p.name,feedbackType:'enemy-skill'});
  }
  const trialBoss=this.supportTrial&&u.kind==='boss'&&p.damage>0;if(trialBoss)blocked=hits>0&&allShielded;
  // Once per cast, including misses. Use the same complete-block test as the counter window.
  if(p.heat!==undefined)u.heat=blocked?0:Math.min(3,p.heat+1);
  if(blocked&&this.phase==='battle'&&this.relics.includes('counterflow')){this.relicRefund('counterflow',2);this.battleLedger.relicTriggers++;}
  if(blocked){this.stats.fullBlocks=(this.stats.fullBlocks||0)+1;this.effects.push({kind:'text',text:'完整格挡 · 反击4秒',x:u.x,y:u.y,life:1.2,max:1.2});}
  if(p.kind==='charge'||p.kind==='ambush'){u.x=p.x;u.y=p.y;u.lane=u.y<250?0:1;}
  u.recovery=blocked?4:2;if(trialBoss&&(hits===0||allShielded))this.openCounterWindow(u);u.attack=u.kind==='boss'?ENEMY_CADENCE.bossBasic:ENEMY_CADENCE.basic;
  this.effects.push({kind:'enemy-impact',x:p.x,y:p.y,r:p.r,text:p.name,life:.45,max:.45});return true;
 }
 retaliationTarget(u){return this.active(u.retaliation)?this.units.find(t=>t.id===u.retaliation.targetId&&!t.side&&t.hp>0)||null:null;}
 target(u,track=true){
  const enemies=this.units.filter(t=>t.hp>0&&t.side!==u.side&&t.kind!=='seal');
  if(u.side){
   const lure=enemies.find(t=>t.kind==='lure'&&distance(u,t)<175);
   if(lure){if(track&&!u.lured){this.stats.lured++;u.lured=true;}return lure;}
   const attacker=this.retaliationTarget(u);if(attacker)return attacker;
  }
  const candidates=enemies.filter(t=>this.arena==='clearing'||t.lane===u.lane||distance(u,t)<170).sort((a,b)=>distance(u,a)-distance(u,b));
  const sight=this.arena==='clearing'&&!this.supportTrial&&u.side&&(u.kind==='boss'||u.kind==='archer'||u.trait==='crystal')?350:235;
  if(candidates[0]&&distance(u,candidates[0])<(u.side?sight:310))return candidates[0];
  if(u.side){
   if(this.wave===1)return {...this.mission,objective:true};
   if(this.defenseTrial&&distance(u,this.core)<=u.range+12)return this.core;
   if(this.arena==='clearing')return candidates[0]||null;
   return this.core;
  }
  if(this.finale)return candidates[0]||null;
  if(this.defenseTrial&&this.units.some(e=>e.side&&e.kind==='boss'&&e.hp>0&&(e.siegeNext||e.special?.kind==='siege')))return candidates[0]||null;
  if(this.wave===1)return {...this.mission,objective:true};
  if(this.wave===2)return this.seal;
  return null;
 }
 incoming(u,padding=0){
  if(!u||u.hp<=0)return null;
  const p=this.units.find(e=>e.hp>0&&e.side&&e.special?.damage>0&&this.specialContains({...e.special,r:e.special.r+padding},u))?.special;
  if(!p)return null;const damage=this.bracedDamage(u,this.specialDamage(p),p.wait),shield=u.shield*Math.pow(.9,Math.max(0,p.wait-u.shieldTime));
  return {id:p.id,wait:p.wait,damage,shield:Math.min(shield,damage),loss:Math.max(0,damage-shield)};
 }
 enemyMove(u,t,dt){
  if(!t)return;const m=this.arena==='clearing'&&!this.supportTrial&&u.kind==='boss'?ENEMY_MOVEMENT.ranged:enemyMovement(u);u.anchor??=m.leash&&this.wave===1?{x:this.mission.x+35,y:this.mission.y}:{x:u.x,y:u.y};
  if(u.special||u.stun>0||u.recovery>0||u.hold||u.busy)return;
  if(u.kind==='boss'&&this.arena!=='clearing'&&(u.specialCooldown||0)>0)return;
  if(this.supportTrial&&u.kind==='boss'&&(t.objective||distance(t,this.mission)>165||distance(u,this.mission)>196)){
   if(distance(u,this.mission)>35)this.move(u,this.mission,dt);u.aiState='回防';return;
  }
  const provoked=this.retaliationTarget(u)?.id===t.id;
  let destination=t,stop=m.stop,patrol=false;
  u.aiState=provoked&&distance(u,t)>(this.enemySpec(u)?.range||0)?'追击':m.name;
  if(m.leash&&!provoked&&(t.objective||distance(t,u.anchor)>m.leash)){
   const points=[[-26,-16],[26,-16],[26,16],[-26,16]];u.patrolIndex??=0;const offset=points[u.patrolIndex%points.length];
   destination={x:u.anchor.x+offset[0],y:u.anchor.y+offset[1]};stop=2;u.advancing=true;patrol=true;u.repositioning=false;u.aiState='回防';
   if(!this.valid(destination.x,destination.y))destination=u.anchor;
   if(distance(u,destination)<=stop+1){u.patrolIndex++;return;}
  }
  const d=distance(u,destination);let point=null;
  if(!patrol&&!t.objective&&m.retreat&&(d<m.retreat||u.repositioning)){
   u.repositioning=d<stop-3;
   if(u.repositioning){const dx=d>.01?(u.x-t.x)/d:1,dy=d>.01?(u.y-t.y)/d:0;point={x:t.x+dx*stop,y:t.y+dy*stop};u.aiState='拉开';}
  }
  if(!point){
   if(d<=stop)u.advancing=false;
   if(d>m.resume||u.advancing===undefined)u.advancing=true;
   if(u.advancing&&d>stop){const scale=(d-stop)/d;point={x:u.x+(destination.x-u.x)*scale,y:u.y+(destination.y-u.y)*scale};}
  }
  // Walking actors steer apart; never push a casting/recovering actor or a player unit.
  if(this.arena==='clearing'&&!patrol){
   let sx=0,sy=0;for(const ally of this.units){if(ally===u||!ally.side||ally.hp<=0||ally.kind==='seal')continue;const spacing=this.wave===2?182:95;
    const gap=this.wave===2?Math.hypot(u.x-ally.x,(u.y-ally.y)*.61):distance(u,ally);
    if(gap>=spacing)continue;
    const sign=Number(u.id.slice(1))<Number(ally.id.slice(1))?-1:1,weight=(spacing-gap)/spacing;
    if(this.wave===2){
     // Give the two ranged enemies opposite flanks, including during retreats.
     sx+=(u.kind==='boss'?-1:1)*weight*2.4;
     sy+=(u.kind==='boss'?1:-1)*weight*.65;
    }
    sx+=(gap>.01?(u.x-ally.x)/gap:0)*weight;sy+=(gap>.01?(u.y-ally.y)/gap:sign)*weight;}
   if(Math.hypot(sx,sy)>.06){const dx=point?point.x-u.x:0,dy=point?point.y-u.y:0,len=Math.hypot(dx,dy),stride=Math.min(35,len);point={x:u.x+(len?dx/len*stride:0)+sx*45,y:u.y+(len?dy/len*stride:0)+sy*45};}
  }
  if(point){if(this.arena==='clearing'){point.x=Math.max(110,Math.min(900,point.x));point.y=Math.max(60,Math.min(440,point.y));}if(this.valid(point.x,point.y))this.move(u,point,dt);}
 }

 // Automatic approach reserves distinct stopping points. Explicit orders use move directly.
 playerMove(u,t,dt,safe=false){
  if((u.hold&&!safe)||u.busy||u.stun>0||!u.speed)return;
  if(this.arena!=='clearing'||u.hero===undefined){if(distance(u,t)>(t.objective?35:u.range+12))this.move(u,t,dt);return;}
  // Stop autonomous walking during a tell; never move someone out of a locked hit for free.
  if(this.units.some(e=>e.hp>0&&e.side&&e.special?.damage>0&&(e.special.kind!=='siege'||this.specialContains(e.special,u))))return;
  const peers=this.mains.filter(h=>h!==u&&h.hp>0),radius=t.objective?Math.min(42,(t.r||88)-10):u.range+4;
  const inRange=distance(u,t)<=(t.objective?radius+4:u.range+12);
  if(u.manualPosition&&inRange)return;if(!inRange)u.manualPosition=false;
  // In the angled clearing camera, depth is compressed; reserve space in projection too.
  const ranged=u.range>=150,gap=t.objective?72:ranged?110:82;
  const separationDistance=(a,b)=>t.objective?distance(a,b):Math.hypot(a.x-b.x,(a.y-b.y)*.6);
  // A closing melee opponent must still force a paid dodge/control decision, not free kiting.
  if(!t.objective&&ranged&&this.units.some(e=>e.side&&e.hp>0&&e.range<=80&&distance(u,e)<140)){u.autoPoint=null;return;}
  const crowded=peers.some(h=>separationDistance(u,h)<gap);
  if(distance(u,t)<=(t.objective?radius+4:u.range+12)&&!crowded){u.autoPoint=null;return;}
  const cached=u.autoPoint;
  if(!cached||cached.targetId!==t.id||distance(cached.target,t)>18||distance(cached,t)>(t.objective?radius+4:u.range+8)||peers.some(h=>separationDistance(cached,h)<gap-12)){
   let best=null;const angle=Math.atan2(u.y-t.y,u.x-t.x),slot=this.mains.indexOf(u);
   for(let i=0;i<32;i++){
    const turn=i===0?0:Math.ceil(i/2)*(i%2?1:-1)*Math.PI/16,theta=angle+turn,p={x:t.x+Math.cos(theta)*radius,y:t.y+Math.sin(theta)*radius};
    if(!this.valid(p.x,p.y)||p.x<110||p.x>900||p.y<60||p.y>440)continue;
    const separation=peers.reduce((n,h)=>n+Math.max(0,gap+10-separationDistance(p,h))*7+(h.autoPoint&&h.autoPoint.targetId===t.id?Math.max(0,gap+10-separationDistance(p,h.autoPoint))*5:0),0);
    const score=distance(u,p)+separation+Math.abs(turn)*2+(slot%2?-.01:.01)*p.y;
    if(!best||score<best.score)best={...p,score};
   }
   u.autoPoint=best?{x:best.x,y:best.y,targetId:t.id,target:{x:t.x,y:t.y}}:null;
  }
  if(u.autoPoint&&distance(u,u.autoPoint)>3)this.move(u,u.autoPoint,dt);else if(!u.autoPoint&&!inRange)this.move(u,t,dt);
 }
 move(u,t,dt){
  if(!u.speed)return;let tx=t.x,ty=t.y;
  const crossing=(u.x<=430&&tx>430)||(u.x>=570&&tx<570)||(u.x>430&&u.x<570);
  if(crossing&&this.arena!=='clearing'){
   const bridge=LANES[u.lane],right=tx>u.x;
   if(u.x<=430){tx=Math.abs(u.y-bridge)>3?420:580;ty=bridge;}
   else if(u.x>=570){tx=Math.abs(u.y-bridge)>3?580:420;ty=bridge;}
   else {tx=right?580:420;ty=bridge;}
  }
  const d=Math.hypot(tx-u.x,ty-u.y);if(d<1)return;
  const step=Math.min(d,u.speed*(this.active(u.controlTag)?.65:1)*dt);u.x+=(tx-u.x)/d*step;u.y+=(ty-u.y)/d*step;
  if(u.x<=430||u.x>=570)u.lane=u.y<250?0:1;
 }
 journeyMax(i){return Math.round((HEROES[i].hp+(this.relics.includes('vital')?35:0))*(this.wounds[i]?.8:1));}
 journeyHP(i){return Math.max(1,this.journeyMax(i)-(this.damageCarry[i]||0));}
 finish(success,reason){
  if(this.phase!=='battle')return;
  if(this.arena==='clearing')for(const h of this.mains){h.braceUntil=0;this.restCaster(h.id);}
  if(this.battleLedger?.actions){
   for(const o of this.orders)this.recordAction('取消',o,'战斗结束 · 未扣费');
   for(const p of this.pending)if(!p.done)this.recordAction('结束',p,'战斗结束 · 已扣费');
  }
  if(this.battleLedger){this.battleLedger.time=this.waveTime;for(const row of this.battleLedger.heroes)row.exit=this.mains.find(u=>u.hero===row.hero)?.hp||0;}
  this.phase=success?(this.wave===this.missionCount-1?'victory':'reward'):'defeat';this.paused=false;this.message=reason;
  if(success){for(const u of this.mains){const i=u.hero;if(u.hp<=0){this.wounds[i]=true;this.damageCarry[i]=Math.round(this.journeyMax(i)*.7);}else this.damageCarry[i]=Math.max(0,u.max-u.hp);}this.campHealUsed=false;}
  if(this.phase==='reward'&&this.growth){
   this.lootSource=this.wave===0?'溪口宝箱':this.wave===2&&this.eliteDefeated?'精英战利品':'';
   this.skillOffers=this.draftSkills();
  }else if(this.phase==='reward'&&this.arena==='clearing')this.relicOffers=draftRelics(this);
 }
 campPreview(i){
  const max=HEROES[i].hp+(this.relics.includes('vital')?35:0);
  const before=this.journeyHP(i);
  const after=Math.min(max,(this.arena==='clearing'?before:max-this.damageCarry[i])+Math.ceil(max*(this.arena==='clearing'?.25:.4)));
  return {max,before,after};
 }
 healWound(i){
  if(this.phase!=='reward'||this.skillReward||!HEROES[i]||this.campHealUsed||(!this.wounds[i]&&!this.damageCarry[i]))return false;
  const {max,after}=this.campPreview(i);
  this.wounds[i]=false;this.damageCarry[i]=max-after;this.campHealUsed=true;return this.leaveCamp();
 }
 choose(id){
  if(this.phase!=='reward'||this.campHealUsed||this.relics.includes(id)||!this.rewardRelics.some(r=>r.id===id))return false;
  this.applyRelic(id);return this.leaveCamp();
 }
 applyRelic(id){
  // Vitality expands capacity. Carry existing wounds through the new maximum.
  const before=id==='vital'&&this.arena==='clearing'?HEROES.map((_,i)=>this.journeyHP(i)):null;
  this.relics.push(id);
  if(before)before.forEach((hp,i)=>{this.damageCarry[i]=Math.max(0,this.journeyMax(i)-hp-10);});
  if(id==='power')this.power=1.2;
  this.refreshRegen();
 }
 refreshRegen(){
  if(this.escalatingBoss)this.baseRegen=1/2.9;
  this.regen=this.baseRegen*(this.relics.includes('flow')?1.25:1)*(this.arena!=='clearing'&&this.relics.includes('counterflow')?.8:1);
 }
 leaveCamp(){
  if(this.phase!=='reward'||this.skillReward||this.wave>=this.missionCount-1)return false;
  if(this.relicOffers.length)this.previousOffers=this.relicOffers;
  this.relicOffers=[];this.lastRelic=null;this.lootSource='';
  this.wave++;if(this.growth)this.refreshRegen();this.phase='setup';this.units=[];this.mains=[];this.fields=[];this.pending=[];this.orders=[];this.effects=[];
  this.hand=[];this.refilling=[];this.deck=[];this.discard=[];this.waveTime=0;this.control=0;this.seal=null;
  this.message='下一关 · '+this.mission.goal+(this.growth?'。损血保留，可调整阵型。':'。损血保留，可调整阵型与配招。');return true;
 }
 // The portrait quotes the next escape, ordinary positioning outside a tell costs one.
 dodgeCost(u){return 1+(this.arena==='clearing'&&u?u.fatigue||0:0);}
 moveCost(u){return this.incoming(u)?this.dodgeCost(u):1;}
 restCaster(id){
  if(this.arena!=='clearing')return;
  const h=this.mains.find(u=>u.id===id);
  if(h){h.fatigue=0;h.restAt=0;}
 }
 easeFatigue(h){
  if(!h.fatigue)return;
  h.fatigue--;
  if(!h.fatigue)h.restAt=0;
 }
 isBraced(u,delay=0){
  return this.arena==='clearing'&&u?.hp>0&&u.braceUntil>0&&u.braceUntil>=this.time+delay-1e-8;
 }
 bracedDamage(u,damage,delay=0){return this.isBraced(u,delay)?damage*.4:damage;}
 brace(id){
  const h=this.mains.find(u=>u.id===id);
  if(this.arena!=='clearing'||this.phase!=='battle'||this.paused||!h||h.hp<=0||h.stun>0)return this.fail('当前无法防御');
  if(this.isBraced(h))return this.fail('已在防御中');
  if(this.availableEnergy<1)return this.fail('防御需要 1 费');
  this.energy--;h.braceUntil=this.time+3;
  this.battleLedger.spent.defense++;
  this.recordAction('防御',{casterId:id},'',1);
  this.battleLedger.braces=(this.battleLedger.braces||0)+1;
  this.message=h.name+'防御 · 下次受击减伤 60%';
  return true;
 }
 get restInterval(){return 20;}
 get dodgeRange(){return this.arena==='clearing'?115:85;}
 escapePreview(id){
  const u=this.mains.find(u=>u.id===id),hazards=this.units.filter(e=>e.hp>0&&e.side&&e.special?.damage>0).map(e=>e.special);
  if(!u||!hazards.some(p=>this.specialContains(p,u)))return {valid:false,reason:'当前没有需要避开的预警。'};
  let failure=null;
  for(const radius of [this.dodgeRange,85,60,40,20])for(let i=0;i<32;i++){
   const a=Math.PI+i*Math.PI/16,p=this.dodgePreview(id,u.x+Math.cos(a)*radius,u.y+Math.sin(a)*radius,undefined,false);
   if(!p.valid){failure=p;continue;}
   if(hazards.every(h=>!this.specialContains({...h,r:h.r+18},p)))return p;
  }
  return {valid:false,reason:failure?.reason||'闪避范围内没有安全落点，请手动调整或防御。'};
 }
 escape(id){const p=this.escapePreview(id);return p.valid?this.dodge(id,p.x,p.y,p.slot):this.fail(p.reason);}
 // The ground under a short drag can still be inside a circle or charge corridor.
 // Keep the requested direction first, then search nearby angles within the same budget.
 safeDodgePoint(u,point,range){
  const hazards=this.units.filter(e=>e.hp>0&&e.side&&e.special?.damage>0).map(e=>e.special);
  const safe=p=>hazards.every(h=>!this.specialContains(h,p));
  if(safe(u)||this.valid(point.x,point.y)&&safe(point))return point;
  const angle=Math.atan2(point.y-u.y,point.x-u.x),wanted=distance(u,point);
  for(let i=0;i<64;i++){
   const a=angle+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/32,dx=Math.cos(a),dy=Math.sin(a);
   // Clip against the board before checking safety. A ray can leave a convex tell only once.
   const limit=Math.min(range,dx>0?(905-u.x)/dx:dx<0?(105-u.x)/dx:Infinity,
    dy>0?(445-u.y)/dy:dy<0?(55-u.y)/dy:Infinity);
   if(limit<12)continue;
   const at=r=>({x:u.x+r*dx,y:u.y+r*dy});
   if(!safe(at(limit)))continue;
   let lo=0,hi=limit;
   for(let j=0;j<10;j++){
    const mid=(lo+hi)/2;
    if(safe(at(mid)))hi=mid;else lo=mid;
   }
   const end=at(Math.min(limit,Math.max(wanted,hi+8)));
   if(this.valid(end.x,end.y)&&safe(end))return end;
  }
  return null;
 }
 dodgePreview(id,x,y,preferredSlot,assist=true){
  const u=this.mains.find(u=>u.id===id);if(!u||u.hp<=0)return {valid:false,reason:'角色已离场。'};
  const slot=-1,echo=false;
  const range=this.dodgeRange*(echo?.7:1);if(!Number.isFinite(x)||!Number.isFinite(y))return {valid:false,reason:'无效落点。',caster:u,x:u.x,y:u.y};
  const d=distance(u,{x,y}),scale=d>range?range/d:1;
  let point={x:u.x+(x-u.x)*scale,y:u.y+(y-u.y)*scale},reason='',assisted=false;
  const cost=this.moveCost(u),ownReserve=this.orders.filter(o=>o.casterId===id).reduce((n,o)=>n+this.cards[o.card].cost,0);
  if(this.phase!=='battle')reason='战斗中才能闪避。';else if(this.paused)reason='已暂停，继续后再拖动。';else if(u.stun>0)reason='被控制时不能闪避。';else if(this.availableEnergy+ownReserve<cost)reason='闪避需要'+cost+'点灵能。';else if(d<12)reason='拖出方向再松手闪避。';
  if(!reason&&assist&&this.arena==='clearing'){
   const end=this.safeDodgePoint(u,point,range);
   if(!end)reason='没有安全落点，未扣费';
   else{assisted=end!==point;point=end;}
  }
  if(!reason&&!this.valid(point.x,point.y))reason=this.arena==='clearing'?'落点需要在草地战区内。':'落点必须是陆地或桥面。';
  return {...point,assisted,caster:u,casterId:u.id,cost,valid:!reason,reason,range,slot,card:'sidestep',echo,coop:{text:'消耗'+cost+'灵能；取消前摇不退费，无无敌或护盾',targets:[],links:[]}};
 }
 dodge(id,x,y,slot){
  const p=this.dodgePreview(id,x,y,slot);if(!p.valid)return this.fail(p.reason);const u=p.caster;
  const moving=this.orders.filter(o=>o.casterId===id);
  for(const o of moving)this.cancelOrder(o.slot,'闪避');
  const cancelled=this.pending.filter(a=>a.casterId===id&&a.stage==='windup');for(const a of cancelled){this.discard.push(a.card);this.recordAction('取消',a,'前摇中闪避 · 已扣费');}this.pending=this.pending.filter(a=>!cancelled.includes(a));u.busy=null;
  if(this.arena==='clearing')for(const e of this.units){
   const hit=e.special;
   if(e.hp>0&&hit?.damage>0&&this.specialContains(hit,u)&&!this.specialContains(hit,p)){
    (hit.evadedBy??={})[id]=this.time;
   }
  }
  this.energy-=p.cost;if(this.battleLedger)this.battleLedger.spent.dodge+=p.cost;this.stats.dodges=(this.stats.dodges||0)+1;
  this.displace(u,p.x,p.y);
  this.recordAction('闪避',{casterId:id,x:p.x,y:p.y},'',p.cost);
  if(cancelled.length||moving.length)this.actionCue(u,cancelled.length?'取消施法 · 已扣费':'取消靠近 · 未扣牌费');
  this.message=u.name+'闪避 · 消耗'+p.cost+'灵能'+(cancelled.length?' · 取消施法，原费用不退':'');this.effects.push({kind:'dodge',x:u.x,y:u.y,r:24,life:.3,max:.3});return true;
 }
 requestPause(){
  if(this.phase!=='battle')return false;
  if(this.pauseRemaining<=0)return this.fail('本战思考时间已用完。');
  this.paused=true;this.pauseSource='tactical';return true;
 }
 pause(){if(this.phase!=='battle')return false;if(this.paused){this.paused=false;this.pauseSource=null;return true;}return this.requestPause();}
 suspend(){if(this.phase==='battle'){this.paused=true;this.pauseSource='safety';}}
 tickPause(dt){
  if(this.phase!=='battle'||!this.paused||this.pauseSource!=='tactical'||!Number.isFinite(dt)||dt<=0)return false;
  this.pauseRemaining=Math.max(0,this.pauseRemaining-dt);
  if(this.pauseRemaining>0)return false;
  this.paused=false;this.pauseSource=null;this.message='思考时间用完，战斗继续。';return true;
 }
 step(dt){
  if(this.phase!=='battle'||this.paused||!Number.isFinite(dt)||dt<=0)return;
  if(this.arena==='clearing')this.advanceWarnings(dt);
  this.time+=dt;this.waveTime+=dt;
  if(this.arena==='clearing')for(const h of this.mains){
   while(h.fatigue&&h.restAt>0&&this.time+1e-8>=h.restAt){
    this.easeFatigue(h);
    if(h.fatigue)h.restAt+=this.restInterval;
   }
  }
  this.energy=Math.min(this.maxEnergy,this.energy+this.naturalRegen*dt);
  this.captureCooldown=Math.max(0,this.captureCooldown-dt);
  this.effects.forEach(f=>f.life-=dt);this.effects=this.effects.filter(f=>f.life>0);
  while(this.schedule.length&&this.schedule[0].t<=this.waveTime){const s=this.schedule.shift();const enemy=this.spawn(s.k,s.l);if(Number.isFinite(s.x)&&Number.isFinite(s.y)){enemy.x=s.x;enemy.y=s.y;enemy.lane=s.l;}if(enemyMovement(enemy).leash)enemy.anchor=this.wave===1?{x:this.mission.x+35,y:this.mission.y}:{x:enemy.x,y:enemy.y};}
  this.tickOrders(dt);
  for(const p of [...this.pending]){
   if(this.phase!=='battle')break;
   const caster=this.mains.find(u=>u.id===p.casterId);
   if(!this.followTarget(p)){
    if(caster?.busy===p.id)caster.busy=null;
    p.done=true;this.actionCue(p,'未命中 · 目标离场');this.recordAction('未命中',p,'目标离场 · 已扣费');
   }else if(p.stage==='windup'&&(!caster||caster.hp<=0||caster.stun>0)){
    if(caster)caster.busy=null;p.done=true;this.message=this.cards[p.card].name+'被打断，消耗不返还。';
    this.actionCue(caster,'施法被打断 · 已扣费');this.recordAction('打断',p,caster?.hp>0?'被控制 · 已扣费':'倒下 · 已扣费');
   }else{
    p.wait-=dt;
    if(p.wait<=0){
     if(p.stage==='windup'){
      caster.busy=null;p.from={x:caster.x,y:caster.y};this.recordAction('出手',p);
      if(this.cards[p.card].type==='dash'){p.done=true;this.resolve(p);}
      else {p.stage='flight';p.wait=Math.max(.12,distance(caster,p)/700);p.total=p.wait;}
     }else{p.done=true;this.resolve(p);}
    }
   }
   if(p.done)this.discard.push(p.card);
  }
  this.pending=this.pending.filter(p=>!p.done);this.refill();
  for(const f of this.fields){
   if(this.phase!=='battle')break;
   const elapsed=Math.min(dt,f.life);f.life-=dt;
   for(const u of this.units.filter(u=>u.hp>0&&distance(u,f)<=f.r)){
    if(f.kind==='healfield'&&!u.side)this.heal(u,f.amount*elapsed);
    if(f.kind==='firefield'&&u.side){
     const held=this.active(u.controlTag)&&u.controlTag.sourceId!==f.sourceId;
     const base=f.amount*elapsed,extra=held?base*.35:0;
     if(held){
      this.stats.coopDamage+=Math.max(0,Math.min(u.hp,base+extra)-Math.min(u.hp,base));
      this.cooperate('聚敌焚场',u,[u.controlTag.sourceId,f.sourceId],f.id+':field:'+u.id+':'+u.controlTag.token);
     }
     this.hit(u,base+extra,{...f,side:0});
     if(f.burn)this.applyBurn(u,{sourceId:f.sourceId,token:f.id,dps:f.burn});
    }
   }
  }
  this.fields=this.fields.filter(f=>f.life>0);
  for(const u of this.units){
   if(this.phase!=='battle')break;
   if(u.hp<=0)continue;
   if(this.active(u.burn)){
    this.hit(u,u.burn.dps*Math.min(dt,u.burn.until-this.time),{x:u.x,y:u.y,side:0,feedbackType:'burn'});
    if(u.hp<=0||this.phase!=='battle')continue;
   }
   this.tickPoison(u);if(u.hp<=0||this.phase!=='battle')continue;
   u.flash=Math.max(0,u.flash-dt);const decay=Math.max(0,dt-Math.max(0,u.shieldTime));u.shieldTime=Math.max(0,u.shieldTime-dt);if(decay&&u.shield>0){const factor=Math.pow(.9,decay);u.shield*=factor;if(u.ward)u.ward.amount*=factor;if(u.shield<.1){u.shield=0;if(u.ward)u.ward.amount=0;}}

   u.hold=Math.max(0,u.hold-dt);u.dodgeCooldown=Math.max(0,(u.dodgeCooldown||0)-dt);
   if(u.life!==undefined){u.life-=dt;if(u.life<=0){u.hp=0;continue;}}
   if(u.side){this.tickTrait(u,dt);u.specialCooldown=Math.max(0,(u.specialCooldown??2)-dt);if(this.tickSpecial(u,dt))continue;if(u.recovery>0){u.recovery=Math.max(0,u.recovery-dt);u.stun=Math.max(0,u.stun-dt);continue;}}
   if(u.stun>0){u.stun=Math.max(0,u.stun-dt);continue;}
   if(u.busy||!u.atk)continue;
   u.attack-=dt;const t=this.target(u);if(!t)continue;
   const cleanup=!u.side&&u.hero!==undefined&&this.wave>0&&!this.schedule.length&&!this.units.some(e=>e.side&&e.hp>0&&e.kind!=='seal');
   if(cleanup){this.playerMove(u,t,dt*2,true);if(t.objective||distance(u,t)>u.range+12)continue;}
   if(u.side&&u.specialCooldown<=0&&this.canLock(u)&&this.enemySpecial(u,t,true))continue;
   if(t.objective){if(u.side)this.enemyMove(u,t,dt);else this.playerMove(u,t,dt);continue;}
   if(u.side){this.enemyMove(u,t,dt);}else if(!cleanup)this.playerMove(u,t,dt);
   if(distance(u,t)>u.range+12)continue;
   else if(u.attack<=0){if(u.side){if(!(u.basicCredits>0)||this.units.some(e=>e.hp>0&&e.side&&e.special))continue;u.basicCredits--;this.stats.enemyBasics=(this.stats.enemyBasics||0)+1;if(this.battleLedger?.enemy)this.battleLedger.enemy.basic.count++;}u.attack=u.side?(u.kind==='boss'?ENEMY_CADENCE.bossBasic:ENEMY_CADENCE.basic):(u.hero!==undefined?PLAYER_BASIC_INTERVAL:1.25);this.hit(t,u.atk*(this.shellClosed(t)?.15:1),{...u,direct:true,hitToken:'a'+(++this.serial)});}
  }
  this.units=this.units.filter(u=>u.hp>0);
  if(this.phase!=='battle')return;
  if(this.mains.every(u=>u.hp<=0)){this.finish(false,'上场主力全部倒下。');return;}
  if(this.wave===1){
   const inside=u=>u.hp>0&&distance(u,this.mission)<=this.mission.r;
   if(this.mains.some(inside)&&!this.units.some(u=>u.side&&inside(u))){
    const secured=this.arena==='clearing'&&!this.schedule.length&&!this.units.some(u=>u.side);
    this.control+=dt*(secured?6:1);
   }
   if(this.control>=this.mission.required){this.finish(true,'风眼已夺取。');return;}
  }
  if(this.arena==='clearing'&&this.wave===2&&this.seal?.hp>0&&!this.schedule.length&&!this.units.some(u=>u.side&&u.kind!=='seal')){
   this.seal.collapsing=true;
   this.seal.hp=Math.max(0,this.seal.hp-this.seal.max*dt/5);
   if(this.seal.hp<=0){this.finish(true,'守军全灭，裂隙封印崩解。');return;}
  }
  if(this.waveTime>=this.mission.limit)this.finish(false,'任务超时。');
  else if(this.wave===0&&!this.schedule.length&&!this.units.some(u=>u.side))this.finish(true,'溪口守住了。');
 }
}
const api={skillBranches,PLAYER_BASIC_INTERVAL,enemyMovement,MECHANICS,validBuild,canLearn,Game,CARDS,HEROES,TACTICS,RELICS,RELIC_BY_ID,fitsRelic,MISSIONS,LANES,distance};
if(typeof module!=='undefined')module.exports=api;else window.DeployGame=api;
})();
