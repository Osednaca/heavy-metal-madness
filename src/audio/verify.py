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
    page.get_by_text("radio", exact=True).click()
    page.wait_for_function("radio.getBands().bass > .1", timeout=5000)
    page.evaluate("radio.toggle()")
    page.wait_for_function("radio.getBands().bass < .01")
    page.evaluate("radio.sfx('intro')")
    page.wait_for_timeout(200)
    assert page.evaluate("radio.getBands().bass < .01")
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
    page.locator("[data-radio=original]").click()
    assert page.evaluate("!radio.local && radio.media.paused && radio.playing")
    assert all(url.startswith("blob:") for url in requests), requests
    assert "tone-" not in page.evaluate("JSON.stringify(localStorage)")
    assert not errors, errors


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--port", default=5173, type=int)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        print("Chromium", browser.version)
        verify(browser.new_page(), args.port)
        browser.close()
