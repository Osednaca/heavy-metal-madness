"""Trim and master the local ElevenLabs takes. No network, music or synthesis."""

import argparse
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import imageio_ffmpeg
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
ORIGINALS = ROOT / "test-results" / "eleven-fx"
OUTPUT = ROOT / "public" / "fx"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
RATE = 48_000
MS = RATE // 1000

# Window in the original take (milliseconds), release fade (ms), active RMS (dBFS).
EDITS = {
    "shotgun": (0, 1050, 130, -13),
    "smg": (0, 260, 57, -16),
    "hit": (0, 430, 90, -17),
    "kill": (0, 1340, 180, -14),
    "wave": (0, 3850, 175, -15),
    "charge": (303, 1810, 138, -15),
    "slam": (0, 1100, 170, -14),
    "intro": (0, 5000, 50, -14),
}


def ffmpeg(*args, data=None):
    return subprocess.run(
        [FFMPEG, "-hide_banner", "-v", "error", "-xerror", "-y", *args],
        input=data, stdout=subprocess.PIPE, check=True,
    ).stdout


def decode(path, rate=RATE):
    pcm = ffmpeg("-i", path, "-map", "0:a:0", "-ar", str(rate), "-ac", "2", "-f", "f32le", "-")
    return np.frombuffer(pcm, dtype="<f4").reshape(-1, 2)


def process(pcm, filters):
    data = ffmpeg("-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-",
                  "-af", filters, "-f", "f32le", "-", data=pcm.astype("<f4").tobytes())
    return np.frombuffer(data, dtype="<f4").reshape(-1, 2).copy()


def db(level):
    return 20 * np.log10(max(level, 1e-9))


def blocks(pcm, ms):
    size = ms * MS
    frames = pcm[:len(pcm) // size * size].reshape(-1, 2 * size)
    return np.sqrt(np.mean(frames ** 2, axis=1))


def active_db(pcm):
    rms = blocks(pcm, 20)
    active = rms[rms > rms.max() * .1]
    return db(np.sqrt(np.mean(active ** 2)))


def inspect(name, pcm):
    """Compact envelope for placing cut points and checking for repeated transients."""
    print(f"{name}: {len(pcm) / RATE:.3f} s, peak {db(np.abs(pcm).max()):.1f} dBFS")
    energy = blocks(pcm, 5)
    units = np.clip((np.log10(energy / energy.max() + 1e-8) * 5 + 10).astype(int), 0, 10)
    for i in range(0, len(units), 100):
        print(f"{i*5:5d} ms", "".join(" .:-=+ox#%@"[v] for v in units[i:i+100]))


def wave_layers(bass):
    # The second take peaks at 23 Hz. Bring it into band on small speakers.
    body = process(bass, "asetrate=124800,aresample=48000,highpass=f=40")
    # A quiet, slowed edge from the first take helps the wave read through the music.
    edge = decode(ORIGINALS / "wave.source")[:560 * MS]
    edge = process(edge, "asetrate=21600,aresample=48000,highpass=f=720,lowpass=f=3100")
    edge *= 10 ** ((active_db(body) - active_db(edge) - 15) / 20)
    overlap = min(len(body), len(edge))
    body[:overlap] += edge[:overlap]
    return body


def prepare(name, pcm):
    start, end, fade, target = EDITS[name]
    pcm = pcm[start * MS:end * MS]
    if len(pcm) < RATE // 10 or np.abs(pcm).max() < .0001:
        raise ValueError(f"{name}: empty or silent edit")
    voice = name == "intro"
    envelope = blocks(pcm, 1)
    audible = np.flatnonzero(envelope > envelope.max() * (.006 if voice else .018))
    # Keep the initial consonant and the attack of the percussion.
    first = max(0, audible[0] - (14 if voice else 2))
    pcm = pcm[first * MS:(audible[-1] + 31) * MS]
    filters = {
        "charge": "asetrate=64800,aresample=48000,highpass=f=43,equalizer=f=580:t=q:w=1.1:g=2",
        "smg": "highpass=f=44,equalizer=f=2800:t=q:w=1:g=1.8",
    }.get(name, "highpass=f=32")
    if voice:
        filters = "highpass=f=57,equalizer=f=134:t=q:w=1.1:g=1.6,equalizer=f=2550:t=q:w=1:g=1.3"
        if len(pcm) > 2.7 * RATE:
            filters += f",atempo={len(pcm)/(2.7*RATE):.6f}"
    pcm = wave_layers(pcm) if name == "wave" else process(pcm, filters)
    if voice:
        # A few diffuse early reflections, all from the same voice.
        dry = pcm
        pcm = np.pad(dry, ((0, MS * 151), (0, 0)))
        for delay, left, right in [(39, .104, .075), (61, .053, .093), (97, .05, .035), (146, .026, .04)]:
            offset = delay * MS
            pcm[offset:offset + len(dry)] += dry * [left, right]
    attack = 11 * MS if name == "charge" else MS // 2
    pcm[:attack] *= np.linspace(0, 1, attack)[:, None]
    tail = min(fade * MS, len(pcm) // 3)
    pcm[-tail:] *= np.cos(np.linspace(0, np.pi/2, tail))[:, None] ** 2
    gain = min(target - active_db(pcm), -db(np.abs(pcm).max()) + 4)
    return process(pcm, f"volume={gain:.3f}dB,alimiter=limit=.75:level=0:latency=1:attack=2:release=40")


def encode(pcm, output):
    # A seekable output lets LAME write its encoder delay and end padding.
    mono = np.allclose(pcm[:, 0], pcm[:, 1], atol=1e-7)
    channels = 1 if mono else 2
    data = pcm[:, :channels].astype("<f4").tobytes()
    ffmpeg("-f", "f32le", "-ar", str(RATE), "-ac", str(channels), "-i", "-",
           "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "160k" if mono else "224k",
           output, data=data)


def true_peak(path):
    return db(np.abs(decode(path, 4 * RATE)).max())


def check(name, path):
    pcm = decode(path)
    level = active_db(pcm)
    peak = true_peak(path)
    ms = len(pcm) / MS
    envelope = blocks(pcm, 1)
    onset = np.flatnonzero(envelope > envelope.max() * .03)[0]
    print(f"{name:8s} {round(ms):4d} ms  onset {onset:2d} ms  {level:5.1f} dBFS  {peak:4.1f} dBTP")
    if not (80 < ms < 3000 and -22 < level < -9 and peak <= -2 and onset <= (65 if name == "intro" else 18)):
        raise ValueError(f"{name}: check onset, duration and output levels")
    if db(np.sqrt(np.mean(pcm[-10 * MS:] ** 2))) > -50:
        raise ValueError(f"{name}: tail cut too sharply")
    if name in ("shotgun", "smg"):
        # A second loud transient would double up the attack on every trigger.
        energy = blocks(pcm, 10)
        late = 14 if name == "shotgun" else 7
        if len(energy) <= late or energy[late:].max() > .5 * energy[:late].max():
            raise ValueError(f"{name}: inspect release or second transient")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("names", nargs="*", help="Optional subset of cue names")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--inspect", action="store_true", help="Show source energy in 5 ms blocks")
    mode.add_argument("--check", action="store_true", help="Verify the distributed MP3s without originals")
    args = parser.parse_args()
    for name in args.names or EDITS:
        if name not in EDITS:
            parser.error(f"Unknown sample {name}")
        final = OUTPUT / f"{name}.mp3"
        if args.check:
            check(name, final)
            continue
        take = "wave-alt" if name == "wave" else name
        pcm = decode(ORIGINALS / f"{take}.source")
        if args.inspect:
            inspect(take, pcm)
            if name == "wave":
                inspect(name, decode(ORIGINALS / "wave.source"))
            continue
        pcm = prepare(name, pcm)
        OUTPUT.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=ORIGINALS.parent) as temp:
            draft = Path(temp) / final.name
            encode(pcm, draft)
            peak = true_peak(draft)
            if peak > -2.1:
                encode(pcm * 10 ** ((-2.55 - peak) / 20), draft)
            check(name, draft)
            draft.replace(final)


if __name__ == "__main__":
    main()
