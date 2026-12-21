// The replay through the player's eyes. The map is the game's own collision mesh, people and guns are
// from cs_models.js. The enemy is drawn twice: as they are where nothing is in the way (green when in view, red when not),
// and as a flat red ghost where something is.
const View3D=(()=>{
const VS=`attribute vec3 p;attribute vec3 k;attribute vec3 nr;attribute vec2 uv;uniform mat4 m,o;uniform float walk,wamp;varying vec3 w,q,wn;varying vec2 vUv;void main(){vec3 vp=p;if(wamp>0.){float side=step(0.,vp.y)*3.14159;float sw=sin(walk+side);float t1=clamp((37.-vp.z)/19.,0.,1.),t2=clamp((19.-vp.z)/19.,0.,1.);float a=sw*wamp*.38*t1,c=cos(a),s=sin(a),dx=vp.x,dz=vp.z-37.;vp.x=dx*c+dz*s;vp.z=37.-dx*s+c*dz;float k=-min(0.,sw)*wamp*.55*t2,kc=cos(k),ks=sin(k),kx=-18.*s,kz=37.-18.*c,ex=vp.x-kx,ez=vp.z-kz;vp.x=kx+ex*kc+ez*ks;vp.z=kz-ex*ks+kc*ez;}vec4 a=o*vec4(vp,1.);w=a.xyz;q=k;wn=(o*vec4(nr,0.)).xyz;vUv=uv;gl_Position=m*a;}`;
const FS=`#extension GL_OES_standard_derivatives:enable
precision highp float;uniform vec4 c,tint;uniform vec3 eye;uniform float map,sm,texOn;uniform sampler2D tex;varying vec3 w,q,wn;varying vec2 vUv;
float h21(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
void main(){vec3 fn=normalize(cross(dFdx(w),dFdy(w)));vec3 toEye=eye-w;if(dot(fn,toEye)<0.)fn=-fn;
if(map>.5){
 vec3 sn=fn;vec3 n=fn;float d=length(toEye);   // flat per-face normal: collision brushes are flat faces, so shading is consistent across each quad
 float fk=smoothstep(.55,.8,abs(sn.z));vec3 floorCol=vec3(0.);
 {vec2 u=w.xy/84.;vec2 id=floor(u),f=fract(u);float th=h21(id);
  float seam=smoothstep(0.,.03,f.x)*smoothstep(0.,.03,1.-f.x)*smoothstep(0.,.04,f.y)*smoothstep(0.,.04,1.-f.y);
  float g=vn(w.xy*.045),sand=vn(w.xy*.012);
  vec3 stone=mix(vec3(.76,.69,.56),vec3(.87,.79,.63),th);stone=mix(stone,vec3(.72,.65,.52),g*.20);
  vec3 dune=vec3(.82,.73,.56)*(.88+.14*sand);
  floorCol=mix(dune,stone,smoothstep(.35,.65,sand)*.55);
  floorCol*=mix(.82,1.,seam);
  floorCol*=1.-.08*smoothstep(.45,.5,max(abs(f.x-.5),abs(f.y-.5)));}
 vec3 wallCol=vec3(0.);
 {vec2 wu=abs(sn.x)>abs(sn.y)?vec2(w.y,w.z):vec2(w.x,w.z);float h=w.z;
  float plaster=vn(vec2(wu.x*.018,h*.022)+2.);
  vec3 plasterCol=mix(vec3(.82,.75,.61),vec3(.93,.86,.72),plaster);
  plasterCol*=mix(.94,1.,vn(vec2(wu.x*.045,h*.055)+5.));
  float patch=vn(vec2(wu.x*.008,h*.014)+7.3);
  vec3 brickCol=mix(vec3(.76,.64,.48),vec3(.86,.74,.56),vn(vec2(wu.x*.05,h*.16)+3.));
  wallCol=mix(plasterCol,brickCol,smoothstep(.68,.90,patch)*.45);
  float row=floor(h/26.);vec2 b=vec2(wu.x/52.+mod(row,2.)*.5,h/26.);vec2 bf=fract(b);
  float aa=max(fwidth(wu.x/52.),fwidth(h/26.))*1.2;
  float mortar=1.-smoothstep(0.,max(1.2,aa),min(min(bf.x,1.-bf.x)*52.,min(bf.y,1.-bf.y)*26.));
  wallCol*=1.-.10*mortar;
  wallCol*=mix(.95,1.,h21(floor(b)+3.1));
  float streak=vn(vec2(wu.x*.028,h*.009+4.));wallCol*=mix(.86,1.,smoothstep(.25,.65,streak));
  float band=smoothstep(0.,.10,abs(fract((h+9.)/160.)-.5));wallCol=mix(wallCol*.9,wallCol,band);}
 vec3 albedo=mix(wallCol,floorCol,fk);
 vec3 sun=normalize(vec3(-.35,.55,.76));float diff=max(dot(n,sun),0.);
 vec3 skyC=mix(vec3(.72,.65,.56),vec3(.84,.88,.94),.5+.5*n.z);
 vec3 amb=skyC*.88;
 vec3 lit=albedo*(amb+vec3(1.04,.96,.83)*diff*.42);
 vec3 fogC=vec3(.70,.79,.90);float fog=1.-exp(-d/6200.);
 gl_FragColor=vec4(mix(lit,fogC,fog),1.);}
else{vec3 V=normalize(eye-w);vec3 bq=texOn>.5?texture2D(tex,vUv).rgb:q;vec3 nrm=sm>.5?normalize(wn):fn;if(sm>.5&&dot(nrm,V)<0.)nrm=-nrm;float l=map<-.5?1.:.56+.42*max(nrm.z,0.)+.20*abs(dot(nrm,normalize(vec3(.5,.7,.3))));
 vec3 L=normalize(vec3(.45,.62,.64));vec3 H=normalize(L+V);
 float spec=map<-.5?0.:pow(max(dot(nrm,H),0.),28.)*.30;float rim=pow(1.-max(dot(nrm,V),0.),3.)*.09;
 vec3 col=c.rgb*bq*l+vec3(1.)*spec+bq*rim;
 gl_FragColor=vec4(mix(col,tint.rgb*(.75+.35*l),tint.a),c.a);}}`;
const {SHAPES,LOOK,gun}=CSModels,R=Math.PI/180;
// Real CS2 models, baked to vertex colours and gzip-packed. Loaded for any gun shown; falls back to the built-in model.
const HERE=new URL("data/guns/",document.currentScript.src);
const SLUG={"AK-47":"ak47","M4A4":"m4a4","M4A1-S":"m4a1s","AWP":"awp","SSG 08":"ssg08","SCAR-20":"scar20","G3SG1":"g3sg1","AUG":"aug","Galil AR":"galilar","MP9":"mp9","MAC-10":"mac10","MP7":"mp7","PP-Bizon":"bizon","P90":"p90","Nova":"nova","Sawed-Off":"sawedoff","Negev":"negev","Desert Eagle":"deagle","Glock-18":"glock18","USP-S":"usp_silencer","P2000":"hkp2000","Five-SeveN":"fiveseven","P250":"p250","CZ75-Auto":"cz75a","Dual Berettas":"elite","Tec-9":"tec9","R8 Revolver":"revolver","Zeus x27":"taser","knife":"knife","grenade":"hegrenade","smoke":"smokegrenade","flash":"flashbang","fire":"molotov","firecan":"incendiary","bomb":"c4","__human_ct":"human_ct","__human_t":"human_t","__elite_r":"elite_r","__elite_l":"elite_l"};
const gunReal=new Set(),gunTry=new Set();let lastS=null;
let gl,c,U={},B={},maps={},now=null;
const buf=a=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);return {b,n:a.length/6};};
function init(canvas){c=canvas;gl=c.getContext("webgl",{antialias:true,stencil:true,preserveDrawingBuffer:true});if(!gl)return false;
 gl.getExtension("OES_standard_derivatives");gl.getExtension("OES_element_index_uint");
 const pr=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(h);gl.attachShader(pr,h);}
 gl.bindAttribLocation(pr,0,"p");gl.bindAttribLocation(pr,1,"k");gl.bindAttribLocation(pr,2,"nr");gl.bindAttribLocation(pr,3,"uv");gl.linkProgram(pr);gl.useProgram(pr);for(const n of ["m","o","c","tint","eye","map","sm","tex","texOn","walk","wamp"])U[n]=gl.getUniformLocation(pr,n);gl.uniform1f(U.walk,0);gl.uniform1f(U.wamp,0);
 gl.enableVertexAttribArray(0);gl.disableVertexAttribArray(2);gl.vertexAttrib3f(2,0,0,1);gl.disableVertexAttribArray(3);gl.vertexAttrib2f(3,0,0);gl.uniform1f(U.texOn,0);for(const k in SHAPES)B[k]=buf(SHAPES[k]);return true;}
function vnormals(v,t){const n=new Float32Array(v.length);for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;const ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],wx=v[c]-v[a],wy=v[c+1]-v[a+1],wz=v[c+2]-v[a+2];const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;for(const j of [a,b,c]){n[j]+=nx;n[j+1]+=ny;n[j+2]+=nz;}}for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2]);if(l>1e-9){n[i]/=l;n[i+1]/=l;n[i+2]/=l;}else{n[i]=0;n[i+1]=0;n[i+2]=1;}}return n;}
function upload(v,t){const b=gl.createBuffer(),i=gl.createBuffer(),nb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,t,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,vnormals(v,t),gl.STATIC_DRAW);now=null;return {v:b,i:i,nb:nb,n:t.length};}
async function load(url){if(maps[url])return maps[url];const b=await (await fetch(url)).arrayBuffer(),[nv,nt]=new Uint32Array(b,0,2);
 const v=gl.createBuffer(),i=gl.createBuffer(),nb=gl.createBuffer();const vv=new Float32Array(b,8,nv*3),tt=new Uint32Array(b,8+nv*12,nt*3);
 gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,vv,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,tt,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,vnormals(vv,tt),gl.STATIC_DRAW);return maps[url]={v,i,nb,n:nt*3};}
// ---- matrices: columns x, y, z, origin
const mul=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s;}return o;};
const mat=(x,y,z,o)=>new Float32Array([...x,0,...y,0,...z,0,...o,1]);
const I=mat([1,0,0],[0,1,0],[0,0,1],[0,0,0]);
const at=(o,s=[1,1,1])=>mat([s[0],0,0],[0,s[1],0],[0,0,s[2]],o);
const turn=a=>{const C=Math.cos(a),S=Math.sin(a);return mat([C,S,0],[-S,C,0],[0,0,1],[0,0,0]);};
const tip=a=>{const C=Math.cos(a),S=Math.sin(a);return mat([C,0,-S],[0,1,0],[S,0,C],[0,0,0]);};      // nose down for a > 0
const roll=a=>{const C=Math.cos(a),S=Math.sin(a);return mat([1,0,0],[0,C,S],[0,-S,C],[0,0,0]);};
const ap=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]),len=a=>Math.hypot(...a),unit=a=>{const l=len(a)||1;return a.map(v=>v/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function axes(yaw,pitch){const y=yaw*R,p=pitch*R,f=[Math.cos(y)*Math.cos(p),Math.sin(y)*Math.cos(p),-Math.sin(p)],r=[Math.sin(y),-Math.cos(y),0];return {f,r,u:cross(r,f)};}
function camera(eye,yaw,pitch,fov,asp,N=3,F=16000){const {f,r,u}=axes(yaw,pitch),t=1/Math.tan(fov*R/2),d=a=>-dot(a,eye);
 const X=[...r,d(r)].map(v=>v*t/asp),Y=[...u,d(u)].map(v=>v*t),W=[...f,d(f)],Z=W.map((v,k)=>v*(F+N)/(F-N)-(k===3?2*F*N/(F-N):0));
 const m=new Float32Array(16);for(let k=0;k<4;k++){m[k*4]=X[k];m[k*4+1]=Y[k];m[k*4+2]=Z[k];m[k*4+3]=W[k];}return m;}
// ---- drawing one part
let tint=[0,0,0,0],alpha=1;
function part(b,m,col=[1,1,1]){if(now!==b){gl.bindBuffer(gl.ARRAY_BUFFER,b.b);if(b.smooth){gl.vertexAttribPointer(0,3,gl.FLOAT,false,36,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,36,12);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,36,24);gl.uniform1f(U.sm,1);}else{gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);gl.disableVertexAttribArray(2);gl.vertexAttrib3f(2,0,0,1);gl.uniform1f(U.sm,0);}gl.disableVertexAttribArray(3);gl.vertexAttrib2f(3,0,0);gl.uniform1f(U.texOn,0);now=b;}
 gl.uniformMatrix4fv(U.o,false,m);gl.uniform4f(U.c,...col,alpha);gl.uniform4fv(U.tint,tint);gl.drawArrays(gl.TRIANGLES,0,b.n);}
function partTex(b,m,tex){if(now!==b){gl.bindBuffer(gl.ARRAY_BUFFER,b.b);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.disableVertexAttribArray(1);gl.vertexAttrib4f(1,1,1,1,1);gl.vertexAttribPointer(2,3,gl.FLOAT,false,32,20);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(3,2,gl.FLOAT,false,32,12);gl.enableVertexAttribArray(3);gl.uniform1f(U.sm,1);gl.uniform1f(U.texOn,1);gl.uniform1i(U.tex,0);now=b;}
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniformMatrix4fv(U.o,false,m);gl.uniform4f(U.c,1,1,1,1);gl.uniform4fv(U.tint,tint);gl.drawArrays(gl.TRIANGLES,0,b.n);}
function bone(m,a,b,r,col){const z=sub(b,a),n=unit(z),x=unit(cross(Math.abs(n[2])>.9?[1,0,0]:[0,0,1],n)),y=cross(n,x);part(B.limb,mul(m,mat(x.map(v=>v*r),y.map(v=>v*r),z,a)),col);}
// the middle joint of two bones of length p and q, bent toward `to`
function joint(a,b,p,q,to){const d=sub(b,a),l=Math.min(len(d),p+q-.01),n=unit(d),k=(l*l+p*p-q*q)/(2*l),h=Math.sqrt(Math.max(p*p-k*k,0)),t=unit(sub(to,n.map(v=>v*dot(to,n))));return add(add(a,n,k),t,h);}
function loadRealGun(key){const slug=SLUG[key];if(!slug||gunReal.has(key)||gunTry.has(key))return;gunTry.add(key);
 fetch(new URL(slug+".bin",HERE)).then(r=>{if(!r.ok)throw Error(r.status);return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();}).then(ab=>{
  const dv=new DataView(ab),nv=dv.getUint32(0,true),nt=dv.getUint32(4,true);let o=8;
  const q=new Int16Array(ab,o,nv*3);o+=nv*6;const c=new Uint8Array(ab,o,nv*3);o+=nv*3;const ix=new Uint32Array(ab.slice(o,o+nt*12));o+=nt*12;
  let out;
  if(ab.byteLength>=o+nv*3){
   const nn=new Int8Array(ab,o,nv*3);out=new Float32Array(nt*3*9);for(let i=0,k=0;i<nt*3;i++){const v=ix[i];out[k++]=q[v*3]/100;out[k++]=q[v*3+1]/100;out[k++]=q[v*3+2]/100;out[k++]=c[v*3]/255;out[k++]=c[v*3+1]/255;out[k++]=c[v*3+2]/255;out[k++]=nn[v*3]/127;out[k++]=nn[v*3+1]/127;out[k++]=nn[v*3+2]/127;}
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW);B[key]={b,n:out.length/9,smooth:true};
  }else{
   out=new Float32Array(nt*3*6);for(let i=0,k=0;i<nt*3;i++){const v=ix[i];out[k++]=q[v*3]/100;out[k++]=q[v*3+1]/100;out[k++]=q[v*3+2]/100;out[k++]=c[v*3]/255;out[k++]=c[v*3+1]/255;out[k++]=c[v*3+2]/255;}
   B[key]=buf(out);
  }
  gunReal.add(key);if(lastS)draw(lastS);
 }).catch(e=>console.warn("real gun",key,e.message));}
const armReal=new Set(),armTry=new Set(),ARMS={},ATLAS={t:null,try:0};
function loadAtlas(){if(ATLAS.t||ATLAS.try)return;ATLAS.try=1;const img=new Image();img.onload=()=>{const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);ATLAS.t=tx;if(lastS)draw(lastS);};img.onerror=()=>console.warn("arms atlas failed");img.src=new URL("arms_tex.jpg",HERE).href;}
function loadArm(key){const slug=SLUG[key];if(!slug||armReal.has(key)||armTry.has(key))return;armTry.add(key);
 fetch(new URL("arms_"+slug+".bin",HERE)).then(r=>{if(!r.ok)throw Error(r.status);return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();}).then(ab=>{
  const dv=new DataView(ab),nv=dv.getUint32(0,true),nt=dv.getUint32(4,true),r=[dv.getFloat32(8,true),dv.getFloat32(12,true),dv.getFloat32(16,true)],l=[dv.getFloat32(20,true),dv.getFloat32(24,true),dv.getFloat32(28,true)];let o=32;
  const q=new Int16Array(ab,o,nv*3);o+=nv*6;const uv=new Uint16Array(ab,o,nv*2);o+=nv*4;const ix=new Uint32Array(ab.slice(o,o+nt*12));o+=nt*12;const nn=new Int8Array(ab,o,nv*3);
  const out=new Float32Array(nt*3*8);for(let i=0,k=0;i<nt*3;i++){const v=ix[i];out[k++]=q[v*3]/100;out[k++]=q[v*3+1]/100;out[k++]=q[v*3+2]/100;out[k++]=uv[v*2]/65535;out[k++]=uv[v*2+1]/65535;out[k++]=nn[v*3]/127;out[k++]=nn[v*3+1]/127;out[k++]=nn[v*3+2]/127;}
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW);ARMS[key]={b,n:nt*3,tex:true,r,l};armReal.add(key);if(lastS)draw(lastS);
 }).catch(e=>console.warn("real arm",key,e.message));}
const gunBuf=g=>{if(!gunReal.has(g.key))loadRealGun(g.key);return B[g.key]||(B[g.key]=buf(g.make().get()));};
function flash(m,g,size,mz){const k=tint,a=gl.isEnabled(gl.DEPTH_TEST);tint=[0,0,0,0];gl.uniform1f(U.map,-1);part(B.star,mul(m,at(mz||g.muzzle,[size,size,size])),[1,1,1]);gl.uniform1f(U.map,0);tint=k;}
// P: x y z yaw pitch duck ct gun move:[dx,dy] (share of running speed, world) step (walk phase) shot (ticks since)
// P.fall: seconds since they died, P.away: the way they go down. Knees first, then over, and they stay there
const lay=a=>mul(turn(Math.PI/2),mul(tip(a),turn(-Math.PI/2)));
function person(P,ghost){const dead=P.fall>=0,q=dead?Math.min(1,P.fall/.95):0,over=q*q*(3-2*q),sink=Math.sin(Math.PI*Math.min(1,q*1.1))*.75;
 const L=P.ct?LOOK.ct:LOOK.t,d=dead?Math.max((P.duck||0)*(1-over),sink):P.duck||0,mv=P.move||[0,0],C=Math.cos(P.yaw*R),S=Math.sin(P.yaw*R),fx=mv[0]*C+mv[1]*S,fy=-mv[0]*S+mv[1]*C,go=Math.min(1,Math.hypot(fx,fy)),bob=dead?0:Math.abs(Math.sin(P.step||0))*.7*go,feet=at([P.x,P.y,P.z+5*over+bob]),m=dead?mul(feet,mul(turn(P.away),mul(tip(over*1.5),turn(P.yaw*R-P.away)))):mul(feet,turn(P.yaw*R)),g=gun(P.gun),pit=Math.max(-60,Math.min(60,P.pitch||0))*R;
 const hk=P.ct?"__human_ct":"__human_t";if(!gunReal.has(hk))loadRealGun(hk);
 if(gunReal.has(hk)){
  gl.uniform1f(U.walk,P.step||0);gl.uniform1f(U.wamp,dead?0:go);
  part(B[hk],m);
  gl.uniform1f(U.wamp,0);
  if(!ghost&&!dead)part(gunBuf(g),mul(m,at([13,-2.5,49-14*d])));
  return;
 }
 const hip=37-17*d;
 // legs: a step along the way they're moving, knees forward
 for(const s of [1,-1]){const ph=(P.step||0)+(s>0?0:Math.PI),k=Math.sin(ph)*15*go,up=Math.max(0,Math.cos(ph))*7*go,u=go>.05?[fx/go,fy/go]:[0,0];
  const foot=[(s>0?4:-4)*(1-go)+d*(s>0?7:-9)*(1-go*.6)+k*u[0],s*(5.5+2*d)+k*u[1],3.5+up],h=[0,s*4.2,hip],knee=joint(h,foot,18.5-d*1.5,18-d*1.5,[1,s*.18,0]);
  bone(m,h,knee,4.6,L.pants);bone(m,knee,foot,3.5,L.pants);part(B.ball,mul(m,at(knee,[3.6,3.4,3.6])),L.vest);part(B.taper,mul(m,at([foot[0]+1.8,foot[1],foot[2]-1.6],[5.2,2.3,2.3])),L.boot);}
 const lean=mul(m,mul(at([0,0,hip]),tip((.10+.16*d)+pit*.18)));                       // the upper body, from the hips up
 part(B.taper,mul(lean,at([0,0,1],[4.9,7.2,4.2])),L.pants);part(B.box,mul(lean,at([.2,0,5],[5.2,7.5,1.1])),L.boot);
 part(B.chest,mul(lean,at([0,0,12],[4.6,7.3,8])),L.cloth);part(B.chest,mul(lean,at([.3,0,13],[5.7,7.1,6.2])),L.vest);
 for(const y of [-4,0,4])part(B.box,mul(lean,at([6.2,y,8.6],[1.1,1.6,2.1])),L.vest.map(v=>v*1.35));part(B.box,mul(lean,at([-6.2,0,13.5],[1.8,5,5])),L.vest.map(v=>v*1.2));
 bone(lean,[0,0,19],[1,0,24],2.7,L.skin);
 const hd=mul(lean,mul(at([1.6,0,27]),tip(pit*.75-.10-.16*d)));
 part(B.ball,mul(hd,at([0,0,0],[4.5,3.9,5.1])),P.ct?L.skin:L.head);
 if(P.ct){part(B.dome,mul(hd,at([-.3,0,.8],[5.4,4.9,5.6])),L.head);part(B.box,mul(hd,at([4.2,0,1.2],[.7,3.1,1])),[.08,.09,.10]);part(B.box,mul(hd,at([-.4,0,-.2],[2,4.7,2.4])),L.head);}
 else{part(B.box,mul(hd,at([3.7,0,.9],[.8,2.7,.9])),L.skin);part(B.dome,mul(hd,at([-.2,0,1],[4.9,4.3,4.8])),L.head);part(B.box,mul(hd,at([0,0,2.4],[4.7,4.3,.7])),L.band);}
 // the gun hangs from the shoulders and points where they look
 const kick=P.shot>=0&&P.shot<10?(10-P.shot)/10:0,piv=ap(lean,[0,0,18.5]),A=mul(mul(at(piv),turn(P.yaw*R)),tip(pit-kick*.06)),spot=g.kind==="rifle"?[13-kick,-3.4,1.5]:g.kind==="pistol"?[19-kick,-1,2]:null;
 // a knife is held low with the blade up, a grenade upright by the chest, the bomb in both hands
 const held={knife:[[11,-8,9],[.95,-.75,.5]],nade:[[9.5,-7.5,14.5],[-.12,0,.2]],bomb:[[10.5,0,8],[0,0,0]]}[g.kind];
 const gm=held?mul(lean,mul(at(held[0]),mul(turn(held[1][2]),tip(-Math.max(0,held[1][0]))))):mul(A,at(spot)),inv=p=>{const q=sub(p,[lean[12],lean[13],lean[14]]);return [0,1,2].map(i=>dot(q,[lean[i*4],lean[i*4+1],lean[i*4+2]]));};
 if(dead){const k=Math.min(1,P.fall/.5);part(gunBuf(g),mul(at([P.x+Math.cos(P.yaw*R)*(14+8*k),P.y+Math.sin(P.yaw*R)*(14+8*k),P.z+1.5+48*(1-k*k)]),mul(turn(P.yaw*R+k*.7),lay(k*1.5))));}else part(gunBuf(g),gm);
 const gunlike=g.kind==="rifle"||g.kind==="pistol",rh=dead?[7-9*over,-13-5*over,4+10*over]:gunlike?inv(ap(gm,[-.8,0,-1.8])):g.kind==="bomb"?add(held[0],[0,-3.6,0]):add(held[0],g.kind==="nade"?[-.6,0,-.6]:[0,0,0]),
  lh=dead?[8-8*over,12+6*over,3+15*over]:g.kind==="rifle"?inv(ap(gm,[g.fore,0,.4])):g.kind==="pistol"?inv(ap(gm,[-.4,1,-2.2])):g.kind==="bomb"?add(held[0],[0,3.6,0]):[8,8,6];
 for(const [s,h] of [[-1,rh],[1,lh]]){const a=[.4,s*8.6,18],e=joint(a,h,12,11.5,[-.3,s*.6,-1]);part(B.ball,mul(lean,at(a,[3.5,3.5,3.4])),L.cloth);bone(lean,a,e,3,L.cloth);bone(lean,e,h,2.5,L.cloth);part(B.ball,mul(lean,at(h,[1.9,1.7,1.9])),L.glove);
  if(s>0)part(B.ball,mul(lean,at(add(a,sub(e,a),.5),[3.4,3.4,1.5])),L.band);}
 if(!ghost&&P.shot>=0&&P.shot<=3&&(g.kind==="rifle"||g.kind==="pistol"))flash(gm,g,5,MUZ[SLUG[g.key]]);}
// Real CS2 viewmodel placement: every gun model's weapon_offset node sits on the viewmodel's wpn bone,
// sampled from the same idle pose the arm meshes were baked from. [x axis, y axis, z axis, origin] in inches.
const GUNM={"ak47":[[0.9999,0.0003,-0.0121],[0.0002,0.9993,0.0366],[0.0121,-0.0366,0.9993],[11.755,-4.877,-5.416]],"m4a4":[[1.0,0.0049,-0.0029],[-0.0048,0.9994,0.0339],[0.003,-0.0339,0.9994],[-1.107,-4.737,-15.919]],"m4a1s":[[1.0,0.0049,-0.0029],[-0.0048,0.9994,0.0339],[0.003,-0.0339,0.9994],[13.683,-5.118,-8.293]],"awp":[[1.0,-0.0034,0.0009],[0.0034,0.9998,0.0211],[-0.001,-0.0211,0.9998],[11.454,-4.684,-12.238]],"ssg08":[[1.0,-0.0034,0.0009],[0.0034,0.9998,0.0211],[-0.001,-0.0211,0.9998],[12.407,-5.641,-8.054]],"scar20":[[0.9999,-0.0141,0.0088],[0.0139,0.9996,0.023],[-0.0091,-0.0229,0.9997],[0.204,-4.619,-16.734]],"g3sg1":[[1.0,-0.0034,0.001],[0.0034,0.9998,0.021],[-0.0011,-0.021,0.9998],[1.907,-4.677,-9.679]],"aug":[[0.9999,-0.0,0.0139],[0.0,1.0,0.0],[-0.0139,-0.0,0.9999],[12.57,-3.592,-6.415]],"galilar":[[1.0,-0.0001,-0.0013],[0.0001,1.0,0.0],[0.0013,-0.0,1.0],[10.102,-5.325,-6.734]],"mp9":[[1.0,-0.0026,-0.0015],[0.0026,0.9998,0.0185],[0.0015,-0.0185,0.9998],[9.857,-4.608,-7.608]],"mac10":[[1.0,-0.0019,-0.0009],[0.0019,0.9998,0.0205],[0.0009,-0.0205,0.9998],[15.099,-6.049,-6.628]],"mp7":[[1.0,-0.0019,-0.0009],[0.002,0.9998,0.0202],[0.0008,-0.0202,0.9998],[18.761,-5.205,-5.22]],"bizon":[[1.0,0.0,-0.0001],[0.0,1.0,0.0],[0.0001,-0.0,1.0],[14.573,-5.075,-5.334]],"p90":[[1.0,-0.0023,-0.0026],[0.0022,0.9999,-0.0119],[0.0026,0.0119,0.9999],[7.318,-5.247,-7.546]],"nova":[[1.0,-0.0,-0.0003],[0.0,1.0,-0.0074],[0.0003,0.0074,1.0],[12.587,-4.316,-8.006]],"sawedoff":[[1.0,-0.0,-0.0003],[-0.0,1.0,-0.0074],[0.0003,0.0074,1.0],[12.517,-4.328,-4.272]],"negev":[[0.9999,0.0069,0.0086],[-0.0071,0.9997,0.0226],[-0.0085,-0.0226,0.9997],[21.321,-7.626,-8.859]],"deagle":[[0.9999,-0.0061,-0.0112],[0.006,0.9999,-0.0085],[0.0113,0.0084,0.9999],[15.246,-3.819,-4.969]],"glock18":[[0.9999,0.0001,-0.0112],[-0.0001,1.0,-0.0001],[0.0112,0.0001,0.9999],[15.358,-2.805,-4.451]],"usp_silencer":[[0.9999,0.0001,-0.0112],[-0.0001,1.0,-0.0001],[0.0112,0.0001,0.9999],[11.483,-2.806,-5.247]],"hkp2000":[[0.9999,0.0001,-0.0112],[-0.0001,1.0,-0.0001],[0.0112,0.0001,0.9999],[12.151,-2.806,-5.163]],"fiveseven":[[0.9999,-0.0054,-0.0112],[0.0053,1.0,-0.0057],[0.0112,0.0057,0.9999],[15.717,-2.827,-8.302]],"p250":[[0.9999,-0.0054,-0.0112],[0.0053,1.0,-0.0057],[0.0112,0.0057,0.9999],[13.293,-2.807,-6.668]],"cz75a":[[1.0,-0.0,-0.0002],[-0.0,1.0,-0.0002],[0.0002,0.0002,1.0],[13.498,-2.81,-6.796]],"tec9":[[1.0,-0.002,-0.001],[0.002,0.9998,0.0204],[0.0009,-0.0204,0.9998],[11.178,-4.976,-9.333]],"revolver":[[0.9999,0.011,-0.0032],[-0.011,0.9999,0.0023],[0.0032,-0.0022,1.0],[14.333,-3.662,-5.885]],"taser":[[0.9999,0.0001,-0.0107],[-0.0001,1.0,0.0001],[0.0107,-0.0001,0.9999],[15.806,-2.847,-8.175]],"elite_r":[[0.9948,0.0908,0.0471],[-0.0891,0.9953,-0.0366],[-0.0502,0.0322,0.9982],[13.999,-4.107,-6.341]],"elite_l":[[0.9954,-0.0891,0.0344],[0.0854,0.9917,0.0964],[-0.0427,-0.0931,0.9947],[13.7,4.38,-6.223]]};
const MUZ={"ak47":[25.95,0.0,2.15],"m4a4":[36.62,0.02,12.66],"m4a1s":[33.63,0.06,4.74],"awp":[43.42,-0.03,8.79],"ssg08":[36.28,0.07,4.65],"scar20":[45.38,0.03,11.92],"g3sg1":[42.93,0.02,5.44],"aug":[18.2,-0.02,3.45],"galilar":[26.17,0.0,3.03],"mp9":[12.71,0.07,5.24],"mac10":[13.32,0.01,3.2],"mp7":[7.96,0.0,1.32],"bizon":[18.08,-0.02,2.04],"p90":[16.27,0.0,4.48],"nova":[28.9,0.0,4.33],"sawedoff":[21.64,0.0,1.22],"negev":[26.1,0.0,4.85],"deagle":[8.77,-0.04,4.07],"glock18":[6.22,0.0,2.0],"usp_silencer":[19.13,-0.01,4.02],"hkp2000":[8.9,0.0,3.22],"fiveseven":[6.22,0.0,6.56],"p250":[8.18,0.0,4.76],"cz75a":[10.52,0.03,5.13],"tec9":[16.59,0.0,5.67],"revolver":[14.52,0.0,-1.08],"taser":[7.21,0.0,5.1],"elite_r":[9.84,0.02,4.16],"elite_l":[9.84,0.0,4.16]};
function myGun(S){ // the gun in the player's own hands
 const V=S.view,g=gun(V.gun),{f,r,u}=axes(S.yaw,S.pitch),kick=V.shot>=0&&V.shot<12?1-V.shot/12:0,bob=V.go?Math.sin(V.step||0)*.25*V.go:0,l=r.map(v=>-v);
 const base=mat(f,l,u,S.eye),realArm=g.kind==="rifle"||g.kind==="pistol",dual=g.key==="Dual Berettas",GM=realArm?GUNM[dual?"elite_r":SLUG[g.key]]:null,GL=dual?GUNM.elite_l:null;
 if(realArm&&!armReal.has(g.key))loadArm(g.key);if(realArm)loadAtlas();if(dual){if(!gunReal.has("__elite_r"))loadRealGun("__elite_r");if(!gunReal.has("__elite_l"))loadRealGun("__elite_l");}
 let m,armM,mL=null;
 if(GM){const piv=GM[3],dx=g.kind==="pistol"?-kick*2:-kick*2.2,dz=g.kind==="pistol"?kick*.6-Math.abs(bob):kick*.3-Math.abs(bob),pr=at(piv),D=mul(at([dx,bob,dz]),mul(pr,mul(tip(-kick*(g.kind==="pistol"?.16:.05)),at(piv.map(v=>-v)))));armM=mul(base,D);m=mul(armM,mat(GM[0],GM[1],GM[2],GM[3]));if(GL)mL=mul(armM,mat(GL[0],GL[1],GL[2],GL[3]));}
 else{m=mul(base,mul(at(g.kind==="bomb"?[17,0,-8.5+bob]:[17,-7+bob,-6.6-Math.abs(bob)]),g.kind==="knife"?mul(turn(.75),tip(-.8)):g.kind==="nade"?mul(turn(.3),tip(-.1)):tip(.5)));armM=base;}
 const L=V.ct?LOOK.ct:LOOK.t;
 gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(U.m,false,camera(S.eye,S.yaw,S.pitch,60,S.asp,.5,400));
 if(dual){if(gunReal.has("__elite_r"))part(B["__elite_r"],m);if(gunReal.has("__elite_l")&&mL)part(B["__elite_l"],mL);}
 else part(gunBuf(g),m);
 if(realArm&&ARMS[g.key]&&ATLAS.t)partTex(ARMS[g.key],armM,ATLAS.t);
 else {
 const cuff=h=>part(B.ball,mul(m,at(h,[1.45,1.15,1.35])),L.glove);
 const fingers=(h,along)=>{for(let i=0;i<4;i++){const o=along==="x"?[h[0]+.45+(i-1.5)*.25,h[1]-.05,h[2]-.5]:[h[0]+.7,h[1]+.15,h[2]-.05-i*.42];part(B.ball,mul(m,at(o,along==="x"?[.22,.72,.34]:[.72,.36,.28])),L.glove);}part(B.ball,mul(m,at([h[0]+.25,h[1]-.52,h[2]+.5],[.55,.4,.75])),L.glove);};
 const hand=(h,from,along)=>{bone(m,from,h,1.35,L.cloth);cuff(h);const ga=g.kind==="rifle"||g.kind==="pistol";if(ga)fingers(h,along);};
 const own=(h,from,along)=>{const p=sub(add(add(S.eye,f,from[0]),add(l.map(v=>v*from[1]),u,from[2])),[m[12],m[13],m[14]]);hand(h,[0,1,2].map(i=>dot(p,[m[i*4],m[i*4+1],m[i*4+2]])),along);};
 if(g.kind==="knife"||g.kind==="nade")own(g.kind==="nade"?[-.5,-.2,-.6]:[-.6,0,0],[4,-10,-15],"z");else if(g.kind==="bomb"){own([0,-3.6,0],[4,-12,-15],"z");own([0,3.6,0],[4,12,-15],"z");}else hand([-.9,0,-1.9],[-15,-5,-10],"z");if(g.kind==="rifle")hand([g.fore,.4,-.2],[-6,11,-13],"x");else if(g.kind==="pistol")hand([-.4,1.1,-2.4],[-14,10,-11],"x");
 }
 if(V.shot>=0&&V.shot<=3&&(g.kind==="rifle"||g.kind==="pistol"))flash(m,g,3.4,MUZ[dual?"elite_r":SLUG[g.key]]);}
// S: {eye,yaw,pitch,fov,mesh,people,smokes,view}
function draw(S){lastS=S;const [vx,vy,vw,vh]=S.box||[0,0,c.width,c.height];S.asp=vw/vh;now=null;tint=[0,0,0,0];alpha=1;gl.viewport(vx,vy,vw,vh);gl.enable(gl.SCISSOR_TEST);gl.scissor(vx,vy,vw,vh);gl.clearColor(.62,.74,.88,1);gl.clearStencil(0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.uniformMatrix4fv(U.m,false,camera(S.eye,S.yaw,S.pitch,S.fov,S.asp));gl.uniform3fv(U.eye,S.eye);
 if(S.mesh){gl.bindBuffer(gl.ARRAY_BUFFER,S.mesh.v);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.disableVertexAttribArray(1);gl.vertexAttrib3f(1,1,1,1);gl.enableVertexAttribArray(2);gl.bindBuffer(gl.ARRAY_BUFFER,S.mesh.nb);gl.vertexAttribPointer(2,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,S.mesh.i);gl.uniformMatrix4fv(U.o,false,I);gl.uniform1f(U.map,1);gl.drawElements(gl.TRIANGLES,S.mesh.n,gl.UNSIGNED_INT,0);gl.disableVertexAttribArray(2);gl.vertexAttrib3f(2,0,0,1);}
 gl.uniform1f(U.map,0);now=null;
 // the ghost, against the walls only, every pixel once
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);gl.depthMask(false);gl.depthFunc(gl.GREATER);
 tint=[.95,.05,.18,1];alpha=.72;for(const P of S.people)if(P.enemy)person(P,true);
 gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);alpha=1;
 for(const P of S.people){tint=P.enemy?P.seen?[.37,.94,.64,.60]:[.98,.08,.12,.62]:[0,0,0,0];person(P);}tint=[0,0,0,0];
 gl.enable(gl.BLEND);gl.depthMask(false);alpha=.6;for(const s of S.smokes||[])part(B.ball,at([s[0],s[1],s[2]+50],[140,140,90]),[.86,.87,.88]);alpha=1;gl.depthMask(true);gl.disable(gl.BLEND);
 if(S.view)myGun(S);}
return {init,load,upload,draw};})();
