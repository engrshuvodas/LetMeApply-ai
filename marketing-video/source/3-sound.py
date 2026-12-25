"""Makes the background music and effects from scratch (no licence needed) and mixes them with the voice."""
import json, pathlib, subprocess
import numpy as np
import imageio_ffmpeg
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, sosfiltfilt

root = pathlib.Path(__file__).parent.parent
build = root / "build"
SR = 48000
timing = json.loads((build / "timing.json").read_text())
cues = json.loads((build / "cues.json").read_text())
total = timing["total"]
N = int(total * SR)
rng = np.random.default_rng(7)
starts = {s["id"]: s["start"] for s in timing["scenes"]}


def filt(x, kind, hz, order=2):
    return sosfilt(butter(order, hz, kind, fs=SR, output="sos"), x)


def put(mix, x, t, gain=1.0, pan=0.0):
    a = int(t * SR)
    if a < 0:
        x, a = x[-a:], 0
    n = min(len(x), N - a)
    if n > 0:
        mix[a:a + n, 0] += x[:n] * gain * (1 - max(0, pan))
        mix[a:a + n, 1] += x[:n] * gain * (1 + min(0, pan))


def tt(d):
    return np.arange(int(d * SR)) / SR


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def pad(notes, d):
    t, out = tt(d + .8), 0
    for m in notes:
        for det in (-.07, .06):
            out = out + sum(np.sin(2 * np.pi * hz(m + det) * k * t + rng.random() * 6) / k ** 1.7 for k in range(1, 7))
    env = np.minimum(1, t / .5) * np.minimum(1, (d + .8 - t) / .8)
    return filt(out * env, "lowpass", 1500) / len(notes) / 3


def pluck(m, d=.5):
    t = tt(d)
    return (np.sin(2 * np.pi * hz(m) * t) + .35 * np.sin(4 * np.pi * hz(m) * t) + .12 * np.sin(6 * np.pi * hz(m) * t)) * np.exp(-t * 8) * np.minimum(1, t / .004)


def bass(m, d):
    t = tt(d)
    return np.tanh(1.5 * np.sin(2 * np.pi * hz(m) * t)) * np.exp(-t * 2.2) * np.minimum(1, t / .008) * np.minimum(1, (d - t) / .03)


def kick():
    t = tt(.32)
    return np.sin(2 * np.pi * (46 * t + 5.5 * (1 - np.exp(-t * 28)))) * np.exp(-t * 11)


def hat():
    t = tt(.06)
    return filt(rng.standard_normal(len(t)), "highpass", 8000) * np.exp(-t * 80)


def clap():
    t = tt(.2)
    return filt(rng.standard_normal(len(t)), "bandpass", [1100, 4200]) * np.exp(-t * 26)


def whoosh(d=.6):
    t = tt(d)
    x = filt(rng.standard_normal(len(t)), "bandpass", [350, 3200])
    return x * np.sin(np.pi * t / d) ** 2.5


def click():
    t = tt(.05)
    return (np.sin(2 * np.pi * 1700 * t) + .5 * rng.standard_normal(len(t))) * np.exp(-t * 150)


def pop():
    t = tt(.16)
    return np.sin(2 * np.pi * (420 * t + 900 * t * t)) * np.exp(-t * 26)


def hit():
    t = tt(1.4)
    return np.sin(2 * np.pi * (42 * t + 4 * (1 - np.exp(-t * 14)))) * np.exp(-t * 3.4) + .15 * filt(rng.standard_normal(len(t)), "lowpass", 900) * np.exp(-t * 6)


music, fx = np.zeros((N, 2)), np.zeros((N, 2))
beat = 60 / 104
bar = beat * 4
lift = starts["intro"]
end = starts["cta"] + 6.4
dark = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 55, 59]]
bright = [[60, 64, 67, 71], [55, 59, 62, 67], [57, 60, 64, 67], [53, 57, 60, 64]]
# Quiet and uneasy while the problem is described.
t, n = 0.0, 0
while t < lift - .05:
    d = min(bar, lift - t)
    c = dark[n % 4]
    put(music, pad([c[0] - 12] + c, d), t, .30)
    for k in range(8):
        if t + k * beat / 2 < lift - .3:
            put(music, pluck(c[k % 3] + 12), t + k * beat / 2, .07, .3 if k % 2 else -.3)
    t, n = t + d, n + 1
# Full and warm once the product appears.
t, n = lift, 0
while t < end:
    c = bright[n % 4]
    soft = starts["ai"] - .1 <= t < starts["ai"] + 1.2
    put(music, pad([c[0] - 12] + c, bar), t, .34)
    for k in range(16):
        x = t + k * beat / 4
        if x < end and k % 2 == 0 or k in (3, 11):
            put(music, pluck(c[(k * 3) % 4] + 12 + (12 if k in (6, 14) else 0)), x, .085, .4 * (-1) ** k if k in (3, 11) else (.35 if k % 4 else -.35))
    for k in range(4):
        x = t + k * beat
        if x < end - .2 and not soft:
            put(music, kick(), x, .34)
            put(music, hat(), x + beat / 2, .05, .2)
            if k % 2:
                put(music, clap(), x, .07)
            put(music, bass(c[0] - 24, beat * .9), x, .16)
    t, n = t + bar, n + 1
put(music, pad([48, 60, 64, 67, 72], max(1, total - end + .4)), end - .1, .4)
music[:, 0] = filt(music[:, 0], "highpass", 32)
music[:, 1] = filt(music[:, 1], "highpass", 32)

for x in cues["cuts"]:
    put(fx, whoosh(), x - .3, .22)
for x in cues["clicks"]:
    put(fx, click(), x, .22)
for x in cues["pops"]:
    put(fx, pop(), x, .24)
for x in cues["hits"]:
    put(fx, hit(), x, .42)
for a, b in cues["type"]:
    for x in np.arange(a, b, .075):
        put(fx, click(), x + rng.random() * .02, .05, rng.random() * .4 - .2)

voice = np.zeros(N)
for s in timing["scenes"]:
    r, v = wavfile.read(build / "voice" / f"{s['id']}.wav")
    a = int(s["start"] * SR)
    v = v[:N - a] / 32768
    voice[a:a + len(v)] += v
voice = filt(voice, "highpass", 75)
voice *= .8 / np.abs(voice).max()
# The music steps back while the voice speaks.
level = sosfiltfilt(butter(1, 2.2, "lowpass", fs=SR, output="sos"), (np.abs(voice) > .02).astype(float))
duck = 1 - .6 * np.clip(level * 1.5, 0, 1)
fade = np.minimum(1, (total - np.arange(N) / SR) / 1.2)
mix = voice[:, None] + (music * .62 * duck[:, None] + fx * .75) * fade[:, None]
mix = np.tanh(mix * .92)
wavfile.write(build / "mix.wav", SR, (mix * 32000).astype(np.int16))
speaking = level > .8
print("voice over music:", round(20 * np.log10(np.sqrt((voice[speaking] ** 2).mean()) / np.sqrt(((music * .62 * duck[:, None])[speaking] ** 2).mean())), 1), "dB")
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", build / "mix.wav", "-af", "loudnorm=I=-14:TP=-1.2:LRA=9", "-ar", "48000", build / "sound.wav"], check=True)
