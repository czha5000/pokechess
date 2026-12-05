import * as T from 'three';
import {GLTFLoader} from './vendor/three-r180/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from './vendor/three-r180/addons/loaders/DRACOLoader.js';
import {createMotionStudy} from './atelier-motion.v41-b3667c9b16.js';
// Isolated art-direction study. Original game, save data, AI and combat are untouched.
const canvas=document.querySelector('#scene'),scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.97;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
scene.background=new T.Color('#729d91');scene.fog=new T.FogExp2('#729d91',.012);
const camera=new T.OrthographicCamera(-7.8,7.8,4.4,-4.4,.1,90);camera.position.set(0,10,16);camera.lookAt(0,.1,-.9);
scene.add(new T.HemisphereLight('#d3e8f2','#4a6641',1.05));
const sun=new T.DirectionalLight('#ffebbb',3.4);sun.position.set(-7,12,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-10,right:10,top:12,bottom:-10,near:.1,far:40});sun.shadow.bias=-.00016;sun.shadow.normalBias=.025;sun.shadow.radius=5;sun.shadow.blurSamples=8;scene.add(sun);
const rim=new T.DirectionalLight('#d9f3e4',1.5);rim.position.set(4,5,-8);scene.add(rim);
const fill=new T.DirectionalLight('#bacfe9',.5);fill.position.set(1,4,10);scene.add(fill);
const rand=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);},tasks=[],models=[],canopies=[];
let motion=null;
const dummy=new T.Object3D(),gltf=new GLTFLoader(),tex=new T.TextureLoader();
const draco=new DRACOLoader().setDecoderPath('./vendor/three-r180/draco/');gltf.setDRACOLoader(draco);
function mat(color,roughness=.85){return new T.MeshStandardMaterial({color,roughness});}
function add(geo,material,x,y,z,sx=1,sy=sx,sz=sx){const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
const groundHeight=(x,z)=>.035*Math.sin(x*.7)*Math.sin(z*.8)+Math.max(0,Math.abs(x)-5)*.18+Math.max(0,-z-4)*.07;
// Painted color variation is generated for this real terrain, not used as a backdrop.
const groundCanvas=document.createElement('canvas');groundCanvas.width=groundCanvas.height=1024;const ctx=groundCanvas.getContext('2d');ctx.fillStyle='#879e57';ctx.fillRect(0,0,1024,1024);
for(let i=0;i<8500;i++){const x=rand(i)*1024,y=rand(i+9000)*1024,r=3+rand(i+18000)*28;ctx.globalAlpha=.025+rand(i+27000)*.05;ctx.fillStyle=i%3?'#dce39a':'#264f43';ctx.beginPath();ctx.ellipse(x,y,r,r*.7,rand(i+36000)*6,0,Math.PI*2);ctx.fill();}
ctx.globalAlpha=1;const earth=ctx.createRadialGradient(512,560,50,512,560,375);earth.addColorStop(0,'#d4c98cbb');earth.addColorStop(.58,'#c8bd8170');earth.addColorStop(1,'#b4ba6800');ctx.fillStyle=earth;ctx.fillRect(0,0,1024,1024);
const groundTex=new T.CanvasTexture(groundCanvas);groundTex.colorSpace=T.SRGBColorSpace;groundTex.anisotropy=8;
const groundGeo=new T.PlaneGeometry(42,55,130,150);groundGeo.rotateX(-Math.PI/2);const pos=groundGeo.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i)-12;pos.setXYZ(i,x,groundHeight(x,z),z);}groundGeo.computeVertexNormals();
const groundMat=new T.MeshStandardMaterial({map:groundTex,roughness:.98,color:'#d5d9ba'});add(groundGeo,groundMat,0,0,0);
groundMat.onBeforeCompile=s=>{s.uniforms.paintedGround={value:groundTex};s.fragmentShader='uniform sampler2D paintedGround;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,diffuse * texture2D(paintedGround,vMapUv / vec2(18.,24.)).rgb,.66);');};
tasks.push(tex.loadAsync('./assets/environment-v40/sparse_grass-color.jpg').then(t=>{t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(18,24);t.anisotropy=8;groundMat.map=t;groundMat.needsUpdate=true;}));
tasks.push(tex.loadAsync('./assets/environment-v40/sparse_grass-normal.jpg').then(t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(16,20);groundMat.normalMap=t;groundMat.normalScale.set(.17,.17);groundMat.needsUpdate=true;}));
// Soft environmental reflections keep creatures in the same light as the foliage.
const sky=document.createElement('canvas');sky.width=256;sky.height=128;const sk=sky.getContext('2d'),sg=sk.createLinearGradient(0,0,0,128);sg.addColorStop(0,'#95bfc3');sg.addColorStop(.43,'#eff0ce');sg.addColorStop(.55,'#a9bc82');sg.addColorStop(1,'#294d43');sk.fillStyle=sg;sk.fillRect(0,0,256,128);const skyTex=new T.CanvasTexture(sky);skyTex.colorSpace=T.SRGBColorSpace;skyTex.mapping=T.EquirectangularReflectionMapping;const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromEquirectangular(skyTex);scene.environment=env.texture;scene.environmentIntensity=.45;pmrem.dispose();skyTex.dispose();
// Broad trunks behind the playable clearing establish depth without filling the center.
const trunkGeo=new T.CylinderGeometry(.26,.43,1,11),trunkMat=mat('#5a6850');
for(let i=0;i<28;i++){const z=-9-rand(i+10)*22,x=(rand(i+70)-.5)*36,h=8+rand(i+40)*8;const trunk=add(trunkGeo,trunkMat,x,groundHeight(x,z)+h/2,z,1,h,1);trunk.rotation.z=(rand(i+80)-.5)*.1;}
tasks.push(gltf.loadAsync('./assets/scene-study/tree.glb').then(g=>{g.scene.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(g.scene),size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());g.scene.traverse(o=>{if(!o.isMesh)return;const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);geometry.translate(-c.x,-bounds.min.y,-c.z);geometry.scale(1/size.y,1/size.y,1/size.y);const material=o.material.clone();material.color.multiply(new T.Color('#c1d2a1'));material.roughness=.9;const batch=new T.InstancedMesh(geometry,material,12);for(let i=0;i<12;i++){const side=i%2?1:-1,z=-5-Math.floor(i/2)*3.2,x=side*(5.4+rand(i+140)*4.8);dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set(0,rand(i+90)*6.28,0);dummy.scale.setScalar(6.5+rand(i+120)*3);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);}batch.castShadow=true;batch.receiveShadow=true;scene.add(batch);});}));
// Leaf masses sit outside the action silhouettes, with softly curved geometry.
const canopyGeo=new T.IcosahedronGeometry(1,3),canopyMats=['#55764d','#65874f','#79964f','#3b674e'].map(c=>mat(c,.98));
for(let i=0;i<38;i++){const side=i%2?1:-1,x=side*(7+rand(i+320)*5),z=-5-rand(i+230)*18;canopies.push(add(canopyGeo,canopyMats[i%4],x,5.2+rand(i+250)*3,z,1.8+rand(i+260)*1.6,1+rand(i+270)*1.1,1.7+rand(i+280)*1.4));}
const rockPlacements=[[-5,.4,1.35],[-5.6,-2,1.5],[5.4,-2.9,1.7],[6,1.8,1.35],[-6,4,1.6],[6.8,-6,2.2],[-4.5,-6.8,1.15]];
tasks.push(gltf.loadAsync('./assets/environment-v41/rock_moss_set_01/rock_moss_set_01.gltf').then(g=>{g.scene.updateMatrixWorld(true);const src=[];g.scene.traverse(o=>{if(o.isMesh)src.push(o);});for(let i=0;i<rockPlacements.length;i++){const source=src[i%src.length],geo=source.geometry.clone().applyMatrix4(source.matrixWorld);geo.computeBoundingBox();const b=geo.boundingBox,c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());geo.translate(-c.x,-b.min.y,-c.z);geo.scale(1/Math.max(s.x,s.z),1/Math.max(s.x,s.z),1/Math.max(s.x,s.z));const m=source.material.clone();m.color.multiply(new T.Color('#c7d2b1'));m.roughness=.92;const [x,z,size]=rockPlacements[i],o=add(geo,m,x,groundHeight(x,z)-.04,z,size);o.rotation.y=rand(i+440)*6;}}));
tasks.push(gltf.loadAsync('./assets/environment-v41/fern_02/fern_02.gltf').then(g=>{g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(!o.isMesh)return;const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);geo.computeBoundingBox();const b=geo.boundingBox,c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());geo.translate(-c.x,-b.min.y,-c.z);geo.scale(1/s.y,1/s.y,1/s.y);const m=o.material.clone();m.color.multiply(new T.Color('#cfdf9b'));m.roughness=.9;const batch=new T.InstancedMesh(geo,m,30);for(let i=0;i<30;i++){const side=i%2?1:-1,x=side*(4.6+rand(i+900)*3.2),z=-7+rand(i+910)*13,size=.35+rand(i+920)*.55;dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set(0,rand(i+930)*6,0);dummy.scale.setScalar(size);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);}batch.receiveShadow=true;scene.add(batch);});}));
// Curved, tapered grass blades. Density drops sharply where characters stand.
const bladeGeo=new T.BufferGeometry();bladeGeo.setAttribute('position',new T.Float32BufferAttribute([-.035,0,0,.035,0,0,-.018,.15,.025,.018,.15,.025,.025,.29,.08],3));bladeGeo.setIndex([0,1,2,1,3,2,2,3,4]);bladeGeo.computeVertexNormals();const blades=new T.InstancedMesh(bladeGeo,new T.MeshStandardMaterial({color:'#8da94f',side:T.DoubleSide,roughness:.9}),6500);
for(let i=0;i<6500;i++){let x=(rand(i+30000)-.5)*22,z=-12+rand(i+40000)*21;const clearing=(x*x/22+z*z/16)<1;if(clearing&&i%12!==0){x=Math.sign(x||1)*(5+rand(i+90000)*5);}dummy.position.set(x,groundHeight(x,z)-.03,z);dummy.rotation.set(0,rand(i+50000)*6.28,(rand(i+60000)-.5)*.4);const scale=.35+rand(i+70000)*.85;dummy.scale.setScalar(scale);dummy.updateMatrix();blades.setMatrixAt(i,dummy.matrix);blades.setColorAt(i,new T.Color().setHSL(.19+rand(i+80000)*.06,.35+rand(i+81000)*.18,.31+rand(i+82000)*.19));}blades.receiveShadow=true;scene.add(blades);
// Sparse fallen petals and tiny flowers help establish scale around the margins.
const petalGeo=new T.CircleGeometry(.035,6),petalMat=new T.MeshStandardMaterial({color:'#fff0bc',side:T.DoubleSide,roughness:.8}),petals=new T.InstancedMesh(petalGeo,petalMat,180);for(let i=0;i<180;i++){const side=i%2?1:-1,x=side*(3.8+rand(i+3300)*4),z=-7+rand(i+3400)*12;dummy.position.set(x,groundHeight(x,z)+.08,z);dummy.rotation.set(-Math.PI/2,0,rand(i+3500)*6);dummy.scale.setScalar(.5+rand(i+3600));dummy.updateMatrix();petals.setMatrixAt(i,dummy.matrix);}scene.add(petals);
// Official Pokedex heights, in metres; one scene unit = one metre for both species.
// Sources: https://in.portal-pokemon.com/pokedex/0001/ and /0006/.
// Calibrate from the asset's neutral geometry, never from animated wing extent.
const creatureData=[{id:'bulbasaur',heightM:.7,x:-2.5,z:.9,yaw:Math.PI*.28,clip:'001aidle',pose:.15},{id:'charizard',heightM:1.7,x:2.1,z:-1.1,yaw:-Math.PI*.33,clip:'Battle Idle',pose:.35}];
function referenceBounds(model,spec){
 const bounds=new T.Box3(),point=new T.Vector3(),components=['getX','getY','getZ','getW'];model.updateMatrixWorld(true);
 model.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
 model.traverse(o=>{if(!o.isMesh||/fire/i.test(o.name))return;
  const position=o.geometry.attributes.position,joints=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight;
  // This Charizard asset has wings above its crown even in the neutral geometry.
  // Use feet-to-crown body height; wings/tail retain their original full proportions.
  const excluded=spec.id==='charizard'&&o.isSkinnedMesh?o.skeleton.bones.map(b=>/wing|tail/i.test(b.name)):null;
  for(let i=0;i<position.count;i++){
   if(excluded&&joints&&weights&&components.some(get=>weights[get](i)>.0001&&excluded[joints[get](i)]))continue;
   // Apply bind/skin transforms too: Bulbasaur's importer has an armature unit scale
   // which is cancelled by its skin matrices, but not by a raw geometry AABB.
   o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld);bounds.expandByPoint(point);
  }
 });return bounds;
}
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
