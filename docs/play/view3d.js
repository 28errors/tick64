// The replay through the player's eyes. The map is the game's own collision mesh, people and guns are
// from cs_models.js. The enemy is drawn twice: as they are where nothing is in the way (tinted green),
// and as a flat red ghost where something is.
const View3D=(()=>{
const VS=`attribute vec3 p;attribute vec3 k;uniform mat4 m,o;varying vec3 w,q;void main(){vec4 a=o*vec4(p,1.);w=a.xyz;q=k;gl_Position=m*a;}`;
const FS=`#extension GL_OES_standard_derivatives:enable
precision highp float;uniform vec4 c,tint;uniform vec3 eye;uniform float map;varying vec3 w,q;
void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));float d=distance(w,eye);
if(map>.5){float l=.62+.38*abs(n.z)+.20*abs(n.x);
 vec3 g=abs(n.z)>.6?vec3(w.xy,0.):abs(n.x)>abs(n.y)?vec3(w.yz,0.):vec3(w.xz,0.);vec2 u=abs(fract(g.xy/64.)-.5);
 float e=smoothstep(.47,.5,max(u.x,u.y))*clamp(1.-d/1400.,0.,1.);l-=.12*e;
 vec3 b=mix(vec3(.80,.76,.68),vec3(.62,.70,.80),abs(n.x));if(abs(n.z)>.6)b=vec3(.60,.60,.57);
 gl_FragColor=vec4(mix(b*l,vec3(.62,.74,.88),clamp(d/6500.,0.,.6)),1.);}
else{if(dot(n,eye-w)<0.)n=-n;float l=map<-.5?1.:.62+.42*max(n.z,0.)+.20*abs(dot(n,normalize(vec3(.5,.7,.3))));
 gl_FragColor=vec4(mix(c.rgb*q*l,tint.rgb*(.75+.35*l),tint.a),c.a);}}`;
const {SHAPES,LOOK,gun}=CSModels,R=Math.PI/180;
let gl,c,U={},B={},maps={},now=null;
const buf=a=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);return {b,n:a.length/6};};
function init(canvas){c=canvas;gl=c.getContext("webgl",{antialias:true,stencil:true,preserveDrawingBuffer:true});if(!gl)return false;
 gl.getExtension("OES_standard_derivatives");gl.getExtension("OES_element_index_uint");
 const pr=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(h);gl.attachShader(pr,h);}
 gl.bindAttribLocation(pr,0,"p");gl.bindAttribLocation(pr,1,"k");gl.linkProgram(pr);gl.useProgram(pr);for(const n of ["m","o","c","tint","eye","map"])U[n]=gl.getUniformLocation(pr,n);
 gl.enableVertexAttribArray(0);for(const k in SHAPES)B[k]=buf(SHAPES[k]);return true;}
function upload(v,t){const b=gl.createBuffer(),i=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,t,gl.STATIC_DRAW);now=null;return {v:b,i,n:t.length};}
async function load(url){if(maps[url])return maps[url];const b=await (await fetch(url)).arrayBuffer(),[nv,nt]=new Uint32Array(b,0,2);
 const v=gl.createBuffer(),i=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b,8,nv*3),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(b,8+nv*12,nt*3),gl.STATIC_DRAW);return maps[url]={v,i,n:nt*3};}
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
function part(b,m,col=[1,1,1]){if(now!==b){gl.bindBuffer(gl.ARRAY_BUFFER,b.b);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);now=b;}
 gl.uniformMatrix4fv(U.o,false,m);gl.uniform4f(U.c,...col,alpha);gl.uniform4fv(U.tint,tint);gl.drawArrays(gl.TRIANGLES,0,b.n);}
function bone(m,a,b,r,col){const z=sub(b,a),n=unit(z),x=unit(cross(Math.abs(n[2])>.9?[1,0,0]:[0,0,1],n)),y=cross(n,x);part(B.limb,mul(m,mat(x.map(v=>v*r),y.map(v=>v*r),z,a)),col);}
// the middle joint of two bones of length p and q, bent toward `to`
function joint(a,b,p,q,to){const d=sub(b,a),l=Math.min(len(d),p+q-.01),n=unit(d),k=(l*l+p*p-q*q)/(2*l),h=Math.sqrt(Math.max(p*p-k*k,0)),t=unit(sub(to,n.map(v=>v*dot(to,n))));return add(add(a,n,k),t,h);}
const gunBuf=g=>B[g.key]||(B[g.key]=buf(g.make().get()));
function flash(m,g,size){const k=tint,a=gl.isEnabled(gl.DEPTH_TEST);tint=[0,0,0,0];gl.uniform1f(U.map,-1);part(B.star,mul(m,at(g.muzzle,[size,size,size])),[1,1,1]);gl.uniform1f(U.map,0);tint=k;}
// P: x y z yaw pitch duck ct gun move:[dx,dy] (share of running speed, world) step (walk phase) shot (ticks since)
// P.fall: seconds since they died, P.away: the way they go down. Knees first, then over, and they stay there
const lay=a=>mul(turn(Math.PI/2),mul(tip(a),turn(-Math.PI/2)));
function person(P,ghost){const dead=P.fall>=0,q=dead?Math.min(1,P.fall/.95):0,over=q*q*(3-2*q),sink=Math.sin(Math.PI*Math.min(1,q*1.1))*.75;
 const L=P.ct?LOOK.ct:LOOK.t,d=dead?Math.max((P.duck||0)*(1-over),sink):P.duck||0,feet=at([P.x,P.y,P.z+5*over]),m=dead?mul(feet,mul(turn(P.away),mul(tip(over*1.5),turn(P.yaw*R-P.away)))):mul(feet,turn(P.yaw*R)),g=gun(P.gun),pit=Math.max(-60,Math.min(60,P.pitch||0))*R;
 const hip=37-17*d,C=Math.cos(P.yaw*R),S=Math.sin(P.yaw*R),mv=P.move||[0,0],fx=mv[0]*C+mv[1]*S,fy=-mv[0]*S+mv[1]*C,go=Math.min(1,Math.hypot(fx,fy));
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
 if(!ghost&&P.shot>=0&&P.shot<=3&&(g.kind==="rifle"||g.kind==="pistol"))flash(gm,g,5);}
function myGun(S){ // the gun in the player's own hands
 const V=S.view,g=gun(V.gun),{f,r,u}=axes(S.yaw,S.pitch),kick=V.shot>=0&&V.shot<12?1-V.shot/12:0,bob=V.go?Math.sin(V.step||0)*.25*V.go:0,l=r.map(v=>-v);
 const base=mat(f,l,u,S.eye),o=g.kind==="rifle"?[15-kick*2.2,-5.6+bob,-6.2+kick*.3-Math.abs(bob)]:g.kind==="pistol"?[19-kick*2,-4.6+bob,-5.4+kick*.6-Math.abs(bob)]:g.kind==="bomb"?[17,0,-8.5+bob]:[17,-7+bob,-6.6-Math.abs(bob)];
 const m=mul(base,mul(at(o),g.kind==="knife"?mul(turn(.75),tip(-.8)):g.kind==="nade"?mul(turn(.3),tip(-.1)):g.kind==="bomb"?tip(.5):mul(turn(.045),tip(-kick*(g.kind==="pistol"?.16:.05))))),L=V.ct?LOOK.ct:LOOK.t;
 gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(U.m,false,camera(S.eye,S.yaw,S.pitch,54,S.asp,.5,400));
 part(gunBuf(g),m);const hand=(h,from)=>{bone(m,from,h,2.3,L.cloth);part(B.ball,mul(m,at(h,[2,1.5,1.7])),L.glove);};
 const own=(h,from)=>{const p=sub(add(add(S.eye,f,from[0]),add(l.map(v=>v*from[1]),u,from[2])),[m[12],m[13],m[14]]);hand(h,[0,1,2].map(i=>dot(p,[m[i*4],m[i*4+1],m[i*4+2]])));};
 if(g.kind==="knife"||g.kind==="nade")own(g.kind==="nade"?[-.5,-.2,-.6]:[-.6,0,0],[4,-10,-15]);else if(g.kind==="bomb"){own([0,-3.6,0],[4,-12,-15]);own([0,3.6,0],[4,12,-15]);}else hand([-.9,0,-1.9],[-15,-5,-10]);if(g.kind==="rifle")hand([g.fore,.4,-.2],[-6,11,-13]);else if(g.kind==="pistol")hand([-.4,1.1,-2.4],[-14,10,-11]);
 if(V.shot>=0&&V.shot<=3&&(g.kind==="rifle"||g.kind==="pistol"))flash(m,g,3.4);}
// S: {eye,yaw,pitch,fov,mesh,people,smokes,view}
function draw(S){const [vx,vy,vw,vh]=S.box||[0,0,c.width,c.height];S.asp=vw/vh;now=null;tint=[0,0,0,0];alpha=1;gl.viewport(vx,vy,vw,vh);gl.enable(gl.SCISSOR_TEST);gl.scissor(vx,vy,vw,vh);gl.clearColor(.62,.74,.88,1);gl.clearStencil(0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.uniformMatrix4fv(U.m,false,camera(S.eye,S.yaw,S.pitch,S.fov,S.asp));gl.uniform3fv(U.eye,S.eye);
 if(S.mesh){gl.bindBuffer(gl.ARRAY_BUFFER,S.mesh.v);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.disableVertexAttribArray(1);gl.vertexAttrib3f(1,1,1,1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,S.mesh.i);gl.uniformMatrix4fv(U.o,false,I);gl.uniform1f(U.map,1);gl.drawElements(gl.TRIANGLES,S.mesh.n,gl.UNSIGNED_INT,0);}
 gl.uniform1f(U.map,0);
 // the ghost, against the walls only, every pixel once
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);gl.depthMask(false);gl.depthFunc(gl.GREATER);
 tint=[.95,.05,.18,1];alpha=.72;for(const P of S.people)if(P.enemy)person(P,true);
 gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);alpha=1;
 for(const P of S.people){tint=P.enemy?[.10,.85,.35,.42]:[0,0,0,0];person(P);}tint=[0,0,0,0];
 gl.enable(gl.BLEND);gl.depthMask(false);alpha=.6;for(const s of S.smokes||[])part(B.ball,at([s[0],s[1],s[2]+50],[140,140,90]),[.86,.87,.88]);alpha=1;gl.depthMask(true);gl.disable(gl.BLEND);
 if(S.view)myGun(S);}
return {init,load,upload,draw};})();
