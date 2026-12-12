"""Play a real Chromium match from the menu. Use only keyboard, mouse and read-only metrics."""

import argparse
import json
import math
import time
from pathlib import Path

from playwright.sync_api import sync_playwright


SCREENS = Path(__file__).resolve().parents[1] / "docs" / "screens"


class Defeat(Exception):
    pass


class Match:
    def __init__(self, page):
        self.page = page
        self.previous = None
        self.travelled = 0
        self.errors = []
        self.retries = 0
        self.stalls = 0
        self.phases = set()
        self.first_kill = None
        self.fps = []
        self.start = time.monotonic()
        page.on("pageerror", lambda e: self.errors.append(str(e)))
        page.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        page.on("response", lambda r: self.errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)

    def button(self, name):
        return self.page.locator(f'[data-do="{name}"]:visible').first

    def enter(self, name):
        button = self.button(name)
        button.wait_for(state="visible")
        rect = button.bounding_box()
        self.cursor_x = round(rect["x"] + rect["width"] / 2)
        self.cursor_y = round(rect["y"] + rect["height"] / 2)
        button.click()
        self.page.wait_for_function("document.pointerLockElement?.tagName === 'CANVAS'", timeout=8000)

    def load(self, url):
        self.page.goto(url)
        self.button("play").click()
        self.page.wait_for_selector('[data-do="skip"]:visible, [data-do="start"]:visible', timeout=90000)
        if self.button("skip").is_visible():
            self.button("skip").click()
        self.enter("start")
        gpu = self.page.evaluate("""() => {
            const gl = document.pointerLockElement.getContext('webgl2')
            const ext = gl.getExtension('WEBGL_debug_renderer_info')
            return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        }""")
        print(self.page.context.browser.version, gpu, flush=True)

    def read(self):
        if self.errors:
            raise AssertionError(self.errors)
        if time.monotonic() - self.start > 600:
            raise TimeoutError("La partida ha excedido el tiempo de prueba")
        self.page.wait_for_timeout(55)
        state = self.page.evaluate("window.__THREE_GAME_DIAGNOSTICS__")
        p = state["player"]
        if self.previous:
            last = self.previous["player"]
            self.travelled += math.hypot(p["x"] - last["x"], p["z"] - last["z"])
        self.previous = state
        if state["fps"] and state["mode"] == "play":
            self.fps.append(state["fps"])
        if state["kills"] and self.first_kill is None:
            self.first_kill = state["frames"]
        if state["stage"] == "defeat":
            raise Defeat()
        if state["mode"] == "paused":
            raise RuntimeError("Pérdida inesperada del puntero")
        return state

    def status(self, label):
        state = self.previous
        p = state["player"]
        print(label, f'{state["time"]:.1f}s', f'({p["x"]:.1f}, {p["y"]:.1f}, {p["z"]:.1f})',
              f'HP {p["hp"]}', f'K {state["kills"]}', state["towers"], f'FPS {state["fps"]}', flush=True)

    def capture(self, name):
        SCREENS.mkdir(parents=True, exist_ok=True)
        self.page.screenshot(path=SCREENS / f"{name}.png")
        self.status(name)
        print(self.previous["renderer"], flush=True)

    def look(self, dx, dy=0):
        # Model a real sweep instead of a single screen-sized cursor jump.
        self.cursor_x += dx
        self.cursor_y += dy
        steps = max(1, math.ceil(math.hypot(dx, dy) / 100))
        self.page.mouse.move(self.cursor_x, self.cursor_y, steps=steps)

    def move(self, axis, target):
        # Follow the clear aisles between scrap heaps with a north-facing camera.
        held = None
        start = self.previous["time"]
        try:
            while True:
                state = self.read()
                p = state["player"]
                remaining = target - p[axis]
                if abs(remaining) < 0.72 or state["stage"] != "yard":
                    break
                if state["time"] - start > 15:
                    self.stalls += 1
                    self.status(f"Bloqueo hacia {axis}={target}")
                    raise RuntimeError("Ruta bloqueada")
                direction = ("a", "d") if axis == "x" else ("w", "s")
                key = direction[remaining > 0]
                if key != held:
                    if held:
                        self.page.keyboard.up(held)
                    self.page.keyboard.down(key)
                    held = key
        finally:
            if held:
                self.page.keyboard.up(held)

    def activate(self, tower):
        for _ in range(5):
            self.page.keyboard.press("e")
            if self.read()["towers"][tower]:
                self.status(f"Torre {tower + 1}")
                return
        self.status("Fuera de alcance")
        raise RuntimeError(f"No se activó la torre {tower + 1}")

    def yard(self):
        keyboard, mouse = self.page.keyboard, self.page.mouse
        self.read()
        self.move("z", 53)
        self.capture("combat")
        mouse.down()
        keyboard.down("Shift")
        self.move("z", 37)
        mouse.up()
        self.move("x", -32.3)
        self.move("z", 25)
        self.activate(0)
        self.move("z", 37)
        self.move("x", 0)
        mouse.down()
        self.move("z", -17)
        mouse.up()
        self.move("x", -22.7)
        self.activate(2)
        self.move("x", 34)
        self.move("z", 7.5)
        self.activate(1)
        mouse.down()
        self.move("z", -19)
        mouse.up()
        self.move("x", 0)
        self.move("z", -34)
        keyboard.up("Shift")
        self.status("Arena")

    def boss(self):
        keyboard, mouse = self.page.keyboard, self.page.mouse
        while self.read()["stage"] == "intro":
            pass
        keyboard.press("3")
        mouse.down()
        photo = False
        last_hp = None
        dodged_at = -10
        while True:
            state = self.read()
            if state["stage"] == "victory":
                break
            boss, p = state["boss"], state["player"]
            self.phases.add(boss["phase"])
            if p["hp"] != last_hp:
                self.status(f'Coloso {boss["hp"]}')
                last_hp = p["hp"]
            distance = math.hypot(boss["x"] - p["x"], boss["z"] - p["z"])
            # Track the boss with genuine pointer-lock motion even after a charge
            # knocks our character sideways or drives the boss behind the player.
            yaw = math.atan2(boss["x"] - p["x"], p["z"] - boss["z"])
            pitch = math.atan2(boss["y"] + 2.7 - p["y"] - 1.88, distance + 2.65)
            turn = math.remainder(yaw - p["yaw"], 2 * math.pi)
            scale = 0.0022 * state["sensitivity"]
            if abs(turn) > 0.03 or abs(pitch - p["pitch"]) > 0.04:
                self.look(round(0.82 * turn / scale), round(0.82 * (p["pitch"] - pitch) / scale))
            if distance < 10 and not photo:
                self.capture("boss")
                photo = True
            incoming = any(0 < math.hypot(w["x"] - p["x"], w["z"] - p["z"]) - w["radius"] < 3.9
                           for w in state["waves"] if not w["hit"])
            impact = boss["state"] == "windup" and boss["timer"] < 0.34 and (
                boss["attack"] == "slam" or (boss["attack"] == "pulse" and distance < 3.8))
            if p["grounded"] and (incoming or impact):
                keyboard.press("Space")
            if boss["phase"] == 2:
                if boss["attack"] == "charge":
                    imminent = (boss["state"] == "windup" and boss["timer"] < 0.12 and distance < 6.5)
                    imminent |= boss["state"] == "attack" and distance < 7.2
                else:
                    imminent = boss["state"] == "windup" and boss["timer"] < 0.12 and distance < 3.5
                if imminent and state["time"] - dodged_at > 1.1:
                    keyboard.down("s")
                    keyboard.press("Control")
                    dodged_at = state["time"]
                elif state["time"] - dodged_at > 0.36 and dodged_at >= 0:
                    keyboard.up("s")
                    dodged_at = -10
            if not p["reserve"][2] and not p["ammo"][2]:
                keyboard.press("2")
        mouse.up()
        keyboard.up("s")
        self.status("Victoria")
        self.page.get_by_role("heading", name="¡Victoria!").wait_for(state="visible")
        assert self.phases == {1, 2} and all(state["towers"]) and photo
        assert not self.errors and self.travelled > 150 and self.first_kill
        print(json.dumps(dict(framesAdvanced=state["frames"], kills=state["kills"],
                              gameplaySeconds=round(state["time"], 1), retries=self.retries,
                              distanceTravelled=round(self.travelled, 1), softlockWindows=self.stalls,
                              firstKillFrame=self.first_kill, sampledFPS=round(sum(self.fps) / max(1, len(self.fps)), 1),
                              errors=self.errors)), flush=True)

    def play(self):
        while True:
            try:
                if not self.previous or not self.previous.get("boss"):
                    self.yard()
                self.boss()
                return
            except Defeat:
                self.status("Derrota")
                if self.retries >= 2:
                    raise
                self.retries += 1
                self.page.mouse.up()
                self.page.keyboard.up("s")
                self.page.keyboard.up("Shift")
                self.enter("retry")
                self.previous = self.read()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:4173/")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium", headless=True)
        match = Match(browser.new_page(viewport={"width": 1280, "height": 720}))
        match.load(args.url)
        match.play()
        browser.close()
