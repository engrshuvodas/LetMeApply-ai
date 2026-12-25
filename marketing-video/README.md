# LetMeApply AI marketing video

- `LetMeApply-AI-Promo.mp4`: the full-quality video (1920×1080, 30 fps, 1 min 23 s). Too large for Git, so it is only on the computer that made it
- `LetMeApply-AI-Promo-small.mp4`: the same video in a smaller file, for phones and messaging
- `LetMeApply-AI-Promo.srt`: subtitles to upload to YouTube or LinkedIn
- `LetMeApply-AI-Thumbnail.png`: cover picture
- `preview.webp`: short silent preview shown in the project README
- `source/`: everything used to make it. The spoken text is in `script.json`.

The app screens are real. The person, companies and jobs in them are made up.
The music and effects are made by `3-sound.py`. The voice is Microsoft Edge's online voice `en-US-AndrewNeural`; check its terms before paid advertising.

## Make it again

Needs Node, Chrome, and Python with `edge-tts imageio-ffmpeg numpy scipy`. Set `APP_DIR` to a copy of the app where `npm install` and `npm run build` have been run. Run from this folder:

    python source/1-voice.py
    node source/2-record.mjs
    node source/4-render.mjs
    python source/3-sound.py
    python source/5-finish.py

`4-render.mjs` runs before `3-sound.py` because it writes the times for the sound effects.
