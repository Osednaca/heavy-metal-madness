"""UI smoke checks for a locally served production build."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:4173/"
suite = sys.argv[2] if len(sys.argv)>2 else "all"
shots = Path("docs/screens")
shots.mkdir(exist_ok=True, parents=True)
errors = []

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chromium")
    page = browser.new_page(viewport={"width":1440,"height":900})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console",lambda m: print(m.type,m.text[:250]) if m.type in ("error","warning") else None)
    page.set_default_timeout(20000)

    def click(name):
        page.locator(f'[data-do="{name}"]:visible').first.click()

    def shot(name):
        page.screenshot(path=shots/(name+".jpg"), quality=92)

    def diag():
        return page.evaluate("window.__THREE_GAME_DIAGNOSTICS__")

    if suite in ("all","front"):
        page.goto(URL,wait_until="networkidle")
        assert not any(key in page.content() for key in ['src="./assets/engine-', 'src="./assets/simulation-'])
        print(page.evaluate("performance.getEntriesByType('resource').map(x=>x.name)"))
        shot("cover")
        for w,h in [(390,844),(320,568),(1366,768)]:
            page.set_viewport_size({"width":w,"height":h})
            page.wait_for_timeout(300)
            shot("mobile" if w==390 else str(w))
        click("cast")
        page.wait_for_timeout(1300)
        shot("cast")
        page.get_by_label("Siguiente",exact=True).click()
        click("close")
        click("credits")
        click("close")
        click("fullscreen")
        page.wait_for_function("!!document.fullscreenElement")
        click("fullscreen")
        page.wait_for_function("!document.fullscreenElement")
        page.add_init_script("""const orig=HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext=function(type,...args){
            return type==='webgl2'?null:orig.call(this,type,...args)
          }""")
        page.reload()
        click("play")
        page.get_by_text("Sin escenario 3D").wait_for()
        click("home")
        page.set_viewport_size({"width":390,"height":844})
        click("trailer")
        page.wait_for_function("document.querySelector('video')?.currentTime>0")
        assert page.locator('video').evaluate("v=>v.duration>=25 && v.duration<=30")
        click("close")
        print("Front OK",errors)
        assert not errors
    if suite in ("all","game"):
        page=browser.new_page(viewport={"width":1280,"height":720})
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("console",lambda m: print(m.type,m.text[:250]) if m.type in ("error","warning") else None)
        page.goto(URL)
        click("play")
        page.locator("[data-do=start]").wait_for(timeout=60000)
        page.wait_for_function("parseFloat(getComputedStyle(document.querySelector('#panel')).opacity) === 1")
        page.wait_for_timeout(350)
        shot("menu")
        click("controls")
        controls = page.locator("#details").inner_text()
        assert "Torre en campaña" in controls and "Torre en partida rápida" in controls
        click("close")
        click("settings")
        click("close")
        click("campaign")
        page.wait_for_function("!!document.pointerLockElement")
        assert diag()["campaign"]
        page.wait_for_timeout(1300)
        shot("entry")
        for i in range(3):
            page.keyboard.press("Escape")
            click("retry")
            page.wait_for_function("!!document.pointerLockElement")
            page.wait_for_timeout(600)
            print("Restart",i,diag()["renderer"])
        page.keyboard.press("m")
        page.wait_for_function("!document.pointerLockElement")
        page.wait_for_timeout(500)
        shot("radio")
        page.keyboard.press("Escape")
        page.wait_for_timeout(500)
        print("Radio closed",diag()["mode"],page.evaluate("!!document.pointerLockElement"))
        if page.locator("[data-do=resume]:visible").count():
            click("resume")
        page.set_viewport_size({"width":1080,"height":675})
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        click("resume")
        page.wait_for_timeout(1000)
        page.keyboard.press("Escape")
        click("menu")
        click("home")
        assert diag() is None
        click("trailer")
        click("live")
        page.locator("#cinema:visible").wait_for()
        page.wait_for_timeout(800)
        click("skip")
        page.wait_for_selector("#home:visible")
        print("Game OK",errors)
        assert not errors
    browser.close()
