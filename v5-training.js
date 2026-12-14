"use strict";

const v5DayNames = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const v5DefaultWeek = Object.freeze(["", "A", "walk", "B", "walk", "C", ""]);
const v5Primary = new Set(["legpress", "chest", "lat", "hack", "row", "incline", "hip", "shoulder", "row2"]);
const v5Kinds = ["", "A", "B", "C", "walk"];
const v5KindName = k => k === "walk" ? "Marche · 30 min" : k ? `Full Body ${k}` : "Jour libre";
const v5T = () => data.v5.training;
const v5TrainingDate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const v5DateAdd = (key, days) => new Date(Date.parse(key) + 86400000 * days).toISOString().slice(0, 10);
const v5Day = key => new Date(key + "T12:00:00Z").getUTCDay();
const v5Monday = key => v5DateAdd(key, -(v5Day(key) + 6) % 7);
const v5IsWeekday = key => v5Day(key) >= 1 && v5Day(key) <= 5;
const v5Num = (n, min, max, fallback) => typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
const v5Number = n => new Intl.NumberFormat("fr-FR", {maximumFractionDigits: 1}).format(n);
const v5ShortDate = key => new Intl.DateTimeFormat("fr-FR", {weekday:"short", day:"numeric", month:"short", timeZone:"UTC"}).format(new Date(key + "T12:00:00Z"));

function v5Week() {
  const saved = v5T().week;
  return v5DefaultWeek.map((k, day) => day && day !== 6 && v5Kinds.includes(saved?.[day]) ? saved[day] : k);
}

function v5Occurrences(from, through) {
  const moves = v5T().moves || {};
  const out = [];
  const week = v5Week();
  for (let d = from; d <= through; d = v5DateAdd(d, 1)) {
    const kind = week[v5Day(d)];
    if (kind && !Object.hasOwn(moves, d)) out.push({kind, source:d, date:d});
  }
  for (const [source, move] of Object.entries(moves)) {
    if (!v5TrainingDate(source) || !v5TrainingDate(move?.date) || !v5IsWeekday(move.date) || !v5Kinds.includes(move.kind) || !move.kind) continue;
    if (move.date >= from && move.date <= through) out.push({kind:move.kind, source, date:move.date});
  }
  return out.sort((a,b) => a.date.localeCompare(b.date) || a.source.localeCompare(b.source));
}

function v5PlannedDone(item) {
  return item.kind !== "walk" && data.sessions.some(s => s.sets > 0 && (s.planSource ? s.planSource === item.source : s.date === item.date && s.program === item.kind));
}

function v5NextPlanned() {
  const now = TODAY();
  return v5Occurrences(now, v5DateAdd(now, 34)).find(item => item.kind !== "walk" && !v5PlannedDone(item));
}

function v5RepriseWeek(on = TODAY()) {
  const date = v5T().start;
  return v5TrainingDate(date) ? Math.max(1, 1 + Math.floor((Date.parse(on) - Date.parse(date)) / (7 * 86400000))) : 1;
}

function v5PlanExercise(program, index, mode = "normal", lighter = false) {
  const [id, label, defaultLoad, defaultRest] = PROGRAMS[program][index];
  const main = v5Primary.has(id), [lo, hi] = parseRepRange(label);
  const c = v5T().custom?.[program + "-" + index] || {};
  const week = v5RepriseWeek();
  const maxSets = Math.round(v5Num(c.sets, 1, 6, parseInt(label, 10)));
  const mainRank = PROGRAMS[program].slice(0, index + 1).filter(x => v5Primary.has(x[0])).length;
  let sets = 2;
  if (week > 2) {
    sets = Math.min(2, maxSets);
    if (v5T().recover && maxSets > 2 && (week >= 5 || (main && mainRank <= week - 2))) {
      sets = Math.min(maxSets, week < 5 ? 3 : week - 2);
    }
  }
  const manualReps = Math.round(v5Num(c.reps, 1, 40, 0));
  const load = v5Num(data.loads[program + "-" + index], 0, 1000, defaultLoad);
  const rest = Math.round(v5Num(c.rest, 15, 600, main ? 150 : Math.max(60, Math.min(90, defaultRest))));
  if (mode === "light") sets = Math.max(1, sets - 1);
  const reps = manualReps || lo;
  return {baseIndex:index, id, main, sets, reps, load:mode === "light" && lighter ? Math.round(load * 0.9 * 100) / 100 : load, rest:mode === "light" ? rest + 30 : rest, target:`${sets} × ${manualReps || `${lo}–${hi}`}`, done:[]};
}

function v5WorkoutItems(program, mode, lighter) {
  const items = PROGRAMS[program].map((_, i) => v5PlanExercise(program, i, mode, lighter));
  if (mode === "express") return items.slice(0, 4);
  if (mode !== "light") return items;
  const priority = items.filter(x => x.main).slice(0, 4);
  // Respecte la durée cible lorsque des temps de repos longs ont été personnalisés.
  let projected = 210;
  return priority.filter((x, i) => {
    projected += x.sets * (60 + x.rest) + 90;
    return i < 2 || projected <= 1800;
  });
}

function v5ExerciseSettings(p, i) {
  const plan = v5PlanExercise(p, i);
  const c = v5T().custom?.[p + "-" + i] || {};
  const [id, label] = PROGRAMS[p][i];
  return `<details class="card v5t-space"><summary>Personnaliser <span class="tiny">(${plan.main ? "exercice principal" : "isolation"})</span></summary>
  <form class="v5t-grid v5t-space" onsubmit="v5SaveExercise(event,'${p}',${i})">
    <label>Charge (kg)<input name="load" type="number" min="0" max="1000" step="0.01" value="${plan.load}" required></label>
    <label>Séries cibles après reprise<input name="sets" type="number" min="1" max="6" value="${Math.round(v5Num(c.sets,1,6,parseInt(label,10)))}" required></label>
    <label>Répétitions cibles<input name="reps" type="number" min="1" max="40" placeholder="${parseRepRange(label).join("–")}" value="${v5Num(c.reps,1,40,"")}"></label>
    <label>Repos (s)<input name="rest" type="number" min="15" max="600" placeholder="${plan.rest}" value="${v5Num(c.rest,15,600,"")}"></label>
    <button class="accentBtn" type="submit">Enregistrer</button>
    <button class="soft" type="button" onclick="v5ResetExercise('${p}',${i})">Réglages par défaut</button>
  </form><p class="tiny">Repos conseillé : ${plan.main ? "120 à 180 s" : "60 à 90 s"}. Deux séries pendant les deux premières semaines hors séance allégée.</p></details>`;
}

function v5SaveExercise(e, p, i) {
  e.preventDefault();
  const fields = new FormData(e.target);
  const key = p + "-" + i, value = {sets: Number(fields.get("sets"))};
  for (const key of ["reps","rest"]) if (fields.get(key) !== "") value[key] = Number(fields.get(key));
  const load = Number(fields.get("load"));
  (v5T().custom ||= {})[key] = value;
  data.loads[key] = load;
  persist();
  openExercise(p, i);
  toast("Exercice personnalisé");
}

function v5ResetExercise(p, i) {
  if (v5T().custom) delete v5T().custom[p + "-" + i];
  // Garde la dernière charge enregistrée et tout l’historique.
  persist();
  openExercise(p, i);
  toast("Séries, répétitions et repos rétablis");
}

function v5MountTraining() {
  const panel = $("v5TrainingPlanner");
  if (!panel) return;
  panel.innerHTML = `<div class="card"><div class="kicker">Ma semaine</div>
    <h3>Planning & reprise</h3><div id="v5PlanList"></div>
    <details class="v5t-space"><summary>Personnaliser la semaine</summary>
      <form class="v5t-grid v5t-space" id="v5PlanForm" onsubmit="v5SaveWeek(event)">
      ${v5DayNames.slice(1,6).map((text,i) => `<label>${text}<select name="d${i+1}">${v5Kinds.map(k => `<option value="${k}">${v5KindName(k)}</option>`).join("")}</select></label>`).join("")}
      <p class="tiny">Samedi et dimanche restent libres de sport. Le rappel de traitement est séparé du planning sportif.</p>
      <button class="accentBtn" type="submit">Enregistrer la semaine</button></form>
    </details>
    <details class="v5t-space"><summary>Régler la reprise</summary>
      <form class="v5t-space" id="v5RecoveryForm" onsubmit="v5SaveRecovery(event)">
        <label>Date de début de reprise<input name="start" type="date"></label>
        <label class="v5t-check"><input name="recover" type="checkbox"> Je récupère bien : réintroduire du volume progressivement à partir de la semaine 3</label>
        <p class="tiny">Sans cette option, reste à deux séries (ou moins si personnalisé après les deux premières semaines). Garde 2 à 3 répétitions en réserve et évite l’échec.</p>
        <button class="accentBtn" type="submit">Enregistrer la reprise</button>
      </form>
    </details>
  </div>`;
  $("v5Strength").innerHTML = `<details class="card v5t-space" open>
    <summary>Force et régularité</summary>
    <p class="sub">Objectif : maintenir la force pendant la perte de poids. Compare sur la même machine et avec la même technique. Aucune mesure de masse musculaire.</p>
    <div id="v5StrengthSummary"></div>
    <label class="v5t-space">Exercice<select id="v5StrengthExercise" onchange="v5RenderStrength()"></select></label>
    <div id="v5StrengthChart"></div><div id="v5StrengthHistory"></div>
    <h4>Par groupe musculaire</h4>
    <p class="tiny">28 derniers jours, groupe principal de chaque exercice. Volume = charge × répétitions (kg cumulés), pas une comparaison de force entre machines.</p>
    <div id="v5StrengthGroups"></div></details>`;
  $("v5LightSheet").querySelector(".sheet").innerHTML = `<div class="handle"></div>
    <div class="row space"><h2 style="margin:0">Séance allégée</h2><button class="iconbtn" aria-label="Fermer" onclick="closeSheet('v5LightSheet')">✕</button></div>
    <p>Pour une fatigue légère ou une récupération moyenne : exercices principaux, moins de séries, 30 s de repos en plus. Durée cible : 20 à 30 min.</p>
    <p class="card">Nausées importantes, vertiges ou déshydratation : reporte la séance plutôt que de l’alléger.</p>
    <label class="v5t-check"><input id="v5LightReduce" type="checkbox"> Réduire les charges de 10 % pour aujourd’hui</label>
    <div class="row wrap v5t-space"><button class="accentBtn" onclick="v5StartLight()">Lancer la séance allégée</button><button class="soft" onclick="closeSheet('v5LightSheet');switchTab('training');$('v5TrainingPlanner').scrollIntoView()">Voir les options de report</button></div>`;
  $("v5PostponeSheet").querySelector(".sheet").innerHTML = `<div class="handle"></div>
    <div class="row space"><h2 style="margin:0">Reporter</h2><button class="iconbtn" aria-label="Fermer" onclick="closeSheet('v5PostponeSheet')">✕</button></div>
    <form class="v5t-space" onsubmit="v5SaveMove(event)">
      <p id="v5PostponeLabel"></p><label>Nouvelle date (du lundi au vendredi)<input id="v5MoveDate" type="date" required></label>
      <p class="tiny">Un report change seulement cette occurrence. Le planning habituel ne bouge pas.</p>
      <button class="accentBtn" type="submit">Confirmer le report</button>
      <button class="soft" type="button" id="v5UndoMove" onclick="v5UndoMove()">Rétablir la date initiale</button>
    </form>`;
}

let v5LightProgram, v5LightOccurrence, v5MoveItem;

function v5OpenLight(program, occurrence) {
  v5LightProgram = program;
  v5LightOccurrence = occurrence;
  $("v5LightReduce").checked = false;
  $("v5LightSheet").classList.add("open");
}

function v5StartLight() {
  closeSheet("v5LightSheet");
  startWorkoutSession(v5LightProgram, false, "light", $("v5LightReduce").checked, v5LightOccurrence);
}

function v5SaveWeek(e) {
  e.preventDefault();
  const fields = new FormData(e.target);
  v5T().week = v5DefaultWeek.map((k, d) => v5IsPlanDay(d) ? fields.get("d" + d) : k);
  persist();
  toast("Planning enregistré");
}

const v5IsPlanDay = d => d >= 1 && d <= 5;

function v5SaveRecovery(e) {
  e.preventDefault();
  const fields = new FormData(e.target), start = fields.get("start");
  if (start && (!v5TrainingDate(start) || start > TODAY())) return toast("Choisis une date valide, aujourd’hui ou passée.");
  v5T().start = start || null;
  v5T().recover = fields.has("recover");
  persist();
  toast("Reprise enregistrée");
}

function v5OpenMove(source, date, kind) {
  v5MoveItem = {source,date,kind};
  $("v5PostponeLabel").textContent = v5KindName(kind) + " · " + v5ShortDate(date);
  $("v5MoveDate").min = TODAY();
  $("v5MoveDate").max = v5DateAdd(TODAY(), 90);
  $("v5MoveDate").value = "";
  $("v5UndoMove").hidden = !Object.hasOwn(v5T().moves || {}, source);
  $("v5PostponeSheet").classList.add("open");
}

function v5SaveMove(e) {
  e.preventDefault();
  const date = $("v5MoveDate").value;
  if (!v5TrainingDate(date) || date < TODAY() || date > v5DateAdd(TODAY(),90) || !v5IsWeekday(date)) return toast("Choisis un jour de semaine dans les 90 prochains jours.");
  if (date === v5MoveItem.date) return toast("Choisis une autre date.");
  if (v5Occurrences(date, date).some(x => x.kind !== "walk" && x.source !== v5MoveItem.source) && v5MoveItem.kind !== "walk") return toast("Il y a déjà une séance de musculation ce jour-là.");
  if (v5Occurrences(date, date).some(x => x.kind === "walk" && x.source !== v5MoveItem.source) && v5MoveItem.kind === "walk") return toast("Il y a déjà une marche prévue ce jour-là.");
  const {source, kind} = v5MoveItem;
  (v5T().moves ||= {})[source] = {date,kind};
  persist();
  closeSheet("v5PostponeSheet");
  toast("Planning mis à jour");
}

function v5UndoMove() {
  delete v5T().moves[v5MoveItem.source];
  persist();
  closeSheet("v5PostponeSheet");
  toast("Date habituelle rétablie");
}

function v5StartPlan(source, kind) {
  const planned = v5Occurrences(TODAY(), TODAY()).find(x => x.source === source && x.kind === kind);
  if (planned && !v5PlannedDone(planned)) startWorkoutSession(kind, false, "normal", false, planned);
}

function v5TrackActivity(){
  switchTab("daily");
  $("v5h-hydration").open=false;
  $("v5h-activity").open=true;
}
function v5RenderPlan() {
  const now = TODAY(), monday = v5Monday(now), sunday = v5DateAdd(monday,6);
  const items = v5Occurrences(monday,sunday);
  const next = v5NextPlanned();
  const p = next?.kind || "A";
  $("v5PlanList").innerHTML = `<p class="sub">Semaine ${v5RepriseWeek()} de reprise · 2 à 3 répétitions en réserve</p>`
  + Array.from({length:7},(_,i) => {
    const date = v5DateAdd(monday, i), slots = items.filter(x => x.date === date);
    const health = data.v5.health, reg = health.regimen ?? {};
    const injectionDay = Number.isInteger(reg.weekday) && reg.weekday>=0 && reg.weekday<=6 ? reg.weekday : 0;
    const showInjection = !!health.injections?.[date] || (v5Day(date)===injectionDay && (!reg.startDate || date>=reg.startDate));
    const injection = !showInjection ? "" : `<button class="soft v5t-injection" onclick="switchTab('daily');document.getElementById('v5h-regimen').open=true">${health.injections?.[date]?"Injection notée":"Suivi injection"}</button>`;
    return `<div class="v5t-plan-day"><b>${v5ShortDate(date)}${date === now ? " · aujourd’hui" : ""}</b>${slots.length ? slots.map(x => {
      const completed = v5PlannedDone(x);
      return `<div class="row space wrap"><span>${v5KindName(x.kind)}${completed ? " · fait" : ""}${x.source !== x.date ? " · reporté" : ""}</span><div class="row wrap">${date === now && x.kind !== "walk" && !completed ? `<button class="accentBtn" onclick="v5StartPlan('${x.source}','${x.kind}')">Lancer</button>` : ""}${!completed && (date >= now || x.kind !== "walk") ? `<button class="soft" onclick="v5OpenMove('${x.source}','${x.date}','${x.kind}')">Reporter</button>` : ""}</div></div>`;
    }).join("") : '<span class="sub">Libre de sport</span>'}${injection}</div>`;
  }).join("");
  const week = v5Week();
  for (let i=1;i<=5;i++) $("v5PlanForm").elements.namedItem("d"+i).value = week[i];
  $("v5RecoveryForm").elements.start.value = v5TrainingDate(v5T().start) ? v5T().start : "";
  $("v5RecoveryForm").elements.recover.checked = !!v5T().recover;

  const workout=next?.date===now;
  const walk=!workout && items.some(x=>x.date===now && x.kind==="walk");
  const done=items.some(x=>x.date===now && v5PlannedDone(x));
  $("homeWorkout").textContent=workout ? `FULL BODY ${p}.` : walk ? "MARCHE." : done ? "SÉANCE FAITE." : "JOUR LIBRE.";
  $("homeWorkoutMeta").textContent=workout ? (v5RepriseWeek()<=2 ? "Reprise · 2 séries par exercice" : "2 à 3 répétitions en réserve") :
    walk ? "30 minutes à ton rythme" : next ? `Prochaine séance · ${v5ShortDate(next.date)}` : "Repos";
  $("v5HomeStart").hidden=!workout;
  $("v5HomeLight").hidden=!workout;
  $("v5TrackWalk").hidden=!walk;
  $("v5HomePlan").hidden=workout||walk;
  $("programDuration").textContent = v5RepriseWeek() <= 2 ? "2 séries / exercice" : "Volume adapté";
}

function v5History() {
  const rows = [];
  for (const [p, list] of Object.entries(PROGRAMS)) {
    list.forEach(([id], i) => {
      for (const x of data.exerciseHistory[p+"-"+i] || []) {
        if (v5TrainingDate(x.date) && Number.isFinite(x.load) && x.load >= 0 && Number.isFinite(x.reps) && x.reps > 0) rows.push({id,date:x.date,load:x.load,reps:x.reps,light:x.mode==="light"});
      }
    });
  }
  return rows.sort((a,b) => a.date.localeCompare(b.date));
}

function v5StrengthSeries(rows) {
  const limit = 12;
  const days = new Map();
  for (const row of rows) {
    const estimated = row.load > 0 && row.reps <= 12 ? row.load * (1 + row.reps / 30) : null;
    const day = days.get(row.date) || {date:row.date,load:0,volume:0,estimate:null};
    day.load = Math.max(day.load,row.load);
    day.volume += row.load*row.reps;
    if (estimated !== null && (day.estimate === null || estimated > day.estimate)) day.estimate = estimated;
    days.set(row.date, day);
  }
  return [...days.values()].slice(-limit);
}

function v5StrengthGraph(days, field, label) {
  const observed = days.filter(d => d[field] !== null);
  if (!observed.length) return "";
  const numbers = observed.map(d => d[field]), hi = Math.max(...numbers), lo = Math.min(...numbers);
  const points = numbers.map((n,i) => [observed.length > 1 ? 12 + i*296/(observed.length-1) : 160, hi > lo ? 64-(n-lo)*50/(hi-lo) : 39]);
  return `<div class="v5t-chart"><strong>${label} · ${v5Number(numbers.at(-1))} kg</strong>
    <svg viewBox="0 0 320 78" role="img" aria-label="${label}, première valeur ${v5Number(numbers[0])}, dernière ${v5Number(numbers.at(-1))} kilogrammes"><polyline points="${points.map(x => x.join(",")).join(" ")}" fill="none" stroke="currentColor" stroke-width="2.5"></polyline>${points.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="currentColor"></circle>`).join("")}</svg>
    <div class="tiny row space"><span>${v5ShortDate(observed[0].date)}</span><span>${v5ShortDate(observed.at(-1).date)}</span></div></div>`;
}

function v5RenderStrength() {
  const select = $("v5StrengthExercise");
  if (!select) return;
  const rows = v5History(), id = select.value;
  const series = v5StrengthSeries(rows.filter(r => r.id === id && !r.light));
  $("v5StrengthChart").innerHTML = series.length ? v5StrengthGraph(series,"load","Charge maximale du jour") + v5StrengthGraph(series,"estimate","Indice de force (1RM estimé)") + '<p class="tiny">Séances standard/express, 12 dates au plus. Indice Epley (1 à 12 reps), approximatif et sensible à l’effort. Ce n’est ni un test ni une charge à tenter.</p>' : '<p class="sub">Enregistre des séries standard ou express pour afficher une tendance.</p>';
  const last = rows.filter(r => r.id === id).slice(-12).reverse();
  $("v5StrengthHistory").innerHTML = `<details><summary>Dernières séries réalisées</summary>${last.length ? last.map(x=>`<div class="infoRow"><span>${v5ShortDate(x.date)}${x.light ? " · allégée" : ""}</span><b>${v5Number(x.load)} kg × ${v5Number(x.reps)}</b></div>`).join("") : '<p class="sub">Aucune série.</p>'}</details>`;
  const today = TODAY(), start = v5DateAdd(today,-27);
  const groups = new Map();
  for (const row of rows.filter(r=>r.date >= start && r.date <= today)) {
    const key = EX[row.id].group, totals = groups.get(key) || {sets:0, reps:0, volume:0};
    totals.sets++; totals.reps += row.reps; totals.volume += row.load*row.reps; groups.set(key, totals);
  }
  $("v5StrengthGroups").innerHTML = groups.size ? Array.from(groups, ([group,x]) => `<div class="infoRow"><span>${group}</span><b>${x.sets} séries · ${v5Number(x.reps)} reps · ${v5Number(x.volume)} kg</b></div>`).join("") : '<p class="sub">Pas de séries sur cette période.</p>';
  const weeks = Array.from({length:4},(_,i) => {
    const begin = v5DateAdd(v5Monday(today), -7*(3-i)), end = v5DateAdd(begin,6);
    const sessions = data.sessions.filter(s => s.date >= begin && s.date <= end && s.sets > 0);
    const volume = sessions.reduce((sum,s) => sum + v5Num(s.volume, 0, 10000000, 0), 0);
    return `<div class="infoRow"><span>Semaine du ${v5ShortDate(begin)}</span><b>${sessions.length} séances · ${v5Number(volume)} kg</b></div>`;
  });
  $("v5StrengthSummary").innerHTML = `<details><summary>Régularité et volume par semaine</summary>${weeks.join("")}</details>`;
}

function v5RefreshTraining() {
  if (!$("v5PlanList")) return;
  v5RenderPlan();
  const select = $("v5StrengthExercise");
  if (!select.options.length) {
    const ordered = Object.keys(EX).sort((a,b) => EX[a].name.localeCompare(EX[b].name, "fr"));
    const withHistory = v5History().at(-1)?.id;
    for (const id of ordered) select.add(new Option(EX[id].name,id));
    if (withHistory) select.value = withHistory;
  }
  v5RenderStrength();
}
