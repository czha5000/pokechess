import * as T from 'three';
import {GLTFLoader} from './vendor/three-r180/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from './vendor/three-r180/addons/loaders/DRACOLoader.js';
export function referenceBounds(model,spec){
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

export function woodland(scene,renderer,battle=false){
scene.background=new T.Color('#729d91');scene.fog=new T.FogExp2('#729d91',.012);
scene.add(new T.HemisphereLight('#d3e8f2','#4a6641',1.05));
const sun=new T.DirectionalLight('#ffebbb',3.4);sun.position.set(-7,12,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-10,right:10,top:12,bottom:-10,near:.1,far:40});sun.shadow.bias=-.00016;sun.shadow.normalBias=.025;sun.shadow.radius=5;sun.shadow.blurSamples=8;scene.add(sun);
const rim=new T.DirectionalLight('#d9f3e4',1.5);rim.position.set(4,5,-8);scene.add(rim);
const fill=new T.DirectionalLight('#bacfe9',.5);fill.position.set(1,4,10);scene.add(fill);
const rand=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);},tasks=[],canopies=[];

const dummy=new T.Object3D(),gltf=new GLTFLoader(),tex=new T.TextureLoader();
const draco=new DRACOLoader().setDecoderPath('./vendor/three-r180/draco/');gltf.setDRACOLoader(draco);
function mat(color,roughness=.85){return new T.MeshStandardMaterial({color,roughness});}
function add(geo,material,x,y,z,sx=1,sy=sx,sz=sx){const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
const groundHeight=(x,z)=>battle?Math.max(0,Math.abs(x)-6.25)*.18:.035*Math.sin(x*.7)*Math.sin(z*.8)+Math.max(0,Math.abs(x)-5)*.18+Math.max(0,-z-4)*.07;
// Painted color variation is generated for this real terrain, not used as a backdrop.
const groundCanvas=document.createElement('canvas');groundCanvas.width=groundCanvas.height=1024;const ctx=groundCanvas.getContext('2d');ctx.fillStyle='#879e57';ctx.fillRect(0,0,1024,1024);
for(let i=0;i<8500;i++){const x=rand(i)*1024,y=rand(i+9000)*1024,r=3+rand(i+18000)*28;ctx.globalAlpha=.025+rand(i+27000)*.05;ctx.fillStyle=i%3?'#dce39a':'#264f43';ctx.beginPath();ctx.ellipse(x,y,r,r*.7,rand(i+36000)*6,0,Math.PI*2);ctx.fill();}
ctx.globalAlpha=1;const earth=ctx.createRadialGradient(512,560,50,512,560,375);earth.addColorStop(0,'#d4c98cbb');earth.addColorStop(.58,'#c8bd8170');earth.addColorStop(1,'#b4ba6800');ctx.fillStyle=earth;ctx.fillRect(0,0,1024,1024);
if(battle){
 // Soft, broken leaf shadows on the edges of the playable ground.
 for(let i=0;i<260;i++){
  const a=rand(i+10)*Math.PI*2,r=.78+rand(i+470)*.72;
  const x=512+Math.cos(a)*155*r,y=288+Math.sin(a)*85*r;
  const shade=ctx.createRadialGradient(x,y,1,x,y,6+rand(i+510)*19);
  shade.addColorStop(0,'#173f3d49');shade.addColorStop(1,'#1d4f4400');
  ctx.fillStyle=shade;ctx.fillRect(x-26,y-26,52,52);
 }
}
const groundTex=new T.CanvasTexture(groundCanvas);groundTex.colorSpace=T.SRGBColorSpace;groundTex.anisotropy=8;
const groundGeo=new T.PlaneGeometry(42,55,130,150);groundGeo.rotateX(-Math.PI/2);const pos=groundGeo.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i)-12;pos.setXYZ(i,x,groundHeight(x,z),z);}groundGeo.computeVertexNormals();
const groundMat=new T.MeshStandardMaterial({map:groundTex,roughness:.98,color:battle?'#c0d7b0':'#d5d9ba'});add(groundGeo,groundMat,0,0,0);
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
if(battle){
 for(const pt of rockPlacements)pt[0]+=Math.sign(pt[0])*1.55;
 rockPlacements.push([-4.7,-5.4,1.8],[4.8,-5.5,1.55],[6.2,3.7,1.5],[-6.3,2.8,1.5]);
}
tasks.push(gltf.loadAsync('./assets/environment-v41/rock_moss_set_01/rock_moss_set_01.gltf').then(g=>{g.scene.updateMatrixWorld(true);const src=[];g.scene.traverse(o=>{if(o.isMesh)src.push(o);});for(let i=0;i<rockPlacements.length;i++){const source=src[i%src.length],geo=source.geometry.clone().applyMatrix4(source.matrixWorld);geo.computeBoundingBox();const b=geo.boundingBox,c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());geo.translate(-c.x,-b.min.y,-c.z);geo.scale(1/Math.max(s.x,s.z),1/Math.max(s.x,s.z),1/Math.max(s.x,s.z));const m=source.material.clone();m.color.multiply(new T.Color('#c7d2b1'));m.roughness=.92;const [x,z,size]=rockPlacements[i],o=add(geo,m,x,groundHeight(x,z)-.04,z,size);o.rotation.y=rand(i+440)*6;}}));
tasks.push(gltf.loadAsync('./assets/environment-v41/fern_02/fern_02.gltf').then(g=>{g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(!o.isMesh)return;const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);geo.computeBoundingBox();const b=geo.boundingBox,c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());geo.translate(-c.x,-b.min.y,-c.z);geo.scale(1/s.y,1/s.y,1/s.y);const m=o.material.clone();m.color.multiply(new T.Color('#cfdf9b'));m.roughness=.9;const batch=new T.InstancedMesh(geo,m,30);for(let i=0;i<30;i++){const side=i%2?1:-1,x=side*((battle?6.1:4.6)+rand(i+900)*3.2),z=-7+rand(i+910)*13,size=.35+rand(i+920)*.55;dummy.position.set(x,groundHeight(x,z),z);dummy.rotation.set(0,rand(i+930)*6,0);dummy.scale.setScalar(size);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);}batch.receiveShadow=true;scene.add(batch);});}));
// Curved, tapered grass blades. Density drops sharply where characters stand.
const bladeGeo=new T.BufferGeometry();bladeGeo.setAttribute('position',new T.Float32BufferAttribute([-.035,0,0,.035,0,0,-.018,.15,.025,.018,.15,.025,.025,.29,.08],3));bladeGeo.setIndex([0,1,2,1,3,2,2,3,4]);bladeGeo.computeVertexNormals();const blades=new T.InstancedMesh(bladeGeo,new T.MeshStandardMaterial({color:'#8da94f',side:T.DoubleSide,roughness:.9}),6500);
for(let i=0;i<6500;i++){let x=(rand(i+30000)-.5)*22,z=-12+rand(i+40000)*21;const clearing=battle?Math.abs(x)<5.95&&Math.abs(z)<3.6:(x*x/22+z*z/16)<1;if(clearing&&i%(battle?32:12)!==0){x=Math.sign(x||1)*((battle?6:5)+rand(i+90000)*5);}dummy.position.set(x,groundHeight(x,z)-.03,z);dummy.rotation.set(0,rand(i+50000)*6.28,(rand(i+60000)-.5)*.4);const scale=(clearing&&battle?.27:.35)+rand(i+70000)*(clearing&&battle?.18:.85);dummy.scale.setScalar(scale);dummy.updateMatrix();blades.setMatrixAt(i,dummy.matrix);blades.setColorAt(i,new T.Color().setHSL(.19+rand(i+80000)*.06,.35+rand(i+81000)*.18,.31+rand(i+82000)*.19));}blades.receiveShadow=true;scene.add(blades);
// Sparse fallen petals and tiny flowers help establish scale around the margins.
const petalGeo=new T.CircleGeometry(.035,6),petalMat=new T.MeshStandardMaterial({color:'#fff0bc',side:T.DoubleSide,roughness:.8}),petals=new T.InstancedMesh(petalGeo,petalMat,180);for(let i=0;i<180;i++){const side=i%2?1:-1,x=side*(3.8+rand(i+3300)*4),z=-7+rand(i+3400)*12;dummy.position.set(x,groundHeight(x,z)+.08,z);dummy.rotation.set(-Math.PI/2,0,rand(i+3500)*6);dummy.scale.setScalar(.5+rand(i+3600));dummy.updateMatrix();petals.setMatrixAt(i,dummy.matrix);}scene.add(petals);

 const wind={value:0};
 if(battle)blades.material.onBeforeCompile=shader=>{
  shader.uniforms.breeze=wind;
  shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vec4 wp=instanceMatrix*vec4(position,1.); transformed.x+=sin(breeze*1.6+wp.x*.8+wp.z*.5)*position.y*position.y*.7;');
 };
 return {tasks,gltf,groundHeight,blades,canopies,update(time){
  wind.value=time;
  canopies.forEach((o,i)=>o.rotation.z=Math.sin(time*.65+i)*.008);
 },dispose(){draco.dispose();env.dispose();groundTex.dispose();}};
}
