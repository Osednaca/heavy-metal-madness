"""Check a nested static mount, playback and switching tabs with installed Chrome."""
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/navium/demo'))

    def log_message(self, *args):
        pass


def check(browser, base):
    context = browser.new_context(viewport={"width":1366, "height":768})
    page = context.new_page()
    errors = []
    clips = set()
    page.on("response", lambda r: clips.add(r.url) if r.ok and r.url.startswith(base + "fx/") else None)
    page.on("request", lambda r: errors.append("outside mount") if not r.url.startswith(base) else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.status) if r.status >= 400 else None)
    page.goto(base)

    def click(name):
        page.locator(f'[data-do="{name}"]:visible').first.click()

    # The build must resolve bundled songs relative to its own path, even on a nested mount.
    assert not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('/music/'))")
    click("radio")
    for song in ("Acero y ceniza", "Motor de rabia", "El Coloso"):
        page.locator(".metal-radio ol button", has_text=song).click(timeout=6000)
        page.wait_for_function("""song => {
            const radio = document.querySelector('.metal-radio')
            return radio.querySelector('strong').textContent === song &&
                radio.querySelector('progress').value > .005
        }""", arg=song, timeout=10000)
        print("MP3", song)
    page.locator('[data-radio="auto"]').click()
    page.locator('[data-radio="close"]').click()
    assert not clips, "Combat samples should load only when entering the 3D game"
    click("trailer")
    # Let the local HTTP server finish its transfer before dismissing the video.
    page.wait_for_function("""() => {
        const v = document.querySelector('video')
        return v.currentTime > .1 && v.buffered.length &&
            v.buffered.end(v.buffered.length - 1) >= v.duration - .1
    }""")
    print(browser.version, page.evaluate("document.querySelector('video').currentSrc"))
    click("close")
    click("play")
    page.locator('[data-do="campaign"]').wait_for(timeout=60000)
    click("campaign")
    page.wait_for_function("window.__THREE_GAME_DIAGNOSTICS__?.stage==='yard' && !!document.pointerLockElement")
    names = ["charge", "hit", "intro", "kill", "shotgun", "slam", "smg", "wave"]
    assert clips == {base + "fx/" + name + ".mp3" for name in names}, clips
    print("Combat audio", len(clips))
    for slot in [1, 2, 3]:
        page.keyboard.press(str(slot))
        page.wait_for_function("window.__THREE_GAME_DIAGNOSTICS__.player.weapon===" + str(slot-1))
    tab = context.new_page()
    tab.bring_to_front()
    page.wait_for_function("window.__THREE_GAME_DIAGNOSTICS__.mode==='paused'",timeout=8000)
    tab.close()
    page.bring_to_front()
    click("resume")
    page.wait_for_function("!!document.pointerLockElement")
    print("Subpath, 3 slots, new tab and resume", errors)
    assert not errors
    context.close()


os.chdir(Path(__file__).resolve().parents[1] / "dist")
with ThreadingHTTPServer(("127.0.0.1", 0), Static) as http:
    threading.Thread(target=http.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            chrome = pw.chromium.launch(channel="chrome")
            check(chrome, f"http://127.0.0.1:{http.server_port}/navium/demo/")
            chrome.close()
    finally:
        http.shutdown()
