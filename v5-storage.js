"use strict";

const MYGYM_STORE = "myGymV4";
const MYGYM_PRE_V5 = MYGYM_STORE + ":pre-v5";
const MYGYM_PRE_IMPORT = MYGYM_STORE + ":pre-import";
const myGymStorage = { lastRaw: null, blocked: false, issue: "" };
const v5Object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const v5Own = (x,k) => Object.prototype.hasOwnProperty.call(x,k);
const v5Date = x => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
const v5Finite = x => typeof x === "number" && Number.isFinite(x);
const v5Escape = x => String(x ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function v5LocalDay(d = new Date()){
  return [d.getFullYear(), d.getMonth()+1, d.getDate()].map(x=>String(x).padStart(2,"0")).join("-");
}

function v5ValidateState(s){
  if(!v5Object(s) || ![4,5].includes(s.version)) throw Error("Ce fichier ne contient pas une sauvegarde MyGym V4 ou V5.");
  const objects = ["settings","foods","loads","exerciseHistory","v5"];
  const arrays = ["weights","favorites","sessions","crowd","measurements"];
  if(objects.some(k => v5Own(s,k) && !v5Object(s[k])) || arrays.some(k=>v5Own(s,k) && !Array.isArray(s[k]))){
    throw Error("Structure de sauvegarde invalide.");
  }
  const dated = o => v5Object(o) && v5Date(o.date);
  const food = o => v5Object(o) && typeof o.name === "string" && v5Finite(o.kcal) &&
    ["protein","carbs","fat","fiber"].every(k => o[k] == null || v5Finite(o[k]));
  if((s.weights||[]).some(o=>!dated(o)||!v5Finite(o.value)) ||
     (s.favorites||[]).some(o=>!food(o)) ||
     Object.values(s.foods||{}).some(a=>!Array.isArray(a)||a.some(o=>!food(o))) ||
     Object.values(s.exerciseHistory||{}).some(a=>!Array.isArray(a)||a.some(o=>!dated(o)||!v5Finite(o.load)||!v5Finite(o.reps)||!v5Finite(o.rpe))) ||
     Object.values(s.loads||{}).some(x=>!v5Finite(x)) ||
     (s.sessions||[]).some(o=>!dated(o)||!["A","B","C"].includes(o.program)||!v5Finite(o.sets)||!v5Finite(o.minutes)||!v5Finite(o.volume)) ||
     (s.crowd||[]).some(o=>!dated(o)|| typeof o.time!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.time)||!["calme","normale","blindée"].includes(o.value)) ||
     (s.measurements||[]).some(o=>!dated(o)||["waist","arm","thigh","chest"].some(k=>o[k]!=null && !v5Finite(o[k]))) ||
     (s.v5 && ["health","training"].some(k=>v5Own(s.v5,k) && !v5Object(s.v5[k])))){
    throw Error("Certaines entrées ne correspondent pas au format MyGym.");
  }
  const health=s.v5?.health;
  if(health){
    for(const k of ["water","activity","injections","checkins"]){
      if(v5Own(health,k) && (!v5Object(health[k]) || Object.entries(health[k]).some(([d,row])=>!v5Date(d)||!v5Object(row)))){
        throw Error("Le journal de suivi contient une entrée invalide.");
      }
    }
    if(v5Own(health,"regimen") && !v5Object(health.regimen)) throw Error("Les paramètres du suivi sont invalides.");
  }
  if(s.settings && (["goalWeight","calGoal","proteinGoal"].some(k=>s.settings[k]!=null && !v5Finite(s.settings[k])) ||
     (s.settings.weeklyGoal!=null && (!Number.isInteger(s.settings.weeklyGoal)||s.settings.weeklyGoal<1||s.settings.weeklyGoal>7)) ||
     (s.settings.gymTime!=null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.settings.gymTime)))){
    throw Error("Réglages MyGym invalides.");
  }
  return s;
}
function v5Upgrade(source, defaults){
  const s = source ? v5ValidateState(source) : {};
  const out = {...structuredClone(defaults),...s,version:5};
  out.settings = {...defaults.settings,...s.settings};
  out.v5 = {...s.v5, health:s.v5?.health ?? {}, training:s.v5?.training ?? {}};
  return out;
}
function v5Load(defaults, storage = localStorage){
  try {
    const raw = storage.getItem(MYGYM_STORE);
    myGymStorage.lastRaw = raw;
    if(raw === null) return v5Upgrade(null, defaults);
    const parsed = v5ValidateState(JSON.parse(raw));
    const updated = v5Upgrade(parsed, defaults);
    if(parsed.version === 4){
      if(storage.getItem(MYGYM_PRE_V5) === null) storage.setItem(MYGYM_PRE_V5,raw);
      if(storage.getItem(MYGYM_PRE_V5) === null) throw Error("La copie V4 n’a pas pu être faite.");
      v5Write(updated, storage);
    }
    return updated;
  } catch(e) {
    myGymStorage.blocked = true;
    myGymStorage.issue = "Impossible d’ouvrir ou de sauvegarder les données locales. L’original n’a pas été écrasé. Les nouvelles saisies ne seront pas enregistrées.";
    try { return v5Upgrade(JSON.parse(myGymStorage.lastRaw), defaults); }
    catch { return v5Upgrade(null, defaults); }
  }
}
function v5Write(state, storage = localStorage, recover = false){
  if(myGymStorage.blocked && !recover) throw Error(myGymStorage.issue);
  if(storage.getItem(MYGYM_STORE) !== myGymStorage.lastRaw) throw Error("Stockage modifié ailleurs. Exporte ce que tu viens de saisir si nécessaire, puis recharge l’app.");
  const raw = JSON.stringify(state);
  storage.setItem(MYGYM_STORE,raw);
  myGymStorage.lastRaw = raw;
}
function v5Save(state){
  try {
    v5Write(state);
    return true;
  } catch(e) {
    myGymStorage.issue = e.name === "QuotaExceededError" ?
      "Stockage plein. Exporte les données avant de quitter ; cette saisie n’est pas enregistrée." : e.message;
    v5StorageNotice();
    return false;
  }
}
function v5StorageNotice(){
  const el=document.getElementById("v5StorageNotice");
  if(el) { el.hidden=!myGymStorage.issue; el.textContent=myGymStorage.issue; }
}

function v5Download(obj,name){
  const a=document.createElement("a");
  const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:"application/json"}));
  a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
function v5ReadPhotos(){
  return openPhotosDB().then(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction("photos","readonly");
    const q=tx.objectStore("photos").getAll();
    tx.oncomplete=()=>{db.close();resolve(q.result);};
    tx.onabort=tx.onerror=()=>{db.close();reject(Error("Les photos locales sont inaccessibles."));};
  }));
}
function v5PhotoData(photo){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve({date:photo.date,mime:photo.blob.type||"application/octet-stream",base64:String(reader.result).split(",")[1]});
    reader.onerror=reject; reader.readAsDataURL(photo.blob);
  });
}
function v5PhotoBlob(photo){
  if(!v5Object(photo)||!v5Date(photo.date)||!/^(image\/[a-z0-9.+-]+|application\/octet-stream)$/.test(photo.mime) ||
     typeof photo.base64!=="string"||!photo.base64.length) throw Error("La sauvegarde contient une photo invalide.");
  const raw=atob(photo.base64);
  return {date:photo.date,blob:new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:photo.mime})};
}
async function v5PhotoKey(row){
  const hash=await crypto.subtle.digest("SHA-256",await row.blob.arrayBuffer());
  return row.date+":"+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}
async function v5MergePhotos(photos){
  if(!photos.length)return;
  const existing=new Set(await Promise.all((await v5ReadPhotos()).map(v5PhotoKey)));
  const additions=[];
  for(const p of photos){
    const key=await v5PhotoKey(p);
    if(!existing.has(key)){existing.add(key);additions.push(p);}
  }
  if(!additions.length)return;
  const db=await openPhotosDB();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction("photos","readwrite"), store=tx.objectStore("photos");
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onabort=tx.onerror=()=>{db.close();reject(Error("Les photos n’ont pas pu être importées."));};
    additions.forEach(p=>store.add(p));
  });
}
async function exportData(){
  try{
    const photos=await Promise.all((await v5ReadPhotos()).map(v5PhotoData));
    v5Download({format:"MyGym-backup",formatVersion:1,state:data,photos},"MyGym-V5-complet-"+TODAY()+".json");
    toast("Sauvegarde complète exportée");
  }catch(e){toast("Export des photos impossible. Essaie l’export sans photos.");}
}
function exportLegacy(){
  const {v5,...legacy}=data;
  v5Download({...legacy,version:4},"MyGym-V4-compatible-"+TODAY()+".json");
}
function exportRaw(which){
  try{
    const raw=localStorage.getItem(which==="v4"?MYGYM_PRE_V5:MYGYM_PRE_IMPORT);
    if(raw===null){toast("Aucune copie locale disponible.");return;}
    v5Download(JSON.parse(raw),which==="v4"?"MyGym-V4-avant-migration.json":"MyGym-avant-import.json");
  }catch{toast("Copie locale indisponible.");}
}
function v5SaveImportSnapshot(){
  const raw=localStorage.getItem(MYGYM_STORE);
  if(raw!==myGymStorage.lastRaw) throw Error("Les données ont changé dans un autre onglet. Recharge avant l’import.");
  if(raw!==null) localStorage.setItem(MYGYM_PRE_IMPORT,raw);
}
function v5FinishRestore(s){
  v5Write(s,localStorage,true);
  myGymStorage.blocked=false; myGymStorage.issue="";
  data=s; v5StorageNotice(); loadProgressPhotos();
  document.dispatchEvent(new Event("mygym:restore"));
  if(data.onboarded) $("onboard").classList.remove("open");
  refreshAll();
}
async function importData(e){
  const f=e.target.files[0]; e.target.value="";
  if(!f)return;
  try{
    const parsed=JSON.parse(await f.text());
    if(parsed?.format==="MyGym-local-profile"){ v5ImportProfile(parsed); return; }
    const full=parsed?.format==="MyGym-backup";
    if(full && (parsed.formatVersion!==1||!Array.isArray(parsed.photos)))throw Error("Format de sauvegarde inconnu.");
    const payload=full?parsed.state:parsed;
    if(!v5Object(payload)||!v5Object(payload.settings)||!v5Object(payload.foods)||
       !["sessions","weights","measurements","favorites"].every(k=>Array.isArray(payload[k])))
      throw Error("Sauvegarde incomplète. Import annulé.");
    const s=v5Upgrade(payload,DEFAULT);
    const photos=full?parsed.photos.map(v5PhotoBlob):[];
    if(typeof session!=="undefined"&&session)throw Error("Termine la séance avant d’importer.");
    if(!confirm("Remplacer les journaux et réglages par ce fichier ? Une copie de l’état actuel sera conservée. Les photos existantes ne seront pas supprimées.")) return;
    if(!full && !parsed.v5) s.v5 = structuredClone(data.v5);
    v5SaveImportSnapshot();
    // Insert only missing photos. No local photo or journal is deleted on failure.
    const before=myGymStorage.lastRaw;
    await v5MergePhotos(photos);
    if(myGymStorage.lastRaw!==before)throw Error("L’app a été modifiée pendant l’import. Les journaux n’ont pas été remplacés.");
    v5FinishRestore(s);
    toast("Sauvegarde importée");
  }catch(e){toast(e.message||"Fichier invalide.");}
}
function restoreSnapshot(which){
  try{
    const raw=localStorage.getItem(which==="v4"?MYGYM_PRE_V5:MYGYM_PRE_IMPORT);
    if(!raw){toast("Aucune copie locale disponible.");return;}
    const s=v5Upgrade(JSON.parse(raw),DEFAULT);
    if(!confirm("Restaurer cette copie ? Les journaux plus récents seront remplacés. Les photos restent locales. Exporte-les si tu veux les conserver séparément."))return;
    if(which==="v4")v5SaveImportSnapshot();
    else {
      const current=localStorage.getItem(MYGYM_STORE);
      if(current!==myGymStorage.lastRaw)throw Error("Recharge avant de restaurer.");
      if(current!==null)localStorage.setItem(MYGYM_STORE+":pre-restore",current);
    }
    v5FinishRestore(s);
    toast("Copie locale restaurée");
  }catch(e){toast(e.message||"Restauration impossible.");}
}

function v5ImportProfile(p){
  if(p.formatVersion!==1 || !v5Object(p.settings)||!v5Object(p.regimen)||
     !["goalWeight","calGoal","proteinGoal"].every(k=>v5Finite(p.settings[k])&&p.settings[k]>0)||
     !v5Date(p.regimen.startDate)||!v5Finite(p.regimen.baselineWeight)||p.regimen.baselineWeight<=0){
    throw Error("Profil local invalide.");
  }
  const next=structuredClone(data);
  for(const k of ["goalWeight","calGoal","proteinGoal"]){
    if(next.settings[k]==null)next.settings[k]=p.settings[k];
  }
  const r=next.v5.health.regimen??={};
  if(!r.startDate)r.startDate=p.regimen.startDate;
  if(r.baselineWeight==null||r.baselineWeight==="")r.baselineWeight=p.regimen.baselineWeight;
  v5Write(next);
  data=next; document.dispatchEvent(new Event("mygym:restore")); refreshAll(); openSettings(); toast("Profil local ajouté, objectifs existants conservés");
}

// A profile is local input. Never put its contents into a URL or analytics.
function v5ParseCode(){
  const [startDate,...values]=$("profileCode").value.trim().replaceAll(",",".").split("|").map(x=>x.trim());
  const [baselineWeight,goalWeight,calGoal,proteinGoal]=values.map(Number);
  if(!v5Date(startDate)||startDate>TODAY()||values.length!==4||
     !values.every(x=>/^\d+(\.\d+)?$/.test(x)&&Number.isFinite(+x)&&+x>0)||
     baselineWeight>500||goalWeight>500) return null;
  return {formatVersion:1,settings:{goalWeight,calGoal,proteinGoal},regimen:{startDate,baselineWeight}};
}
function v5PreviewCode(){
  const profile=v5ParseCode(), box=$("profilePreview");
  if(!profile){box.textContent="Vérifie la date et les quatre valeurs.";return;}
  const existing=data.v5.health.regimen||{};
  const start=existing.startDate||profile.regimen.startDate;
  const weight=existing.baselineWeight||profile.regimen.baselineWeight;
  const goals=Object.entries(profile.settings).map(([k,v],i)=>{
    const current=data.settings[k];
    return v5Number(current??v)+[" kg"," kcal"," g"][i]+(current!=null?" (conservé)":"");
  });
  box.textContent="Après application · "+start+" · référence "+v5Number(weight)+" kg · "+goals.join(" · ");
}
function v5ApplyCode(){
  const p=v5ParseCode();
  if(!p)return v5PreviewCode();
  try{
    v5ImportProfile(p);
    $("localProfile").open=false;
  }catch(e){$("profilePreview").textContent=e.message;}
}
