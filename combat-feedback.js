// Forecast current-state resolution on an isolated snapshot, never the live engine.
(function(){
function forecast(game,slot,x,y,casterId,lockId){
 const p=game.preview(slot,x,y,casterId,lockId,game.orderForSlot(slot)),card=game.cards[p.card];
 if(!p.valid||!card)return {valid:false,targets:[]};
 if(!['blast','heal','shield','cycle'].includes(card.type))return {valid:true,deferred:true,targets:[],message:'持续／移动效果 · 命中后结算'};
 const copy=Object.assign(Object.create(Object.getPrototypeOf(game)),structuredClone(game));
 // A heavy projectile must actually arrive before recovery ends.
 if(game.arena==='clearing'&&card.cost>=3&&(card.damage||card.poisonBurst)){
  const boss=copy.supportBoss();
  if(boss?.recovery>0){
   const delay=game.impactDelay(card,p)+1/60;
   boss.recovery=Math.max(0,boss.recovery-delay);
   if(boss.counterUntil<=copy.time+delay)boss.counterUntil=0;
  }
 }
 copy.resolve({id:'forecast',card:p.card,casterId:p.casterId,potency:p.echo?.45:1,x:p.x,y:p.y,lockId:p.lockId,r:card.r,from:{x:p.caster.x,y:p.caster.y}});
 const targets=game.units.map(u=>{const after=copy.units.find(a=>a.id===u.id);if(!after)return null;return {id:u.id,damage:Math.max(0,u.hp-after.hp),shieldLoss:Math.max(0,(u.shield||0)-(after.shield||0)),shieldGain:Math.max(0,(after.shield||0)-(u.shield||0)),heal:Math.max(0,after.hp-u.hp),poisonBefore:u.poison?.stacks||0,poisonAfter:after.poison?.stacks||0,kill:u.hp>0&&after.hp<=0};}).filter(t=>t&&(t.damage||t.shieldLoss||t.shieldGain||t.heal||t.poisonBefore!==t.poisonAfter));
 return {valid:true,targets};
}
window.DeployGame.forecast=forecast;
})();
