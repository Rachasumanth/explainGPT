# Promo video design
- `tools/video/script.json`: scenes with narration text, duration, and a capture recipe (URL, actions, camera, lesson fixture).
- Capture mode in the web app, dev only: `?capture=1` stops the real-time loop and exposes `window.__capture.step(ms)`; the speech engine switches to timed captions; the scene, mixer, camera and director all advance on that clock. A puppeteer script steps 33.3 ms, screenshots each frame and pipes PNGs to ffmpeg.
- Lessons in the capture use recorded fixture directions so the footage is the same every run.
- Narration per scene from ElevenLabs, cached by text hash in `assets-src/video/` (gitignored); scene lengths follow the audio.
- Assembly with ffmpeg: scene clips, title cards drawn in the app's own style, crossfades, music bed with sidechain ducking, loudness normalised to -14 LUFS.
