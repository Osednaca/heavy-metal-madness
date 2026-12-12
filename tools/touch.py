"""Play the first objective on a phone-sized Chromium page using only touchscreen input."""
import argparse
import json
from itertools import combinations
from pathlib import Path

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright


OUT = Path(__file__).resolve().parents[1] / "test-results" / "touch"
CONTROL = "#touchControls [data-touch={}]"
DIAG = "window.__THREE_GAME_DIAGNOSTICS__"


def check_layout(page, name):
    """Inspect rendered hit boxes in CSS pixels, irrespective of device pixel ratio."""
    boxes = page.locator("#touchControls [data-touch]:visible").evaluate_all("""buttons =>
        Object.fromEntries(buttons.map(b => {
            const r = b.getBoundingClientRect()
            const hit = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)
            return [b.dataset.touch, [r.left, r.top, r.right, r.bottom, b.contains(hit)]]
        }))""")
    required = {"move", "jump", "dodge", "fire", "aim", "reload", "weapon", "pause"}
    assert required <= boxes.keys(), boxes
    w, h = page.viewport_size["width"], page.viewport_size["height"]
    for key, (x, y, right, bottom, reachable) in boxes.items():
        assert reachable and x >= 0 and y >= 0 and right <= w and bottom <= h, (key, boxes[key])
        assert min(right - x, bottom - y) >= 43.9, (key, boxes[key])
    for (a, ra), (b, rb) in combinations(boxes.items(), 2):
        width = min(ra[2], rb[2]) - max(ra[0], rb[0])
        height = min(ra[3], rb[3]) - max(ra[1], rb[1])
        assert min(width, height) <= 1, (a, ra, b, rb)
    assert page.evaluate("""() => {
        const game = document.querySelector('#game')
        return game.width && game.height && game.clientWidth === innerWidth &&
            game.clientHeight === innerHeight && !scrollY && visualViewport.scale === 1 &&
            !document.pointerLockElement
    }""")
    for selector in ["#goal", "#health", "#ammo"]:
        field = page.locator(selector)
        assert field.is_visible() and field.inner_text().strip(), selector
    hints = page.locator("#hud").inner_text()
    assert not any(t in hints for t in ("WASD", "Shift", "pulsa E", "E · Activar", "[M]")), hints
    # Measure the rendered field of play, excluding the HUD and buttons at the edges.
    path = OUT / (name + ".jpg")
    page.screenshot(path=path, quality=93, scale="css")
    with Image.open(path) as image:
        assert image.size == (w, h)
        crop = image.crop((int(.32*w), int(.32*h), int(.68*w), int(.64*h)))
        contrast = ImageStat.Stat(crop.convert("L")).stddev[0]
        assert contrast > 5, contrast
    print(name, f"{w}×{h}", len(boxes), "targets, contrast", round(contrast, 1), flush=True)


def play(page, port):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.set_default_timeout(12000)
    cdp = page.context.new_cdp_session(page)

    def state(condition):
        result = page.wait_for_function(f"""() => {{
            const d = {DIAG}, p = d?.player
            return p && ({condition}) && d
        }}""")
        return result.json_value()

    def menu(name):
        page.locator(f"[data-do={name}]:visible").first.tap()

    def tap(name):
        page.locator(CONTROL.format(name)).tap()

    def center(name):
        box = page.locator(CONTROL.format(name)).bounding_box()
        assert box, name
        return (box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)

    def fingers(kind, *points):
        cdp.send("Input.dispatchTouchEvent", {
            "type": "touch" + kind,
            "touchPoints": [{"id": i + 1, "x": x, "y": y} for i, (x, y) in enumerate(points)],
        })

    page.goto(f"http://127.0.0.1:{port}/")
    menu("play")
    page.locator("[data-do=start]").wait_for(timeout=90000)
    menu("controls")
    hints = page.locator("#details").inner_text()
    assert "WASD" not in hints and "Torre en partida rápida" in hints, hints
    menu("close")
    menu("start")
    state("d.mode === 'play' && d.stage === 'yard' && !d.campaign && d.time > .15")
    check_layout(page, "portrait")
    # A swipe in open space looks around without firing.
    fingers("Start", (225, 410))
    fingers("Move", (265, 380))
    fingers("End")
    state("p.yaw > .02 && p.pitch > -.07 && p.ammo[1] === 6")
    for w, h, name in [(568, 320, "compact-landscape"), (320, 568, "compact-portrait"), (844, 390, "landscape")]:
        page.set_viewport_size({"width": w, "height": h})
        state(f"Math.abs(d.renderer.width / d.renderer.height - {w / h}) < .01")
        check_layout(page, name)

    tap("weapon")
    before = state("p.weapon === 2")["player"]
    x, y = center("move")
    fx, fy = center("fire")
    fingers("Start", (x, y), (fx, fy))
    fingers("Move", (x + 55, y - 55), (fx - 60, fy + 15))
    moving = state(f"""p.ammo[2] < 35 && p.speed > 6 && p.yaw < {before['yaw'] - .03}
        && p.x > {before['x']} && p.z < {before['z']}""")["player"]
    assert moving["speed"] < 7.8, moving
    fingers("Cancel")
    stopped = state("p.speed < .1 && !p.fire")
    rested = state(f"d.time > {stopped['time'] + .25}")
    assert rested["player"]["ammo"] == stopped["player"]["ammo"] and rested["player"]["speed"] < .1
    tap("reload")
    state("p.reload > 0")
    state("!p.reload && p.ammo[2] === 36")
    tap("aim")
    state("p.aim > .8")
    tap("aim")
    state("p.aim < .1")
    tap("jump")
    state("!p.grounded && p.y > .3")
    state("p.grounded")
    tap("dodge")
    state("p.dodge > 0")
    state("!p.dodge")
    tap("pause")
    paused = state("d.mode === 'paused'")
    page.locator("[data-do=resume]").wait_for()
    page.wait_for_function("document.querySelector('#panel').getAnimations().length === 0")
    page.screenshot(path=OUT / "pause.jpg", quality=93, scale="css")
    menu("resume")
    state(f"d.mode === 'play' && d.time > {paused['time']} && p.speed < .1")
    tap("pause")
    menu("retry")
    state("d.mode === 'play' && p.weapon === 1 && p.yaw === 0 && Math.abs(p.z - 57) < .01")

    # Follow the same clear aisles as playthrough.py. Release outside the stick
    # and verify the button for the first tower actually advances the match.
    x, y = center("move")
    fx, fy = center("fire")
    fingers("Start", (x, y), (fx, fy))
    fingers("Move", (x, y - 80), (fx, fy))
    state("p.z <= 37.3")
    fingers("End")
    state("p.speed < .1")
    fingers("Start", (x, y))
    fingers("Move", (max(2, x - 75), y))
    state("p.x <= -31.9")
    fingers("End")
    state("p.speed < .1")
    fingers("Start", (x, y))
    fingers("Move", (x, y - 80))
    state("p.z <= 26")
    fingers("End")
    state("p.speed < .1 && !d.towers[0]")
    check_layout(page, "tower")
    tap("interact")
    done = state("d.towers[0] && d.mode === 'play'")
    assert "1/3" in page.locator("#gateState").inner_text()
    assert not page.evaluate("!!document.pointerLockElement")
    stats = dict(browser=page.context.browser.version, frames=done["frames"], towers=done["towers"],
                 seconds=round(done["time"], 1), diagonalSpeed=round(moving["speed"], 2), errors=errors)
    print(json.dumps(stats))
    (OUT / "report.json").write_text(json.dumps(stats, indent=2), encoding="utf-8")
    assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium")
        try:
            play(browser.new_page(viewport={"width": 390, "height": 844},
                                  is_mobile=True, has_touch=True, device_scale_factor=2), args.port)
        finally:
            browser.close()
