import * as T from 'three';
export function createClearingBackdrop(){const W=1672,H=941,clearing=true,background=new T.Scene(),quad=new T.PlaneGeometry(2,2),screenCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);screenCamera.position.z=1;let disposed=false;
// Runtime masks describe where movement and occlusion may occur. The approved image is never rewritten.
function mask(polygons,soft=false){const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='black';x.fillRect(0,0,W,H);x.fillStyle='white';if(soft)x.filter='blur(3px)';for(const poly of polygons){x.beginPath();poly.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath();x.fill();}return new T.CanvasTexture(c);}
const waterMask=mask(clearing?[
 [[808,58],[873,55],[892,91],[862,115],[918,127],[831,147],[792,126],[837,98]],
 [[1392,184],[1441,183],[1440,210],[1486,231],[1485,260],[1453,274],[1419,241]],
 [[1471,269],[1513,280],[1532,308],[1516,335],[1561,358],[1610,379],[1633,412],[1604,437],[1572,461],[1571,496],[1539,524],[1536,553],[1478,571],[1474,547],[1511,509],[1515,471],[1540,440],[1546,414],[1512,384],[1500,349],[1480,318]],
 [[1448,624],[1471,625],[1468,658],[1504,671],[1464,704],[1450,745],[1402,765],[1430,793],[1393,815],[1314,823],[1339,793],[1349,757],[1370,735],[1381,700],[1430,681]]
]:[
 [[825,72],[872,72],[900,96],[865,118],[861,150],[908,168],[847,183],[786,174],[824,145],[800,120],[844,97]],
 [[791,275],[861,260],[898,290],[873,332],[926,365],[968,388],[929,424],[915,473],[879,509],[889,550],[879,574],[774,570],[774,530],[802,483],[801,449],[838,406],[816,371],[791,343],[803,308]],
 [[746,744],[850,727],[885,760],[875,793],[915,827],[967,868],[966,941],[633,941],[676,905],[700,858],[725,819],[709,785]]
],true);
// Only front-facing bridge stone is restored over characters; open walking deck remains clear.
const occlusionMask=mask(clearing?[]:[[[538,665],[610,647],[697,634],[790,630],[885,635],[961,647],[1016,671],[1013,690],[951,666],[881,652],[793,647],[699,650],[614,663],[544,682]]]);
const canopyMask=mask([[[0,0],[380,0],[318,29],[200,45],[120,83],[0,140]],[[1180,0],[1672,0],[1672,128],[1570,87],[1484,46],[1310,36]],[[0,743],[122,787],[177,859],[282,941],[0,941]],[[1450,877],[1560,808],[1672,764],[1672,941],[1420,941]]],true);
const uniforms={framing:{value:new T.Vector2(1,1)},canopy:{value:canopyMask},photo:{value:null},water:{value:waterMask},time:{value:0},enabled:{value:1}};
const vertex='uniform vec2 framing;varying vec2 uv0;void main(){uv0=(uv-.5)*framing+.5;gl_Position=vec4(position.xy,0.,1.);}';
const bgMaterial=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:vertex,fragmentShader:`uniform sampler2D photo;uniform sampler2D water;uniform sampler2D canopy;uniform float time;uniform float enabled;varying vec2 uv0;
void main(){if(uv0.x<0.||uv0.x>1.||uv0.y<0.||uv0.y>1.){gl_FragColor=vec4(.035,.06,.045,1.);return;}float m=texture2D(water,uv0).r*enabled;float foliage=texture2D(canopy,uv0).r*enabled;vec4 base=texture2D(photo,uv0);float green=smoothstep(.005,.08,base.g-base.r*.85)*smoothstep(.01,.10,base.g-base.b);foliage*=green;
vec2 wave=vec2(sin(uv0.y*150.+time*2.2)+.45*sin(uv0.x*210.-time*1.9),cos(uv0.x*110.+uv0.y*65.-time*2.4));
vec2 sway=vec2(sin(time*1.15+uv0.y*18.)*.0024,cos(time*.8+uv0.x*20.)*.0012)*foliage;
vec2 p=uv0+wave*vec2(.0015,.0022)*m+sway;vec4 c=texture2D(photo,p);
float glint=pow(max(0.,sin(uv0.y*260.+uv0.x*95.+time*3.2)),20.);c.rgb+=m*glint*.042;
float mistBand=exp(-pow((uv0.y-.79-sin(uv0.x*8.+time*.16)*.018)/.035,2.));float wisps=pow(.5+.5*sin(uv0.x*22.-time*.21+sin(uv0.y*45.)),3.);float mist=mistBand*wisps*.075*enabled;c.rgb=mix(c.rgb,vec3(.65,.74,.68),mist);
gl_FragColor=c;
#include <colorspace_fragment>
}`});background.add(new T.Mesh(quad,bgMaterial));

const ready=new T.TextureLoader().loadAsync('./art-direction/forest-clearing-v3.png').then(t=>{if(disposed){t.dispose();return;}t.colorSpace=T.SRGBColorSpace;uniforms.photo.value=t;});return {ready,render(renderer,time,aspect){uniforms.time.value=time;const height=12/aspect;uniforms.framing.value.set(height*aspect/12,height/6.75);renderer.clear();renderer.render(background,screenCamera);renderer.clearDepth();},dispose(){disposed=true;quad.dispose();bgMaterial.dispose();waterMask.dispose();occlusionMask.dispose();canopyMask.dispose();uniforms.photo.value?.dispose();}};}
