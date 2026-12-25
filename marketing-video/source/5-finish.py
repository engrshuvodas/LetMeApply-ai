"""Joins the frames and the sound, and writes the subtitle file and cover picture."""
import json, pathlib, shutil, subprocess
import imageio_ffmpeg

root = pathlib.Path(__file__).parent.parent
build, ff = root / "build", imageio_ffmpeg.get_ffmpeg_exe()
video = root / "LetMeApply-AI-Promo.mp4"
subprocess.run([ff, "-y", "-loglevel", "error", "-framerate", "30", "-i", build / "frames" / "%05d.jpg", "-i", build / "sound.wav",
                "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", video], check=True)


def stamp(t):
    ms = round(t * 1000)
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


groups = json.loads((build / "groups.json").read_text(encoding="utf8"))
(root / "LetMeApply-AI-Promo.srt").write_text("\n".join(f"{n}\n{stamp(g['start'])} --> {stamp(g['end'])}\n{' '.join(w[0] for w in g['words'])}\n" for n, g in enumerate(groups, 1)), encoding="utf8")
print(video.name, round(video.stat().st_size / 1e6, 1), "MB,", len(groups), "subtitles")
