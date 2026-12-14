/* MyGym V5 — daily tracking. Uses the local app store only. */
const v5HealthUI = (() => {
  const sectionName = "v5Health";
  const ranges = ["Pas noté", "Faible", "Modéré", "Élevé"];
  const symptoms = ["Nausées", "Fatigue", "Gêne digestive"];
  const transitOptions = ["Non noté", "Habituel", "Constipation", "Diarrhée", "Autre"];
  const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const localKey = d => [d.getFullYear(), d.getMonth()+1, d.getDate()].map((n,i) => String(n).padStart(i ? 2 : 4,"0")).join("-");
  const parseDate = key => /^\d{4}-\d{2}-\d{2}$/.test(key ?? "") ? new Date(key + "T12:00:00") : new Date(NaN);
  const validDate = key => localKey(parseDate(key)) === key;
  const today = () => localKey(new Date());
  const step = (key,n) => {const d = parseDate(key); d.setDate(d.getDate()+n); return localKey(d);};
  const formatDate = key => validDate(key) ? parseDate(key).toLocaleDateString("fr-FR", {day:"numeric",month:"short",year:"numeric"}) : "Non renseignée";
  const shortDate = key => validDate(key) ? parseDate(key).toLocaleDateString("fr-FR", {day:"numeric",month:"short"}) : "—";
  const number = value => Number(value).toLocaleString("fr-FR");
  const inRange = (value,min,max) => Number.isFinite(value) && value>=min && value<=max;
  const field = (name,label,opts) => `<label class="v5h-field"><span>${label}</span><input name="${name}" ${opts}></label>`;
  const select = (name,label,choices) => `<label class="v5h-field"><span>${label}</span><select name="${name}">${choices.map((item,i)=>`<option value="${i}">${item}</option>`).join("")}</select></label>`;
  const notes = (name,label) => `<label class="v5h-field"><span>${label}</span><textarea rows="2" name="${name}" maxlength="1000"></textarea></label>`;
  const submit = text => `<button class="accentBtn" type="submit">${text}</button>`;
  const empty = text => `<p class="sub v5h-empty">${text}</p>`;
  const sortDates = records => Object.keys(records ?? {}).filter(validDate).sort().reverse();
  const logDateField = (label="Date") => field("date",label,'type="date" min="1900-01-01" required');
  const getRoot = () => $(sectionName);
  const getState = () => data.v5.health ?? {};
  const ensure = key => (data.v5.health ??= {})[key] ??= {};
  const planned = h => {
    const r = h.regimen ?? {};
    if (!validDate(r.startDate)) return null;
    const weekday = inRange(r.weekday,0,6) ? r.weekday : 0;
    const t = [today(),r.startDate].sort()[1];
    let date = step(t,(weekday-parseDate(t).getDay()+7)%7);
    while ((h.injections ?? {})[date]) date = step(date,7);
    return date;
  };
  function details(id,kicker,title,inner,open=false){
    return `<details class="card v5h-panel" id="${id}" ${open?"open":""}>
      <summary><span><span class="kicker">${kicker}</span><span class="v5h-panel-title">${title}</span></span><span class="v5h-chevron" aria-hidden="true">⌄</span></summary>
      <div class="v5h-panel-content">${inner}</div></details>`;
  }
  function chart(points,label,unit,startAtZero=false){
    const pts = points.map((p,i)=>({...p,i})).filter(p=>Number.isFinite(p.value));
    if (!pts.length) return empty("Aucune donnée sur cette période.");
    const vals = pts.map(p=>p.value);
    const min = startAtZero ? 0 : Math.min(...vals)-0.25;
    const max = Math.max(...vals,min+0.5);
    const X = p => points.length===1 ? 180 : 10+p.i*340/(points.length-1);
    const Y = p => 100-(p.value-min)*84/(max-min);
    const path = pts.map(p=>`${X(p)},${Y(p)}`).join(" ");
    const last = pts.at(-1), first = pts[0];
    const labelText = `${label} : ${number(first.value)} à ${number(last.value)} ${unit}`;
    return `<figure class="v5h-chart"><figcaption>${label} <strong>${number(last.value)} ${unit}</strong></figcaption>
        <svg viewBox="0 0 360 112" role="img" aria-label="${escape(labelText)}">
          <path d="M10 100H350M10 58H350M10 16H350" class="v5h-gridline"/>
          <polyline points="${path}" class="v5h-line"/>
          ${pts.map(p=>`<circle cx="${X(p)}" cy="${Y(p)}" r="3.5" class="v5h-point"/>`).join("")}
        </svg><div class="v5h-chart-ticks"><span>${shortDate(first.date)}</span><span>${shortDate(last.date)}</span></div></figure>`;
  }
  function rowsHTML(records,summary,kind){
    const dates = sortDates(records);
    if(!dates.length)return empty("Rien d’enregistré pour le moment.");
    return dates.map(date=>`<div class="v5h-log-row"><div><b>${formatDate(date)}</b><div class="sub">${summary(records[date])}</div></div>
      <button class="soft" type="button" data-edit="${kind}" data-date="${date}" aria-label="Modifier la saisie du ${formatDate(date)}">Modifier</button></div>`).join("");
  }
  function log(kind,title){
    return `<details class="v5h-log"><summary>${title}</summary><div id="v5h-list-${kind}"></div></details>`;
  }
  function form(kind,inner,button,canDelete=true){
    return `<form class="v5h-form" data-form="${kind}">${inner}<div class="v5h-actions">
      ${submit(button)}${canDelete?`<button class="soft v5h-delete" type="button" data-delete="${kind}" hidden>Supprimer cette saisie</button>`:""}
      </div></form>`;
  }
  const regimenContent = () => `
    <div class="v5h-callout sub">Suivi uniquement. La date affichée est un repère de planning, pas une consigne médicale. Le dosage est saisi manuellement et ne change jamais automatiquement. <a href="https://www.ema.europa.eu/fr/documents/product-information/wegovy-epar-product-information_fr.pdf" target="_blank" rel="noopener noreferrer">Notice officielle du médicament ↗</a></div>
    <div class="v5h-summary" id="v5h-next"></div>
    <details class="v5h-log"><summary>Configurer le suivi</summary>
      ${form("regimen",`<div class="v5h-fields">${field("startDate","Début du traitement",'type="date" min="1900-01-01"')}${field("baselineWeight","Poids de référence (kg)",'type="number" step="0.1" inputmode="decimal" min="1" max="500"')}
      ${select("weekday","Jour prévu",days)}${field("dose","Dose prescrite (mg)",'type="number" step="any" min="0.001" max="100" inputmode="decimal"')}</div>`,"Enregistrer le suivi",false)}
    </details>
    <h3>Injection réalisée</h3>
    ${form("injections",`<div class="v5h-fields">${logDateField()}${field("dose","Dose notée (mg)",'type="number" min="0.001" max="100" step="any" inputmode="decimal"')}</div>${notes("note","Note (facultative)")}`,"Enregistrer l’injection")}
    ${log("injections","Historique des injections")}
    <h3>Ressenti du jour</h3>
    ${form("checkins",`<div class="v5h-fields">${logDateField()}${select("appetite","Appétit",ranges)}
      ${select("satiety","Satiété",ranges)}${select("nausea",symptoms[0],ranges)}${select("fatigue",symptoms[1],ranges)}${select("digestive",symptoms[2],ranges)}${select("transit","Transit",transitOptions)}</div>
      ${notes("effects","Autres effets (facultatif)")}${notes("note","Notes personnelles (facultatif)")}`,"Enregistrer le ressenti")}
    ${log("checkins","Historique du ressenti")}
    <details class="v5h-log"><summary>Bilan hebdomadaire</summary>
      ${field("period","Semaine du jour sélectionné",'id="v5h-summary-date" type="date" min="1900-01-01"')}
      <div id="v5h-weekly-health"></div>
    </details>
    <h3>Évolution du poids</h3><div id="v5h-weight-chart"></div>
    <p class="sub">Les pesées de l’onglet Progrès alimentent cette courbe. Rien n’est envoyé hors de cet appareil par ce suivi.</p>`;
  const historyHeading = kind => `<details class="v5h-log"><summary>Consulter une période passée</summary>
      ${field("historyDate","7 jours jusqu’au",`data-history-period="${kind}" type="date" min="1900-01-01"`)}</details>`;
  const hydrationContent = () => `
    <div id="v5h-hydration-today"></div>
    <div class="v5h-actions">${[150,250,500].map(ml=>`<button class="soft" type="button" data-water-add="${ml}">+${ml} ml</button>`).join("")}</div>
    ${form("water",`<div class="v5h-fields">${logDateField("Jour à corriger")}${field("ml","Total bu (ml)",'type="number" step="1" min="0" max="100000" required inputmode="numeric"')}</div>`,"Enregistrer le total")}
    <details class="v5h-log"><summary>Objectif d’hydratation</summary>
      ${form("waterGoal",field("value","Objectif quotidien (ml)",'type="number" step="1" min="1" max="100000" required inputmode="numeric"'),"Enregistrer l’objectif",false)}
    </details>
    <div id="v5h-weekly-water"></div>
    ${historyHeading("water")}${log("water","Historique quotidien d’hydratation")}`;
  const activityContent = () => `
    <div id="v5h-activity-today"></div>
    ${form("activity",`<div class="v5h-fields">${logDateField()}${field("steps","Pas (facultatif)",'type="number" step="1" min="0" max="150000" inputmode="numeric"')}${field("minutes","Marche (min, facultatif)",'type="number" step="1" min="0" max="1440" inputmode="numeric"')}</div>`,"Enregistrer l’activité")}
    <details class="v5h-log"><summary>Objectif de pas</summary>
      ${form("stepGoal",field("value","Objectif quotidien (pas)",'type="number" step="1" min="1" max="150000" inputmode="numeric" placeholder="Sans objectif"'),"Enregistrer l’objectif",false)}
    </details>
    <div id="v5h-weekly-activity"></div>
    ${historyHeading("activity")}${log("activity","Historique quotidien d’activité")}
    <p class="sub">Saisie manuelle uniquement. Aucune connexion à Apple Santé.</p>`;
  let activeDay;
  function mount(){
    const root = getRoot();
    if(!root || root.dataset.mounted) return;
    root.dataset.mounted = "true";
    root.innerHTML=`<div class="pageHead"><div class="kicker">MyGym V5 · Local uniquement</div><h1>Au quotidien.</h1><p class="sub">Tes repères au même endroit, à ton rythme.</p></div>
      ${details("v5h-hydration","Hydratation","Ton eau aujourd’hui",hydrationContent(),true)}
      ${details("v5h-activity","Activité","Pas et marche",activityContent())}
      ${details("v5h-regimen","Suivi personnel","Wegovy",regimenContent())}`;
    root.addEventListener("submit",onSubmit);
    root.addEventListener("change",onChange);
    root.addEventListener("click",onClick);
    const now = today();
    root.querySelectorAll('input[name="date"], #v5h-summary-date, [data-history-period]').forEach(el=>{
      el.value=now;
      el.max=now;
    });
    activeDay=now;
    root.addEventListener("input",e=>{if(e.target.form)e.target.form.dataset.dirty="true";});
    writeConfig();
    const recordKinds=["water","activity","injections","checkins"];
    recordKinds.forEach(kind=>fillRecord(kind,now));
    document.addEventListener("mygym:restore",()=>{
      writeConfig();
      recordKinds.forEach(kind=>{
        const date=selectForm(kind).elements.date.value;
        fillRecord(kind,validDate(date)&&date<=today()?date:today());
      });
      refresh();
    });
    refresh();
  }
  const selectForm = kind => getRoot().querySelector(`form[data-form="${kind}"]`);
  function writeConfig(){
    const h=getState(), r=h.regimen??{}, els=selectForm("regimen").elements;
    els.startDate.value=r.startDate??"";
    els.baselineWeight.value=r.baselineWeight??"";
    els.weekday.value=r.weekday??0;
    els.dose.value=r.dose??"";
    selectForm("waterGoal").elements.value.value=h.waterGoal??2000;
    selectForm("stepGoal").elements.value.value=h.stepGoal??"";
  }
  function fillRecord(kind,date){
    const formEl=selectForm(kind), els=formEl.elements;
    if(!validDate(date)) return;
    const h=getState(), entry=h[kind]?.[date];
    els.date.value=date;
    delete formEl.dataset.dirty;
    const del=formEl.querySelector("[data-delete]");
    if(del) del.hidden=!entry;
    Array.from(els).filter(e=>e.name&&e.name!=="date").forEach(e=>{
      e.value=entry?.[e.name] ?? (kind==="injections"&&e.name==="dose" ? h.regimen?.dose??"" : e.tagName==="SELECT" ? "0" : "");
    });
  }
  function onChange(event){
    const el=event.target;
    if(el.id==="v5h-summary-date"||el.dataset.historyPeriod){refresh();return;}
    if(el.name==="date" && el.form)fillRecord(el.form.dataset.form,el.value);
  }
  function onClick(event){
    const btn=event.target.closest("button");
    if(!btn)return;
    const {waterAdd,edit,date,delete:del}=btn.dataset;
    if(waterAdd){
      const day=today(), previous=getState().water?.[day]?.ml;
      const total=(Number.isFinite(previous)?previous:0)+Number(waterAdd);
      if(total>100000) return toast("Total trop élevé pour la saisie.");
      ensure("water")[day]={ml:total};
      const saved=persist();
      fillRecord("water",day);
      toast(saved===false?"Eau non enregistrée sur cet appareil.":"Eau ajoutée");
    }
    if(edit&&validDate(date)){
      fillRecord(edit,date);
      const input=selectForm(edit).elements.date;
      input.scrollIntoView({block:"center"});
      input.focus({preventScroll:true});
    }
    if(del){
      const day=selectForm(del).elements.date.value;
      if(validDate(day) && getState()[del]?.[day] && confirm("Supprimer cette saisie locale ?")){
        delete getState()[del][day];
        const saved=persist();
        fillRecord(del,day);
        toast(saved===false?"Suppression non enregistrée sur cet appareil.":"Saisie supprimée");
      }
    }
  }
  function onSubmit(event){
    const formEl=event.target, kind=formEl.dataset.form;
    if(!kind)return;
    event.preventDefault();
    const d=new FormData(formEl);
    const value=key=>String(d.get(key)??"").trim();
    const num=key=>value(key)===""?null:Number(value(key));
    const text=key=>value(key).slice(0,1000);
    const date=value("date");
    if(["water","activity","injections","checkins"].includes(kind)&&(!validDate(date)||date>today()))return toast("Choisis une date passée ou aujourd’hui.");
    if(kind==="regimen"){
      const startDate=value("startDate"), baselineWeight=num("baselineWeight"), dose=num("dose"), weekday=num("weekday");
      if((startDate&&!validDate(startDate))||(baselineWeight!==null&&!inRange(baselineWeight,1,500))||(dose!==null&&!inRange(dose,0.001,100))||!inRange(weekday,0,6))
        return toast("Vérifie les champs du suivi.");
      ensure("regimen");
      data.v5.health.regimen={startDate:startDate||null, baselineWeight, dose, weekday};
      const currentInjectionDate=selectForm("injections").elements.date.value;
      if(!getState().injections?.[currentInjectionDate])fillRecord("injections",currentInjectionDate);
    }else if(kind==="waterGoal"||kind==="stepGoal"){
      const n=num("value");
      if(!inRange(n,1,kind==="waterGoal"?100000:150000)&&!(kind==="stepGoal"&&n===null))return toast("Vérifie cet objectif.");
      (data.v5.health ??= {})[kind]=n;
    }else if(kind==="water"){
      const ml=num("ml");
      if(!inRange(ml,0,100000))return toast("Vérifie le total.");
      ensure(kind)[date]={ml};
    }else if(kind==="activity"){
      const steps=num("steps"),minutes=num("minutes");
      if((steps===null&&minutes===null)||(steps!==null&&!inRange(steps,0,150000))||(minutes!==null&&!inRange(minutes,0,1440)))return toast("Saisis des pas ou des minutes de marche.");
      ensure(kind)[date]={steps,minutes};
    }else if(kind==="injections"){
      const dose=num("dose");
      if(dose!==null&&!inRange(dose,0.001,100))return toast("Vérifie la dose saisie.");
      ensure(kind)[date]={dose,note:text("note")};
    }else if(kind==="checkins"){
      const record={effects:text("effects"),note:text("note")};
      ["appetite","satiety","nausea","fatigue","digestive","transit"].forEach(k=>{record[k]=num(k)??0;});
      ensure(kind)[date]=record;
    }else return;
    const saved=persist();
    if(validDate(date))fillRecord(kind,date);
    toast(saved===false?"Saisie non enregistrée sur cet appareil.":"Saisie enregistrée");
  }
  const dates7 = end => Array.from({length:7},(_,i)=>step(end,i-6));
  const daySummary = (value,goal,unit) => inRange(value,0,Infinity)?
    `<div class="v5h-today"><strong>${number(value)} ${unit}</strong>${goal?`<span> / ${number(goal)} ${unit}</span>`:""}</div>${goal?`<progress value="${Math.min(value,goal)}" max="${goal}" aria-label="Objectif quotidien"></progress>`:""}`:
    `<div class="v5h-today"><strong>Pas encore saisi</strong>${goal?`<span> · objectif ${number(goal)} ${unit}</span>`:""}</div>`;
  const sum = (records,field,dates) => {
    const xs=dates.map(k=>records?.[k]?.[field]).filter(Number.isFinite);
    return xs.length ? xs.reduce((a,b)=>a+b,0) : null;
  };
  const cleanNote = s => s ? ` · ${escape(s)}` : "";
  function refresh(){
    const root=getRoot();
    if(!root?.dataset.mounted)return;
    const h=getState(), now=today(), r=h.regimen??{}, next=planned(h);
    if(now!==activeDay){
      for(const kind of ["water","activity","injections","checkins"]){
        const f=selectForm(kind);
        if(!f.dataset.dirty&&f.elements.date.value===activeDay)fillRecord(kind,now);
      }
      root.querySelectorAll("#v5h-summary-date,[data-history-period]").forEach(el=>{
        if(el.value===activeDay)el.value=now;
      });
      activeDay=now;
    }
    const waterGoal=inRange(h.waterGoal,1,100000)?h.waterGoal:2000;
    const stepGoal=![0,6].includes(parseDate(now).getDay())&&inRange(h.stepGoal,1,150000)?h.stepGoal:null;
    const datesFor=kind=>{
      const end = root.querySelector(`[data-history-period="${kind}"]`).value;
      return dates7(validDate(end)&&end<=now?end:now);
    };
    const waterDates=datesFor("water"), activityDates=datesFor("activity");
    root.querySelectorAll('input[name="date"], #v5h-summary-date, [data-history-period]').forEach(el=>{el.max=now;});
    $("v5h-next").innerHTML=next?
      `<div><b>Prochaine date prévue</b><div class="v5h-today">${formatDate(next)}</div></div><div class="sub">${inRange(r.baselineWeight,1,500)?`Référence : ${number(r.baselineWeight)} kg.`:""}${inRange(r.dose,0.001,100)?` Dose prescrite saisie : ${number(r.dose)} mg.`:""}</div>`:
      empty("Renseigne la date de début pour afficher le prochain jour prévu.");
    $("v5h-hydration-today").innerHTML=daySummary(h.water?.[now]?.ml,waterGoal,"ml");
    $("v5h-activity-today").innerHTML=daySummary(h.activity?.[now]?.steps,stepGoal,"pas")+
      `<p class="sub">${Number.isFinite(h.activity?.[now]?.minutes)?`${number(h.activity[now].minutes)} min de marche`:"Aucune durée de marche aujourd’hui"}</p>`;
    $("v5h-list-water").innerHTML=rowsHTML(h.water,row=>`${number(row.ml)} ml`,"water");
    $("v5h-list-activity").innerHTML=rowsHTML(h.activity,row=>[Number.isFinite(row.steps)?`${number(row.steps)} pas`:"",Number.isFinite(row.minutes)?`${number(row.minutes)} min de marche`:""].filter(Boolean).join(" · "),"activity");
    $("v5h-list-injections").innerHTML=rowsHTML(h.injections,row=>`${Number.isFinite(row.dose)?`${number(row.dose)} mg`:"Dose non renseignée"}${cleanNote(row.note)}`,"injections");
    $("v5h-list-checkins").innerHTML=rowsHTML(h.checkins,row=>{
      return [["Appétit",row.appetite],["Satiété",row.satiety],["Nausées",row.nausea],["Fatigue",row.fatigue],["Gêne digestive",row.digestive]].filter(([,v])=>inRange(v,1,3)).map(([label,v])=>`${label} : ${ranges[v].toLowerCase()}`).concat(inRange(row.transit,1,4)?[`Transit : ${transitOptions[row.transit].toLowerCase()}`]:[]).join(" · ")+cleanNote(row.effects)+cleanNote(row.note)||"Aucun détail";
    },"checkins");
    const weeklyTotal=sum(h.water,"ml",waterDates), weeklySteps=sum(h.activity,"steps",activityDates), weeklyMinutes=sum(h.activity,"minutes",activityDates);
    $("v5h-weekly-water").innerHTML=`<h3>${shortDate(waterDates[0])} – ${shortDate(waterDates[6])}</h3>${weeklyTotal===null?"":`<p class="sub">${number(weeklyTotal)} ml saisis</p>`}`+
      chart(waterDates.map(date=>({date,value:h.water?.[date]?.ml})),"Hydratation","ml",true);
    $("v5h-weekly-activity").innerHTML=`<h3>${shortDate(activityDates[0])} – ${shortDate(activityDates[6])}</h3>${weeklySteps===null&&weeklyMinutes===null?"":`<p class="sub">${[weeklySteps===null?"":`${number(weeklySteps)} pas`,weeklyMinutes===null?"":`${number(weeklyMinutes)} min`].filter(Boolean).join(" · ")} saisis</p>`}`+
      chart(activityDates.map(date=>({date,value:h.activity?.[date]?.steps})),"Pas","pas",true)+
      chart(activityDates.map(date=>({date,value:h.activity?.[date]?.minutes})),"Marche","min",true);
    const weights=(Array.isArray(data.weights)?data.weights:[]).filter(row=>validDate(row.date)&&inRange(row.value,1,500)).slice().sort((a,b)=>a.date.localeCompare(b.date));
    const reference=validDate(r.startDate)&&inRange(r.baselineWeight,1,500)?{date:r.startDate,value:r.baselineWeight}:null;
    const during=reference?[reference,...weights.filter(w=>w.date>=r.startDate)]:weights;
    $("v5h-weight-chart").innerHTML=chart(during.slice(-30),"Poids","kg");
    let datePeriod=$("v5h-summary-date").value;
    if(!validDate(datePeriod))datePeriod=now;
    const start=step(datePeriod,-((parseDate(datePeriod).getDay()+6)%7)), end=step(start,6);
    const checkins=Object.entries(h.checkins??{}).filter(([date])=>validDate(date)&&date>=start&&date<=end).map(([,row])=>row);
    const injections=sortDates(h.injections).filter(date=>date>=start&&date<=end);
    const weekWeights=during.filter(row=>row.date>=start&&row.date<=end);
    const recap=[["appetite","Appétit"],["satiety","Satiété"],["nausea","Nausées"],["fatigue","Fatigue"],["digestive","Gêne digestive"]].map(([key,label])=>{
      const levels=checkins.map(row=>row[key]).filter(n=>inRange(n,1,3));
      const n=levels.length;
      const stats=key==="appetite"||key==="satiety"?
        `niveau moyen ${number(Math.round(levels.reduce((a,b)=>a+b,0)/n*10)/10)}/3`:
        `niveau maximal ${Math.max(...levels)}/3`;
      return `<li>${label} : ${n?`${n} jour(s) · ${stats}`:"non renseigné"}</li>`;
    });
    const recordedTransit=Array.from(new Set(checkins.map(row=>row.transit).filter(n=>inRange(n,1,4)))).map(n=>transitOptions[n].toLowerCase());
    if(recordedTransit.length)recap.push(`<li>Transit : ${recordedTransit.join(", ")}</li>`);
    $("v5h-weekly-health").innerHTML=`<p class="sub">${shortDate(start)} – ${shortDate(end)} · ${injections.length} injection(s) notée(s) · ${checkins.length} jour(s) de suivi</p>`+
      (checkins.length?`<ul class="v5h-summary-list">${recap.join("")}</ul>`:"")+
      (weekWeights.length>1?`<p class="sub">Variation entre les pesées de la semaine : ${number(Math.round((weekWeights.at(-1).value-weekWeights[0].value)*10)/10)} kg</p>`:"");
  }
  return {mount,refresh,planned};
})();
function v5MountHealth(){ v5HealthUI.mount(); }
function v5RefreshHealth(){ v5HealthUI.refresh(); }
