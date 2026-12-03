# Promo video
- **PV-1** WHEN the video is made THE SYSTEM SHALL be between 90 and 120 seconds, 1920x1080, 30 fps, H.264 with AAC audio, under 45 MB, saved as `media/explainGPT-promo.mp4` with a poster `media/explainGPT-promo.jpg` and burned-in or sidecar captions (`.srt`).
- **PV-2** WHEN the story is told THE SYSTEM SHALL go from problem to solution: students get stuck mid-explanation, videos cannot answer back, text chatbots cannot show anything; then explainGPT: ask anything, a friendly 3D teacher explains it on a board with real 3D objects, you interrupt with a doubt and she answers and carries on, the camera and lighting direct it like a film; close with the name and a call to action.
- **PV-3** WHEN footage is shown THE SYSTEM SHALL use real captures of the running app (no mockups) and SHALL NOT claim features the app does not have.
- **PV-4** WHEN narration is produced THE SYSTEM SHALL use ElevenLabs (key `ELEVENLABS_API_KEY` in `.env.local`, never in the repo) with one warm natural voice, and keep the script under 300 words.
- **PV-5** WHEN footage is captured THE SYSTEM SHALL record smooth motion even though this machine renders slowly, using a deterministic capture mode that steps the app clock frame by frame.
- **PV-6** WHEN music is used THE SYSTEM SHALL use a CC0 track, ducked under the narration, and record its source in `docs/asset-licenses.md`.
- **PV-7** WHEN the video is rebuilt THE SYSTEM SHALL be reproducible from `tools/video/` (`npm run video -w tools`) with the script, shot list and timings in a file.
