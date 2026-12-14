"use strict";
const glyphs={
 home:"M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z",
 training:"m6 3 5 5-3 3-5-5zM4 8l-2 2 2 2 2-2m12 11-5-5 3-3 5 5zm2-5 2-2-2-2-2 2m-8-4 4 4",
 nutrition:"M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 21V3c-3 1-5 5-5 10h5",
 progress:"M3 4v15q0 2 2 2h16M6 15l5-6 4 3 6-8m-5 0h5v5",
 daily:"M3 12c-4-10 5-13 9-7 4-6 13-3 9 7-1 3-9 9-9 9s-8-6-9-9ZM5 12h4l2-4 2 8 2-4h4",
 water:"M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13ZM9 15q0 2 2 3",
 scale:"M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3Zm1 5q5-4 10 0m-5 4 2-4",
 walk:"M15 5a2 2 0 1 1 .01 0M5 13l2-4 5-2 4 5 4 1m-8-5-2 6 5 3 1 5m-6-8-2 5-5 2",
 chevron:"m9 6 6 6-6 6", plus:"M12 5v14M5 12h14",play:"M7 4l12 8-12 8z",
 award:"M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 2v6m-5 1h10",
 settings:"M3 6h3m4 0h11M3 18h11m4 0h3M8 3a3 3 0 1 0 .01 6A3 3 0 0 0 8 3Zm8 12a3 3 0 1 0 .01 6A3 3 0 0 0 16 15Z"
};
const iconSvg=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${k==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]}"/></svg>`;
const limitedMotion=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
function enterPane(el){
 if(el&&!limitedMotion()&&el.animate)el.animate([{opacity:.25,transform:"translateY(9px)"},{opacity:1,transform:"none"}],{duration:280,easing:"cubic-bezier(.2,.8,.2,1)"});
}
function updateNavigation(id){
 const buttons=[...document.querySelectorAll(".nav button")];
 for(const b of buttons)b.setAttribute("aria-current",b.dataset.page===id?"page":"false");
 const n=buttons.findIndex(b=>b.dataset.page===id);
 document.querySelector(".navInner").style.setProperty("--slot",Math.max(0,n));
 document.querySelector(".navInner").classList.toggle("noSelection",n<0);
 if(id==="home"&&chosenDay){chosenDay=null;renderAgenda()}
}
function activateViews(id,value,names){
 const controls=$(id);
 controls.style.setProperty("--choice",names.indexOf(value));
 for(const b of controls.children)b.setAttribute("aria-pressed",b.dataset.view===value);
}
function showTraining(view){
 if(!$("training").classList.contains("active"))switchTab("training");
 const panes={work:"workPane",plan:"v5TrainingPlanner",stats:"statsPane"};
 activateViews("trainingViews",view,Object.keys(panes));
 for(const [k,id] of Object.entries(panes))$(id).hidden=k!==view;
 window.scrollTo(0,0);enterPane($(panes[view]));
}
function showHealth(view){
 if(!$("daily").classList.contains("active"))switchTab("daily");
 const names=["hydration","activity","regimen"];
 activateViews("healthViews",view,names);
 for(const name of names){
  const panel=$("v5h-"+name);
  panel.open=true;panel.hidden=name!==view;
 }
 window.scrollTo(0,0);enterPane($("v5h-"+view));
}
function quickWater(button){
 document.querySelector('[data-water-add="250"]').click();
 if(limitedMotion())return;
 const mark=document.createElement("span");mark.textContent="+250 ml";mark.className="waterPop";button.parentElement.append(mark);
 mark.addEventListener("animationend",()=>mark.remove(),{once:true});
 setTimeout(()=>mark.remove(),1400);
}
function gymArt(){
 // Projected weight plates with a polished metal grip.
 const plate=(x,r)=>`<g transform="translate(${x} 0)">
 <path d="M0 -${r}h16a${r*.46} ${r} 0 0 1 0 ${2*r}H0Z" fill="url(#rim)"/>
 <ellipse rx="${r*.46}" ry="${r}" fill="url(#face)" stroke="#ffac68" stroke-width=".8"/>
 <ellipse rx="${r*.34}" ry="${r*.78}" stroke="#ffb178" fill="#de400e" stroke-width=".8"/>
 <ellipse rx="${r*.30}" ry="${r*.73}" fill="url(#face)"/></g>`;
 return `<svg viewBox="0 0 210 210" class="artwork">
 <defs>
 <linearGradient id="rim" x2="0" y2="1"><stop stop-color="#ffb879"/><stop offset=".18" stop-color="#ff6724"/><stop offset=".62" stop-color="#d13208"/><stop offset=".88" stop-color="#921f03"/><stop offset="1" stop-color="#f55017"/></linearGradient>
 <linearGradient id="face" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#ffbb74"/><stop offset=".45" stop-color="#ff762e"/><stop offset="1" stop-color="#ff470d"/></linearGradient>
 <linearGradient id="steel" x2="0" y2="1"><stop stop-color="#85868a"/><stop offset=".23" stop-color="#fff"/><stop offset=".55" stop-color="#939395"/><stop offset=".8" stop-color="#3d3d42"/><stop offset="1" stop-color="#aeafb0"/></linearGradient>
 </defs>
 <g class="floatArt"><g transform="translate(103 108) rotate(-35)">
 ${plate(66,36)}${plate(45,48)}
 <rect x="-60" y="-10" width="109" height="20" rx="4" fill="url(#steel)"/>
 <path d="${Array.from({length:11},(_,i)=>'M'+(i*4-18)+' -10l-6 20').join(' ')}" stroke="#18181c" opacity=".34" stroke-width="1.7"/>
 ${plate(-61,48)}${plate(-81,36)}
 <rect x="-93" y="-11" width="13" height="22" rx="3" fill="url(#steel)"/>
 <ellipse cx="-93" rx="5" ry="11" fill="#494743" stroke="#cbc7c3"/><ellipse cx="-93" rx="2.4" ry="6" fill="#242323"/>
 </g></g></svg>`;
}
let chosenDay=null;
function previewPlan(){
 const candidate=v5Occurrences(chosenDay,chosenDay).find(x=>x.kind!=="walk");
 if(candidate){selectProgram(candidate.kind);showTraining("work")}else showTraining("plan");
}
function renderAgenda(){
 const now=TODAY(),first=v5Monday(now),items=v5Occurrences(first,v5DateAdd(first,6));
 if(chosenDay&&v5Monday(chosenDay)!==first)chosenDay=null;
 const day=chosenDay||now,preview=day!==now;
 const strip=$("weekStrip");
 strip.innerHTML=Array.from({length:7},(_,i)=>{
 const d=v5DateAdd(first,i),scheduled=items.filter(x=>x.date===d);
 const state=scheduled.some(v5PlannedDone)?"fait":scheduled.some(x=>x.kind!=="walk")?"sport":scheduled.length?"marche":"libre";
 return `<button aria-label="${v5ShortDate(d)}, ${state}" aria-pressed="${d===day}" class="${state} ${d===now?'today':''}" onclick="chosenDay='${d}';renderAgenda();enterPane(document.querySelector('.focusCard'))"><span>${['Lu','Ma','Me','Je','Ve','Sa','Di'][i]}</span><b>${Number(d.slice(-2))}</b><i></i></button>`
 }).join("");
 const slots=items.filter(x=>x.date===day),workout=slots.find(x=>x.kind!=="walk"&&!v5PlannedDone(x)),walk=slots.some(x=>x.kind==="walk"),complete=slots.some(v5PlannedDone);
 const next=v5NextPlanned(),type=workout?"lift":walk?"walk":complete?"win":"rest";
 $("v5AgendaTitle").textContent=preview?v5ShortDate(day):workout?"Musculation":walk?"Activité":complete?"Bravo":"Récupération";
 $("homeWorkout").textContent=workout?"Full Body "+workout.kind:walk?"Marche":complete?"Séance faite":"Jour libre";
 $("homeWorkoutMeta").textContent=workout?"7 exercices · "+(v5RepriseWeek(day)<=2?"2 séries":"Volume adapté"):walk?"30 min à ton rythme":complete?"Séance enregistrée":!preview&&next?"Prochaine séance · "+v5ShortDate(next.date):"À ton rythme";
 $("v5HomeStart").hidden=$("v5HomeLight").hidden=preview||!workout;
 $("v5HomePlan").hidden=preview||!!workout||walk;
 $("v5TrackWalk").hidden=preview||!!workout||!walk;
 $("previewDay").hidden=!preview;
 $("previewDay").textContent=workout?"Voir le programme":"Voir le planning";
 const art=$("kinetic");
 if(art.dataset.type!==type){
 art.dataset.type=type;
 art.innerHTML=type==="lift"?gymArt():type==="rest"?'<div class="sun"></div>':iconSvg(walk?"walk":"award");
 }
}
function mountMotion(){
 for(const el of document.querySelectorAll("[data-icon]"))el.innerHTML=iconSvg(el.dataset.icon);
 for(const b of document.querySelectorAll(".nav button"))b.querySelector(".ico").innerHTML=iconSvg(b.dataset.page);
 updateNavigation("home");
 activateViews("trainingViews","work",["work","plan","stats"]);
 activateViews("healthViews","hydration",["hydration","activity","regimen"]);
 for(const name of ["activity","regimen"])$("v5h-"+name).hidden=true;
 selectedProgram=recommendedProgram();
 document.addEventListener("toggle",e=>{
  if(e.target.matches("details[open]"))enterPane(e.target.firstElementChild?.nextElementSibling)
 },true);
 document.addEventListener("click",e=>{
  if(e.target.matches(".sheetWrap.open:not(#finishSheet)"))closeSheet(e.target.id);
 });
 document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){
   const top=[...document.querySelectorAll(".sheetWrap.open")].at(-1);
   if(top&&top.id!=="finishSheet")closeSheet(top.id);
  }
 });
}

glyphs.list="M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1";
glyphs.info="M12 3a9 9 0 1 1-.01 0M12 11v5m0-9v.2";
function nextPending(){
 const s=session;
 for(let i=0;i<s.items.length;i++){
  const index=(s.idx+i)%s.items.length,x=s.items[index];
  if(x.done.length<x.sets)return index;
 }
 return -1;
}
function syncLift(){
 const it=session.items[session.idx];
 for(const id of ["liveLoad","liveReps"]){
  const el=$(id);
  if(!el.value||!el.checkValidity()){toast("Vérifie la charge et les répétitions");el.focus();return false}
 }
 it.load=+$("liveLoad").value;it.reps=+$("liveReps").value;
 return true
}
function jumpLift(i){
 closeSheet("queue");session.idx=i;renderLive();haptic(12);
}
function openQueue(){
 $("exerciseQueue").innerHTML=session.items.map((x,i)=>`<button class="${i===session.idx?'here':''}" onclick="jumpLift(${i})"><span>${x.done.length===x.sets?'✓':i+1}</span>${EX[x.id].name}<small>${x.done.length}/${x.sets}</small></button>`).join("");
 $("queue").classList.add("open")
}
function paintLift(it){
 const n=it.done.length,full=n>=it.sets;
 $("liveExerciseTarget").textContent=it.target+" reps  ·  "+it.rest+" s de repos  ·  Garde 2–3 reps";
 paintNumber(it.load);$("liveReps").value=it.reps;
 $("liveSetPills").innerHTML=Array.from({length:it.sets},(_,i)=>`<span class="${i<n?'passed':i===n?'current':''}">${i<n?"✓ "+v5Number(it.done[i].load)+" × "+it.done[i].reps:"Série "+(i+1)}</span>`).join("");
 const active=$("liveSetPills").querySelector(".current");
 $("liveSetPills").scrollLeft=active?active.offsetLeft-30:999;
 $("controls").hidden=full;$("exerciseComplete").hidden=!full;
 $("exerciseComplete").innerHTML=`<b>✓ Exercice terminé</b>${session.undo?.it===it?'<button class="soft" onclick="undoSet()">Annuler la dernière série</button>':''}`;
 $("commitSet").textContent=full?(nextPending()===-1?"Terminer la séance":"Prochain exercice →"):"Valider la série "+(n+1)+" / "+it.sets+"   ✓";
}
function commitLive(){
 const it=session.items[session.idx];
 if(it.done.length<it.sets)return validateSet();
 const next=nextPending();
 if(next===-1)finishWorkout();else jumpLift(next)
}
function undoSet(write=true){
 if(!session?.undo)return;
 const {key,it,oldLoad,record}=session.undo;
 if(data.exerciseHistory[key]?.at(-1)!==record)return;
 skipTimer(false);
 data.exerciseHistory[key].pop();
 if(oldLoad==null)delete data.loads[key];else data.loads[key]=oldLoad;
 it.done.pop();session.setsDone--;session.volume=Math.max(0,session.volume-record.load*record.reps);
 delete session.undo;
 if(write&&!v5Save(data))alert("Impossible d’enregistrer la correction. Vérifie le stockage.");
 jumpLift(session.items.indexOf(it));
 toast("Série annulée")
}
document.getElementById("finishSheet").addEventListener("click",e=>{
 if(!e.target.matches("button.soft"))return;
 for(const b of e.target.parentNode.children)b.classList.toggle("picked",b===e.target);
});

function paintNumber(n){
 const input=$("liveLoad");input.value=n;
 input.classList.toggle("compact",String(n).length>=4)
}
