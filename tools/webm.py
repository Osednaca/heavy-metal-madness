"""Provide a playback fallback for browsers without AVC or AAC."""
from pathlib import Path
from subprocess import run
from imageio_ffmpeg import get_ffmpeg_exe, count_frames_and_secs

public = Path(__file__).resolve().parents[1] / "public"
output = public / "trailer.webm"
run([
    get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", public / "trailer.mp4",
    "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-row-mt", "1",
    "-threads", "6", "-deadline", "realtime", "-cpu-used", "5",
    "-c:a", "libopus", "-b:a", "128k", output,
], check=True)
frames, duration = count_frames_and_secs(str(output))
print(frames, duration, output.stat().st_size)
assert frames == 672 and abs(duration - 28) < .1