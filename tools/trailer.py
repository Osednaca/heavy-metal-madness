"""Capture the actual local demo and edit a 28-second trailer with its original score."""

import argparse
import base64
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
BAR = 4 * 60 / 148
VIEWPORT = {"width": 1280, "height": 720}


def soundtrack(browser):
    # Only the game's original instruments enter this isolated offline context.
    subprocess.run([
        "node", "node_modules/typescript/bin/tsc", "src/audio/score.ts",
        "--target", "ES2022", "--module", "ESNext", "--skipLibCheck", "--outDir", WORK,
    ], cwd=ROOT, check=True)
    page = browser.new_page()
    encoded = page.evaluate("""async source => {
        const module = URL.createObjectURL(new Blob([source], {type: 'text/javascript'}))
        const {Score} = await import(module)
        URL.revokeObjectURL(module)
        const ctx = new OfflineAudioContext(2, 48000 * 28, 48000)
        const mix = ctx.createDynamicsCompressor()
        mix.threshold.value = -9
        mix.ratio.value = 6
        mix.connect(ctx.destination)
        const score = new Score(ctx, mix)
        const bar = 240 / 148
        score.schedule()
        // Run the same lookahead scheduler as the live game in offline time.
        for (let i = 1; i < 172; i++) {
            ctx.suspend(i * bar / 10).then(() => {
                const b = ctx.currentTime / bar
                score.scene = b < 1.85 ? 'menu' : b < 6.85 ? 'combat' :
                    b < 10.85 ? 'explore' : b < 15.35 ? 'boss' : 'victory'
                score.schedule()
                ctx.resume()
            })
        }
        const result = await ctx.startRendering()
        const pcm = new Int16Array(result.length * 2)
        for (let channel = 0; channel < 2; channel++) {
            const samples = result.getChannelData(channel)
            for (let i = 0; i < samples.length; i++) {
                pcm[2 * i + channel] = 29600 * Math.tanh(samples[i])
            }
        }
        const bytes = new Uint8Array(pcm.buffer)
        let data = ''
        for (let offset = 0; offset < bytes.length; offset += 16384) {
            data += String.fromCharCode(...bytes.subarray(offset, offset + 16384))
        }
        return btoa(data)
    }""", (WORK / "score.js").read_text(encoding="utf-8"))
    page.close()
    pcm = base64.b64decode(encoded)
    assert len(pcm) == 28 * 48000 * 4
    (WORK / "score.pcm").write_bytes(pcm)
    print("Instrumental render ready", flush=True)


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
        self.page.mouse.move(10, 10)
        self.page.wait_for_timeout(300)
        self.mark("radio")
        self.page.wait_for_timeout(3800)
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
    # Each cut lands on a bar or half bar in the original 148 BPM soundtrack.
    timeline = [
        ("fly", .1, 2), ("combat", -.55, 4), ("tower0", -1.14, 5),
        ("avenue", .45, 7), ("radio", .1, 8.5), ("tower1", -1.16, 10),
        ("intro", -1.8, 11), ("intro", .08, 13), ("boss", -.25, 14),
        ("phase", -.45, 15.5), ("poster", .08, 28 / BAR),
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
        "-f", "s16le", "-ar", "48000", "-ac", "2", "-i", WORK / "score.pcm",
        "-filter_complex", ";".join(filters), "-map", "[out]", "-map", f"{len(timeline)}:a",
        "-af", "afade=out:st=26.95:d=1.05", "-c:a", "aac", "-b:a", "160k",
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
    if not args.edit_only:
        with sync_playwright() as pw:
            chromium = pw.chromium.launch(channel="chromium", headless=True)
            soundtrack(chromium)
            if not args.music_only:
                record(chromium, f"http://127.0.0.1:{args.port}/")
            chromium.close()
    if not args.music_only:
        edit()
