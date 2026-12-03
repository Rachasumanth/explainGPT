# Promo video

`npm run video -w tools` rebuilds `media/explainGPT-promo.mp4` (1080p30, H.264 + AAC), the poster `.jpg` and the `.srt` captions. Everything the video says and shows is in `script.json`: scenes in order, narration with the mark it starts on, and the steps each recording plays.

## How a scene is made

- `card` scenes are html pages in `cards/` (the app's tokens and Inter), drawn as a function of time.
- `app` scenes open the real classroom in capture mode, `viewer` scenes open the equipment viewer the same way.
- Capture mode (`web/src/capture.ts`, dev builds only, `?capture=1`) replaces the page clock, timers, animation frames, CSS animations and speech with a virtual clock. Nothing moves until the recorder calls `window.__capture.step(ms)`. The recorder steps 1/30 s, takes a screenshot and pipes it to ffmpeg, so a slow software renderer still gives smooth footage. Speech runs as timed captions in this mode.
- The backend is replaced by recorded answers (`fixtures/lessons.mjs`), served by request interception. The app parses them with its normal schemas, so the director, camera operator and teacher run as in a live lesson.
- Steps can set marks (`ignite`, `ask`). Narration starts at a mark plus an offset, so audio stays on the right moment even when a lesson changes.
- Narration comes from ElevenLabs, cached by text hash in `assets-src/video/audio/`. Scene lengths of cards follow the audio. The key is read from `ELEVENLABS_API_KEY` in the environment or `.env.local`.
- Music is a CC0 track, ducked under the narration with a sidechain compressor, then the mix is normalised to -14 LUFS.

## Commands

```
npm run video -w tools                      # full rebuild, cached clips are reused
npm run video -w tools -- --preview         # half size, cheapest render tier, output in assets-src/video/preview
npm run video -w tools -- --dry --only lesson   # play the steps without drawing: checks them and prints the marks in a minute
npm run video -w tools -- --only heart --force  # record one scene again
npm run video -w tools -- --only lesson --window 30,45 --splice <old clip>   # draw only seconds 30 to 45 and join them to the earlier take
npm run video -w tools -- --no-assemble     # clips only
```

Clips are cached in `assets-src/video/clips/` by a hash of the scene recipe, the recorded lesson it types, and the recorder and card files. A change in `web/src` is not in the hash, so use `--force --only <scene>` after changing the app.

`--window` plays the whole recipe but draws only a stretch of it, which is how a change late in a scene is checked or re-recorded in minutes instead of an hour. `--splice` joins the new stretch to the first part of an earlier clip with a quarter second dissolve. Capture mode seeds `Math.random`, so a clean rebuild repeats the same takes, but a splice is only needed when the recipe changes after the start of a long scene.

## Cost

Drawing is the slow part. Software WebGL draws a frame in several seconds here, and the first frame of every page takes minutes while shaders compile. A full 1080p render of the app scenes takes hours, so use `--dry` and `--preview` while editing and render the final once.

Capture mode starts its own vite dev servers on ports 5391 (app) and 5392 (viewer) unless something already answers there. Set `VIDEO_APP_PORT` or `VIDEO_VIEWER_PORT` to reuse a server.
