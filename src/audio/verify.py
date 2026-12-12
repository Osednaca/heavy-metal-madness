"""Isolated Metal Radio smoke test against the local Vite development server."""

from argparse import ArgumentParser
from subprocess import check_output

from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright


def tone(fmt, hz):
    return {
        "name": f"tone-{hz}.{fmt}",
        "mimeType": "audio/mpeg" if fmt == "mp3" else f"audio/{fmt}",
        "buffer": check_output([
            get_ffmpeg_exe(), "-v", "error", "-f", "lavfi", "-i",
            f"sine=frequency={hz}:duration=3", "-f", fmt, "pipe:1"
        ]),
    }


def battle(page, requests):
    assert not any("/fx/" in url for url in requests)
    page.evaluate("""async () => {
        await radio.prepareBattle()
        await radio.prepareBattle()
        const {ctx, voice, effects} = radio.mix
        window.peak = bus => {
            const meter = ctx.createAnalyser()
            bus.connect(meter)
            const data = new Float32Array(meter.fftSize)
            return () => {
                meter.getFloatTimeDomainData(data)
                return Math.max(...data.map(Math.abs))
            }
        }
        window.voicePeak = peak(voice)
        window.fxPeak = peak(effects)
        radio.setScene('menu')
    }""")
    urls = [url for url in requests if "/fx/" in url]
    assert len(urls) == len(set(urls)) == 8, urls
    names = ["shotgun", "smg", "hit", "kill", "wave", "charge", "slam", "intro"]
    assert sorted(page.evaluate("Array.from(radio.mix.samples.clips.keys())")) == sorted(names)
    page.wait_for_function("fxPeak() < .005")
    page.evaluate("radio.volume('effects', 0); radio.sfx('intro')")
    page.wait_for_function("voicePeak() > .02 && radio.mix.duck.gain.value < .73")
    assert page.evaluate("fxPeak() < .005")
    page.evaluate("radio.volume('voice', 0)")
    page.wait_for_function("voicePeak() < .005 && radio.mix.duck.gain.value > .99")
    page.evaluate("radio.sfx('intro'); radio.volume('effects', 85)")
    page.wait_for_timeout(150)
    assert page.evaluate("voicePeak() < .005 && radio.mix.duck.gain.value > .99")
    for name in names[:-1]:
        page.evaluate("name => radio.sfx(name, name === 'charge')", name)
        page.wait_for_function("fxPeak() > .02", timeout=1600)
        page.evaluate("radio.stopBattle()")
        page.wait_for_function("fxPeak() < .005")
    page.evaluate("radio.volume('voice', 100); radio.sfx('intro')")
    page.wait_for_function("voicePeak() > .02")
    page.wait_for_function("voicePeak() < .005 && radio.mix.duck.gain.value > .99", timeout=5000)
    assert page.evaluate("radio.levels.music === .65")
    print("Battle samples, voice and duck OK")


def live(page, port):
    """Use the public player controls and count actual starts of the decoded line."""
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    page.goto(f"http://127.0.0.1:{port}/", wait_until="networkidle")
    assert not any("/fx/" in url for url in requests)
    page.locator('[data-do="trailer"]:visible').first.click()
    page.locator('[data-do="live"]').click()
    page.wait_for_function("window.__THREE_GAME_DIAGNOSTICS__?.mode === 'trailer'", timeout=60000)
    page.evaluate("""async () => {
        const url = performance.getEntriesByType('resource').find(r => r.name.includes('/src/audio/index.ts'))
        window.radio = (await import(url.name)).audio
        window.lines = 0
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function(...args) {
            if (this.buffer === radio.mix.samples.clips.get('intro')) ++window.lines
            return start.apply(this, args)
        }
    }""")
    page.wait_for_function("""() => !window.radio ||
        (window.lines === 1 && radio.mix.duck.gain.value < .75) ||
        window.__THREE_GAME_DIAGNOSTICS__?.mode !== 'trailer'""", timeout=60000)
    assert page.evaluate("!!window.radio"), "The Vite page reloaded during playback"
    assert page.evaluate("window.lines") == 1, errors
    assert "¡Que tiemble el desierto!" in page.locator("#caption").inner_text()
    page.wait_for_timeout(400)
    assert page.evaluate("radio.mix.samples.active.get('intro').length === 1")
    page.keyboard.press("Space")
    page.wait_for_function("radio.mix.duck.gain.value > .99 && !radio.mix.samples.active.get('intro').length",
                           timeout=1000)
    assert page.evaluate("window.lines") == 1
    assert not errors, errors
    print("Live preview caption, line and skip OK")


def verify(page, port):
    errors = []
    requests = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: requests.append(req.url))
    base = f"http://127.0.0.1:{port}"
    page.route(base + "/test.html", lambda route: route.fulfill(
        content_type="text/html",
        body="""<button>radio</button><script type="module">
          import {audio} from '/src/audio/index.ts'
          window.radio = audio
          document.querySelector('button').onclick = () => audio.open()
        </script>"""))
    page.goto(base + "/test.html")
    page.wait_for_function("!!window.radio")
    assert not any("/music/" in url for url in requests)
    page.get_by_text("radio", exact=True).click()
    songs = page.locator(".mr-songs ol button")
    assert songs.all_text_contents() == ["Acero y ceniza", "Motor de rabia", "El Coloso"]

    def audible(name):
        page.wait_for_function("""name => radio.media.currentSrc.endsWith(name+'.mp3')
            && !radio.media.paused && radio.elapsed > .1 && radio.duration > 0 &&
            Math.max(...Object.values(radio.getBands())) > .04""", arg=name, timeout=9000)
        print(name, page.evaluate("radio.duration"))

    audible("acero-y-ceniza")
    assert page.evaluate("radio.duration > 100")
    page.evaluate("radio.volume('music', 0)")
    page.wait_for_function("radio.mix.music.gain.value < .01")
    assert page.evaluate("radio.media.currentTime > 0")
    page.evaluate("radio.volume('music', 65)")
    page.wait_for_function("radio.mix.music.gain.value > .63")
    page.evaluate("radio.setScene('combat')")
    audible("motor-de-rabia")
    page.evaluate("radio.setScene('explore')")
    assert page.evaluate("radio.track==='Motor de rabia'")
    page.evaluate("radio.setScene('boss')")
    audible("el-coloso")
    songs.first.click()
    audible("acero-y-ceniza")
    page.evaluate("radio.setScene('combat')")
    assert page.evaluate("radio.track==='Acero y ceniza' && !radio.score.automatic")
    page.keyboard.press("j")
    audible("el-coloso")
    page.keyboard.press("k")
    audible("acero-y-ceniza")
    page.locator("[data-radio=repeat]").click()
    page.evaluate("radio.media.currentTime=radio.duration-.08")
    page.wait_for_function("radio.elapsed < 1 && !radio.media.paused")
    assert page.evaluate("radio.track==='Acero y ceniza'")
    page.locator("[data-radio=auto]").click()
    audible("motor-de-rabia")
    assert page.evaluate("radio.score.automatic && !radio.score.repeat")
    battle(page, requests)
    page.evaluate("radio.toggle()")
    page.wait_for_function("radio.getBands().bass < .01")
    page.evaluate("radio.sfx('intro')")
    page.wait_for_timeout(200)
    assert page.evaluate("radio.getBands().bass < .01")
    page.evaluate("radio.stopBattle()")
    page.evaluate("radio.toggle()")
    for width in (320, 390, 1440):
        page.set_viewport_size({"width": width, "height": 800})
        assert page.locator("dialog").evaluate("el => el.scrollWidth <= el.clientWidth")
    picker = page.locator("input[type=file]")
    bad = {"name": "<b>bad</b>.mp3", "mimeType": "audio/mpeg", "buffer": b"garbage"}
    picker.set_input_files([bad])
    page.wait_for_function("!radio.playing && radio.list.current.broken")
    assert not page.locator("li b").count()
    requests.clear()
    for fmt, hz, band in [("wav", 95, "bass"), ("mp3", 600, "mid"),
                          ("ogg", 7400, "high"), ("flac", 90, "bass")]:
        picker.set_input_files([bad, tone(fmt, hz)])
        page.wait_for_function(
            f"radio.track.endsWith('.{fmt}') && radio.getBands().{band} > .1"
            " && radio.media.currentTime > .15 && !radio.media.paused",
            timeout=5000)
        print(fmt, page.evaluate("radio.getBands()"))
    page.evaluate("radio.setScene('boss')")
    assert page.evaluate("radio.local && radio.track.endsWith('.flac')")
    page.evaluate("radio.toggle()")
    cursor = page.evaluate("radio.media.currentTime")
    page.keyboard.press("Escape")
    page.wait_for_function("!radio.isOpen")
    page.get_by_text("radio", exact=True).click()
    assert page.evaluate("radio.media.currentTime") == cursor
    page.locator("[data-radio=play]").click()
    page.wait_for_function("!radio.media.paused")
    assert all(url.startswith("blob:") for url in requests), requests
    assert "tone-" not in page.evaluate("JSON.stringify(localStorage)")
    page.locator("[data-radio=original]").click()
    audible("el-coloso")
    assert page.evaluate("!radio.local && radio.playing")
    page.route("**/music/*.mp3", lambda route: route.fulfill(status=404))
    page.reload()
    page.get_by_text("radio", exact=True).click()
    page.wait_for_function("!radio.playing && radio.score.tracks.every(t=>t.broken)")
    assert "No se pudo cargar" in page.locator("p[role=status]").inner_text()
    assert not errors, errors


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--port", default=5173, type=int)
    parser.add_argument("--live", action="store_true")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium")
        print("Chromium", browser.version)
        page = browser.new_page()
        verify(page, args.port)
        page.close()
        if args.live:
            live(browser.new_page(viewport={"width": 960, "height": 600}), args.port)
        browser.close()
