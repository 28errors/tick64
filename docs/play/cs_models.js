// Low-poly guns and soldiers, drawn by hand for this project. No game files.
// Gun space: x toward the muzzle, z up, the trigger hand at 0,0,0. Inches.
const CSModels=(()=>{
const M=[.27,.28,.30],D=[.13,.13,.14],S=[.52,.54,.57],W=[.56,.31,.14],T=[.66,.56,.38],G=[.37,.43,.26],O=[.34,.36,.29],Y=[.80,.66,.25];
class Mesh{constructor(){this.v=[];}
 tri(a,b,c,k){this.v.push(...a,...k,...b,...k,...c,...k);}
 quad(a,b,c,d,k){this.tri(a,b,c,k);this.tri(a,c,d,k);}
 // a convex side profile [[x,z],...] given a thickness
 P(p,h,k,y=0){const n=p.length;for(let i=1;i<n-1;i++){for(const s of [-h,h])this.tri([p[0][0],y+s,p[0][1]],[p[i][0],y+s,p[i][1]],[p[i+1][0],y+s,p[i+1][1]],k);}
  for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];this.quad([a[0],y-h,a[1]],[b[0],y-h,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]],k);}return this;}
 B(x0,x1,z0,z1,h,k,y=0){return this.P([[x0,z0],[x1,z0],[x1,z1],[x0,z1]],h,k,y);}
 C(x0,x1,z,r,k,y=0,r1=r){const n=10,q=(x,i,r)=>[x,y+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)];for(let i=0;i<n;i++){this.quad(q(x0,i,r),q(x1,i,r1),q(x1,i+1,r1),q(x0,i+1,r),k);this.tri([x0,y,z],q(x0,i,r),q(x0,i+1,r),k);this.tri([x1,y,z],q(x1,i,r1),q(x1,i+1,r1),k);}return this;}
 up(){for(let i=0;i<this.v.length;i+=6){const x=this.v[i];this.v[i]=-this.v[i+2];this.v[i+2]=x;}return this;}   // stands what was lying along x upright
 get(){return new Float32Array(this.v);}}
const grip=(m,k=D)=>m.P([[-1.6,.4],[1.1,.4],[-.2,-4],[-2.8,-4]],.6,k).B(.9,3.2,-1,-.7,.2,M).B(3,3.3,-1,.3,.2,M);
const scope=(m,x0,x1,z,r=.85)=>m.C(x0,x1,z,r*.62,D).C(x1-2.4,x1,z,r*.7,D,0,r).C(x0,x0+2,z,r*.95,D).B(x0+3,x0+3.7,z-1.6,z,.4,D).B(x1-4.2,x1-3.5,z-1.6,z,.4,D);
const sniper=k=>{const m=grip(new Mesh(),k);m.P([[-3,2.4],[-3,.2],[-15,-2.8],[-15,2.2],[-8,2.2]],.9,k).P([[-3,.2],[-3,2.4],[13,2.2],[13,.6]],.95,k).B(-3,9,2,3.2,.7,M);return m;};
const pistol=(len,k,slide,h=1.6)=>new Mesh().P([[-1.9,.8],[1,.8],[.1,-3.8],[-2.6,-3.8]],.6,k).B(-2.4,len,.6,.6+h,.55,slide).B(-.2,len-.6,-.1,.7,.45,k).B(1,3,-1.3,-1,.18,k).B(2.8,3.1,-1.3,.2,.18,k).B(len-.6,len-.2,.6+h,.95+h,.12,D).B(-2.2,-1.7,.6+h,.95+h,.3,D).C(len,len+.25,.6+h*.6,.3,D);
const m4=()=>grip(new Mesh()).B(-4,7.5,.3,2.6,.75,M).B(-4,7.5,2.6,3,.45,D).C(-13,-4,1.7,.6,D).P([[-14,2.6],[-9,2.6],[-9,.9],[-13,-2],[-14,-2]],.7,D).P([[3.6,.4],[6.2,.4],[6.9,-5.6],[4.3,-6]],.5,M);
const smg=()=>grip(new Mesh());
const L={
"AK-47":[()=>grip(new Mesh(),W).C(8,23,1.9,.42,M).C(9,15.5,2.9,.5,M).B(7.5,13.5,.8,2.5,.95,W).B(8.5,13,2.5,3.3,.7,W).B(-5,8,.2,3,.8,M).P([[-4.8,3],[6.5,3],[6,3.6],[-4.2,3.6]],.65,M).P([[3,.4],[6.3,.4],[7.3,-3.4],[4,-3.9]],.5,M).P([[4,-3.9],[7.3,-3.4],[9.2,-6.6],[6.3,-7.9]],.5,M).P([[-5,2.7],[-5,.7],[-14.5,-2.4],[-14.5,1.8]],.75,W).P([[19.4,2],[20.8,2],[20.4,4.2],[20,4.2]],.2,M).B(6.6,7.6,3.4,4.1,.3,M).C(22.5,24,1.9,.6,D),24,1.9,11],
"M4A4":[()=>m4().B(7.5,15.5,.7,2.8,1,D).C(15.5,21,1.8,.4,M).C(21,23,1.8,.55,D).P([[15.6,2],[17,2],[16.6,4.4],[16.1,4.4]],.2,D).B(-2,4.5,3,4.6,.35,D),23,1.8,11],
"M4A1-S":[()=>m4().B(7.5,14.5,.7,2.8,.95,D).C(14.5,17,1.8,.4,M).C(17,26,1.8,.85,D).P([[14.6,2],[16,2],[15.6,4.4],[15.1,4.4]],.2,D).B(-2,4.5,3,4.6,.35,D),26,1.8,11],
"AWP":[()=>scope(sniper(G).C(9,28,2.4,.6,M).C(28,31,2.4,.9,D).B(3.5,7,-2.4,.6,.6,M).P([[6,3],[7,3],[7,.8],[6.4,.8]],.25,S,-1.3),-3,8.5,5.2,1.2),31,2.4,10],
"SSG 08":[()=>scope(sniper(O).C(9,27,2.4,.5,M).C(27,29,2.4,.7,D).B(4,6.6,-1.9,.6,.5,M).P([[4.5,3],[5.5,3],[5.5,1],[5,1]],.2,S,-1.2),-3,7.5,4.9,1.05),29,2.4,9],
"SCAR-20":[()=>scope(grip(new Mesh()).B(-5,14,.4,3.4,.85,T).C(14,27,2.1,.45,M).C(27,29,2.1,.7,D).P([[3.6,.4],[6.6,.4],[7,-4.6],[4,-5]],.6,D).P([[-14,3.2],[-5,3.2],[-5,.8],[-13,-2.4],[-14,-2.4]],.8,T).B(-4,13,3.4,3.8,.4,D),-3,7.5,5.6,1),29,2.1,11],
"G3SG1":[()=>scope(grip(new Mesh()).B(-5,8,.4,3,.85,M).B(8,17,.7,2.8,.9,D).C(17,27,2,.45,M).P([[3.6,.4],[6.6,.4],[7.6,-4.6],[4.6,-5]],.5,M).P([[-15,2.8],[-5,2.8],[-5,.7],[-14,-2.6],[-15,-2.6]],.85,D),-3,7.5,5,1),27,2,12],
"AUG":[()=>grip(new Mesh(),O).P([[-14,3],[6,3],[6,.4],[-5,.2],[-13,-1.8],[-14,-1.8]],.9,O).C(6,18,2,.4,M).C(18,20,2,.6,D).P([[-8,.2],[-5,.2],[-4.4,-5.6],[-7.2,-6]],.5,[.45,.47,.42]).B(7.5,8.8,-3.6,1.6,.5,O).C(-1,5,4.6,.8,D).B(0,4,3,4,.4,O),20,2,8],
"Galil AR":[()=>grip(new Mesh()).B(-5,8,.2,3.2,.8,M).B(8,14.5,.6,2.9,1,D).C(14.5,22,1.8,.42,M).P([[3,.4],[6.3,.4],[7.8,-5.4],[4.6,-6.2]],.5,M).C(-13,-5,2.4,.35,M).P([[-13.6,2.8],[-12.6,2.8],[-12.6,-2.6],[-13.6,-2.6]],.5,M).C(-12.8,-5,.8,.3,M),22,1.8,11],
"MP9":[()=>smg().B(-4,8,.3,3.4,.8,D).C(8,10.5,2.1,.4,M).B(-.9,.9,-7,-3.8,.45,M).B(6,7.2,-2.6,.4,.5,D).C(-11,-4,2.8,.3,M).B(-11.6,-11,-.8,3,.4,M),10.5,2.1,6.6],
"MAC-10":[()=>smg().B(-4,5.5,.3,3.4,.9,M).C(5.5,8,2.2,.5,D).B(-1.1,.8,-7.6,-3.8,.5,M).C(-10,-4,1.2,.25,M).B(-.5,.5,3.4,4,.3,D),8,2.2,4],
"MP7":[()=>smg().B(-5,8,.3,3.4,.8,D).C(8,11,2.1,.4,M).B(-1,.9,-6,-3.8,.45,M).B(5.4,6.6,-2.8,.4,.5,D).C(-11,-5,2.4,.3,M).B(-.5,3,3.4,5,.4,D),11,2.1,6],
"PP-Bizon":[()=>smg().B(-5,7,.3,3,.8,M).C(2.5,14,-.5,1.25,D).C(7,16,1.9,.4,M).C(-12,-5,2,.3,M).B(-12.6,-12,-2,2.4,.5,M),16,1.9,9],
"P90":[()=>new Mesh().P([[-11,3],[7,3],[7,.6],[3,-2.8],[-2,-3.4],[-10.5,-2.6],[-11,-2]],1,D).B(-9,6,3,4,.9,[.45,.40,.30]).C(7,11,1.8,.45,M).B(-1,3,4,5.6,.4,D),11,1.8,4],
"Nova":[()=>grip(new Mesh()).B(-4,7,.3,2.8,.8,D).C(7,24,2.2,.5,M).C(7,20,1,.5,M).C(10,16,1,.95,D).P([[-14.5,2.4],[-4,2.4],[-4,.6],[-14.5,-2.8]],.8,D),24,2.2,13],
"Sawed-Off":[()=>grip(new Mesh(),W).B(-4,6,.3,2.8,.8,M).C(6,15,2.2,.55,M).C(6,14,1,.5,M).C(8,13,1,.95,W),15,2.2,10],
"Negev":[()=>grip(new Mesh()).B(-5,10,.2,3.6,1,M).B(10,15,.8,3,1.1,D).C(15,26,2.2,.5,M).B(3,8,-5.6,.3,1.8,G).P([[-14,3],[-5,3],[-5,.6],[-14,-2.6]],.7,D),26,2.2,11],
"Desert Eagle":[()=>pistol(8.4,M,S,2.1),8.6,1.9,0],"Glock-18":[()=>pistol(6,D,D),6.2,1.6,0],"USP-S":[()=>pistol(5.8,D,M).C(5.8,12.6,1.6,.62,D),12.6,1.6,0],"P2000":[()=>pistol(5.6,D,M),5.8,1.6,0],
"Five-SeveN":[()=>pistol(6.4,D,D),6.6,1.6,0],"P250":[()=>pistol(5.6,D,M),5.8,1.6,0],"CZ75-Auto":[()=>pistol(6.2,D,S).B(3.2,4.4,-3.6,.2,.4,M),6.4,1.6,0],"Dual Berettas":[()=>pistol(6.6,S,S),6.8,1.6,0],
"Tec-9":[()=>pistol(4,D,D).C(3,9.5,1.6,.65,D).B(3.2,4.4,-5,.4,.45,D),9.5,1.6,0],
"R8 Revolver":[()=>new Mesh().P([[-1.9,.8],[.8,.8],[-.4,-3.8],[-3,-3.6]],.6,W).B(-2,3.2,.2,2.6,.55,S).C(.4,3,1.4,1.05,S).C(3,9,2,.45,S).B(3,9,1,1.6,.3,S).B(8.4,8.8,2.4,3,.12,D),9,2,0],
"Zeus x27":[()=>pistol(4.4,Y,Y,1.8),4.6,1.6,0]};
const blade=()=>new Mesh().B(-2.5,1.8,-.5,.5,.35,D).B(1.8,2.2,-.9,.9,.35,M).P([[2.2,-.55],[7.4,-.55],[9.4,.5],[2.2,.6]],.12,S);
const lever=m=>m.C(1.7,2.5,0,.55,S).B(.2,2.5,-1.25,-.95,.28,S);
const nade=()=>lever(new Mesh().C(-1.5,-.6,0,.8,O,0,1.3).C(-.6,.8,0,1.3,O).C(.8,1.7,0,1.3,O,0,.6)).up();
const can=k=>lever(new Mesh().C(-2.2,1.7,0,1.05,[.42,.44,.45]).C(-.6,.4,0,1.1,k)).up();
const bottle=()=>new Mesh().C(-2.6,.8,0,1.15,[.62,.34,.12]).C(.8,1.8,0,1.15,[.62,.34,.12],0,.45).C(1.8,3.2,0,.45,[.62,.34,.12]).C(3.1,4.4,0,.5,[.88,.84,.74],0,.75).up();
L.knife=[blade,0,0,-1];L.grenade=[nade,0,0,-1];L.smoke=[()=>can([.50,.66,.50]),0,0,-1];L.flash=[()=>can([.40,.58,.80]),0,0,-1];L.fire=[bottle,0,0,-1];L.firecan=[()=>can([.85,.40,.16]),0,0,-1];
L.bomb=[()=>new Mesh().B(-3.5,3.5,-3,3,1.3,[.55,.50,.34]).B(-2,2,-1,2,1.5,D),0,0,-1];
const PISTOLS=new Set(["Desert Eagle","Glock-18","USP-S","P2000","Five-SeveN","P250","CZ75-Auto","Dual Berettas","Tec-9","R8 Revolver","Zeus x27"]);
const SAME={"M249":"Negev","SG 553":"Galil AR","FAMAS":"AUG","MP5-SD":"MP7","UMP-45":"MP7","XM1014":"Nova","MAG-7":"Sawed-Off","Molotov":"fire","Incendiary Grenade":"firecan","Smoke Grenade":"smoke","High Explosive Grenade":"grenade","Flashbang":"flash","Decoy Grenade":"grenade","C4 Explosive":"bomb"};
const of=n=>L[n]?n:SAME[n]||(n?"knife":"knife");
const gun=n=>{const k=of(n),g=L[k];return {key:k,make:g[0],muzzle:[g[1],0,g[2]],fore:g[3],kind:k==="knife"?"knife":k==="bomb"?"bomb":g[3]<0?"nade":PISTOLS.has(k)?"pistol":"rifle"};};
// horizontal field of view at 4:3, per zoom step
const ZOOM={"AWP":[40,10],"SSG 08":[40,15],"SCAR-20":[40,15],"G3SG1":[40,15],"AUG":[45,45],"SG 553":[45,45]};
const SCOPED=new Set(["AWP","SSG 08","SCAR-20","G3SG1"]);
// unit shapes for the body, white so they can be coloured
const w=[1,1,1];
const limb=()=>{const m=new Mesh(),n=8,R=[[0,0],[0,.75],[.06,1],[.94,.82],[1,.6],[1,0]],q=(i,j)=>[R[i][1]*Math.cos(j*2*Math.PI/n),R[i][1]*Math.sin(j*2*Math.PI/n),R[i][0]];for(let i=0;i<R.length-1;i++)for(let j=0;j<n;j++)m.quad(q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1),w);return m.get();};
const ball=(a=0,b=1)=>{const m=new Mesh(),P=(i,j)=>{const t=(a+(b-a)*i/8)*Math.PI,f=j*Math.PI/6;return [Math.sin(t)*Math.cos(f),Math.sin(t)*Math.sin(f),Math.cos(t)];};for(let i=0;i<8;i++)for(let j=0;j<12;j++)m.quad(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1),w);return m.get();};
const box=(t=1,s=1)=>{const m=new Mesh(),a=[[-1,-1],[1,-1],[1,1],[-1,1]],lo=a.map(([x,y])=>[x,y,-1]),hi=a.map(([x,y])=>[x*s,y*t,1]);for(let i=0;i<4;i++)m.quad(lo[i],lo[(i+1)%4],hi[(i+1)%4],hi[i],w);m.quad(...lo,w);m.quad(...hi,w);return m.get();};
const star=()=>{const m=new Mesh(),k=[1,.85,.45];for(let i=0;i<7;i++){const a=i*2*Math.PI/7,c=a+.3,d=a-.3;m.tri([0,Math.cos(d)*.3,Math.sin(d)*.3],[0,Math.cos(c)*.3,Math.sin(c)*.3],[.2,Math.cos(a),Math.sin(a)],k);m.tri([0,Math.cos(d)*.25,Math.sin(d)*.25],[0,Math.cos(c)*.25,Math.sin(c)*.25],[2.2,0,0],[1,.95,.7]);}return m.get();};
const SHAPES={limb:limb(),ball:ball(),dome:ball(0,.56),box:box(),chest:box(1.18,.95),taper:box(.8,.8),star:star()};
const LOOK={ct:{cloth:[.22,.29,.40],vest:[.13,.16,.22],pants:[.24,.28,.35],head:[.15,.19,.27],skin:[.82,.62,.48],boot:[.10,.10,.11],glove:[.12,.13,.15],band:[.30,.52,.78]},
 t:{cloth:[.60,.48,.30],vest:[.36,.31,.20],pants:[.42,.38,.30],head:[.20,.19,.18],skin:[.78,.58,.43],boot:[.26,.18,.11],glove:[.30,.22,.14],band:[.80,.50,.16]}};
return {gun,ZOOM,SCOPED,SHAPES,LOOK};})();
