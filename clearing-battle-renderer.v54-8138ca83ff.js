import * as THREE from 'three';
import {woodland,referenceBounds} from './woodland.v54-8138ca83ff.js';
import { GLTFLoader } from './vendor/three-r180/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from './vendor/three-r180/addons/loaders/DRACOLoader.js';
import { clone as cloneSkeleton } from './vendor/three-r180/addons/utils/SkeletonUtils.js';

const WORLD=76;
const world=(x,y,h=0)=>new THREE.Vector3((x-500)/WORLD,h,(y-250)/WORLD);
const clamp=THREE.MathUtils.clamp;

window.createBattleRenderer=function(canvas,advance,readView,onSuspend){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.97;
 const scene=new THREE.Scene(),forest=woodland(scene,renderer,true);
 const camera=new THREE.OrthographicCamera(-6,6,2,-2,.1,90);
 camera.position.set(0,11,15);camera.lookAt(0,0,0);
 const geometries=new Set(),materials=new Set(),textures=new Set(),templates=new Map(),actors=new Map(),effects=new Map(),labels=new Map();
 const labelsRoot=document.createElement('div');labelsRoot.className='world-labels';canvas.parentElement.append(labelsRoot);
 // Only one hostile wind-up may be active. Project its footprint onto the same
 // ground plane used for hit testing, above model silhouettes and below HP labels.
 const zone=document.createElement('div');zone.className='locked-zone';zone.hidden=true;labelsRoot.append(zone);
 const exits=[];
 function showDanger(game,p,aiming){
  if(p.kind==='charge')return; // The corridor below already draws its two caps.
  const center=project(p.x,p.y),right=project(p.x+p.r,p.y),bottom=project(p.x,p.y+p.r);
  zone.hidden=false;
  zone.style.width=2*Math.abs(right.x-center.x)+'px';zone.style.height=2*Math.abs(bottom.y-center.y)+'px';
  zone.style.transform='translate('+center.x+'px,'+center.y+'px) translate(-50%,-50%)';
  zone.classList.toggle('imminent',p.wait<=.7);
  if(aiming||game.paused)return;
  game.mains.forEach((u,i)=>{
   if(!(game.incoming(u)?.loss>0)||game.isBraced(u,p.wait))return;
   const dest=game.escapePreview(u.id);
   if(!dest.valid)return;
   if(!exits[i]){
    const el=document.createElement('div');el.className='exit-marker';
    el.innerHTML='<svg viewBox="0 0 32 32"><path d="m8 9 7 7-7 7m9-14 7 7-7 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    labelsRoot.append(el);exits[i]=el;
   }
   const el=exits[i],a=project(u.x,u.y),b=project(dest.x,dest.y);
   el.hidden=false;el.style.transform='translate('+b.x+'px,'+b.y+'px) translate(-50%,-50%) rotate('+Math.atan2(b.y-a.y,b.x-a.x)+'rad)';
  });
 }
 const loading=document.createElement('div');loading.className='world-loading';loading.setAttribute('role','status');loading.innerHTML='<b>准备高清 3D 战场</b><span>载入角色模型 · 0 / 10</span>';canvas.parentElement.append(loading);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let disposed=false,ready=false,last=0,model=null,frames=0,viewW=1,viewH=1;
 const geo=g=>{geometries.add(g);return g;};
 const mat=(c,rough=.8,metal=0)=>{const m=new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:metal});materials.add(m);return m;};
 const basic=(c,a=1)=>{const m=new THREE.MeshBasicMaterial({color:c,transparent:a<1,opacity:a,depthWrite:false,side:THREE.DoubleSide});materials.add(m);return m;};
 const box=geo(new THREE.BoxGeometry(1,1,1)),sphere=geo(new THREE.SphereGeometry(1,24,16)),cone=geo(new THREE.ConeGeometry(1,1,24)),cylinder=geo(new THREE.CylinderGeometry(1,1,1,20));
 const mesh=(parent,g,m,x,y,z,sx=1,sy=sx,sz=sx)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
 const footCanvas=document.createElement('canvas');footCanvas.width=footCanvas.height=64;const fc=footCanvas.getContext('2d'),fg=fc.createRadialGradient(32,32,1,32,32,30);fg.addColorStop(0,'#111c11aa');fg.addColorStop(.35,'#15201566');fg.addColorStop(1,'#15201500');fc.fillStyle=fg;fc.fillRect(0,0,64,64);const footTexture=new THREE.CanvasTexture(footCanvas);textures.add(footTexture);const footMaterial=new THREE.MeshBasicMaterial({map:footTexture,transparent:true,depthWrite:false});materials.add(footMaterial);const footGeo=geo(new THREE.PlaneGeometry(.65,.48));
 const environmentLoads=forest.tasks;
 // Creature models are exclusively Pokemon. Legacy kind IDs preserve saved builds.
 const extraModels={bird:'zapdos',badger:'golem',raider:'zoroark',brute:'arcanine'};
 const animationModels={fox:'eevee',turtle:'squirtle',boss:'charizard',pikachu:'pikachu',gengar:'gengar',...extraModels},strides=new Map();
 // Species heights in metres. Keep the same neutral pose scale as the atelier.
 const heights={fox:.3,turtle:.5,sprout:.7,boss:1.7,pikachu:.4,gengar:1.5,bird:1.6,badger:1.4,raider:1.6,brute:1.9,wolf:1.9,archer:1.5,lure:1.5};
 const draco=new DRACOLoader().setDecoderPath(new URL('./vendor/three-r180/draco/',import.meta.url).href);
 const loader=new GLTFLoader().setDRACOLoader(draco),clips=new Map(),rigged=new Set();let loaded=0;
 const modelLoad=Promise.all(['fox','turtle','sprout','boss','pikachu','gengar',...Object.keys(extraModels)].map(async kind=>{
  const url=kind==='sprout'?new URL('./assets/pokemon-v6/bulbasaur.glb',import.meta.url):new URL('./assets/'+(['fox','brute'].includes(kind)?'pokemon-v7':'pokemon-v6')+'/'+animationModels[kind]+'.glb',import.meta.url);
  const gltf=await loader.loadAsync(url.href);if(disposed)return;
  const source=gltf.scene,bounds=referenceBounds(source,{id:animationModels[kind]}),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const normalized=new THREE.Group(),offset=new THREE.Group();offset.position.set(-center.x,-bounds.min.y,-center.z);offset.add(source);normalized.add(offset);normalized.scale.setScalar(heights[kind]/size.y);
  // Downloaded Pokemon assets face +Z; the scene wrapper owns navigation rotation.
  normalized.rotation.y=0;
  // V6 supplies battle clips on each original Pokemon skeleton.
  if(gltf.animations.length)clips.set(kind,gltf.animations);
  strides.set(kind,(gltf.parser.json.asset.extras?.walkCycleDistanceNormalized||.5)*heights[kind]*WORLD);
  source.traverse(o=>{if(o.isSkinnedMesh)rigged.add(kind);});
  source.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);if(m.map)textures.add(m.map);m.roughness=/eye/i.test(m.name)?.28:.66;if(/fire/i.test(m.name)){m.emissive?.set('#fb8527');m.emissiveIntensity=.65;}m.metalness=0;m.color.multiply(new THREE.Color('#f4f1e7'));}}});
  templates.set(kind,normalized);loading.querySelector('span').textContent='载入角色模型 · '+(++loaded)+' / 10';
 })).then(()=>{for(const [alias,source] of [['archer','gengar'],['wolf','brute'],['lure','gengar']]){templates.set(alias,templates.get(source));if(clips.has(source))clips.set(alias,clips.get(source));if(rigged.has(source))rigged.add(alias);strides.set(alias,(strides.get(source)||42)*heights[alias]/heights[source]);}}).then(()=>Promise.all(environmentLoads)).then(()=>{if(disposed)return;ready=true;canvas.dataset.ready='true';loading.remove();}).catch(error=>{loading.innerHTML='<b>3D 模型加载未完成</b><span>请刷新页面重试</span>';console.error(error);});
 const corridorGeo=geo(new THREE.PlaneGeometry(1,1));
 const warningRingGeo=geo(new THREE.RingGeometry(.92,1,80));
 const ringGeo=geo(new THREE.RingGeometry(.92,1,64)),diskGeo=geo(new THREE.CircleGeometry(1,64)),orbGeo=geo(new THREE.SphereGeometry(1,12,8));
 function effect(key,type,x,y,r,c,opacity=.9,h=.045){
  let o=effects.get(key);
  if(!o){o=new THREE.Mesh(type==='ring'?ringGeo:type==='disk'?diskGeo:type==='orb'?orbGeo:cylinder,basic(c,opacity));o.castShadow=false;o.renderOrder=6;effects.set(key,o);scene.add(o);}
  o.geometry=type==='ring'?ringGeo:type==='disk'?diskGeo:type==='orb'?orbGeo:cylinder;
  o.seen=true;o.visible=true;o.position.copy(world(x,y,h));o.scale.setScalar(Math.max(.001,r/WORLD));o.rotation.set(type==='orb'?0:-Math.PI/2,0,0);o.material.color.set(c);o.material.opacity=opacity;o.material.transparent=true;o.material.depthTest=!(key.includes('warning-edge')||key.includes('start-edge')||key.includes('edge-1')||key.includes('edge1'));return o;
 }
 function beam(key,a,b,c,opacity=.7,width=.014){const from=world(a.x,a.y,a.h??.055),to=world(b.x,b.y,b.h??.055),d=to.clone().sub(from);const o=effect(key,'beam',0,0,1,c,opacity);o.position.copy(from).add(to).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());o.scale.set(width,Math.max(.001,d.length()),width);}
 function project(x,y,h=0){const p=world(x,y,h).project(camera);return {x:(p.x+1)/2*viewW,y:(1-p.y)/2*viewH,visible:p.z>-1&&p.z<1};}
 function label(key,text,x,y,h=.7,tone='neutral',opacity=1){let el=labels.get(key);if(!el){el=document.createElement('div');el.className='world-float';labelsRoot.append(el);labels.set(key,el);}el.seen=true;el.hidden=false;el.className='world-float '+(tone==='danger'?'world-threat':tone);if(el.textContent!==text)el.textContent=text;const p=project(x,y,h);el.style.transform=`translate(${p.x}px,${clamp(p.y,44,viewH-(model?.phase==='battle'?Math.min(138,viewH*.267):8))}px) translate(-50%,-100%)`;el.style.opacity=opacity;}
 // Faceted objective markers sit on the exact gameplay anchors.
 const gemGeo=geo(new THREE.OctahedronGeometry(1)),plinthGeo=geo(new THREE.CylinderGeometry(.36,.46,.13,8));
 function objective(key,u,seal,clock){
  const color=seal?'#cb9df4':'#86ffdf';
  const base=effect(key+'-base','orb',u.x,u.y,1,'#42544d',1,.065);
  base.geometry=plinthGeo;base.scale.setScalar(1);
  const stone=effect(key+'-crystal','orb',u.x,u.y,1,color,1,.57+.045*Math.sin(clock*2));
  stone.geometry=gemGeo;stone.scale.set(.21,.34,.21);stone.rotation.set(.08,clock*.64,.04);
  if(!stone.material.isMeshStandardMaterial){
   materials.delete(stone.material);stone.material.dispose();stone.material=mat(color,.24,.15);
   stone.material.emissive.set(color);stone.material.emissiveIntensity=.23;
  }
  effect(key+'-rim','ring',u.x,u.y,26,color,.94,.145);
  effect(key+'-halo','ring',u.x,u.y,39+2*Math.sin(clock*2),color,.67,.026);
 }
 const ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),pickTargets=[];
 function prepareRay(clientX,clientY){const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((clientX-r.left)/r.width*2-1,-(clientY-r.top)/r.height*2+1),camera);}
 function picked(clientX,clientY){prepareRay(clientX,clientY);return ray.intersectObjects(pickTargets,false)[0]?.object.userData.unit;}
 // Expand input in screen space, independently of model height and camera zoom.
 // Prefer an actual hit, then the closest projected body on the requested team.
 function nearbyUnit(clientX,clientY,side,heroesOnly=false){
  const r=canvas.getBoundingClientRect(),x=clientX-r.left,y=clientY-r.top;
  let best=null,bestD=heroesOnly?30:26;
  for(const a of actors.values()){
   const u=a.unit;
   if(!a.seen||!u||u.hp<=0||u.side!==side||heroesOnly&&u.hero===undefined)continue;
   const foot=project(u.x,u.y),top=project(u.x,u.y,(heights[u.kind]||.7)*.86);
   const dx=top.x-foot.x,dy=top.y-foot.y;
   const t=clamp(((x-foot.x)*dx+(y-foot.y)*dy)/(dx*dx+dy*dy||1),0,1);
   const d=Math.hypot(x-foot.x-t*dx,y-foot.y-t*dy);
   if(d<bestD){best=u;bestD=d;}
  }
  return best;
 }
 window.battleView={
  point(clientX,clientY,snap=true,side=null){
   if(snap){
    const direct=picked(clientX,clientY);
    const u=direct?.hp>0&&(side===null||direct.side===side)?direct:side===null?null:nearbyUnit(clientX,clientY,side);
    if(u)return {x:u.x,y:u.y,lockId:side===null?undefined:u.id};
   }else prepareRay(clientX,clientY);
   const hit=ray.ray.intersectPlane(plane,new THREE.Vector3());return hit?{x:hit.x*WORLD+500,y:hit.z*WORLD+250}:{x:-1000,y:-1000};},
  hero(clientX,clientY){const u=picked(clientX,clientY);return u?.hero!==undefined&&u.hp>0?u.id:nearbyUnit(clientX,clientY,0,true)?.id||null;},
  project(x,y,h=0){const p=project(x,y,h),r=canvas.getBoundingClientRect();return {x:r.left+p.x,y:r.top+p.y};}
 };
 const pickGeo=geo(new THREE.SphereGeometry(1,12,8)),pickMat=new THREE.MeshBasicMaterial({visible:false});materials.add(pickMat);
 function facingTarget(u,game){
  if(game.phase!=='battle')return null;
  return u.special?.kind==='siege'?game.core:game.target(u,false);
 }
 // Sample existing clips against game time. The renderer never schedules damage.
 function pose(a,key,seconds){
  const aliases={ '001aidle':'Battle Idle','001walk':'Walk','001fight_b':'Attack 1','001fight_d':'Ranged Attack 1','001ko':'Down',bossSlam:'Attack 3',bossHurt:'Damage 1',hurt:'Damage 1' };
  const durations={'001aidle':1.6666666,'001walk':1.1666666,'001fight_b':1.75,'001fight_d':2.625,'001ko':2};
  const sourceClip=a.kind!=='sprout';
  const clip=sourceClip?a.clips.find(c=>c.name===aliases[key])||(['001aidle','001walk'].includes(key)?a.clips.find(c=>c.name==='Idle'):null):a.clips.find(c=>c.name===aliases[key])||a.clips.find(c=>c.name.endsWith(key));if(!clip)return;
  if(sourceClip&&durations[key])seconds=seconds/durations[key]*clip.duration;
  if(a.clip!==clip){a.transition=a.clip?{at:a.clock,poses:a.poseNodes.map(o=>({p:o.position.clone(),q:o.quaternion.clone()}))}:null;a.mixer.stopAllAction();a.action=a.mixer.clipAction(clip);a.action.reset().setLoop(THREE.LoopOnce,1);a.action.clampWhenFinished=true;a.action.play();a.clip=clip;}
  a.action.paused=true;a.action.time=clamp(seconds,0,clip.duration);a.mixer.update(0);a.state=key;
  if(key==='001ko')a.transition=null;
  if(a.transition){const t=clamp((a.clock-a.transition.at)/.09,0,1);a.poseNodes.forEach((o,i)=>{o.position.lerpVectors(a.transition.poses[i].p,o.position,t);o.quaternion.slerpQuaternions(a.transition.poses[i].q,o.quaternion,t);});if(t>=1)a.transition=null;}
 }
 function animate(a,u,game,target){
  if(!a.mixer)return;
  if(!a.poseNodes){a.poseNodes=[];a.visual.traverse(o=>{if(o.isBone||o.name==='Grounding'||o.name==='MotionRoot')a.poseNodes.push(o);});}
  const dt=game.phase==='setup'?Math.min(.06,a.renderDelta||0):Math.max(0,game.time-a.gameTime);a.gameTime=game.time;a.clock+=dt;
  const moved=Math.hypot(u.x-a.x,u.y-a.y);a.x=u.x;a.y=u.y;a.walkDistance=(a.walkDistance||0)+moved;
  if(a.lastHP!==undefined&&(u.hp<a.lastHP||u.flash>(a.lastFlash||0)))a.hurtAt=game.time;
  a.lastHP=u.hp;a.lastFlash=u.flash;
  if(a.hurtAt!==undefined&&game.time-a.hurtAt<.3&&!u.special&&!u.busy&&a.clips.some(c=>c.name==='Damage 1')){pose(a,'hurt',(game.time-a.hurtAt)/.3*.5);a.lastAttack=u.attack;return;}
  if(a.kind==='boss'){
   if(u.stun>0){a.special=null;pose(a,'bossHurt',.25);}
   else if(u.special){const ranged=u.special.kind==='bomb';a.special={ranged,release:game.time+u.special.wait};pose(a,ranged?'001fight_d':'bossSlam',(ranged?1.05:.95)*clamp(1-u.special.wait/u.special.wind,0,1));}
   else if(a.special&&u.recovery>0){pose(a,a.special.ranged?'001fight_d':'bossSlam',(a.special.ranged?1.05:.95)+clamp((game.time-a.special.release)/1.4,0,1)*1.27);}
   else a.special=null;
   if(u.special||u.recovery>0||u.stun>0){a.lastAttack=u.attack;return;}
  }
  if(a.kind!=='boss'&&u.side&&u.special){a.enemyRelease=game.time+u.special.wait;a.enemyAction=['bomb','chant'].includes(u.special.kind)?'001fight_d':'001fight_b';a.enemyFollowStart=u.special.kind==='charge'?1.1:.65;const anticipation=u.special.kind==='charge'&&u.special.wait<.28?.65+.45*clamp(1-u.special.wait/.28,0,1):.65*Math.min(1,clamp(1-u.special.wait/u.special.wind,0,1)/.45);pose(a,a.enemyAction,anticipation);a.lastAttack=u.attack;return;}
  if(a.enemyRelease!==undefined&&game.time>=a.enemyRelease&&game.time-a.enemyRelease<.4){pose(a,a.enemyAction,(a.enemyFollowStart||.65)+(1.75-(a.enemyFollowStart||.65))*(game.time-a.enemyRelease)/.4);a.lastAttack=u.attack;return;}
  const cast=game.pending.find(p=>p.casterId===u.id&&p.stage==='windup');
  if(cast){a.cast={id:cast.id,release:game.time+cast.wait,point:{x:cast.x,y:cast.y}};const c=game.cards[cast.card];pose(a,'001fight_d',1.05*clamp(1-cast.wait/c.wind,0,1));}
  else if(a.cast&&game.time-a.cast.release<.45&&(a.cast.released||game.pending.some(p=>p.id===a.cast.id&&p.stage==='flight'))){a.cast.released=true;pose(a,'001fight_d',1.05+Math.max(0,game.time-a.cast.release)/.45*(2.625-1.05));}
  else{
   a.cast=null;
   if(a.lastAttack!==undefined&&u.attack>a.lastAttack+.5)a.strike=game.time;
   const inRange=u.atk>0&&target&&!target.objective&&Math.hypot(u.x-target.x,u.y-target.y)<=u.range+12;
   if(u.stun>0)pose(a,'001aidle',0);
   else if(!u.busy&&inRange&&u.attack>0&&u.attack<=.20&&(!u.side||(u.basicCredits>0&&!game.units.some(e=>e.hp>0&&e.side&&e.special))))pose(a,'001fight_b',.75*clamp(1-u.attack/.20,0,1));
   else if(a.strike!==undefined&&game.time-a.strike<.42)pose(a,'001fight_b',.75+(game.time-a.strike)/.42);
   else if(moved>.04&&dt>0){a.movingUntil=game.time+.09;pose(a,'001walk',((a.walkDistance||0)/(strides.get(a.kind)||42)%1)*1.1666666);}
   else if(game.time<(a.movingUntil||0))pose(a,'001walk',((a.walkDistance||0)/(strides.get(a.kind)||42)%1)*1.1666666);
   else pose(a,'001aidle',a.clock%1.6666666);
  }
  a.lastAttack=u.attack;
 }
 // The strip lives under the health bar; warning icons never resize its anchor.
 const intentGlyphs={
  siege:'<path d="M12 2 21 12 12 22 3 12Z"/><path d="m12 7 4 5-4 5-4-5Z" fill="currentColor"/>',
  bomb:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  slam:'<path d="M5 4l7 6 7-6M5 11l7 6 7-6M3 21h18"/>',
  charge:'<path d="M5 19 19 5M8 5h11v11M4 11l6-6"/>',
  chant:'<path d="M12 2q0 10 10 10-10 0-10 10 0-10-10-10Q12 12 12 2Z" fill="currentColor"/>'
 };
 function showMeter(a,m){
  const bar=a.meter;
  if(!m){bar.hidden=true;return;}
  bar.hidden=false;
  if(bar.dataset.state!==m.state)bar.dataset.state=m.state;
  if(bar.dataset.kind!==m.kind){
   bar.dataset.kind=m.kind;
   bar.querySelector('svg').innerHTML=intentGlyphs[m.kind]||intentGlyphs.charge;
  }
  bar.firstElementChild.style.transform='scaleX('+m.fill+')';
  bar.setAttribute('aria-label',m.name+' · '+({waiting:'等待目标',cool:'准备中',warm:'即将就绪',soon:'即将出招',locked:'已锁定',recover:'硬直'})[m.state]);
 }
 function actor(u,game,meter){
  let a=actors.get(u.id);
  if(!a){const template=templates.get(u.kind);if(!template)return;
   const root=new THREE.Group(),visual=rigged.has(u.kind)?cloneSkeleton(template):template.clone(true),owned=new Set();root.add(visual);scene.add(root);const contact=new THREE.Mesh(footGeo,footMaterial);contact.rotation.x=-Math.PI/2;contact.position.y=.008;root.add(contact);
   visual.traverse(o=>{if(o.isMesh){o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();for(const m of Array.isArray(o.material)?o.material:[o.material]){m.userData.baseEmission=m.emissive?.clone();m.userData.baseEmissionIntensity=m.emissiveIntensity;owned.add(m);}o.castShadow=true;o.receiveShadow=true;}});
   const hit=new THREE.Mesh(pickGeo,pickMat);hit.position.y=(heights[u.kind]||.7)*.42;hit.scale.set(Math.max(.33,heights[u.kind]*.3),Math.max(.32,heights[u.kind]*.5),.34);root.add(hit);pickTargets.push(hit);
   const el=document.createElement('div');el.className='world-unit';el.innerHTML='<b class="unit-name"></b><span class="team-index"></span><i class="unit-health"><span class="hp-trail"></span><em></em><span class="hp-forecast"></span><span class="shield-segment"></span><span class="threat-meter" hidden><span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg></span></i><div class="unit-readouts"><span class="poison-badge" hidden><svg class="poison-symbol" viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1C8 5 2 10 2 15a8 8 0 0016 0C18 10 12 5 10 1Z" fill="#d4a4ff" stroke="#f4e4ff" stroke-width="1.4"/><circle cx="7" cy="14" r="1.6" fill="#44204f"/><circle cx="13" cy="14" r="1.6" fill="#44204f"/><path d="M7 18h6" stroke="#44204f" stroke-width="1.5"/></svg><strong class="poison-count"></strong><span class="poison-future"></span><span class="poison-tick"></span><i class="poison-clock"><em></em></i></span><span class="state-badge" hidden></span></div><div class="unit-shield"></div><small></small><div class="danger-copy"></div><div class="hurt-copy"></div><div class="forecast-copy"></div>';labelsRoot.append(el);
   a={root,visual,owned,hit,el,meter:el.querySelector('.threat-meter'),kind:u.kind,x:u.x,y:u.y,clock:0,gameTime:game.time};
   if(rigged.has(u.kind)){a.bones=[];a.skeletons=new Set();visual.traverse(o=>{if(o.isBone)a.bones.push(o);if(o.isSkinnedMesh){a.skeletons.add(o.skeleton);o.frustumCulled=false;}});}
   if(clips.has(u.kind)){a.clips=clips.get(u.kind);a.mixer=new THREE.AnimationMixer(visual);}
   actors.set(u.id,a);
  }
  a.seen=true;a.unit=u;a.hit.userData.unit=u;a.root.position.copy(world(u.x,u.y));
  // Never call Game.target here: it records lure statistics. Facing is read-only.
  const target=facingTarget(u,game);const dx=target?target.x-u.x:u.side?-1:1,dz=target?target.y-u.y:0;
  const cast=game.pending.find(p=>p.casterId===u.id&&p.stage==='windup'),moving=Math.hypot(u.x-a.x,u.y-a.y)>.04;
  const heading=u.special&&Math.hypot(u.special.x-u.x,u.special.y-u.y)>.1?Math.atan2(u.special.x-u.x,u.special.y-u.y):cast?Math.atan2(cast.x-u.x,cast.y-u.y):moving?Math.atan2(u.x-a.x,u.y-a.y):Math.atan2(dx,dz);const turnDt=Math.max(0,game.time-a.gameTime);if(a.headingReady){const gap=Math.atan2(Math.sin(heading-a.root.rotation.y),Math.cos(heading-a.root.rotation.y));a.root.rotation.y+=clamp(gap,-8*turnDt,8*turnDt);}else{a.root.rotation.y=heading;a.headingReady=true;}a.visual.position.y=0;
  a.renderDelta=frameDelta;animate(a,u,game,target);
  // Keep the lowest point of the walking pose on the same plane as its contact shadow.
  if(a.kind==='sprout'&&a.state==='001walk'){a.root.updateMatrixWorld(true);for(const skeleton of a.skeletons||[])skeleton.update();const bounds=new THREE.Box3().setFromObject(a.visual,true);if(Number.isFinite(bounds.min.y))a.visual.position.y-=bounds.min.y-a.root.position.y;}

  for(const m of a.owned)if(m.emissive){m.emissive.copy(m.userData.baseEmission);if(u.flash>0)m.emissive.set('#ffdea2');m.emissiveIntensity=u.flash>0?.14*clamp(u.flash/.13,0,1):m.userData.baseEmissionIntensity;}
  const h=heights[u.kind]||.7,p=project(u.x,u.y,(u.kind==='boss'?2.45:h)+.27);a.labelPoint=p;
  a.el.dataset.unit=u.id;a.el.classList.toggle('enemy',!!u.side);a.el.classList.toggle('is-setup',game.phase==='setup'||game.phase==='opening');a.el.classList.toggle('is-boss',u.kind==='boss');a.el.setAttribute('aria-label',(u.side?'敌方 ':'我方 ')+u.name);a.el.querySelector('.team-index').textContent=!u.side&&u.hero!==undefined?String(game.activeHeroes.indexOf(u.hero)+1):'';a.el.querySelector('b').textContent=(u.side?'◆ ':['① ','② ','③ '][game.mains.indexOf(u)]||'')+(u.name||'')+(u.side?' · '+window.DeployGame.enemyMovement(u).name:'');a.el.querySelector('.unit-health>em').style.width=(u.max?Math.max(0,u.hp/u.max)*100:100)+'%';a.el.querySelector('.hp-trail').style.width=(u.max?Math.max(0,u.hp/u.max)*100:100)+'%';a.el.querySelector('.unit-shield').textContent=u.shield>0?'⛨ '+Math.ceil(u.shield):'';a.el.querySelector('.hp-forecast').style.display='none';a.el.querySelector('.forecast-copy').textContent='';
  const shield=a.el.querySelector('.shield-segment');
  shield.style.width=Math.min(100,(u.shield||0)/u.max*100)+'%';
  a.el.classList.toggle('shielded',u.shield>0);
  const incoming=!u.side&&game.incoming(u),impact=!u.side&&u.lastImpact&&game.time-u.lastImpact.at<1.5?u.lastImpact:null;
  if(incoming?.loss>0){
   const stripe=a.el.querySelector('.hp-forecast');
   stripe.style.display='block';stripe.style.left=Math.max(0,u.hp-incoming.loss)/u.max*100+'%';
   stripe.style.width=Math.min(u.hp,incoming.loss)/u.max*100+'%';
  }
  a.el.classList.toggle('in-danger',!!incoming&&incoming.loss>0);a.el.classList.toggle('can-block',!!incoming&&incoming.loss<=0);
  a.el.querySelector('.danger-copy').textContent=incoming?(incoming.loss>0?'血 −'+Math.max(1,Math.round(Math.min(u.hp,incoming.loss))):'⛨ 可挡'):'';
  a.el.querySelector('.hurt-copy').textContent=impact?(impact.hp>0?'−'+Math.ceil(impact.hp)+' HP'+(impact.shield>=1?' · ⛨−'+Math.round(impact.shield):''):'⛨ 挡下'+Math.round(impact.shield)):'';
  a.el.classList.toggle('relay-open',!!u.side&&game.active(u.relay));
  // Poison owns its own channel: recovery, control and armor must never replace its count.
  const stacks=game.active(u.poison)?u.poison.stacks:0,poison=a.el.querySelector('.poison-badge');
  if(stacks>(a.poisonStacks||0))a.poisonUpAt=game.time;
  const future=(u.poisonSeeds||[]).reduce((n,s)=>n+s.remaining*Math.max(1,Math.floor((game.cards[s.card]?.poison||2)*s.potency)),0);
  a.el.querySelector('.poison-future').textContent=future?'待+'+future:'';
  a.poisonStacks=stacks;poison.hidden=!(stacks>0||future>0);a.el.classList.toggle('poisoned',stacks>0);
  a.el.querySelector('.poison-count').textContent=stacks>0||future>0?String(stacks):'';
  poison.setAttribute('aria-label',u.name+'：中毒 '+stacks+' 层'+(future?'，毒种待补'+future+'层':''));poison.title='中毒 '+stacks+' 层；每2秒结算后减1层'+(future?'；毒种还会补'+future+'层':'');
  const progress=stacks?clamp(1-(u.poison.nextTick-game.time)/2,0,1):0;
  poison.style.setProperty('--poison-progress',(progress*100)+'%');
  const bump=stacks&&!reduced.matches?Math.max(0,1-(game.time-(a.poisonUpAt??-10))/.28):0;
  poison.style.setProperty('--poison-scale',String(1+.15*bump));
  const tick=[...game.effects].reverse().find(f=>f.kind==='damage'&&f.feedbackType==='poison'&&f.targetId===u.id&&f.life>0);
  const payout=a.el.querySelector('.poison-tick');payout.textContent=stacks&&tick?(tick.hpDamage>0?'−'+Math.ceil(tick.hpDamage):tick.shieldDamage>0?'⛨−'+Math.ceil(tick.shieldDamage):''):'';
  payout.style.opacity=tick?String(clamp(tick.life/.25,0,1)):'0';
  if(stacks){effect(u.id+'poison-ground','ring',u.x,u.y,29+3*bump,'#c68bff',.34+.2*bump,.026);if(tick&&!reduced.matches){const pulse=1-tick.life/tick.max;effect(u.id+'poison-tick','ring',u.x,u.y,29+pulse*13,'#d8a7ff',.48*(1-pulse),.029);}}
  // One compact tactical icon beside poison; long names and movement roles live in prebattle intel.
  showMeter(a,meter);
  const status=u.stun>0?['✴','眩晕']:u.recovery>0?['↺ '+Math.ceil(u.recovery)+'s','硬直 '+u.recovery.toFixed(1)+'秒']:(u.exposedUntil||0)>game.time?['!','易伤']:game.active(u.controlTag)?['⌁',u.controlTag.kind==='paralysis'?'麻痹':'牵制']:u.trait==='crystal'?((u.vulnerableUntil||0)>game.time?['◇!','晶甲虚弱']:['◇'+(u.crystalHits||0)+'/4','晶甲：4秒内4次直接命中破甲']):u.trait==='rage'?['↑'+(u.rage||0),'蓄怒：大招伤害随层数提高']:u.regenerating?['✚','正在回生']:u.guardBank>0?['⛨','正在护卫同伴']:null;
  const counter=game.supportTrial&&u.kind==='boss'&&(u.counterUntil||0)>game.time,empowered=game.supportTrial&&(u.empoweredUntil||0)>game.time;
  const link=game.wardLink(u);
  if(link)beam(u.id+'ward-link',{...u,h:.52},{...link,h:.55},'#c17eff',.85,.026);
  const armor=game.shellClosed(u)?['硬甲','技能或持续伤害破甲4秒']:u.kind==='boss'?['破甲 '+Math.ceil(u.openUntil-game.time),'普攻全额伤害']:null;
  const cue=counter?['↺ '+Math.ceil(u.counterUntil-game.time)+'s','反击：主动技能伤害+25%']:u.recovery>0?status:link?['护链'+(empowered?' ↑':''),'直接技能减伤65%']:empowered?['↑25%','下次大招伤害+25%']:status||armor;
  const statusEl=a.el.querySelector('.state-badge');statusEl.hidden=!u.side||!cue;statusEl.textContent=cue?.[0]||'';statusEl.title=cue?.[1]||'';statusEl.classList.toggle('counter-ready',!!counter);statusEl.classList.toggle('recovering',u.recovery>0&&!counter);statusEl.classList.toggle('empowered',!!empowered&&!counter&&!(u.recovery>0));
  a.el.querySelector('small').textContent='';
  effect(u.id+'team','ring',u.x,u.y,u.kind==='boss'?43:25,u.side?'#f19882':'#9aefff',.85);
  if(!u.side&&u.hero!==undefined){const color=game.isBraced(u)?'#78d9ff':incoming?(incoming.loss>0?'#ff566a':'#9be8ff'):'#9aefff';effect(u.id+'ally-inner','ring',u.x,u.y,game.isBraced(u)?30:19,color,.9);
   if(game.isBraced(u))effect(u.id+'braced','disk',u.x,u.y,30,color,.3,.03);beam(u.id+'ally-left',{x:u.x-32,y:u.y-9},{x:u.x-32,y:u.y+9},color,1,.035);beam(u.id+'ally-right',{x:u.x+32,y:u.y-9},{x:u.x+32,y:u.y+9},color,1,.035);}
  if(u.shield>0)effect(u.id+'shield','orb',u.x,u.y,34,'#8cddf1',.12,h*.45);
 }

 function layoutActorLabels(){
  const occupied=[],fieldRect=canvas.getBoundingClientRect();
  for(const el of canvas.parentElement.querySelectorAll('.field-note')){if(el.hidden||!el.textContent)continue;const r=el.getBoundingClientRect();if(r.width&&r.height)occupied.push({left:r.left-fieldRect.left-4,right:r.right-fieldRect.left+4,top:r.top-fieldRect.top-4,bottom:r.bottom-fieldRect.top+4});}
  const items=[...actors.values()].filter(a=>a.seen&&!a.el.hidden&&a.labelPoint).sort((a,b)=>Number(a.unit.side)-Number(b.unit.side)||a.labelPoint.y-b.labelPoint.y||String(a.unit.id).localeCompare(String(b.unit.id)));
  for(const a of items){const p=a.labelPoint;
   // Combat bars belong to fixed world anchors. Transient poison, damage and aim
   // copy must not resize/re-sort the anchor and push every nearby bar around.
   if(!a.el.classList.contains('is-setup')){
    const half=a.unit.kind==='boss'?38:26;
    // Status badges sit above the bar. Reserve their space even before they appear.
    let x=clamp(p.x,half+6,viewW-half-6),y=clamp(p.y,a.unit.side?69:model.paused?65:42,viewH-88);
    for(const b of occupied){
     if(y<b.bottom&&y+28>b.top&&x-half<b.right&&x+half>b.left){
      const left=b.left-half-4,right=b.right+half+4;
      x=left>5&&(right>viewW-half-5||x-left<right-x)?left:right;
     }
    }
    x=clamp(x,half+5,viewW-half-5);
    occupied.push({left:x-half,right:x+half,top:y,bottom:y+29});
    a.el.style.transform=`translate(${x}px,${y}px) translateX(-50%)`;
    const dx=p.x-x,dy=p.y-y;
    a.el.style.setProperty('--leader-length',Math.abs(dx)>9?Math.hypot(dx,dy)+'px':'0px');
    a.el.style.setProperty('--leader-angle',Math.atan2(dy,dx)+'rad');continue;
   }
   const w=a.el.offsetWidth,h=a.el.offsetHeight,baseX=clamp(p.x,w/2+5,viewW-w/2-5),baseY=clamp(p.y,h+6,viewH-6);let best=null;
   for(const dy of [0,h+6,-h-6])for(const dx of [0,w+8,-w-8,2*(w+8),-2*(w+8)]){
    const x=clamp(baseX+dx,w/2+5,viewW-w/2-5),y=clamp(baseY+dy,h+6,viewH-6),box={left:x-w/2,right:x+w/2,top:y-h,bottom:y};
    const overlap=occupied.reduce((n,r)=>n+Math.max(0,Math.min(box.right,r.right)-Math.max(box.left,r.left)+4)*Math.max(0,Math.min(box.bottom,r.bottom)-Math.max(box.top,r.top)+4),0),score=overlap*100+Math.abs(x-p.x)+Math.abs(y-p.y)*1.6;
    if(!best||score<best.score)best={x,y,box,score};
   }
   occupied.push(best.box);a.el.style.transform=`translate(${best.x}px,${best.y}px) translate(-50%,-100%)`;
   const dx=p.x-best.x,dy=p.y-best.y,len=Math.hypot(dx,dy);a.el.style.setProperty('--leader-length',(len>12?len:0)+'px');a.el.style.setProperty('--leader-angle',Math.atan2(dy,dx)+'rad');
  }
 }
 function removeActor(id,a){a.mixer?.stopAllAction();a.mixer?.uncacheRoot(a.visual);for(const s of a.skeletons||[])s.dispose();scene.remove(a.root);a.el.remove();for(const m of a.owned)m.dispose();const i=pickTargets.indexOf(a.hit);if(i>=0)pickTargets.splice(i,1);actors.delete(id);}
 function resize(){const r=canvas.getBoundingClientRect();if(r.width<1||r.height<1)return;viewW=r.width;viewH=r.height;renderer.setSize(viewW,viewH,false);const aspect=viewW/viewH,height=Math.max(13.6/aspect,6.95);camera.left=-height*aspect/2;camera.right=height*aspect/2;const center=height*(document.body.dataset.phase==='setup'?.59:.51);camera.top=center;camera.bottom=center-height;camera.updateProjectionMatrix();camera.updateMatrixWorld();}
 const observer=new ResizeObserver(resize);observer.observe(canvas.parentElement);resize();
 let frameDelta=0,forecastCache=null,forecastAt=-1,forecastKey='';
 function frame(now){if(disposed)return;const delta=Math.min(60,last?now-last:0);frameDelta=delta/1000;last=now;advance(now,delta);const v=readView(),{game,selected,aim,hover,preview,mode,dodgePreview}=v;
  if(model!==game){for(const [id,a]of actors)removeActor(id,a);model=game;}
  for(const a of actors.values())a.seen=false;for(const o of effects.values())o.seen=false;for(const el of labels.values())el.seen=false;
  if(ready&&game.wave===0){objective('core',game.core,false,reduced.matches?0:game.time);if(game.phase==='setup')label('core-label','灵核',game.core.x,game.core.y,.7,'heal');}
  if(ready){
   const meters=game.threatMeters();
   if(game.phase==='setup')game.placed.forEach((p,i)=>{if(p&&game.activeHeroes.includes(i))actor({...window.DeployGame.HEROES[i],...p,id:'setup'+i,hero:i,side:0},game);});
   else for(const u of game.units.filter(u=>u.hp>0)){if(u.kind==='seal'){objective('seal',u,true,reduced.matches?0:game.time);label('seal',(u.collapsing?'崩解 ':'封印 ')+Math.ceil(u.hp),u.x,u.y,1.01,'gold');}else actor(u,game,meters.get(u.id));}
  }
  if(game.wave===1){const m=game.mission;effect('objective','ring',m.x,m.y,m.r,'#ffe49f');effect('objective-fill','disk',m.x,m.y,m.r,'#ffe49f',.12);label('objective-label','风眼 '+(game.control||0).toFixed(1)+' / 14s',m.x,m.y,.1,'gold');}
  zone.hidden=true;for(const el of exits)if(el)el.hidden=true;
  const dangerActive=game.units.some(u=>u.hp>0&&u.side&&u.special?.damage>0);
  for(const u of game.units.filter(u=>u.hp>0)){
   if(u.trait==='guard'){const t=game.units.find(t=>t.id===u.guardTarget&&t.hp>0);if(t&&game.guardFor(t)===u)beam(u.id+'link',{...u,h:.35},{...t,h:.35},'#8fe4ff',.8,.025);}
   if(game.active(u.breach))effect(u.id+'breach','ring',u.x,u.y,37,'#ffe89b');
   if(u.kind==='boss'&&(u.counterUntil||0)>game.time)effect(u.id+'counter','ring',u.x,u.y,49,'#98f1d0',.8,.08);
   const p=u.special;if(!p)continue;
   if(game.supportTrial&&p.kind==='chant'){const t=game.units.find(t=>t.id===p.targetId&&t.hp>0);if(t){beam(u.id+'chant-link',{...u,h:.55},{...t,h:.55},'#e0a8ff',.85,.045);effect(t.id+'empower-target','ring',t.x,t.y,49,'#e0a8ff',.85,.08);label(u.id+'chant-label','强化 → '+Math.max(0,p.wait).toFixed(1)+'s',(u.x+t.x)/2,(u.y+t.y)/2,.8,'gold');}effect(u.id+'casting','ring',u.x,u.y,32,'#e0a8ff',.8,.08);continue;}
   if(p.damage>0&&game.phase==='battle')showDanger(game,p,!!dodgePreview||selected>=0||mode==='capture');
   const dangerColor=p.kind==='chant'?'#bb9aff':'#ed2238';
   effect(u.id+'warning','disk',p.x,p.y,p.r,dangerColor,.36+.22*(1-p.wait/p.wind),.015);
   const boundary=effect(u.id+'warning-edge','ring',p.x,p.y,p.r,dangerColor,1,.015);boundary.geometry=warningRingGeo;
   effect(u.id+'warning-timer','ring',p.x,p.y,p.r*clamp(1-p.wait/p.wind,.02,1),'#ffe5ab',.75,.074);
   beam(u.id+'cross-a',{x:p.x-9,y:p.y},{x:p.x+9,y:p.y},'#fff0cf',1,.018);beam(u.id+'cross-b',{x:p.x,y:p.y-9},{x:p.x,y:p.y+9},'#fff0cf',1,.018);
   if(p.kind==='charge'){
    const dx=p.x-p.from.x,dy=p.y-p.from.y,len=Math.hypot(dx,dy),nx=-dy/(len||1)*p.r,ny=dx/(len||1)*p.r;
    const corridor=effect(u.id+'corridor','disk',(p.from.x+p.x)/2,(p.from.y+p.y)/2,1,'#ff2346',.46,.066);corridor.geometry=corridorGeo;corridor.rotation.set(-Math.PI/2,0,-Math.atan2(dy,dx));corridor.scale.set(len/WORLD,2*p.r/WORLD,1);
    effect(u.id+'start','disk',p.from.x,p.from.y,p.r,'#ff2346',.46,.065);
    for(const sign of [-1,1])beam(u.id+'edge'+sign,{x:p.from.x+nx*sign,y:p.from.y+ny*sign},{x:p.x+nx*sign,y:p.y+ny*sign},'#ff2346',1,.025);
    effect(u.id+'start-edge','ring',p.from.x,p.from.y,p.r,'#ff2346',1,.07);
   }
   effect(u.id+'casting','ring',u.x,u.y,32,dangerColor,.65+.3*Math.sin(game.time*9),.08);
   beam(u.id+'source',{x:u.x,y:u.y,h:.25},{x:p.x,y:p.y,h:.09},dangerColor,.6,.012);
   if(!p.damage)label(u.id+'impact',p.name+'  '+Math.max(0,p.wait).toFixed(1)+'s',p.x,p.y+p.r+72,.02,'danger');
  }
  game.fields.forEach((f,i)=>{const heal=f.kind==='healfield';effect('field'+i,'disk',f.x,f.y,f.r,heal?'#93e6ab':'#ff984f',.23);effect('field-edge'+i,'ring',f.x,f.y,f.r,heal?'#c2f8cf':'#ffc77d');label('field-label'+i,(heal?'恢复':'火区')+' '+Math.ceil(f.life)+'s',f.x,f.y,.12,heal?'heal':'gold');});
  function route(key,path){if(!path)return;for(let i=1;i<path.length;i++)beam(key+i,path[i-1],path[i],'#c3f4ff',.8,.012);const end=path[path.length-1];if(end){effect(key+'end','ring',end.x,end.y,17,'#c3f4ff');label(key+'text','施法位置',end.x,end.y,.12);}}
  for(const o of game.orders)route(o.id,o.path);if(preview?.approach&&hover)route('preview',preview.path);
  for(const p of game.pending){const c=game.cards[p.card],u=game.mains.find(u=>u.id===p.casterId);effect(p.id+'target','ring',p.x,p.y,p.r,'#8fe4ff',dangerActive?.2:.6);if(p.stage==='windup'&&u){effect(p.id+'caster','ring',u.x,u.y,33,'#fff3c0');}else if(p.from){const t=1-clamp(p.wait/p.total,0,1);const color=c.poison||c.poisonGrow||c.poisonBurst?'#d998ff':c.type==='shield'?'#92deff':c.type==='heal'?'#a0ffb2':'#ffda72';
   const at=f=>({x:p.from.x+(p.x-p.from.x)*f,y:p.from.y+(p.y-p.from.y)*f,h:.28+Math.sin(f*Math.PI)*.32});
   const q=at(t);beam(p.id+'trail',at(Math.max(0,t-.25)),q,color,.7,.033);
   effect(p.id+'bolt','orb',q.x,q.y,c.cost>=3?11:7,color,1,q.h);}}
  if(selected>=0&&hover&&preview?.valid&&!preview.approach&&game.phase==='battle'){
   const key=selected+':'+game.hand[selected]+':'+preview.lockId+':'+aim.x.toFixed(1)+':'+aim.y.toFixed(1)+':'+preview.casterId;
   if(key!==forecastKey||now-forecastAt>100){forecastCache=window.DeployGame.forecast(game,selected,preview.x,preview.y,preview.casterId,preview.lockId);forecastAt=now;forecastKey=key;}
   for(const t of forecastCache?.targets||[]){const a=actors.get(t.id),u=game.units.find(u=>u.id===t.id);if(!a||!u)continue;const stripe=a.el.querySelector('.hp-forecast');stripe.style.display=t.damage?'block':'none';stripe.style.left=Math.max(0,(u.hp-t.damage)/u.max*100)+'%';stripe.style.width=Math.min(u.hp,t.damage)/u.max*100+'%';const parts=[];if(t.shieldLoss)parts.push('盾−'+Math.round(t.shieldLoss));if(t.damage)parts.push('血−'+Math.round(t.damage));if(t.shieldGain)parts.push('盾+'+Math.round(t.shieldGain));if(t.heal)parts.push('恢复'+Math.round(t.heal));if(t.poisonAfter!==t.poisonBefore)parts.push('毒 '+t.poisonBefore+'→'+t.poisonAfter);if(t.kill)parts.push('可击杀');a.el.querySelector('.forecast-copy').textContent=parts.join(' · ');}
   // Per-target forecast chips carry the estimate; no duplicate central banner.
  }else {forecastCache=null;forecastKey='';}
  layoutActorLabels();
  let jolt=0;game.effects.forEach((f,i)=>{
   if(f.kind==='action'){label('action'+i,f.text,f.x,f.y,.35,'action-feedback',Math.min(1,f.life*4));return;}
   if(f.kind==='damage'){if(f.feedbackType==='poison'&&actors.get(f.targetId)?.unit.hp>0&&game.active(actors.get(f.targetId).unit.poison))return;if(f.feedbackType==='basic'&&f.side===1)return;if(f.side===0&&game.mains.some(h=>h.id===f.targetId))return;const alpha=clamp(f.life/f.max,0,1),tone=f.feedbackType==='poison'?'damage-poison':f.feedbackType==='skill'?'damage-skill':'damage-basic';if(f.hpDamage>=60&&f.feedbackType==='skill'&&!reduced.matches){
   const age=f.max-f.life;if(age<.26){effect('crack'+i,'ring',f.x,f.y,22+age*180,'#fff2a3',1-age/.26);if(age<.14)jolt=Math.max(jolt,.031*(1-age/.14));}
  }
  if(f.hpDamage>=1)label('hit'+i,'−'+Math.round(f.hpDamage),f.x,f.y,.85+(1-alpha)*.35,tone,alpha);if(f.shieldDamage>=1)label('shieldhit'+i,'盾吸收 '+Math.round(f.shieldDamage),f.x+35,f.y,.65+(1-alpha)*.35,'damage-shield',alpha);return;}if(f.kind==='text'&&(/^−[0-9]/.test(f.text)||f.text.startsWith('完整格挡')))return;if(dangerActive&&['text','line'].includes(f.kind))return;const a=clamp(f.life/f.max,0,1)*(dangerActive?.3:1);if(f.kind==='text')label('fx'+i,f.text,f.x,f.y,.9+(1-a)*.3,'damage',a);else if(f.kind==='line')beam('fx'+i,{x:f.x,y:f.y,h:.3},{x:f.tx,y:f.ty,h:.3},f.side?'#ffc4ac':'#edffcc',a,.015);else{effect('fx'+i,'ring',f.x,f.y,f.r*(1.3-a*.3),f.kind==='enemy-impact'?'#ff795f':'#ffe4a7',a,.085);if(f.text&&f.kind!=='enemy-impact')label('fxlabel'+i,f.text,f.x,f.y,.65,'gold',a);}});
  if(mode==='capture'){for(const u of game.units.filter(u=>u.side&&u.hp>0&&u.capturable)){effect(u.id+'capture','ring',u.x,u.y,35,'#ffe3a2');label(u.id+'capturetext',u.hp/u.max<=.5?Math.round(game.capturePreview(u.id).probability*100)+'%':'需削弱',u.x,u.y,(heights[u.kind]||.7)+.3,'gold');}}
  else if(selected>=0&&hover&&['battle','setup'].includes(game.phase)){
   const setup=game.phase==='setup',c=game.cards[game.hand[selected]],valid=setup?game.valid(aim.x,aim.y,'home'):preview?.valid,col=valid?'#8fffe1':'#a09aae';
   const focus=preview?.lockId?preview:aim;
   effect('aim','ring',focus.x,focus.y,setup?32:c?.r||32,col);effect('aim-fill','disk',focus.x,focus.y,setup?32:c?.r||32,col,.12);
   if(preview?.lockId&&preview.valid)effect('locked-aim','ring',focus.x,focus.y,23,'#fff3b5',.9);if(c?.centerRadius&&!setup)effect('aim-center','ring',aim.x,aim.y,c.centerRadius,'#fff2d2');
   if(preview?.caster&&!setup){effect('range','ring',preview.caster.x,preview.caster.y,preview.range,'#c6efde',.5);effect('caster','ring',preview.caster.x,preview.caster.y,34,'#fff5ba');beam('aimline',preview.caster,focus,col,.7,.013);}
   if(preview?.coop){for(const id of preview.coop.targets){const u=game.units.find(u=>u.id===id);if(u)effect(id+'coop','ring',u.x,u.y,39,'#c8ffa8');}preview.coop.links.forEach((l,i)=>beam('coop'+i,l.from,l.to,'#b4f5d0'));}
  }
  if(dodgePreview?.caster){const p=dodgePreview,risky=game.units.some(e=>e.special?.damage>0&&game.specialContains(e.special,p)),c=p.valid&&!risky?'#b9ffe1':'#ff374f';if(p.valid&&dangerActive)label('unsafe',risky?'仍在圈内':p.assisted?'补足闪避':'安全落点',p.x,p.y,.45,risky?'danger':'heal');effect('dodge-range','ring',p.caster.x,p.caster.y,p.range,c,.5);effect('dodge-end','ring',p.x,p.y,24,c);beam('dodge-line',p.caster,p,c);}
  for(const [id,a]of actors)if(!a.seen){
   if(a.mixer&&a.unit?.hp<=0&&!['setup','opening'].includes(game.phase)){
    a.deathTime??=0;a.deathTime+=game.paused?0:game.phase==='battle'?Math.max(0,game.time-a.gameTime):frameDelta;a.gameTime=game.time;
    const duration=a.clips.find(c=>c.name==='Down')?.duration||2;
    a.el.hidden=true;a.hit.userData.unit=null;pose(a,'001ko',Math.min(2,a.deathTime/duration*2));if(a.deathTime<duration+.4)continue;
   }
   removeActor(id,a);
  }
  for(const [key,o]of effects){if(!o.seen){o.visible=false;o.userData.idle=(o.userData.idle||0)+1;if(o.userData.idle>90){scene.remove(o);o.material.dispose();materials.delete(o.material);effects.delete(key);}}else o.userData.idle=0;}
  for(const [key,el]of labels){if(!el.seen){el.hidden=true;el.idle=(el.idle||0)+1;if(el.idle>90){el.remove();labels.delete(key);}}else el.idle=0;}
  forest.update(reduced.matches?0:game.time);camera.position.x=jolt*Math.sin(game.time*115);renderer.render(scene,camera);frames++;
 }
 const lost=e=>{e.preventDefault();onSuspend('3D 画面连接中断，已暂停；恢复后继续。');};canvas.addEventListener('webglcontextlost',lost);
 canvas.dataset.engine='three';canvas.dataset.renderer='webgl2';canvas.dataset.quality='hd';
 renderer.setAnimationLoop(frame);
 return {ready:modelLoad,diagnostics:()=>({frames,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,actors:actors.size,effects:effects.size,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,pixelRatio:renderer.getPixelRatio(),width:canvas.width,height:canvas.height,rigged:[...actors].filter(([,a])=>a.bones?.length).map(([id,a])=>({id,kind:a.kind,bones:a.bones.length})),animated:[...actors].filter(([,a])=>a.mixer).map(([id,a])=>({id,kind:a.kind,clip:a.clip?.name,state:a.state,time:a.action?.time,yaw:a.root.rotation.y,bones:a.bones.length,rigIds:[...a.skeletons].map(s=>s.uuid),pose:a.bones.reduce((s,b)=>s+b.quaternion.x+b.quaternion.y*2+b.quaternion.z*3,0),dead:a.deathTime!==undefined}))}),destroy(){disposed=true;forest.dispose();renderer.setAnimationLoop(null);draco.dispose();observer.disconnect();canvas.removeEventListener('webglcontextlost',lost);for(const [id,a]of actors)removeActor(id,a);labelsRoot.remove();loading.remove();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();renderer.dispose();delete window.battleView;}};
};
window.dispatchEvent(new Event('battle-renderer-ready'));
