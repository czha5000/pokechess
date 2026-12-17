import * as T from 'three';
import {woodland,referenceBounds} from './woodland.v54-8138ca83ff.js';
import {createMotionStudy} from './atelier-motion.v54-8138ca83ff.js';
// Isolated art-direction study. Original game, save data, AI and combat are untouched.
const canvas=document.querySelector('#scene'),scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.97;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
const {tasks,gltf,groundHeight,blades,canopies}=woodland(scene,renderer),models=[];
let motion=null;
const camera=new T.OrthographicCamera(-7.8,7.8,4.4,-4.4,.1,90);camera.position.set(0,10,16);camera.lookAt(0,.1,-.9);
// Official Pokedex heights, in metres; one scene unit = one metre for both species.
// Sources: https://in.portal-pokemon.com/pokedex/0001/ and /0006/.
// Calibrate from the asset's neutral geometry, never from animated wing extent.
const creatureData=[{id:'bulbasaur',heightM:.7,x:-2.5,z:.9,yaw:Math.PI*.28,clip:'001aidle',pose:.15},{id:'charizard',heightM:1.7,x:2.1,z:-1.1,yaw:-Math.PI*.33,clip:'Battle Idle',pose:.35}];
for(const spec of creatureData)tasks.push(gltf.loadAsync('./assets/pokemon-v6/'+spec.id+'.glb').then(g=>{const root=new T.Group();scene.add(root);root.add(g.scene);
 const reference=referenceBounds(g.scene,spec),referenceHeight=reference.max.y-reference.min.y;
 if(!(referenceHeight>0))throw Error('Invalid neutral height: '+spec.id);
 g.scene.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false;o.material=o.material.clone();const m=o.material,name=m.name.toLowerCase();m.metalness=0;m.roughness=name.includes('eye')?.28:spec.id==='bulbasaur'?.68:.6;if(m.map){m.map.anisotropy=8;m.map.colorSpace=T.SRGBColorSpace;}if(name.includes('fire')){m.emissive?.set('#fb8527');m.emissiveIntensity=.65;}m.needsUpdate=true;});
 const clip=g.animations.find(a=>a.name.includes(spec.clip));if(clip){const mixer=new T.AnimationMixer(g.scene);mixer.clipAction(clip).play();mixer.setTime(spec.pose);root.userData.mixer=mixer;}
 // Pose bounds are only for centering, ground contact and the overhead label.
 // They must not change the fixed species scale when wings lift or the body crouches.
 root.updateMatrixWorld(true);g.scene.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
 const box=new T.Box3().setFromObject(g.scene,true),center=box.getCenter(new T.Vector3());
 g.scene.position.sub(new T.Vector3(center.x,box.min.y,center.z));
 root.scale.setScalar(spec.heightM/referenceHeight);root.position.set(spec.x,groundHeight(spec.x,spec.z),spec.z);root.rotation.y=spec.yaw;
 root.updateMatrixWorld(true);g.scene.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
 const grounded=new T.Box3().setFromObject(g.scene,true);root.position.y+=groundHeight(spec.x,spec.z)-grounded.min.y;root.updateMatrixWorld(true);
 const silhouetteHeight=grounded.max.y-grounded.min.y,labelHeight=groundHeight(spec.x,spec.z)+silhouetteHeight+.18;
 const meshes=[];g.scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
 models.push({root,spec,labelHeight,referenceHeight,meshes,clips:g.animations,mixer:root.userData.mixer});
 console.info('Species scale',JSON.stringify({id:spec.id,pokedexHeightM:spec.heightM,referenceHeight,uniformScale:root.scale.x,calibratedHeightM:referenceHeight*root.scale.x,posedSilhouetteHeightM:silhouetteHeight}));
}));
// Custom vector card illustrations use distinct silhouettes, not recolored generic circles.
const illustrations={
 needle:`<path d="M18 105Q74 89 155 22" stroke="#e0f9b1" stroke-width="5" fill="none"/><path d="M49 86Q26 49 82 50Q89 72 49 86M80 65Q76 22 116 34Q117 51 80 65" fill="#9cdb70" stroke="#e7f1aa" stroke-width="2"/><path d="m112 45 43-23-21 42-4-20Z" fill="#fff8c4"/><path d="m28 95 85-49M47 108l76-52" stroke="#b7f1bf" stroke-width="2" opacity=".5"/><circle cx="124" cy="26" r="3" fill="#f5efae"/>`,
 venom:`<path d="M18 95Q45 21 103 56T164 38" stroke="#d9b6f5" stroke-width="18" stroke-linecap="round" fill="none"/><path d="M22 92Q53 33 103 61T160 44" stroke="#f2d0f6" stroke-width="4" fill="none"/><path d="M115 32q-18-27-22 0a11 11 0 0022 0M153 82q-24-37-30 0a15 15 0 0030 0" fill="#bd8fe6" stroke="#ecd1fa" stroke-width="2"/><circle cx="70" cy="88" r="8" fill="#a7cbe1"/><circle cx="50" cy="27" r="4" fill="#ead0ff"/>`,
 growth:`<path d="M88 105Q89 64 68 51M88 88q25-49 46-45" fill="none" stroke="#c0d29c" stroke-width="5"/><ellipse cx="69" cy="49" rx="27" ry="20" fill="#b08ad5" stroke="#e3c7f2" stroke-width="2"/><ellipse cx="135" cy="43" rx="18" ry="14" fill="#ab77cd" stroke="#dfb9ee" stroke-width="2"/><ellipse cx="90" cy="22" rx="12" ry="10" fill="#c3a3e5"/><path d="M60 49q10-21 20-5M127 42q7-13 13-4" stroke="#f5e5ff" stroke-width="4" stroke-linecap="round" fill="none"/><path d="m40 67-11 8m100-55 8-9m18 57 12 8" stroke="#c2e6a4" stroke-width="2"/><circle cx="42" cy="31" r="4" fill="#e0f3ac"/>`,
 bloom:`<path d="M90 112V62" stroke="#a7d99a" stroke-width="5"/><path d="M88 96q-48 0-39-31 34 5 39 31M92 86q35-38 49-16-13 27-49 16" fill="#84c69a" stroke="#bde7ad" stroke-width="2"/><g fill="#f5dbb4" stroke="#fff2cf" stroke-width="2"><ellipse cx="90" cy="35" rx="12" ry="22"/><ellipse cx="73" cy="49" rx="12" ry="22" transform="rotate(-65 73 49)"/><ellipse cx="107" cy="49" rx="12" ry="22" transform="rotate(65 107 49)"/><ellipse cx="79" cy="65" rx="12" ry="20" transform="rotate(-145 79 65)"/><ellipse cx="101" cy="65" rx="12" ry="20" transform="rotate(145 101 65)"/></g><circle cx="90" cy="52" r="12" fill="#e9c969"/><path d="M40 101Q13 47 52 17M139 101q28-54-11-84" stroke="#cbe8d0" stroke-width="2" opacity=".6" fill="none"/>`
};
const colors={needle:['#375a48','#789263'],venom:['#3b405e','#78728d'],growth:['#314d4c','#738476'],bloom:['#45665a','#8aa782']};
document.querySelectorAll('.skill').forEach(b=>{const id=b.dataset.art,c=colors[id];b.querySelector('.card-art').innerHTML=`<svg viewBox="0 0 180 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="bg-${id}"><stop stop-color="${c[1]}"/><stop offset="1" stop-color="${c[0]}"/></radialGradient></defs><rect width="180" height="120" fill="url(#bg-${id})"/><path d="M0 118 26 82 19 120M180 120l-25-44 2 44" fill="#142e3455"/><g>${illustrations[id]}</g><circle cx="22" cy="63" r="1" fill="#ffffcf"/><circle cx="151" cy="20" r="1.6" fill="#ffffcf"/></svg>`;b.onclick=()=>{document.querySelectorAll('.skill').forEach(s=>{const active=s===b;s.classList.toggle('selected',active);s.setAttribute('aria-pressed',String(active));});const copy={needle:['叠毒起手','以孢针留下毒层，<br>为后续增殖创造机会。'],venom:['持续侵蚀','集中叠加中毒，<br>让时间成为你的优势。'],growth:['放大积累','目标已经中毒时，<br>进一步放大已有毒层。'],bloom:['保护同伴','以共生芽恢复生命，<br>并获得一层护盾。']}[id];document.querySelector('#selection-type').textContent=copy[0];document.querySelector('#selection-text').innerHTML=copy[1];};});
function clean(value){document.body.classList.toggle('clean',value);document.querySelector('#restore').hidden=!value;document.querySelector('#clean').setAttribute('aria-pressed',String(value));}document.querySelector('#clean').onclick=()=>clean(true);document.querySelector('#restore').onclick=()=>clean(false);addEventListener('keydown',e=>{if(e.key==='Escape')clean(false);});
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);const aspect=w/h,span=w<h?11:Math.max(15.6,7.2*aspect);camera.left=-span/2;camera.right=span/2;camera.top=span/aspect/2;camera.bottom=-camera.top;camera.updateProjectionMatrix();render();}
function render(){if(motion){motion.render();return;}renderer.render(scene,camera);for(const {spec,labelHeight} of models){const p=new T.Vector3(spec.x,labelHeight,spec.z).project(camera),el=document.getElementById('unit-'+spec.id);el.style.left=((p.x+1)/2*innerWidth)+'px';el.style.top=((1-p.y)/2*innerHeight)+'px';}}
addEventListener('resize',resize);resize();
Promise.all(tasks).then(()=>{motion=createMotionStudy({T,scene,camera,renderer,canvas,models,groundHeight,blades,canopies});document.querySelector('#loading').hidden=true;document.body.dataset.ready='true';resize();window.atelierReady=true;}).catch(e=>{document.querySelector('#loading b').textContent='素材未能完整载入';document.querySelector('#loading>span:last-child').textContent='刷新重试，或返回试玩';console.error(e);});
window.atelierDiagnostics=()=>({ready:!!window.atelierReady,characters:models.map(m=>m.spec.id),...motion?.diagnostics(),triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,textures:renderer.info.memory.textures,viewport:[innerWidth,innerHeight]});
