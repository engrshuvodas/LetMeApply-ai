"""Makes the voice for each scene, with the time of every word."""
import asyncio, json, pathlib, re, subprocess
import edge_tts, imageio_ffmpeg

here = pathlib.Path(__file__).parent
out = here.parent / "build" / "voice"
out.mkdir(parents=True, exist_ok=True)
cfg = json.loads((here / "script.json").read_text(encoding="utf8"))
ff = imageio_ffmpeg.get_ffmpeg_exe()


async def speak(scene):
    talk = edge_tts.Communicate(scene["text"], cfg["voice"], rate=cfg["rate"], boundary="WordBoundary")
    audio, words = b"", []
    async for part in talk.stream():
        if part["type"] == "audio":
            audio += part["data"]
        elif part["type"] == "WordBoundary":
            words.append([part["text"], part["offset"] / 1e7, (part["offset"] + part["duration"]) / 1e7])
    mp3, wav = out / f"{scene['id']}.mp3", out / f"{scene['id']}.wav"
    mp3.write_bytes(audio)
    subprocess.run([ff, "-y", "-loglevel", "error", "-i", mp3, "-ar", "48000", "-ac", "1", wav], check=True)
    return words


async def main():
    clock, scenes = 0.4, []
    for s in cfg["scenes"]:
        words = await speak(s)
        # Put the punctuation from the script back on the spoken words.
        tokens, at = s["text"].split(), 0
        for w in words:
            while at < len(tokens) and re.sub(r"\W", "", w[0]).lower() not in re.sub(r"\W", "", tokens[at]).lower():
                at += 1
            if at < len(tokens):
                w[0], at = tokens[at], at + 1
        length = words[-1][2] + s["gap"]
        scenes.append({"id": s["id"], "start": round(clock, 3), "end": round(clock + length, 3),
                       "words": [[w, round(clock + a, 3), round(clock + b, 3)] for w, a, b in words]})
        clock += length
    (here.parent / "build" / "timing.json").write_text(json.dumps({"total": round(clock, 3), "scenes": scenes}, indent=1), encoding="utf8")
    for s in scenes:
        print(f"{s['id']:10} {s['start']:6.2f} - {s['end']:6.2f}  {len(s['words'])} words")
    print("total", round(clock, 2))


asyncio.run(main())
