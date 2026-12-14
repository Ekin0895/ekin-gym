"use strict";
function openOptions(){$("optionsSheet").classList.add("open")}
function progressView(view){
 const names=["body","measures","stats"];
 activateViews("progressViews",view,names);
 for(const key of names)$(key+"Pane").hidden=key!==view;
 switchTab("progress");enterPane($(view+"Pane"))
}
function updateBodySummary(start,w,goal,last){
 const delta=start!=null&&w!=null?w-start:null;
 $("weightDelta").textContent=delta!=null?(delta>0?"+":"")+formatKg(delta)+" kg":"";
 $("weightDelta").hidden=delta==null;
 $("weightDelta").setAttribute("aria-label","Écart depuis le départ "+$("weightDelta").textContent);
 const pct=goal&&start&&w&&start!==goal?(w-start)/(goal-start):0;
 $("progressTowards").style.width=Math.min(100,Math.max(0,pct*100))+"%";
 $("waistNow").textContent=last?formatKg(last.value)+" cm":"— cm";
 $("waistDate").textContent=last?"Mesuré le "+v5DateLabel(last.date):"Ajoute ta première mesure";
 $("workCount").textContent=sessionsThisWeek()+" / "+data.settings.weeklyGoal;
 const week=v5Monday(TODAY());
 $("workTotal").textContent=v5Number(data.sessions.filter(x=>x.date>=week&&x.date<=TODAY()).reduce((a,x)=>a+x.volume,0))+" kg de volume cette semaine";
}
function wrapLog(node,title){
 const box=document.createElement("details");
 box.className="v5h-log";
 box.innerHTML=`<summary>${title}</summary>`;
 node.before(box);box.append(node);return box
}
function healthLayout(){
 const form=k=>document.querySelector('[data-form="'+k+'"]');
 const content=k=>$("v5h-"+k).querySelector(".v5h-panel-content");
 for(const [kind,label] of [["water","Corriger une saisie"],["activity","Saisir mes pas et ma marche"],["injections","Noter une injection"],["checkins","Mon ressenti"]]){
  const el=form(kind);
  if(el.previousElementSibling?.tagName==="H3")el.previousElementSibling.remove();
  const box=wrapLog(el,label);box.id="log-"+kind;
  if(kind!=="water")box.classList.add("mainLog");
  if(kind==="activity")box.open=true;
 }
 for(const kind of ["water","activity"]){
  const graph=$("v5h-weekly-"+kind);
  const old=graph.nextElementSibling;
  const panel=wrapLog(graph,"Sur 7 jours");
  panel.append(old);
  const log=$("v5h-list-"+kind).closest("details");
  log.querySelector("summary").textContent="Historique";
 }
 const rx=content("regimen");
 const weight=$("v5h-weight-chart");
 weight.previousElementSibling.remove();weight.nextElementSibling.remove();
 wrapLog(weight,"Courbe de poids");
 const config=form("regimen").closest("details");
 config.querySelector("summary").textContent="Prescription et date de début";
 const history=$("v5h-list-injections").closest("details");
 history.querySelector("summary").textContent="Historique des injections";
 const summary=$("v5h-summary-date").closest("details");
 const info=rx.querySelector(".v5h-callout");
 rx.append($("log-injections"),$("log-checkins"),summary,history,$("v5h-list-checkins").closest("details"),weight.closest("details"),config,info);
 info.innerHTML='Dose selon prescription. Aucun ajustement automatique. '+info.querySelector("a").outerHTML;
 $("v5Health").addEventListener("click",event=>{
  const edit=event.target.closest("[data-edit]");
  if(edit)$("log-"+edit.dataset.edit).open=true;
 },true);
 $("v5Health").addEventListener("toggle",e=>{
  if(e.target.classList.contains("mainLog")&&e.target.open){
   for(const box of e.target.parentNode.querySelectorAll(".mainLog"))if(box!==e.target)box.open=false;
  }
 },true);
}
function todayPanel(title,amount,caption,glyph,fraction){
 const pct=Number.isFinite(fraction)?Math.min(100,Math.max(0,Math.round(100*fraction))):null;
 return `<article class="focusCard summaryHero"><div class="focusLabel"><span class="pulse"></span>${v5Escape(title)}</div>
 <h2>${v5Escape(amount)}</h2><p>${v5Escape(caption)}</p>
 <div class="summaryMark" style="--pct:${pct??0}%">${iconSvg(glyph)}</div></article>`
}
function mealPrompt(){
 return "Estime les portions visibles et les calories et macros du repas entier à partir de la photo. Signale les incertitudes, y compris les sauces, huiles et quantités, avec une fourchette de kcal. Termine par une ligne au format exact MYGYM|Nom du repas|kcal|protéines|glucides|lipides|fibres . Remplace chaque valeur par ton estimation centrale numérique sans unité, les macros en grammes. Utilise un tiret pour une macro inconnue. N’invente pas de valeur si le repas est impossible à identifier."
}
async function copyMealPrompt(){
 try{await navigator.clipboard.writeText(mealPrompt());toast("Consigne copiée")}
 catch{const box=$("promptFallback");box.hidden=false;box.value=mealPrompt();box.focus();box.select()}
}
async function shareMeal(){
 if(!currentMealFile)return;
 const payload={files:[currentMealFile],text:mealPrompt(),title:"Estimation de mon repas"};
 try{
  if(!navigator.share||!navigator.canShare?.({files:payload.files}))throw Error();
  await navigator.share(payload);
 }catch(e){if(e.name!=="AbortError")reportMeal("Partage indisponible. Joins la photo dans ChatGPT et colle la consigne copiée depuis la fiche.")}
}
function removeMealImage(){
 if(currentMealFile)URL.revokeObjectURL($("mealPreview").src);
 currentMealFile=null;$("mealPhotoPanel").hidden=true;$("mealPreview").removeAttribute("src");
 $("promptFallback").hidden=true
}
function clearMealEstimate(){
 removeMealImage();$("mealStatus").hidden=true;$("mealReply").value="";$("pasteManual").hidden=true;
 $("estimateReview").hidden=true
}
function reportMeal(text){
 $("mealStatus").hidden=false;$("mealStatus").textContent=text
}
async function pasteEstimate(){
 try{
  const s=await navigator.clipboard.readText();
  if(s&&/MYGYM\s*\|/i.test(s)){applyEstimate(s);return}
 }catch{}
 $("pasteManual").hidden=false;$("mealReply").focus();
 reportMeal("Colle la ligne MYGYM donnée par ChatGPT.")
}
function applyEstimate(raw){
 const line=raw.split(/\r?\n/).map(x=>x.replace(/[*`]/g,"").trim()).find(x=>/^MYGYM\s*\|/i.test(x));
 const fields=line?.split("|").map(x=>x.trim());
 const fail=()=>{reportMeal("Ligne non reconnue. Recopie la consigne avec ta photo puis colle la ligne MYGYM complète.");$("pasteManual").hidden=false};
 if(fields?.length!==7||!fields[1]||fields[1].length>160)return fail();
 const values=fields.slice(2).map(x=>x.replace(",",".").replace(/\s/g,""));
 if(values.some((v,i)=>!(i&&["","-","—"].includes(v))&&(!/^\d+(\.\d+)?$/.test(v)||!Number.isFinite(+v))))return fail();
 const inputs=["foodName","foodKcal","foodProtein","foodCarbs","foodFat","foodFiber"].map($);
 if(inputs.some(el=>el.value)&&!confirm("Remplacer les champs du repas en cours ?"))return;
 inputs[0].value=fields[1];
 values.forEach((v,i)=>inputs[i+1].value=Number.isFinite(Number(v))?v:"");
 $("mealStatus").hidden=true;$("pasteManual").hidden=true;$("mealReply").value="";
 $("estimateReview").hidden=false;$("addMeal").querySelector("details").open=true;
 $("addMeal").scrollIntoView({block:"start"});enterPane($("addMeal"))
}
function mountStudio(){
 glyphs.camera="M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.5 3.5 0 1 1-.01 0";
 glyphs.calendar="M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2";
 glyphs.bolt="M14 2 4 14h7l-1 8 10-13h-7z";
 $("statsPane").insertAdjacentHTML("afterbegin",'<div class="focusCard measureFocus"><div class="focusLabel"><span class="pulse"></span>Séances cette semaine</div><h2 id="workCount"></h2><div id="workTotal"></div></div>');
 $("addMeal").insertAdjacentHTML("afterbegin",'<div id="estimateReview" hidden>Estimation · Vérifie les portions et les valeurs avant d’ajouter ce repas.</div>');
 for(const id of ["mealPhotoInput","album"])$(id).onchange=e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  removeMealImage();currentMealFile=f;$("mealPhotoPanel").hidden=false;
  $("mealPreview").src=URL.createObjectURL(f);enterPane($("mealPhotoPanel"))
 };
 healthLayout();
}
