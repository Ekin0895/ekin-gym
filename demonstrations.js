"use strict";
// Original 3D geometry. No external video frames or third-party assets.
const demoNames={arm:"curl",row2:"row"};
function demonstration(id){
 const title=EX[id].name;
 return `<div class="demo" data-move="${id}">
   <canvas width="720" height="405" aria-label="Illustration du mouvement · ${title}"></canvas>
   <button class="demoView" aria-label="Changer d’angle" aria-pressed="false" onclick="toggleDemo(this,'alternate')">↻ Vue</button>
   <button class="demoRate" aria-label="Ralenti" aria-pressed="false" onclick="toggleDemo(this,'slow')">1×</button>
   ${id==="legpress"?'<button class="demoVariant" aria-label="Presse à 45°, passer à la presse horizontale" onclick="toggleDemo(this,\'variant\')">45° ⇄</button>':""}
   ${id==="arm"?'<button class="demoVariant" onclick="toggleDemo(this,\'variant\')">Curl ⇄</button>':""}
   <button class="demoPlay" aria-label="Lecture ou pause" onclick="toggleDemo(this)"></button>
   <div class="demoTime"></div>
 </div>`
}
const poses=new WeakMap();
function toggleDemo(button,key="paused"){
 const el=button.closest(".demo"),state=poses.get(el);
 if(!state)return;
 state[key]=!state[key];
 if(key!=="paused")button.setAttribute("aria-pressed",String(state[key]));
 if(key==="variant"){
  if(el.dataset.move==="legpress"){
   el.querySelector("canvas").dataset.variant=state.variant?"horizontal":"inclined";
   button.textContent=state.variant?"Horiz. ⇄":"45° ⇄";
   button.setAttribute("aria-label",state.variant?"Presse horizontale, passer à 45°":"Presse à 45°, passer à la presse horizontale")
  }else{
   el.querySelector("canvas").dataset.variant=state.variant?"triceps":"curl";
   button.textContent=state.variant?"Triceps ⇄":"Curl ⇄";
  }
 }
 if(key==="slow")button.textContent=state.slow?"0,5×":"1×";
 state.last=performance.now();state.redraw=true;runDemos();
}
let demoFrame=0;
function runDemos(){
 if(!demoFrame)demoFrame=requestAnimationFrame(drawDemos)
}
function drawDemos(now){
 demoFrame=0;
 if(document.hidden)return;
 const visible=document.querySelector("#exerciseSheet.open .demo")||document.querySelector("#liveSession.open .demo");
 if(!visible||document.querySelector("#timerScreen.open,#finishSheet.open,#queue.open"))return;
 let state=poses.get(visible);
 if(!state){
  state={last:now,time:limitedMotion()?1050:0,redraw:true,paused:limitedMotion()};
  poses.set(visible,state);
 }
 if(!state.paused||state.redraw){
  if(now-state.last>=32||state.redraw){
   if(!state.paused)state.time=(state.time+Math.min(90,now-state.last)*(state.slow ? .5 : 1))%4200;
   state.last=now;
   const t=state.time/4200, u=t<.44?t/.44:1-(t-.44)/.56;
   drawAthlete(visible.querySelector("canvas"),visible.dataset.move,(1-Math.cos(u*Math.PI))/2,state.alternate);
   visible.querySelector(".demoTime").style.transform="scaleX("+t+")";
   if(state.redraw){
    const button=visible.querySelector(".demoPlay");
    button.innerHTML=state.paused?iconSvg("play"):'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    button.setAttribute("aria-label",state.paused?"Lire la démo":"Mettre en pause");
    state.redraw=false;
   }
  }
  if(!state.paused)runDemos()
 }
}
document.addEventListener("visibilitychange",runDemos);
new MutationObserver(runDemos).observe(document.body,{subtree:true,attributes:true,attributeFilter:["class"],childList:true});

// Orthographic projection and depth buffer. All positions are in cm:
// X forward, Y up, Z across the machine. Also works without WebGL.
const plus=([x,y,z],a,b,d=0)=>[x+a,y+b,z+d];
const sub3=(a,b)=>a.map((v,i)=>v-b[i]);
const norm3=a=>Math.hypot(...a);
const unit3=a=>{const d=norm3(a)||1;return a.map(x=>x/d)};
const cross3=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const along3=(p,v,d)=>p.map((x,i)=>x+v[i]*d);
const between3=(a,b,t)=>along3(a,sub3(b,a),t);
const rad=a=>a*Math.PI/180;
const arc3=(p,r,a)=>plus(p,r*Math.cos(rad(a)),r*Math.sin(rad(a)));
// Position the pivot on the perpendicular bisector so the lever stays rigid.
function lever3(anchor,start,end,t){
 const path=unit3(sub3(end,start));
 const delta=sub3(between3(start,end,.5),anchor);
 const pivot=along3(anchor,path,delta.reduce((d,q,i)=>d+q*path[i],0));
 const radius=norm3(sub3(start,pivot));
 return [pivot,along3(pivot,unit3(sub3(between3(start,end,t),pivot)),radius)]
}
function joint3(a,b,r,s,pole){
 const v=sub3(b,a),d=norm3(v),n=unit3(v),x=(r*r+d*d-s*s)/(2*d);
 const axis=unit3(cross3(n,cross3(pole,n)));
 return along3(along3(a,n,x),axis,Math.sqrt(Math.max(0,r*r-x*x)))
}
const demoBuffers=new WeakMap();
function studioRenderer(canvas,angle,pitch,center,height){
 const ctx=canvas.getContext("2d"),W=canvas.width,H=canvas.height;
 if(!demoBuffers.has(canvas))demoBuffers.set(canvas,{frame:ctx.createImageData(W,H),depth:new Float32Array(W*H)});
 const {frame,depth}=demoBuffers.get(canvas),pixels=frame.data;
 pixels.fill(0);depth.fill(-Infinity);
 const u=rad(angle),v=rad(pitch),sx=Math.sin(u),cx=Math.cos(u),sy=Math.sin(v),cy=Math.cos(v),scale=H/height;
 function rotate([x,y,z]){
  const d=x*sx+z*cx;
  return [x*cx-z*sx,y*cy-d*sy,y*sy+d*cy]
 }
 function vertex(p,n){
  const [x,y,z]=rotate(sub3(p,center)),[i,j,k]=rotate(n);
  const light=.59+.51*Math.max(0,-.43*i+.71*j+.55*k)+.20*Math.pow(1-Math.abs(k),3)+.13*Math.max(0,i);
  return [W/2+x*scale,H/2-y*scale,z,light]
 }
 function triangle([x,y,z,l],[x1,y1,z1,l1],[x2,y2,z2,l2],rgb){
  const a=x1-x,b=y1-y,c=x2-x,d=y2-y,det=a*d-b*c;
  if(Math.abs(det)<.001)return;
  const left=Math.max(0,Math.ceil(Math.min(x,x1,x2))),right=Math.min(W-1,Math.floor(Math.max(x,x1,x2)));
  const top=Math.max(0,Math.ceil(Math.min(y,y1,y2))),bottom=Math.min(H-1,Math.floor(Math.max(y,y1,y2)));
  const du=d/det,dv=-b/det,R=rgb>>16,G=rgb>>8&255,B=rgb&255;
  for(let j=top;j<=bottom;j++){
   let f=(left-x)*du-(j-y)*c/det,g=(left-x)*dv+(j-y)*a/det;
   for(let i=left;i<=right;i++,f+=du,g+=dv){
    if(f<-.00001||g<-.00001||f+g>1.00001)continue;
    const idx=j*W+i,h=z+f*(z1-z)+g*(z2-z);
    if(h<=depth[idx])continue;
    depth[idx]=h;
    const m=l+f*(l1-l)+g*(l2-l),q=idx*4;
    pixels[q]=R*m;pixels[q+1]=G*m;pixels[q+2]=B*m;pixels[q+3]=255
   }
  }
 }
 // Loft elliptical sections along a bone or a machine part.
 function mesh(a,b,profile,color,width=1,N=12){
  const axis=unit3(sub3(b,a)),len=norm3(sub3(b,a));
  const e=unit3(cross3(Math.abs(axis[2])>.94?[0,1,0]:[0,0,1],axis)),f=cross3(axis,e);
  let prev;
  profile.forEach(([t,r],i)=>{
   const p=between3(a,b,t),lo=profile[Math.max(0,i-1)],hi=profile[Math.min(i+1,profile.length-1)];
   const slope=(lo[1]-hi[1])/Math.max(.001,len*(hi[0]-lo[0])),ring=[];
   for(let j=0;j<N;j++){
    const theta=(j+.5)*2*Math.PI/N,x=Math.cos(theta),y=Math.sin(theta);
    const normal=unit3(along3(along3(e.map(q=>q*x),f,y/width),axis,slope));
    ring.push(vertex(along3(along3(p,e,x*r),f,y*r*width),normal))
   }
   if(prev)for(let j=0;j<N;j++){
    const k=(j+1)%N;
    triangle(prev[j],prev[k],ring[j],color);triangle(ring[j],prev[k],ring[k],color)
   }
   prev=ring
  })
 }
 function rod(a,b,r,col,width=1,box=false){
  mesh(a,b,[[0,0],[.001,r],[.999,r],[1,0]],col,width,box?4:10)
 }
 function oval(p,x,y,z,col){mesh(plus(p,0,-y),plus(p,0,y),[[0,0],[.08,.54*x],[.25,.87*x],[.5,x],[.75,.87*x],[.92,.54*x],[1,0]],col,z/x)}
 function finish(){
  ctx.putImageData(frame,0,0);
  ctx.save();ctx.globalCompositeOperation="destination-over";
  const y=H*(.5+center[1]*cy/height);
  ctx.translate(W/2,y);ctx.scale(W*.39,H*.045);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,"#000b");g.addColorStop(1,"#0000");
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 return {mesh,rod,oval,finish}
}

function drawAthlete(canvas,key,t,alternate=false){
 const id=key==="arm"&&canvas.dataset.variant==="triceps"?"triceps":demoNames[key]||key;
 const leg=id==="legpress",hack=id==="hack",hip=id==="hip",standing=id==="triceps",lat=id==="lat",raise=id==="lateral",shoulder=id==="shoulder",incline=id==="incline",row=id==="row",curl=id==="curl",crunch=id==="crunch",ham=id==="legcurl";
 const diagonal=leg&&canvas.dataset.variant!=="horizontal";
 const [yaw,height,x,pitch]=({
  legpress:diagonal?[12,158,20,5]:[-19,137,19,7],hack:[-12,178,-15,6],hip:[-15,129,0,6],triceps:[14,210,14,7],
  lat:[-38,207,0,5],lateral:[69,169,0,7],shoulder:[59,198,0,8],
  incline:[-19,194,-5,7],chest:[18,178,4,8],curl:[13,169,12,8],legcurl:[-19,170,25,7],
  row:[-24,171,24,7],crunch:[17,169,16,6]
 })[id];
 const {mesh,rod,oval,finish}=studioRenderer(canvas,alternate?(diagonal?-31:Math.abs(yaw)>48?16:leg||hack||hip?34:lat||standing?45:66):yaw,pitch,[x,height*.46,0],height);
 const steel=0x9ca6b7,frame=0x677185,pad=0x3e4659,rubber=0x242936,trim=0xff722c,skin=0xffbc8e,
 shorts=0x343b4d,shirt=0xff6725,white=0xf5f6ff;
 const tube=(a,b,r=2.6,c=frame)=>rod(a,b,r,c,1,true);
 const across=(p,z,r,col)=>rod(plus(p,0,0,-z),plus(p,0,0,z),r,col);
 const padAt=(p,q,w=17,r=5.5)=>rod(p,q,r*1.41,pad,w/r,true);
 const pivot=(p,r=5)=>{across(p,4,r,rubber);across(p,4.4,r*.56,steel);across(p,4.8,r*.26,trim)};
 const weight=(p,f)=>{rod(p,plus(p,0,0,13*f),2.3,steel);rod(p,plus(p,0,0,6*f),14,rubber);rod(p,plus(p,0,0,6.4*f),9,pad);rod(p,plus(p,0,0,7*f),5,trim)};
 function rack(x,y,z){
  const base=[x,0,z];
  for(const a of [-10,10])tube(plus(base,a,0),plus(base,a,y),3);
  tube(plus(base,-10,y),plus(base,10,y),4);tube(plus(base,-10,2),plus(base,10,2),4);
  for(let i=0;i<10;i++){
   const h=7+i*4+(i>=5?20*t:0);
   tube(plus(base,-8,h),plus(base,8,h),2.4,i===5?trim:pad)
  }
  rod(plus(base,0,44+20*t),plus(base,0,y),.9,steel);
 }
 function stand(p){tube([p[0],2,p[2]],p,6);across([p[0],3,p[2]],24,3,frame)}
 let H=[0,55,0],S=[-6,109,0],K=[43,53,0],A=[47,9,0],foot=0;
 if(diagonal){
  // The footplate normal and both guide rails share the same 45° axis.
  H=[0,36,0];S=arc3(H,54,143);
  A=[42+19*t,80+19*t,0];foot=135;
  padAt([-65,68,0],[-5,21,0],19);padAt([-5,21,0],[20,21,0]);
  stand([-42,45,0]);stand([7,20,0]);
  const plate=plus(A,4.2,12.7);
  padAt(plus(plate,-20,20),plus(plate,24,-24),30,3);
  for(let n=-16;n<=20;n+=5)across(plus(plate,n-2.2,-n-2.2),29,.55,steel);
  across(plus(A,33,-16),36,4,steel);
 }else if(leg){
  H=[0,38,0];S=arc3(H,54,158);A=[54+28*t,70,0];foot=83;
  padAt([-63,52,0],[-4,25,0],19);padAt([-5,25,0],[20,25,0]);
  stand([-38,32,0]);stand([7,24,0]);
  const plate=plus(A,10,6);
  padAt(plus(plate,-3,-29),plus(plate,3,29),26,3);
  tube(plus(plate,-3,-29),[plate[0],12,0],8);
  across([plate[0],12,0],28,4,steel);
 }else if(hack){
  H=[-10-27*t,60+27*t,0];S=arc3(H,54,135);A=[37,43,0];foot=27;
  padAt([-15,3,0],[67,44,0],31,4);tube([50,35,0],[50,2,0],6);
  padAt(plus(H,-8,-12),plus(S,-14,-6),19);
  across(plus(S,-12,0),32,4,frame)
 }else if(hip){
  S=[-47,55,0];H=arc3(S,54,-35+35*t);A=[50,9,0];
  padAt([-68,41,0],[-34,41,0],21);stand([-52,40,0]);
  across(plus(H,2,11),31,6,rubber);across(plus(H,2,11),35,2.4,steel);
 }else if(standing){
  H=[-6,94,0];S=arc3(H,54,77);A=[-9,9,0];
  rack(74,194,-6);tube([74,193,-6],[34,193,0],5);pivot([34,190,0]);
 }else{
  if(incline)S=arc3(H,54,127);
  if(lat)S=arc3(H,54,102);
  if(curl)S=arc3(H,54,76);
  if(row){S=[0,109,0];A=[59,9,0];stand([18,98,0]);padAt([16,82,0],[16,106,0],12,4)}
  if(crunch)S=arc3(arc3(H,26,90-22*t),28,98-61*t);
  stand([9,40,0]);padAt([-13,40,0],[31,40,0],18);
  if(!row&&!lat&&!crunch&&!curl)padAt([-15,49,0],plus(S,-16,7));
  if(lat||ham)across([31,69,0],25,6,pad);
  if(lat){
   rack(78,187,0);tube([78,186,0],[11,186,0],5);pivot([11,184,0]);
   const bar=[11,164-57*t,0];
   rod([11,183,0],bar,1,white);across(bar,11,2,steel)
  }
  if(curl){stand([35,76,0]);padAt([18,95,0],[50,70,0],24,4)}
  if(ham||raise||shoulder||id==="chest"||crunch)rack(-45,112,-30);
 }
 const sides=[-1,1];
 for(const f of sides){
  if(hack&&f===1&&!alternate){
   padAt(plus(S,-9,4,f*15),plus(S,10,15,f*15),6,5);
   continue // Cutaway of the near rail to keep the knee visible.
  }
  const z=f*(hack?27:leg?24:19);
  tube([leg?-66:hack?-90:-41,3,z],[leg?114:hack?61:hip?59:69,3,z],4);
  if(diagonal){
   const railZ=f*34,hub=plus(A,33,-16,railZ);
   tube([12,1,railZ],[123,112,railZ],5,steel);
   tube([113,102,railZ],[113,3,railZ],5);
   tube([0,3,railZ],[119,3,railZ],4);
   tube(plus(hub,-12,-12),plus(hub,12,12),8);
   tube(hub,plus(A,12,11,26*f),6);
   weight(hub,f)
  }else if(leg){
   tube([-3,12,z],[113,12,z],4,steel);tube([109,12,z],[109,2,z],4);pivot([A[0]+10,12,z]);
  }
  if(hack){
   tube([-110,133,z],[21,2,z],7);tube([-87,110,z],[-87,1,z],5);
   const p=plus(S,-18,-9,z);
   tube(p,plus(p,22,-22),7,steel);tube(p,plus(S,-7,4,z),4);weight(p,f);
   padAt(plus(S,-9,4,f*15),plus(S,10,15,f*15),6,5)
  }
  if(hip){
   const p=plus(H,2,11,32*f);
   tube([-64,4,32*f],p,5);weight(p,f)
  }
 }
 // Pelvis, rib cage, neck and head follow the local spinal axis.
 const axis=unit3(sub3(S,H)),forward=[axis[1],-axis[0],0];
 const mid=crunch?arc3(H,26,90-22*t):between3(H,S,.43);
 mesh(H,mid,[[0,10],[.55,9],[1,10]],shirt,1.42);
 mesh(mid,S,[[0,10],[.56,12],[.85,12],[1,10],[1.13,0]],shirt,1.73,18);
 oval(H,12,11,16,shorts);
 const headDir=crunch?arc3([0,0,0],1,90-70*t):hip?[ -.54,.84,0]:axis;
 const head=along3(along3(S,headDir,19),forward,3);
 rod(S,head,6.1,skin);
 const skull=along3(head,headDir,4);
 oval(head,9.3,11.9,8.5,skin);oval(skull,9.9,9,9,0x342c30);
 const face=[headDir[1],-headDir[0],0];
 oval(along3(head,face,9),2.1,2.4,2,skin);
 for(const f of sides){
  oval(plus(head,0,0,8.3*f),2.2,3.3,1.6,skin);
  const thigh=plus(H,0,0,f*10);
  let ankle=plus(A,0,0,f*13),knee=plus(K,0,0,f*13);
  if(leg||hack||hip||standing||row)knee=joint3(thigh,ankle,45,44,diagonal?[-1,1,0]:[1,1,0]);
  if(ham){
   ankle=arc3(knee,44,-4-98*t);
   const roller=arc3(knee,39,-4-98*t-15);
   const axle=plus(knee,0,0,14*f);
   tube(axle,plus(roller,0,0,14*f),5);pivot(axle);
   rod(plus(roller,0,0,-11*f),plus(roller,0,0,13*f),6,pad);
   tube(axle,[17,32,27*f],4)
  }
  mesh(thigh,knee,[[0,10],[.38,10.5],[.82,7.6],[1,6]],skin);
  mesh(thigh,knee,[[0,12],[.37,12],[.66,10.7],[.661,0]],shorts);
  mesh(between3(thigh,knee,.62),between3(thigh,knee,.66),[[0,10.98],[1,10.95],[1.01,0]],trim);
  oval(knee,6.3,6.5,6.2,skin);
  mesh(knee,ankle,[[0,5.9],[.29,7.6],[.51,6.1],[.85,3.7],[1,4]],skin,.86);
  rod(between3(knee,ankle,.68),ankle,4.9,white);
  const sole=arc3(ankle,7,foot-90),heel=arc3(sole,-7,foot),toe=arc3(sole,19,foot);
  const shoe=arc3(heel,5,foot+90);
  mesh(shoe,arc3(shoe,26,foot),[[0,4],[.18,7],[.49,6.8],[.87,4],[1,2]],white);
  rod(heel,toe,2.6,trim,2.2);


  const shoulderPt=plus(S,0,0,f*19);
  let elbow,hand,pole=[-.7,-1,f*.3],horizontal=true;
  if(leg||hack){
   hand=diagonal?plus(H,7,-4,f*22):plus(S,leg?31:20,leg?2:9,f*26);
   across(hand,6,2.4,rubber);tube(hand,diagonal?plus(H,7,-15,f*22):plus(S,-10,leg?-26:0,f*26),3)
  }else if(hip||ham){
   hand=hip?plus(H,6,16,f*21):[18,63,f*21];
   if(ham){tube([18,40,f*21],hand,4);across(hand,6,2,rubber)}
  }else if(standing){
   elbow=plus(shoulderPt,3,-32,-f*3);
   hand=arc3(plus(elbow,0,0,-6*f),31,24-103*t);
   const center=plus(hand,-3,6,-f*10);
   rod([34,190,0],center,.84,white);rod(center,plus(hand,2,-3,f*5),2.3,steel);
   horizontal=false
  }else if(lat){
   hand=[11,159-57*t,f*10];pole=[-.45,-.5,f*.65];
   rod([11,164-57*t,f*10],plus(hand,0,-11),2,steel);horizontal=false
  }else if(raise){
   const angle=rad(12+77*t);
   elbow=plus(shoulderPt,5,-31*Math.cos(angle),f*31*Math.sin(angle));
   hand=plus(elbow,26,13*Math.sin(angle)-6*Math.cos(angle),f*9);
   const axle=plus(shoulderPt,-20,0);
   const support=plus(elbow,-10,-6*Math.sin(angle),-f*6*Math.cos(angle));
   tube(axle,support,5);pivot(axle);
   rod(support,plus(support,21,0),5,pad);
   tube(support,plus(hand,0,-8),3);rod(plus(hand,0,-8),plus(hand,0,5),2,rubber);horizontal=false
  }else if(curl){
   elbow=[39,84,f*15];hand=arc3(elbow,32,-32+130*t);
   const axle=plus(elbow,0,0,13*f),end=plus(hand,0,0,13*f);
   tube(axle,end,4);pivot(axle);rod(end,plus(hand,0,0,-6*f),2,steel);
   tube(axle,[17,5,f*28],5);weight(arc3(axle,34,-102+76*t),f);tube(axle,arc3(axle,34,-102+76*t),4)
  }else if(crunch){
   hand=plus(S,12,4,f*17);elbow=plus(S,26,-18,f*17);
   const axle=[-17,66,f*28],bar=plus(hand,0,0,f*11);
   tube(axle,bar,5);tube(axle,[-17,4,f*28],5);pivot(axle);
   rod(bar,plus(hand,0,0,-6*f),2,steel);oval(plus(S,5,4,f*16),6,7,6,pad)
  }else if(row){
   const axle=[54,4,f*26];
   hand=arc3(axle,95,85+26*t);pole=[-.9,-.6,f*.56];
   tube(axle,hand,4);pivot(axle);
   if(key==="row2")across(hand,10,2.2,rubber);
   else rod(plus(hand,0,-9),plus(hand,0,9),2.2,rubber);
   weight(arc3(axle,52,85+26*t),f);horizontal=key==="row2"
  }else if(shoulder){
   const [p,end]=lever3([-36,145,f*45],[5,112,f*51],[11,168,f*33],t);
   hand=plus(end,0,0,-9*f);pole=[-.2,-1,f*1.1];
   pivot(p);tube(p,end,4);tube([p[0],4,p[2]],p,5);
   across(hand,10,2.3,rubber)
  }else{
   const [p,end]=incline?lever3([-49,165,f*42],[-14,105,f*51],[17,146,f*30],t)
                          :lever3([29,151,f*44],[16,102,f*52],[56,110,f*30],t);
   hand=plus(end,0,0,-11*f);pole=[-.5,-.65,f*1.15];
   const base=incline?[p[0],3,p[2]]:[-30,3,p[2]];
   if(f===-1||alternate){
    tube(p,end,5);pivot(p);tube(base,p,6);
    if(incline)weight(between3(p,end,.42),f);
   }else{
    // Slim near linkage leaves the elbow visible in profile.
    rod(p,end,1.8,frame);pivot(p);const post=[incline?-77:-38,p[1],p[2]];tube(post,p,3);tube([post[0],3,post[2]],post,3)
   }
   rod(end,plus(hand,0,0,-9*f),2.3,rubber)
  }
  if(!elbow)elbow=joint3(shoulderPt,hand,32,32,pole);
  const bicep=between3(shoulderPt,elbow,.37);
  oval(shoulderPt,9,9,9,shirt);
  mesh(shoulderPt,bicep,[[0,8.5],[.4,9],[1,8.5]],shirt);
  mesh(bicep,elbow,[[0,7.3],[.34,7.5],[.77,5.1],[1,4.6]],skin);
  oval(elbow,4.8,4.8,4.8,skin);
  mesh(elbow,hand,[[0,4.7],[.24,5.9],[.76,3.8],[1,3.6]],skin);
  rod(between3(elbow,hand,.74),between3(elbow,hand,.84),4.4,rubber);
  oval(hand,4.7,horizontal?5:6,5.5,skin)
 }
 finish()
}
