"""Measure the shipped scene in Chromium, including any startup stalls."""
from playwright.sync_api import sync_playwright
import json
import sys

url = sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:4173/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chromium")
    for quality in ("medium","low"):
        page=browser.new_page(viewport={"width":1920,"height":1080})
        page.goto(url)
        page.locator("[data-do=play]").click()
        page.locator("[data-do=campaign]").wait_for(timeout=90000)
        page.locator("[data-do=settings]").click()
        page.locator("[name=quality]").select_option(quality)
        page.locator("[data-do=close]").click()
        page.locator("[data-do=campaign]").click()
        page.wait_for_function("!!document.pointerLockElement")
        page.wait_for_timeout(1400)
        profile=page.evaluate("""async () => {
          const gl = document.querySelector('#game').getContext('webgl2')
          const ext = gl.getExtension('WEBGL_debug_renderer_info')
          const gpu = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          const start = performance.now(), a=window.__THREE_GAME_DIAGNOSTICS__
          await new Promise(done=>setTimeout(done,8000))
          const end=performance.now(), b=window.__THREE_GAME_DIAGNOSTICS__
          return {gpu,mode:b.mode,frames:b.frames-a.frames,ms:Math.round(end-start),
            fps:(b.frames-a.frames)*1000/(end-start), renderer:b.renderer}
        }""")
        assert profile["mode"] == "play" and profile["frames"] > 0
        print(browser.version,quality,json.dumps(profile),flush=True)
        page.close()
    browser.close()