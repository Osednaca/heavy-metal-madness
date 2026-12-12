"""Visit tower I in the campaign without pressing E, then verify the next objective."""
import argparse
import math

from playwright.sync_api import sync_playwright
from playthrough import Match, SCREENS


def visit(match, url):
    page = match.page
    page.goto(url)
    match.button("play").click()
    page.wait_for_selector('[data-do="skip"]:visible, [data-do="campaign"]:visible', timeout=90000)
    if match.button("skip").is_visible():
        match.button("skip").click()
    match.enter("campaign")
    match.read()
    page.keyboard.down("Shift")
    page.mouse.down()
    match.move("z", 37)
    page.mouse.up()
    match.move("x", -32.3)
    match.move("z", 25)
    page.keyboard.up("Shift")
    first = match.read()["defense"]
    assert first["index"] == 0 and first["duration"] == 30
    assert page.locator("#charge").is_visible()
    assert "Defiende" in page.locator("#goal").text_content()
    match.status("Inicio automático")
    photo = False
    page.mouse.down()
    while True:
        state = match.read()
        d = state["defense"]
        if not d:
            break
        assert not d["paused"]
        if not photo and d["remaining"] < 19:
            SCREENS.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=SCREENS / "defense.jpg", quality=94)
            assert d["remaining"] < first["remaining"]
            photo = True
        p = state["player"]
        targets = [e for e in state["enemies"] if e["hp"] and e["awake"]]
        if targets:
            enemy = min(targets, key=lambda e: math.hypot(e["x"]-p["x"], e["z"]-p["z"]))
            angle = math.atan2(enemy["x"]-p["x"], p["z"]-enemy["z"])
            turn = math.remainder(angle - p["yaw"], 2 * math.pi)
            if abs(turn) > .03:
                match.cursor_x += round(.82 * turn / (.0022 * state["sensitivity"]))
                page.mouse.move(match.cursor_x, match.cursor_y)
        else:
            page.keyboard.press("r")
    page.mouse.up()
    match.status("Torre I encendida")
    assert state["towers"] == [True, False, False] and photo
    assert "1/3" in page.locator("#gateState").inner_text()
    assert "torre III" in page.locator("#goal").text_content()
    assert "Foso" in page.locator("#guide").text_content()
    assert not match.errors, match.errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:4173/")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium")
        visit(Match(browser.new_page(viewport={"width":1280, "height":720})), args.url)
        browser.close()
