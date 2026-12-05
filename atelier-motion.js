// Scripted visual study. Does not read/write game state or saves.
export const STUDY={duration:18,charge:2,lock:3.15,dodge:3.45,dodgeEnd:4.05,fire:4.4,fireEnd:5.15,lightLaunch:7.1,lightHit:7.48,heavyLaunch:9.65,heavyHit:10.08};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
const ALLY={x:-2.5,z:.9},ENEMY={x:2.1,z:-1.1};
const length=Math.hypot(ALLY.x-ENEMY.x,ALLY.z-ENEMY.z),DIR={x:(ALLY.x-ENEMY.x)/length,z:(ALLY.z-ENEMY.z)/length};
const SAFE={x:ALLY.x-DIR.z*1.6,z:ALLY.z+DIR.x*1.6};
const aim=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
const turn=(from,to,p)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*ease(p);
export function insideFire(point){const x=point.x-ENEMY.x,z=point.z-ENEMY.z,along=x*DIR.x+z*DIR.z,across=x*DIR.z-z*DIR.x;return along>0&&along<6&&Math.abs(across)<along*Math.tan(.22);}
export function sampleStudy(time){
 const t=clamp(time,0,STUDY.duration),out=ease((t-STUDY.dodge)/(STUDY.dodgeEnd-STUDY.dodge)),back=ease((t-12.2)/3.2),p=out*(1-back);
 const ally={x:mix(ALLY.x,SAFE.x,p),z:mix(ALLY.z,SAFE.z,p)};
 let phase='待机 · 18 秒攻防演示';
 if(t>=2&&t<STUDY.fire)phase=`喷射火焰 · ${t<STUDY.lock?'蓄力':'范围已锁定'} ${(STUDY.fire-t).toFixed(1)}秒`;
 else if(t<5.4&&t>=STUDY.fire)phase='火焰落空 · 闪避成功';
 else if(t>=5.4&&t<6.55)phase='收招 · 反攻窗口';
 else if(t>=6.55&&t<8.5)phase='孢针 · 轻击';
 else if(t>=8.5&&t<11.5)phase='毒液喷射 · 重击';
 else if(t>=11.5&&t<17.9)phase='恢复站位';
 else if(t>=17.9)phase='演示结束 · 可重播';
 let allyYaw=aim(ally,ENEMY);
 if(t>=3.25&&t<4.2)allyYaw=turn(aim(ALLY,ENEMY),aim(ALLY,SAFE),ease((t-3.25)/.2)*(1-ease((t-4.05)/.15)));
 if(t>=12&&t<15.65)allyYaw=turn(aim(ally,ENEMY),aim(SAFE,ALLY),ease((t-12)/.2)*(1-ease((t-15.4)/.25)));
 return {t,phase,ally,allyYaw,enemy:ENEMY,enemyYaw:aim(ENEMY,ALLY),dodging:t>=STUDY.dodge&&t<STUDY.dodgeEnd,
  hop:Math.sin(clamp((t-STUDY.dodge)/.6)*Math.PI)*.1,
  telegraph:t>=2&&t<STUDY.fire,locked:t>=STUDY.lock,charge:clamp((t-2)/(STUDY.fire-2)),
  firing:t>=STUDY.fire&&t<STUDY.fireEnd,enemyHP:t>=STUDY.heavyHit?56:t>=STUDY.lightHit?88:100,
  energy:t>=STUDY.heavyLaunch?2:t>=STUDY.lightLaunch?4:t>=STUDY.dodge?5:6,
  activeCard:t>=8.65&&t<10.65?'toxinjet':t>=6.55&&t<8?'venom':null};
}

export function createMotionStudy({T,scene,camera,renderer,canvas,models,groundHeight,blades,canopies}){
 const get=id=>models.find(m=>m.spec.id===id),ally=get('bulbasaur'),enemy=get('charizard');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const ui={pause:document.querySelector('#motion-pause'),replay:document.querySelector('#motion-replay'),chapter:document.querySelector('#motion-chapter'),phase:document.querySelector('#motion-phase'),record:document.querySelector('#motion-record')};
 let time=0,playing=!reduced,lastStamp=0,hitStop=0,frameCount=0,totalFrameMs=0,frameMax=0,previousPhase='',recording=null;
 const baseCamera=camera.position.clone(),baseQuaternion=camera.quaternion.clone(),point=new T.Vector3(),tmp=new T.Vector3();
 const fx=new T.Group();scene.add(fx);
 function sync(m){m.root.updateMatrixWorld(true);m.meshes.forEach(o=>{if(o.isSkinnedMesh)o.skeleton.update();});}
 function worldVertex(probe,target){probe.mesh.getVertexPosition(probe.index,target).applyMatrix4(probe.mesh.matrixWorld);return target;}
 // All probes are selected on the rendered neutral skin, including importer scales.
 for(const m of models){
  m.actions=new Map();for(const clip of m.clips){const action=m.mixer.clipAction(clip);action.play();action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.paused=true;m.actions.set(clip.name,action);}
  m.idle=m.clips.find(c=>c.name.includes(m.spec.clip));
  m.feet=[];m.mouth=null;m.tail=null;let maxFront=-Infinity,minTail=Infinity,minY=Infinity;
  sync(m);const samples=[];
  m.meshes.forEach(mesh=>{if(/fire/i.test(mesh.name))return;const position=mesh.geometry.attributes.position;
   for(let i=0;i<position.count;i++){worldVertex({mesh,index:i},point);const local=m.root.worldToLocal(point.clone());samples.push({mesh,index:i,y:point.y});minY=Math.min(minY,point.y);
    if(local.z>maxFront&&point.y>m.root.position.y+m.spec.heightM*.3){maxFront=local.z;m.mouth={mesh,index:i};}
    if(local.z<minTail){minTail=local.z;m.tail={mesh,index:i};}
   }
  });
  m.feet=samples.filter(v=>v.y<minY+m.spec.heightM*.035);m.fixedScale=m.root.scale.x;
  m.materials=m.meshes.map(o=>o.material).filter(x=>x.emissive).map(mat=>({mat,color:mat.emissive.clone(),intensity:mat.emissiveIntensity}));
 }
 function clip(m,key){return m.clips.find(c=>c.name===key||c.name.includes(key));}
 function pose(m,key,clipTime,weight=1){
  for(const a of m.actions.values()){a.enabled=false;a.setEffectiveWeight(0);}
  const idle=m.actions.get(m.idle.name);idle.enabled=true;idle.time=(time+m.spec.pose)%m.idle.duration;idle.setEffectiveWeight(key?1-weight:1);
  const c=key&&clip(m,key);if(c){const a=m.actions.get(c.name);a.enabled=true;a.time=clamp(clipTime,0,c.duration-.00001);a.setEffectiveWeight(weight);}
  m.mixer.update(0);
 }
 function segment(m,key,start,end,from=0,to=null){
  const c=clip(m,key);if(!c||time<start||time>end)return false;
  const weight=Math.min(ease((time-start)/.12),ease((end-time)/.16));pose(m,key,mix(from,to??c.duration,(time-start)/(end-start)),weight);return true;
 }
 function ground(m,position,yaw,hop=0){
  m.root.position.set(position.x,groundHeight(position.x,position.z),position.z);m.root.rotation.y=yaw;sync(m);
  let min=Infinity;for(const v of m.feet)min=Math.min(min,worldVertex(v,point).y);
  m.root.position.y+=groundHeight(position.x,position.z)-min+hop;sync(m);
 }
 function glow(m,amount,color){for(const item of m.materials){item.mat.emissive.copy(item.color).lerp(new T.Color(color),amount);item.mat.emissiveIntensity=mix(item.intensity,1,amount);}}
 const radial=document.createElement('canvas');radial.width=radial.height=64;const c=radial.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fffbeeff');g.addColorStop(.25,'#fff5c6dd');g.addColorStop(.65,'#ffcf7566');g.addColorStop(1,'#ff983000');c.fillStyle=g;c.fillRect(0,0,64,64);const soft=new T.CanvasTexture(radial);
 function sprite(color,size){const s=new T.Sprite(new T.SpriteMaterial({map:soft,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));s.scale.setScalar(size);fx.add(s);return s;}
 function ring(color,radius,width=.025){const mesh=new T.Mesh(new T.RingGeometry(radius-width,radius,72),new T.MeshBasicMaterial({color,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}));mesh.rotation.x=-Math.PI/2;fx.add(mesh);return mesh;}
 function atGround(o,x,z,y=.04){o.position.set(x,groundHeight(x,z)+y,z);}
 function coneGeometry(radius,start=0){const vertices=[],indices=[],angle=aim(ENEMY,ALLY);for(let i=0;i<=32;i++){const a=angle-.22+.44*i/32;vertices.push(Math.sin(a)*radius,0,Math.cos(a)*radius,Math.sin(a)*start,0,Math.cos(a)*start);if(i<32){const k=i*2;indices.push(k,k+1,k+2,k+2,k+1,k+3);}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;}
 const danger=new T.Mesh(coneGeometry(6,.35),new T.MeshBasicMaterial({color:'#f56c42',transparent:true,opacity:.17,side:T.DoubleSide,depthWrite:false}));atGround(danger,ENEMY.x,ENEMY.z,.045);fx.add(danger);
 const dangerEdge=new T.LineSegments(new T.EdgesGeometry(danger.geometry,10),new T.LineBasicMaterial({color:'#ffe5a6',transparent:true,opacity:1}));danger.add(dangerEdge);
 const dangerEnd=new T.Mesh(coneGeometry(6,5.93),new T.MeshBasicMaterial({color:'#ffe5a6',side:T.DoubleSide,depthWrite:false}));danger.add(dangerEnd);dangerEnd.position.y=.005;
 const chargeRing=ring('#ffd79a',.48,.035);atGround(chargeRing,ENEMY.x,ENEMY.z);
 const scorch=new T.Mesh(coneGeometry(6,.5),new T.MeshBasicMaterial({color:'#4a281d',transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false}));atGround(scorch,ENEMY.x,ENEMY.z,.025);fx.add(scorch);
 const mouthGlow=sprite('#ffb34c',.22),tailFire=sprite('#ffae52',.22),tailCore=sprite('#fff0ad',.13),warmLight=new T.PointLight('#ffac48',0,4,2);scene.add(warmLight);
 const flameCanvas=document.createElement('canvas');flameCanvas.width=128;flameCanvas.height=64;
 const fireCtx=flameCanvas.getContext('2d'),fireGradient=fireCtx.createLinearGradient(0,0,128,0);
 fireGradient.addColorStop(0,'#e9431600');fireGradient.addColorStop(.18,'#f16b2190');fireGradient.addColorStop(.55,'#ffc35be8');fireGradient.addColorStop(.85,'#fff2b8ff');fireGradient.addColorStop(1,'#ffd27200');
 fireCtx.fillStyle=fireGradient;fireCtx.beginPath();fireCtx.moveTo(0,32);fireCtx.bezierCurveTo(35,2,43,38,69,7);fireCtx.quadraticCurveTo(82,23,128,32);fireCtx.quadraticCurveTo(84,34,62,57);fireCtx.bezierCurveTo(50,32,31,63,0,32);fireCtx.fill();
 const flameMap=new T.CanvasTexture(flameCanvas);flameMap.colorSpace=T.SRGBColorSpace;
 const flames=Array.from({length:48},(_,i)=>{const s=sprite(i%3?'#ffb86d':'#ffdf98',.2);s.material.map=flameMap;s.material.blending=T.NormalBlending;return s;});
 const dust=Array.from({length:10},()=>sprite('#d8d4a2',.12));
 const projectile=sprite('#c8f78d',.18),projectileCore=new T.Mesh(new T.ConeGeometry(.045,.28,6),new T.MeshStandardMaterial({color:'#ddf5a6',emissive:'#78b94b',emissiveIntensity:.6,roughness:.5}));fx.add(projectileCore);
 const droplets=Array.from({length:7},()=>sprite('#b4a0ff',.14)),burst=Array.from({length:16},(_,i)=>sprite(i%2?'#d1b4ff':'#f7e8ff',.11)),impactRing=ring('#d5bbff',.5,.035);
 const motes=Array.from({length:24},()=>sprite('#e9f3c8',.035));
 const windTime={value:0};if(blades){blades.material.onBeforeCompile=shader=>{shader.uniforms.studyWind=windTime;shader.vertexShader='uniform float studyWind;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vec4 wp=instanceMatrix*vec4(position,1.); transformed.x += sin(studyWind*1.6+wp.x*.8+wp.z*.5)*position.y*position.y*.7;');};blades.material.needsUpdate=true;}
 const feedback=document.querySelector('#motion-feedback');let lastFeedback='';
 function showFeedback(text,model,age,heavy=false){const value=age>=0&&age<1?text:'';feedback.hidden=!value;if(!value)return;
  if(lastFeedback!==value){feedback.textContent=value;lastFeedback=value;}feedback.classList.toggle('heavy',heavy);const p=new T.Vector3(model.root.position.x,groundHeight(model.root.position.x,model.root.position.z)+model.spec.heightM*.85+.3+age*.25,model.root.position.z).project(camera);
  feedback.style.left=((p.x+1)*innerWidth/2)+'px';feedback.style.top=((1-p.y)*innerHeight/2)+'px';feedback.style.opacity=String(1-ease((age-.65)/.35));
 }
 function sample(){
  const state=sampleStudy(time);pose(ally);pose(enemy);
  if(time>=2&&time<6.25){const c=clip(enemy,'Ranged Attack 1');const ct=time<STUDY.fire?mix(0,.72,ease((time-2)/2.4)):mix(.72,c.duration,clamp((time-STUDY.fire)/1.85));pose(enemy,'Ranged Attack 1',ct,Math.min(ease((time-2)/.18),ease((6.25-time)/.2)));}
  if(state.dodging)pose(ally,'001run',(Math.hypot(state.ally.x-ALLY.x,state.ally.z-ALLY.z)/.7*clip(ally,'001run').duration)%clip(ally,'001run').duration);
  segment(ally,'001fight_b',6.55,8.45,0,clip(ally,'001fight_b').duration);
  segment(ally,'001fight_d',8.65,11.5,0,clip(ally,'001fight_d').duration);
  if(time>=12.2&&time<15.4)pose(ally,'001walk',(Math.hypot(state.ally.x-SAFE.x,state.ally.z-SAFE.z)/.42*clip(ally,'001walk').duration)%clip(ally,'001walk').duration,Math.min(ease((time-12.2)/.15),ease((15.4-time)/.15)));
  segment(enemy,'Damage 1',STUDY.lightHit,STUDY.lightHit+.72);
  segment(enemy,'Damage 1',STUDY.heavyHit,STUDY.heavyHit+.95);
  const recoil=(time>=STUDY.heavyHit&&time<11?Math.sin(clamp((time-STUDY.heavyHit)/.92)*Math.PI)*.13:time>=STUDY.lightHit&&time<8.2?Math.sin(clamp((time-STUDY.lightHit)/.72)*Math.PI)*.035:0);
  ground(ally,state.ally,state.allyYaw,state.hop);ground(enemy,{x:ENEMY.x-DIR.x*recoil,z:ENEMY.z-DIR.z*recoil},state.enemyYaw);
  const lightAge=time-STUDY.lightHit,heavyAge=time-STUDY.heavyHit;
  glow(enemy,Math.max(lightAge>=0?Math.max(0,1-lightAge/.12)*.22:0,heavyAge>=0?Math.max(0,1-heavyAge/.22)*.5:0),'#e6caff');glow(ally,0,'#ffffff');
  danger.visible=state.telegraph;danger.material.opacity=.12+state.charge*.16;dangerEdge.material.color.set(state.locked?'#fff1ca':'#ffc374');dangerEnd.material.color.copy(dangerEdge.material.color);
  chargeRing.visible=state.telegraph;chargeRing.scale.setScalar(.7+state.charge*.35);chargeRing.material.opacity=.3+state.charge*.6;
  scorch.visible=time>=STUDY.fire&&time<7;scorch.material.opacity=.27*(1-ease((time-5.2)/1.8));
  const mouth=worldVertex(enemy.mouth,new T.Vector3()),end=new T.Vector3(ENEMY.x+DIR.x*5.75,.12,ENEMY.z+DIR.z*5.75);
  mouthGlow.position.copy(mouth);mouthGlow.visible=state.telegraph||state.firing;mouthGlow.scale.setScalar(state.firing?.35:.06+state.charge*.24);
  warmLight.position.copy(mouth);warmLight.intensity=state.firing?2.8:state.telegraph?state.charge*.65:0;
  const screenStart=mouth.clone().project(camera),screenEnd=end.clone().project(camera),flameAngle=Math.atan2((screenEnd.y-screenStart.y)*innerHeight,(screenEnd.x-screenStart.x)*innerWidth);
  for(let i=0;i<flames.length;i++){const s=flames[i],age=time-STUDY.fire-i*.013,u=age/.34;s.visible=age>=0&&age<.49&&time<STUDY.fireEnd+.2;if(!s.visible)continue;
   s.position.lerpVectors(mouth,end,clamp(u));const side=Math.sin(i*12.989)*clamp(u)*.95;s.position.x+=-DIR.z*side;s.position.z+=DIR.x*side;s.position.y+=Math.sin(i*3.7)*.08+.1*clamp(u);const size=(.18+clamp(u)*.52)*(1-clamp((age-.34)/.15));s.scale.set(size*2.8,size,1);s.material.rotation=flameAngle;s.material.opacity=.65;
  }
  const tail=worldVertex(enemy.tail,tmp);tailFire.position.copy(tail).add(new T.Vector3(0,.09,0));tailCore.position.copy(tailFire.position);tailFire.scale.set(.16+Math.sin(time*21)*.02,.27+Math.sin(time*17)*.03,1);tailCore.scale.set(.09,.16,1);
  for(let i=0;i<dust.length;i++){const age=time-STUDY.dodge-i*.025,s=dust[i];s.visible=age>=0&&age<.7;if(s.visible){s.position.set(mix(ALLY.x,SAFE.x,clamp(i/10))-DIR.x*age*.12,.08+Math.sin(i)*.02,mix(ALLY.z,SAFE.z,clamp(i/10))-DIR.z*age*.12);s.scale.setScalar(.08+age*.15);s.material.opacity=(1-age/.7)*.3;}}
  const start=worldVertex(ally.mouth,new T.Vector3()),target=new T.Vector3(enemy.root.position.x,groundHeight(ENEMY.x,ENEMY.z)+.9,enemy.root.position.z);
  const lightFlying=time>=STUDY.lightLaunch&&time<STUDY.lightHit,heavyFlying=time>=STUDY.heavyLaunch&&time<STUDY.heavyHit;
  projectile.visible=projectileCore.visible=lightFlying;
  if(lightFlying){projectile.position.lerpVectors(start,target,(time-STUDY.lightLaunch)/(STUDY.lightHit-STUDY.lightLaunch));projectileCore.position.copy(projectile.position);projectileCore.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),target.clone().sub(start).normalize());}
  for(let i=0;i<droplets.length;i++){const s=droplets[i];s.visible=heavyFlying;if(s.visible){const u=clamp((time-STUDY.heavyLaunch)/(STUDY.heavyHit-STUDY.heavyLaunch)-i*.035);s.position.lerpVectors(start,target,u);s.position.y+=Math.sin(u*Math.PI)*.25+Math.sin(i)*.045;s.scale.setScalar(i===0?.28:.13);}}
  const impactAge=heavyAge>=0&&heavyAge<.65?heavyAge:lightAge>=0&&lightAge<.4?lightAge:-1,isHeavy=heavyAge>=0&&heavyAge<.65;
  for(let i=0;i<burst.length;i++){const s=burst[i];s.visible=impactAge>=0&&(isHeavy||i<6);if(s.visible){const a=i*2.399,r=impactAge*(isHeavy?1.5:.6);s.position.copy(target).add(new T.Vector3(Math.cos(a)*r,Math.sin(a*1.3)*r*.7,Math.sin(a)*r));s.scale.setScalar((isHeavy?.13:.08)*(1-impactAge/(isHeavy?.65:.4)));s.material.color.set(isHeavy?'#d0a7ff':'#e2f8ab');}}
  impactRing.visible=heavyAge>=0&&heavyAge<.5;if(impactRing.visible){atGround(impactRing,enemy.root.position.x,enemy.root.position.z);impactRing.scale.setScalar(.3+heavyAge*1.8);impactRing.material.opacity=1-heavyAge/.5;}
  if(heavyAge>=0&&heavyAge<1)showFeedback('−32',enemy,heavyAge,true);else if(lightAge>=0&&lightAge<1)showFeedback('−12',enemy,lightAge);else showFeedback('闪避',ally,time-4.5);
  camera.position.copy(baseCamera);camera.quaternion.copy(baseQuaternion);if(!reduced&&heavyAge>=0&&heavyAge<.18){const strength=.025*(1-heavyAge/.18);camera.position.x+=Math.sin(heavyAge*110)*strength;camera.position.y+=Math.cos(heavyAge*95)*strength*.45;}camera.updateMatrixWorld();
  windTime.value=reduced?0:time;for(let i=0;i<canopies.length;i++){const canopy=canopies[i];canopy.rotation.z=reduced?0:Math.sin(time*.65+i)*.008;}
  for(let i=0;i<motes.length;i++){const s=motes[i];s.visible=!reduced;s.position.set(Math.sin(i*12.4)*6+Math.sin(time*.21+i)*.16,.4+(i%5)*.37+Math.sin(time*.7+i)*.12,-4+(i%9));s.material.opacity=.18+.12*Math.sin(time*.8+i);}
  for(const m of models){const el=document.getElementById('unit-'+m.spec.id),p=new T.Vector3(m.root.position.x,m.labelHeight+(m.root.position.y-groundHeight(m.spec.x,m.spec.z))*.15,m.root.position.z).project(camera);el.style.left=((p.x+1)*innerWidth/2)+'px';el.style.top=((1-p.y)*innerHeight/2)+'px';}
  document.querySelector('#unit-charizard em').style.width=state.enemyHP+'%';
  document.querySelector('.energy b').textContent=state.energy;document.querySelectorAll('.energy-gems i').forEach((el,i)=>el.classList.toggle('empty',i>=state.energy));document.querySelector('.energy-gems').setAttribute('aria-label',state.energy+'点演示灵能');
  document.querySelectorAll('.skill').forEach(el=>el.classList.toggle('demo-active',el.dataset.card===state.activeCard));
  ui.phase.textContent=state.phase;document.body.dataset.motionTime=time.toFixed(2);document.body.dataset.motionPhase=state.phase;
  if(previousPhase!==state.phase.replace(/[\d.]+秒/,'')){previousPhase=state.phase.replace(/[\d.]+秒/,'');const contacts=models.map(m=>{let min=Infinity;for(const v of m.feet)min=Math.min(min,worldVertex(v,point).y);return {id:m.spec.id,clearance:+(min-groundHeight(m.root.position.x,m.root.position.z)).toFixed(5)};});console.info('Motion phase',JSON.stringify({t:time.toFixed(2),phase:previousPhase,allyInsideFire:insideFire(state.ally),hp:state.enemyHP,contacts,scaleIntact:models.every(m=>m.root.scale.x===m.fixedScale)}));}
  renderer.render(scene,camera);frameCount++;
 }
 function buttons(){ui.pause.textContent=playing?'暂停':'播放';ui.pause.setAttribute('aria-label',playing?'暂停演示':'播放演示');}
 function seek(t,pause=true){time=clamp(t,0,STUDY.duration);hitStop=0;if(pause)playing=false;lastFeedback='';buttons();sample();}
 function frame(stamp){const dt=lastStamp?Math.min((stamp-lastStamp)/1000,.15):0;lastStamp=stamp;
  if(!document.hidden&&playing){if(hitStop>0)hitStop-=dt;else{const previous=time;time=Math.min(STUDY.duration,time+dt);if(previous<STUDY.heavyHit&&time>=STUDY.heavyHit){time=STUDY.heavyHit;hitStop=.075;}}const started=performance.now();sample();const ms=performance.now()-started;totalFrameMs+=ms;frameMax=Math.max(frameMax,ms);if(time>=STUDY.duration){playing=false;buttons();console.info('Motion complete',JSON.stringify(diagnostics()));}}
  requestAnimationFrame(frame);
 }
 ui.pause.onclick=()=>{if(time>=STUDY.duration)seek(0);playing=!playing;if(playing)ui.chapter.value='0';buttons();};ui.replay.onclick=()=>{seek(0,false);playing=true;ui.chapter.value='0';buttons();};ui.chapter.onchange=()=>seek(Number(ui.chapter.value));
 function diagnostics(){return {duration:STUDY.duration,time,playing,frames:frameCount,meanCpuFrameMs:frameCount?+(totalFrameMs/frameCount).toFixed(2):0,maxCpuFrameMs:+frameMax.toFixed(2),scaleIntact:models.every(m=>m.root.scale.x===m.fixedScale),static:false};}
 // Optional actual canvas recording, started by the user's button; no network upload.
 ui.record.onclick=()=>{if(recording)return;if(!canvas.captureStream||typeof MediaRecorder==='undefined'){ui.record.textContent='浏览器不支持录制';return;}
  const type=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));if(!type){ui.record.textContent='浏览器不支持录制';return;}
  const stream=canvas.captureStream(30),parts=[],recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:4500000});recording=recorder;ui.record.disabled=true;ui.record.textContent='录制中';seek(0,false);playing=true;ui.chapter.value='0';buttons();
  recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const previous=document.getElementById('recording-download');if(previous){URL.revokeObjectURL(previous.href);previous.remove();}const url=URL.createObjectURL(new Blob(parts,{type})),a=document.createElement('a');a.id='recording-download';a.href=url;a.download='pokemon-motion-study.'+(type.includes('mp4')?'mp4':'webm');a.textContent='下载场景视频';a.style.cssText='position:fixed;right:18px;top:60px;padding:8px 12px;background:#193d3c;color:#fff;border-radius:12px;z-index:8';document.body.append(a);recording=null;ui.record.disabled=false;ui.record.textContent='导出场景视频';};recorder.start();
  const finish=setInterval(()=>{if(time>=STUDY.duration||!playing){clearInterval(finish);recorder.stop();}},100);
 };
 ui.record.hidden=!new URLSearchParams(location.search).has('review');
 buttons();sample();requestAnimationFrame(frame);return {render:sample,diagnostics};
}
