"use strict";
// Side and front projections in a fixed coordinate system. All frames are drawn locally.
const demoNames={arm:"curl",row2:"row"};
function demonstration(id){
 const title=EX[id].name;
 return `<div class="demo" data-move="${id}">
   <canvas width="720" height="405" aria-label="Illustration du mouvement · ${title}"></canvas>
   <span class="demoTag">${id==="arm"?"Curl":"Démo"}</span>
   <button class="demoPlay" aria-label="Lecture ou pause" onclick="toggleDemo(this)"></button>
   <div class="demoTime"></div>
 </div>`
}
const poses=new WeakMap();
function toggleDemo(button){
 const el=button.closest(".demo"),state=poses.get(el);
 if(!state)return;
 state.paused=!state.paused;state.last=performance.now();state.redraw=true;runDemos();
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
   if(!state.paused)state.time=(state.time+Math.min(90,now-state.last))%4200;
   state.last=now;
   const t=state.time/4200, u=t<.44?t/.44:1-(t-.44)/.56;
   drawAthlete(visible.querySelector("canvas"),visible.dataset.move,(1-Math.cos(u*Math.PI))/2);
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
function drawAthlete(canvas,key,t){
 const c=canvas.getContext("2d"),id=demoNames[key]||key,pi=Math.PI;
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,360,203);
 const orange="#ff733b",peach="#ffc79e",metal="#737882",pad="#444750",light="#eeeef0",dark="#272930";
 const point=([x,y],r,deg)=>[x+r*Math.cos(deg*pi/180),y+r*Math.sin(deg*pi/180)];
 const offset=([x,y],dx,dy)=>[x+dx,y+dy];
 const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
 // Two bones of fixed length, with the bend on the given side.
 function bend(a,b,r,s,side){
  const d=Math.hypot(b[0]-a[0],b[1]-a[1])||.01;
  const along=(r*r+d*d-s*s)/(2*d),h=Math.sqrt(Math.max(0,r*r-along*along));
  return offset(mix(a,b,along/d),-side*h*(b[1]-a[1])/d,side*h*(b[0]-a[0])/d)
 }
 function line(a,b,w,color){
  c.strokeStyle=color;c.lineWidth=w;c.lineCap="round";c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()
 }
 function dot(p,r,color,ry=r){c.fillStyle=color;c.beginPath();c.ellipse(...p,r,ry,0,0,pi*2);c.fill()}
 function beam(a,b,w=5){line(a,b,w,metal);line(offset(a,0,-1),offset(b,0,-1),1,"#a4a8af")}
 function cushion(a,b){line(a,b,13,dark);line(a,b,10,pad);line(offset(a,0,-3),offset(b,0,-3),1,metal)}
 function hub(p,r=6){dot(p,r,"#363942");dot(p,r-2,metal);dot(p,2,light)}
 function stack(x,y,rise){
  beam([x-13,182],[x-13,y]);beam([x+13,182],[x+13,y]);beam([x-13,y],[x+13,y]);
  for(let n=0;n<11;n++){const h=176-n*6-(n>5?rise:0);line([x-9,h],[x+9,h],4,n===6?orange:"#565962")}
  line([x,142-rise],[x,y],1.6,metal);hub([x,y])
 }
 function limb(a,b,w1,w2,color){
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0])+pi/2;
  const edge=(p,r)=>offset(p,r*Math.cos(angle),r*Math.sin(angle));
  c.fillStyle=color;c.beginPath();
  for(const p of [edge(a,w1),edge(b,w2),edge(b,-w2),edge(a,-w1)])c.lineTo(...p);
  c.fill();dot(a,w1,color);dot(b,w2,color)
 }
 function leg(hip,knee,ankle,front=false){
  limb(knee,ankle,6,3.8,"#aeb4c2");limb(hip,knee,10,6.6,"#d1d5df");
  limb(hip,mix(hip,knee,.58),11,9,light);
  const end=offset(ankle,front?2:11,5);line(offset(ankle,-2,4),end,8,light);line(offset(ankle,-3,8),offset(end,2,3),2.6,orange)
 }
 function torso(h,s,front=false){
  const head=offset(s,front?0:3,-17);
  line(s,head,9,"#dba381");dot(head,8.5,peach,10.3);
  dot(offset(head,-1,-5),9,"#31343b",6.4);
  if(!front){dot(offset(head,-6,-1),4,"#31343b",6);dot(offset(head,8,1),2,peach)}
  limb(h,s,10,front?17:12,orange);
  limb(h,mix(h,s,.17),10.5,11,"#d74c20");
  line(offset(mix(h,s,.26),-7,0),offset(mix(h,s,.80),front?-12:-8,0),2,"#f35c25");
  line(offset(s,2,0),offset(s,5,0),1.6,"#fff2e4")
 }
 function arm(s,e,w){
  limb(s,e,5.6,4.2,peach);limb(e,w,4.2,3.2,peach);
  limb(s,mix(s,e,.37),7.3,6.3,"#ff9258");dot(w,4.8,peach)
 }
 function grip(w){line(offset(w,0,-6),offset(w,0,6),4,"#a5a9ae");dot(w,3.1,dark)}
 function seat(x,y,back){
  beam([x,y],[x,181],8);beam([x-24,182],[x+24,182],6);
  cushion([x-12,y],[x+25,y]);if(back)cushion([x-15,y-4],back)
 }
 dot([182,187],113,"#111217",5);line([59,185],[301,185],1.5,"#65646a");
 if(id==="lat"||id==="lateral"||id==="shoulder"){
  const pull=id==="lat",raise=id==="lateral";
  const H=[180,118],S=[180,72];seat(180,129);cushion([180,115],[180,65]);
  if(pull){beam([120,182],[120,11]);beam([120,11],[240,11]);beam([240,11],[240,182]);hub([180,11]);line([180,11],[180,19+t*55],2,light)}
  else{stack(113,44,22*t);beam([113,44],[180,55])}
  for(const f of [-1,1])leg(offset(H,f*7,0),[180+f*21,131],[180+f*24,174],true);
  torso(H,S,true);
  for(const f of [-1,1]){
   const s=offset(S,f*15,0);
   let w,e;
   if(raise){
    e=point(s,30,f>0?78-76*t:102+76*t);
    w=point(e,20,f>0?61-76*t:119+76*t);
    beam(s,e);cushion(offset(e,0,6),offset(e,f*7,6))
   }else{
    w=[180+f*(pull?42:40-15*t),pull?21+55*t:63-48*t];
    e=bend(s,w,30,30,f);
    if(!pull){beam([180,124],w);hub([180,124])}
   }
   arm(s,e,w);grip(w);
  }
  if(pull)line([129,21+55*t],[231,21+55*t],3.7,light);
  return;
 }
 let h=[151,128],s=[145,80],k=[194,130],a=[199,175],e,w;
 const press=id==="legpress",hack=id==="hack",hip=id==="hip",push=id==="triceps",curl=id==="legcurl",row=id==="row";
 if(press){
  h=[139,124];s=[121,79];a=[196+34*t,117];k=bend(h,a,47,47,-1);
  beam([90,168],[270,168],8);beam([110,168],[140,135]);cushion([125,135],[165,135]);cushion([122,123],[101,73]);
  const x=a[0]+15;beam([x,165],[x+3,88],9);cushion([x-1,138],[x+1,88]);hub([x,165]);w=[157,133];e=[121,113];line([155,136],[162,133],5,metal);
 }else if(hack){
  h=[165-33*t,130-36*t];s=offset(h,-29,-39);a=[183,170];k=bend(h,a,46,46,-1);
  beam([84,40],[202,169],9);cushion(offset(h,-12,7),offset(s,-12,7));cushion(offset(s,-8,-8),offset(s,9,-8));line([162,187],[216,170],9,metal);
  e=offset(s,15,23);w=offset(s,14,-4);
 }else if(hip){
  s=[115,121];h=point(s,56,38-38*t);a=[221,174];k=bend(h,a,51,53,-1);
  beam([110,132],[110,182]);cushion([88,132],[126,132]);beam([100,179],h,8);
  e=offset(s,18,18);w=mix(h,s,.19);
 }else if(push){
  h=[158,89];s=[167,44];k=[165,132];a=[156,175];e=[171,73];w=point(e,32,-14+94*t);
  stack(244,15,t*26);beam([244,15],[207,15]);hub([207,15]);line([207,15],w,2,light);
 }else{
  if(id==="incline")s=[123,89];
  if(id==="crunch")s=point(h,48,-96+44*t);
  if(row){s=[153,80];a=[217,164];k=bend(h,a,45,43,-1)}
  seat(153,139,row||id==="crunch"?null:offset(s,-14,-2));
  if(curl){
   a=point(k,44,-6+106*t);w=[169,132];e=[137,111];
   beam(k,offset(a,6,-3));hub(k);cushion([171,118],[193,118]);dot(offset(a,-7,0),8,metal);
  }else if(id==="curl"){
   e=[165,106];w=point(e,32,28-100*t);cushion([160,111],[181,108]);beam([170,112],[170,181]);beam(e,w);hub(e);
  }else if(id==="crunch"){
   e=offset(s,26,12);w=offset(s,9,-4);beam([112,134],offset(s,6,1));hub([112,134]);cushion(offset(s,6,-6),offset(s,10,2))
  }else{
   const incline=id==="incline";
   w=row?[212-42*t,86+9*t]:incline?[149+25*t,82-31*t]:[167+37*t,85-6*t];
   e=bend(s,w,31,31,1);
   if(row){stack(258,61,24*t);line([258,81],w,2,light);beam([224,151],[224,180]);cushion([167,82],[167,108]);beam([167,99],[170,136])}
   else{stack(97,50,24*t);beam([97,50],[144,35]);beam([144,35],w);hub([144,35])}
  }
 }
 leg(h,k,a);torso(h,s);arm(s,e,w);grip(w);
 if(hip)cushion(offset(h,-5,-9),offset(h,9,-9));
}
