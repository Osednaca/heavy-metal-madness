"""Play the campaign without pressing E. Optionally follow every objective to the arena."""
import argparse
import math

from playwright.sync_api import sync_playwright
from playthrough import Match, SCREENS


def face_north(match):
    # Match.move follows the map axes. Let the camera settle after mouse movement.
    for _ in range(12):
        state = match.read()
        turn = math.remainder(-state["player"]["yaw"], 2 * math.pi)
        if abs(turn) < .003:
            return
        match.cursor_x += round(turn / (.0022 * state["sensitivity"]))
        match.page.mouse.move(match.cursor_x, match.cursor_y)
    raise AssertionError("No se pudo orientar la cámara al norte")


def defend(match, index, duration, expected_towers):
    page = match.page
    page.keyboard.up("Shift")
    first = match.read()["defense"]
    name = ("I", "II", "III")[index]
    assert first and first["index"] == index and first["duration"] == duration, first
    assert page.locator("#charge").is_visible()
    assert f"Defiende la torre {name} ·" in page.locator("#goal").text_content()
    match.status(f"Inicio automático de la torre {name}")
    photo = False
    page.mouse.down()
    while True:
        state = match.read()
        d = state["defense"]
        if not d:
            break
        assert not d["paused"]
        if index == 0 and not photo and d["remaining"] < 19:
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
    match.status(f"Torre {name} encendida")
    assert state["towers"] == expected_towers
    if index == 0:
        assert photo
    assert not page.locator("#charge").is_visible()
    count = sum(state["towers"])
    door = "abierta" if count == 3 else "cerrada"
    assert f"{count}/3 · Puerta {door}" in page.locator("#gateState").text_content()
    assert f"{count}/3" in page.locator("#prompt").text_content()
    assert not match.errors, match.errors


def visit(match, url, full=False):
    page = match.page
    page.goto(url)
    match.button("play").click()
    page.wait_for_selector('[data-do="skip"]:visible, [data-do="campaign"]:visible', timeout=90000)
    if match.button("skip").is_visible():
        match.button("skip").click()
    match.enter("campaign")
    state = match.read()
    assert state["campaign"]
    page.keyboard.down("Shift")
    page.mouse.down()
    match.move("z", 37)
    page.mouse.up()
    match.move("x", -32.3)
    match.move("z", 25)
    defend(match, 0, 30, [True, False, False])
    assert "torre III" in page.locator("#goal").text_content()
    assert "Foso" in page.locator("#guide").text_content()
    if not full:
        return

    face_north(match)
    page.keyboard.down("Shift")
    match.move("z", 37)
    match.move("x", 0)
    page.mouse.down()
    match.move("z", -17)
    page.mouse.up()
    match.move("x", -22.7)
    defend(match, 2, 40, [True, False, True])
    assert "torre II" in page.locator("#goal").text_content()
    assert "Fundición" in page.locator("#guide").text_content()

    face_north(match)
    page.keyboard.down("Shift")
    match.move("x", 34)
    match.move("z", 7.5)
    defend(match, 1, 50, [True, True, True])
    assert "Cruza la puerta" in page.locator("#goal").text_content()
    assert "calavera" in page.locator("#instruction").text_content()
    assert "Escenario" in page.locator("#guide").text_content()

    face_north(match)
    page.keyboard.down("Shift")
    match.move("z", -19)
    match.move("x", 0)
    match.move("z", -34)
    page.keyboard.up("Shift")
    state = match.read()
    match.status("Arena del Coloso")
    assert state["player"]["z"] < -31 and state["stage"] == "intro" and state["boss"]
    assert "Arena del Coloso" in page.locator("#goal").text_content()
    assert not page.locator("#guide").is_visible()
    assert not match.errors, match.errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:4173/")
    parser.add_argument("--full", action="store_true", help="Defend all three towers and enter the arena")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium")
        visit(Match(browser.new_page(viewport={"width":1280, "height":720})), args.url, args.full)
        browser.close()
