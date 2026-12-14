"""Run against this checkout: python tests/regression.py (requires Python Playwright).
Set CHROME_PATH or WEBKIT_PATH to use non-default browser binaries.
"""
import base64
import functools
import http.server
import json
import os
from pathlib import Path
import tempfile
import threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
sample = {
    "version":4,"onboarded":True,"startWeight":91.0,
    "settings":{"goalWeight":76,"calGoal":2250,"proteinGoal":153,"weeklyGoal":3,"sound":False,"haptics":False,"gymTime":"18:00","weighDay":1},
    "weights":[{"date":"2024-08-01","value":91.0},{"date":"2024-08-11","value":90.1}],
    "measurements":[{"date":"2024-08-11","waist":97,"chest":None,"arm":34,"thigh":None}],
    "sessions":[{"date":"2024-08-11","program":"A","express":False,"minutes":45,"sets":12,"volume":3500}],
    "foods":{"2024-08-11":[{"name":"Repas fictif","kcal":500,"protein":33}]},
    "favorites":[{"name":"Repas fictif","kcal":500,"protein":33}],"loads":{"A-0":44},
    "exerciseHistory":{"A-0":[{"date":"2024-08-11","load":44,"reps":10,"rpe":7}]},
    "crowd":[{"date":"2024-08-11","time":"17:42","value":"calme"}],
    "extensionOther":{"kept":True}
}
RAW=json.dumps(sample,ensure_ascii=False,indent=2)
PNG=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==")

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_args): pass
def get(page): return page.evaluate("JSON.parse(localStorage.getItem('myGymV4'))")
def tap(page, selector):
    page.locator(selector).click()
def download_json(page,selector):
    with page.expect_download() as job: tap(page,selector)
    return json.loads(job.value.path().read_text())
def set_file(page, selector, doc, name="fixture.json"):
    page.locator(selector).set_input_files({"name":name,"mimeType":"application/json","buffer":json.dumps(doc).encode()})
def wait_saved(page,predicate):
    page.wait_for_function("() => {const s=JSON.parse(localStorage.getItem('myGymV4')); return "+predicate+"}")
def seed(context,key,value):
    # Local synthetic V4 payload; remove init script effects on subsequent loads.
    context.add_init_script(f"""
      if (location.pathname.startsWith('/ekin-gym') && !sessionStorage.getItem('fixture-seeded')){{
        sessionStorage.setItem('fixture-seeded','true');
        localStorage.setItem({json.dumps(key)},{json.dumps(value)});
      }}
    """)

def run(pw, engine, url):
    which = pw.chromium if engine=="chromium" else pw.webkit
    key="CHROME_PATH" if engine=="chromium" else "WEBKIT_PATH"
    kwargs={"executable_path":os.environ[key]} if os.environ.get(key) else {}
    if engine=="chromium": kwargs["args"]=["--no-sandbox"]
    browser=which.launch(**kwargs) if engine=="chromium" else None
    profiles=tempfile.TemporaryDirectory()
    def context(name, **options):
        if browser: return browser.new_context(**options)
        # WebKit GTK ephemeral contexts cannot persist IndexedDB blobs.
        options.pop("default_browser_type",None)
        return which.launch_persistent_context(str(Path(profiles.name)/name),**kwargs,**options)
    ctxt=context("existing",**pw.devices["iPhone SE"],accept_downloads=True,timezone_id="Europe/Paris")
    errors=[]
    seed(ctxt,"myGymV4",RAW)
    page=ctxt.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("dialog",lambda d:d.accept())
    page.goto(url)
    page.wait_for_function("document.querySelector('#v5Health').children.length > 0")
    page.wait_for_selector("#splash.hide",state="attached")
    assert page.get_by_text("V5",exact=True).first.is_visible()
    assert page.evaluate("localStorage.getItem('myGymV4:pre-v5')")==RAW
    migrated=get(page)
    for k in sample:
        if k!="version": assert migrated[k]==sample[k],k
    assert migrated["version"]==5
    # Opening again is idempotent and keeps V4 backup byte-for-byte.
    page.reload()
    page.wait_for_selector("#splash.hide",state="attached")
    assert get(page)==migrated
    assert page.evaluate("localStorage.getItem('myGymV4:pre-v5')")==RAW
    tap(page,'button[data-page="nutrition"]')
    page.locator('#foodName').fill('<img src=x onerror=alert(1)>')
    page.locator('#foodKcal').fill('432')
    page.locator('#foodProtein').fill('24')
    tap(page,'#nutrition details summary')
    page.locator('#foodCarbs').fill('40')
    page.locator('#foodFat').fill('19')
    page.locator('#foodFiber').fill('7')
    tap(page,'button[onclick="addFood()"]')
    assert page.locator('#foodList img').count()==0
    assert '7 g' in page.locator('#v5MacroSummary').inner_text()
    tap(page,'button[data-page="progress"]')
    tap(page,'[data-view="measures"]')
    assert '97,0 cm' in page.locator('#measurementSummary').inner_text()
    tap(page,'[data-view="body"]')
    assert page.locator('#weightChart path').count()>=2
    new_count=len(get(page)["weights"])
    page.locator('#weightInput').fill('88.2')
    tap(page,'button[onclick="addWeight()"]')
    assert len(get(page)["weights"])==new_count+1
    tap(page,'[data-view="measures"]')
    page.locator('#progressPhotoInput').set_input_files({"name":"synthetic.png","mimeType":"image/png","buffer":PNG})
    page.wait_for_selector('#photoGrid img')
    tap(page,'button[aria-label="Réglages"]')
    full=download_json(page,'button[onclick="exportData()"]')
    assert len(full["photos"])==1
    assert base64.b64decode(full["photos"][0]["base64"])==PNG
    assert full["state"]==get(page)
    # Restore a real V4 JSON and retain V5 extensions, photos and both snapshots.
    set_file(page,'#v5Import',sample)
    wait_saved(page,"s.weights.length === 2")
    assert len(get(page)["weights"])==2 and page.locator('#photoGrid img').count()==1
    assert json.loads(page.evaluate("localStorage.getItem('myGymV4:pre-import')"))["weights"]==full["state"]["weights"]
    set_file(page,'#v5Import',full)
    wait_saved(page,"s.weights.length === 3")
    assert get(page)==full["state"]
    set_file(page,'#v5Import',full)
    page.wait_for_function("document.querySelector('#toast').textContent==='Sauvegarde importée'")
    assert len(download_json(page,'button[onclick="exportData()"]')["photos"])==1
    assert page.evaluate("localStorage.getItem('myGymV4:pre-v5')")==RAW
    # On a new device/context, V5 imports both the state and a real byte-identical image.
    fresh=context("fresh",accept_downloads=True)
    target=fresh.new_page(); target.on("dialog",lambda d:d.accept()); target.goto(url)
    target.set_default_timeout(10000)
    tap(target,'button[onclick="finishOnboarding()"]')
    tap(target,'button[aria-label="Réglages"]')
    set_file(target,'#v5Import',full)
    wait_saved(target,"s.weights.length === 3")
    assert get(target)==full["state"]
    assert download_json(target,'button[onclick="exportData()"]')["photos"]==full["photos"]
    fresh.close()
    # Corrupted payload is never overwritten by default/onboarding or save.
    bad=context("damaged")
    seed(bad,"myGymV4","{")
    damaged=bad.new_page();damaged.goto(url)
    damaged.wait_for_selector('#v5StorageNotice')
    damaged.evaluate("data.settings.weeklyGoal=2; persist()")
    assert damaged.evaluate("localStorage.getItem('myGymV4')")=="{"
    bad.close()
    # Local-only setup retains explicitly existing goals and does not create a weigh-in.
    profile={"format":"MyGym-local-profile","formatVersion":1,"settings":{"goalWeight":71,"calGoal":2055,"proteinGoal":111},"regimen":{"startDate":"2024-08-15","baselineWeight":90.4}}
    set_file(page,'#v5Import',profile)
    for _ in range(100):
        if get(page)["v5"]["health"].get("regimen",{}).get("baselineWeight")==90.4: break
        page.wait_for_timeout(50)
    assert get(page)["v5"]["health"]["regimen"]["baselineWeight"]==90.4
    assert get(page)["settings"]["proteinGoal"]==153
    assert get(page)["weights"]==full["state"]["weights"]
    assert not errors,errors
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.reload();page.wait_for_selector("#splash.hide",state="attached")
    assert get(page)["v5"]["health"]["regimen"]["baselineWeight"]==90.4
    ctxt.close()
    if browser: browser.close()
    profiles.cleanup()
    print(engine+": migration V4, restauration, export/import photos, formulaire nutrition et poids, protection de l’original, profil local, actualisation : OK",flush=True)

if __name__=="__main__":
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        (Path(tmp)/"ekin-gym").symlink_to(root,target_is_directory=True)
        srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=tmp))
        thread=threading.Thread(target=srv.serve_forever,daemon=True);thread.start()
        url=f"http://127.0.0.1:{srv.server_port}/ekin-gym/"
        try:
            for engine in os.environ.get("ENGINES","chromium,webkit").split(","): run(pw,engine,url)
        finally: srv.shutdown()
