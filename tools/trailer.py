"""Capture the actual local demo and edit a 28-second trailer with its original score."""

import argparse
import json
import subprocess
import time
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

from playthrough import Match


ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "test-results" / "trailer"
OUT = ROOT / "public" / "trailer.mp4"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
FPS = 24
MUSIC = ROOT / "public" / "music" / "motor-de-rabia.mp3"
BAR = 4 * 60 / 172  # Estimated from attacks in the selected passage.
VIEWPORT = {"width": 1280, "height": 720}


def soundtrack():
    # Isolate the game's instrumental. Never capture a user's playlist or desktop audio.
    subprocess.run([
        FFMPEG, "-v", "error", "-y", "-ss", "50.32", "-i", MUSIC,
        "-t", "28", "-map", "0:a:0", "-ar", "48000", "-ac", "2",
        "-af", "volume=-3dB,afade=in:d=0.07,afade=out:st=26.95:d=1.05",
        "-c:a", "pcm_s16le", WORK / "motor-de-rabia.wav",
    ], check=True)


class FilmMatch(Match):
    """Add timestamps to the player's normal route without writing QA screenshots."""

    def __init__(self, page):
        super().__init__(page)
        self.marks = {}

    def mark(self, name):
        self.marks[name] = round(time.monotonic() - self.start, 3)

    def capture(self, name):
        self.mark(name)
        self.status(name)
        self.page.screenshot(path=WORK / f"{name}.png")

    def read(self):
        state = super().read()
        if state["stage"] == "intro" and "intro" not in self.marks:
            self.mark("intro")
        boss = state["boss"]
        if boss and boss["phase"] == 2 and "phase" not in self.marks:
            self.mark("phase")
        if state["towers"][0] and not state["towers"][2] and abs(state["player"]["x"]) < 1:
            if "avenue" not in self.marks:
                self.mark("avenue")
        return state

    def activate(self, tower):
        super().activate(tower)
        self.mark(f"tower{tower}")

    def load(self, url):
        self.page.goto(url)
        self.button("play").wait_for(state="visible")
        self.page.evaluate("document.fonts.ready")
        self.page.keyboard.press("m")
        self.page.wait_for_selector(".metal-radio[open]")
        self.page.locator('[data-radio="next"]').click()
        self.page.locator(".metal-radio strong", has_text="Motor de rabia").wait_for(state="visible")
        self.page.mouse.move(10, 10)
        self.page.wait_for_timeout(300)
        self.mark("radio")
        self.page.wait_for_timeout(4800)
        self.page.keyboard.press("Escape")
        self.page.wait_for_timeout(350)
        self.mark("poster")
        self.page.wait_for_timeout(3600)
        self.button("play").click()
        self.page.wait_for_function("window.__THREE_GAME_DIAGNOSTICS__?.frames >= 2", timeout=90000)
        self.mark("fly")
        self.button("start").wait_for(state="visible", timeout=30000)
        self.mark("menu")
        self.enter("start")
        gpu = self.page.evaluate("""() => {
          const gl = document.pointerLockElement.getContext('webgl2')
          const ext = gl.getExtension('WEBGL_debug_renderer_info')
          return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        }""")
        print(self.page.context.browser.version, gpu, flush=True)


def record(browser, url):
    context = browser.new_context(viewport=VIEWPORT, record_video_dir=WORK, record_video_size=VIEWPORT)
    page = context.new_page()
    film = FilmMatch(page)
    try:
        film.load(url)
        film.play()
        page.wait_for_timeout(500)
        film.mark("end")
    finally:
        context.close()
    source = Path(page.video.path())
    stream = imageio_ffmpeg.read_frames(str(source))
    meta = next(stream)
    stream.close()
    ratio = meta["duration"] / film.marks["end"]
    print("Capture", meta, "clock ratio", ratio, flush=True)
    marks = {name: t * ratio for name, t in film.marks.items()}
    (WORK / "marks.json").write_text(json.dumps({"source": source.name, "marks": marks}, indent=2))


def edit():
    data = json.loads((WORK / "marks.json").read_text())
    m = data["marks"]
    source = WORK / data["source"]
    # Use an approximate musical grid, preserving the actual capture timings.
    timeline = [
        ("fly", .1, 2.5), ("combat", -.55, 4.5), ("tower0", -1.0, 6),
        ("avenue", .45, 8), ("radio", .1, 10), ("tower1", -1.16, 11.5),
        ("intro", -1.6, 12.5), ("intro", .08, 14.5), ("boss", -.25, 16),
        ("phase", -.45, 18), ("poster", .08, 28 / BAR),
    ]
    inputs, filters = [], []
    frame = 0
    for i, (mark, offset, end) in enumerate(timeline):
        start = m[mark] + offset
        count = round(end * BAR * FPS) - frame
        frame += count
        seconds = count / FPS
        span = m["menu"] - start - .15 if mark == "fly" else seconds
        assert span > 0 and start > 0
        inputs += ["-ss", str(start), "-t", str(span), "-threads", "2", "-i", source]
        chain = f"[{i}:v]setpts=(PTS-STARTPTS)*{seconds/span:.6f},fps={FPS},"
        if mark == "fly":
            chain += "drawbox=x=0:y=ih-50:w=iw:h=50:c=black:t=fill,fade=in:d=0.25,"
        if mark == "poster":
            chain += f"fade=out:st={seconds - .35:.3f}:d=0.35,"
        filters.append(chain + f"tpad=stop_mode=clone:stop_duration=1,trim=end_frame={count},setpts=PTS-STARTPTS[v{i}]")
    clips = "".join(f"[v{i}]" for i in range(len(timeline)))
    filters.append(clips + f"concat=n={len(timeline)}:v=1:a=0[out]")
    cmd = [
        FFMPEG, "-v", "error", "-y", *inputs,
        "-i", WORK / "motor-de-rabia.wav",
        "-filter_complex", ";".join(filters), "-map", "[out]", "-map", f"{len(timeline)}:a",
        "-c:a", "aac", "-b:a", "160k", "-r", str(FPS),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", "-threads", "6", WORK / "trailer.mp4",
    ]
    subprocess.run(cmd, check=True)
    output = WORK / "trailer.mp4"
    frames, seconds = imageio_ffmpeg.count_frames_and_secs(str(output))
    assert frames == 28 * FPS and abs(seconds - 28) < .08, (frames, seconds)
    subprocess.run([FFMPEG, "-v", "error", "-y", "-i", output, "-vf",
                    "fps=1,scale=320:-1,tile=4x7", "-frames:v", "1", WORK / "cuts.jpg"], check=True)
    OUT.write_bytes(output.read_bytes())
    print(OUT, frames, seconds, OUT.stat().st_size, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=4173)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--edit-only", action="store_true")
    mode.add_argument("--music-only", action="store_true")
    args = parser.parse_args()
    WORK.mkdir(parents=True, exist_ok=True)
    soundtrack()
    if not args.edit_only and not args.music_only:
        with sync_playwright() as pw:
            chromium = pw.chromium.launch(channel="chromium", headless=True)
            record(chromium, f"http://127.0.0.1:{args.port}/")
            chromium.close()
    if not args.music_only:
        edit()
