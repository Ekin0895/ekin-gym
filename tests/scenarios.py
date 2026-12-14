"""Run python tests/scenarios.py after installing Playwright browsers."""
from regression import Quiet, root, sync_playwright, os, tempfile, http, functools, threading, Path

def exercise(page):
    page.evaluate("""() => {
      const check=(ok,name)=>{if(!ok)throw Error(name)};
      const submit=(kind,values)=>{
        const form=document.querySelector('[data-form="'+kind+'"]');
        for(const [k,v] of Object.entries(values))form.elements.namedItem(k).value=v;
        form.requestSubmit();
      };
      for(const ml of [150,250,500])document.querySelector('[data-water-add="'+ml+'"]').click();
      const h=data.v5.health, now=TODAY(), t=v5T();
      check(h.water[now].ml===900,"water");
      submit("water",{ml:625});submit("waterGoal",{value:2400});
      submit("activity",{steps:3500,minutes:32});submit("stepGoal",{value:5500});
      submit("regimen",{dose:1});
      submit("injections",{dose:1,note:"test"});
      submit("checkins",{appetite:1,satiety:2,fatigue:1,nausea:2,transit:1,note:"<b>test</b>"});
      check(h.water[now].ml===625&&h.waterGoal===2400,"correction");
      check(h.stepGoal===5500&&h.activity[now].minutes===32&&h.activity[now].steps===3500,"activity");
      check(h.injections[now].dose===1&&h.regimen.dose===1&&h.checkins[now].satiety===2,"journal");
      check($("v5h-weekly-health").textContent.includes("1 injection"),"review");
      check(v5Week().join(",")===",A,walk,B,walk,C,","schedule");
      const mon=v5DateAdd(v5Monday(now),7);
      v5OpenMove(mon,mon,"A");
      for(const n of [5,6,1]){
        $("v5MoveDate").value=v5DateAdd(mon,n);
        v5SaveMove({preventDefault(){}});
        check(!!t.moves?.[mon]===(n===1),"postpone");
      }
      check(v5Occurrences(mon,mon).length===0,"moved");
      for(const p of ["A","B","C"]){
        const full=v5WorkoutItems(p,"normal"),light=v5WorkoutItems(p,"light",true);
        check(full.length===7&&full.every(x=>x.sets===2&&(x.main?x.rest>=120&&x.rest<=180:x.rest>=60&&x.rest<=90)),"reprise");
        check(light.length>=2&&light.every(x=>x.main&&x.sets===1&&x.rest===180&&x.load<full[x.baseIndex].load),"light");
        for(const x of full)check(videoEmbed(EX[x.id]).includes("youtube-nocookie.com/embed/"+EX[x.id].yt)&&EX[x.id].tips.length,"video");
      }
      t.start=v5DateAdd(now,-14);
      check(v5PlanExercise("A",0).sets===2,"recovery off");
      t.recover=true;
      check(v5PlanExercise("A",0).sets===3&&v5PlanExercise("A",1).sets===2,"week 3");
      t.start=v5DateAdd(now,-28);
      check(v5WorkoutItems("B","normal").every((x,i)=>x.sets===parseInt(PROGRAMS.B[i][1])),"volume");
      openExercise("A",0);
      const f=$("exerciseSheetContent").querySelector("form");
      for(const [k,v] of Object.entries({load:55,sets:3,reps:9,rest:165}))f.elements.namedItem(k).value=v;
      f.requestSubmit();closeSheet("exerciseSheet");
      startWorkoutSession("A",false);validateSet();
      check(timerLeft===165&&session.volume===495,"session");skipTimer();finishWorkout();saveWorkout();
      startWorkoutSession("A",false,"light",true);validateSet();skipTimer();finishWorkout();saveWorkout();
      check(data.loads["A-0"]===55&&data.sessions.length===2,"preserve");
      $("v5StrengthExercise").value="legpress";v5RenderStrength();
      check($("v5StrengthChart").querySelectorAll("svg").length===2,"strength");
      $("mWaist").value=92;saveMeasurements();
      check(data.measurements.at(-1).waist===92,"waist");
    }""")

def run(pw, engine, srv):
    url=f"http://127.0.0.1:{srv.server_port}/"
    args = {"executable_path":os.environ["CHROME_PATH"]} if engine=="chromium" and os.getenv("CHROME_PATH") else {}
    with tempfile.TemporaryDirectory() as profile:
        ctx=getattr(pw,engine).launch_persistent_context(profile,**args,viewport={"width":375,"height":812},is_mobile=True,has_touch=True,timezone_id="Europe/Paris")
        page=ctx.new_page()
        page.set_default_timeout(12000)
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.route("https://**/*",lambda route:route.abort())
        page.goto(url)
        page.click('button[onclick="finishOnboarding()"]')
        page.click('button[aria-label="Réglages"]')
        page.click('#localProfile summary')
        page.fill('#profileCode','2024-03-03|93,4|77|2215|141')
        page.click('button[onclick="v5ApplyCode()"]')
        assert page.evaluate('data.settings.proteinGoal===141&&v5Baseline()===93.4&&data.weights.length===0')
        page.evaluate('closeSheet("settingsSheet")')
        exercise(page)
        for tab in ["training","daily","nutrition","progress","motivation","home"]:
            page.evaluate("t=>switchTab(t)",tab)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),tab
        page.wait_for_function("navigator.serviceWorker.controller!==null")
        assert page.evaluate("async()=> (await caches.keys()).some(k=>k.endsWith('v5.0.1'))")
        srv.shutdown()
        srv.server_close()
        if engine=="chromium": ctx.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector("#splash.hide",state="attached")
        assert page.evaluate("data.sessions.length===2 && data.v5.health.water[TODAY()].ml===625 && data.measurements.length===1")
        if engine=="chromium": assert page.evaluate("!videoEmbed(EX.lat).includes('iframe')")
        assert not errors,errors
        ctx.close()
        print(engine,"OK",flush=True)

if __name__=="__main__":
    with sync_playwright() as pw:
        for engine in os.getenv("ENGINES","chromium,webkit").split(","):
            with http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root))) as srv:
                threading.Thread(target=srv.serve_forever,daemon=True).start()
                try: run(pw,engine,srv)
                finally: srv.shutdown()
