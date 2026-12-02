# Local voice requirements

The teacher's voice comes from a neural TTS service running on the same machine. Browser speech is only a fallback.

- **LV-1** WHEN `npm run voice` runs THE SYSTEM SHALL start a local TTS service on `127.0.0.1:8765` with `GET /health`, `GET /voices`, `GET /presets` and `POST /synthesize { text, emotion, voice?, speed? }` returning a 22.05 kHz mono WAV and a header `x-word-times` (JSON array of `[charIndex, startMs]` when the engine can provide them).
- **LV-2** WHEN the service starts for the first time THE SYSTEM SHALL download a female English Piper voice model into `voice/models/` (gitignored), verify its checksum, and record the voice and its license in `docs/asset-licenses.md`.
- **LV-3** WHEN an emotion is given THE SYSTEM SHALL map it to one of the presets `warm` (default), `excited`, `curious`, `calm`, `storytelling`, `emphasizing`, `neutral`, with aliases (happy, enthusiastic, amazed -> excited; question, wonder -> curious; soothing -> calm; serious, focused -> emphasizing; empathetic -> warm), and change speaking rate, pitch, pitch range and phrase-end rise per preset.
- **LV-4** WHEN the web app speaks THE SYSTEM SHALL try the local service first through the `/tts` proxy, play the audio with Web Audio, and drive lip sync from the audio amplitude plus the word times or, without them, from words spread over the real audio duration.
- **LV-5** IF the local service is unreachable or fails THEN THE SYSTEM SHALL fall back to browser speech synthesis, and IF browser speech produces no audio THEN THE SYSTEM SHALL fall back to timed captions, and THE SYSTEM SHALL show the active engine in the settings status block.
- **LV-6** WHEN browser speech is used THE SYSTEM SHALL wait for `voiceschanged` before the first utterance, and WHEN `onstart` arrives after the timer fallback has begun THE SYSTEM SHALL NOT leave the line silent: it SHALL either keep the audio and resync captions or skip the timer.
- **LV-7** WHEN the browser blocks audio until a user gesture THE SYSTEM SHALL unlock the AudioContext on the first click or key press and play the pending line.
- **LV-8** WHEN a line is cancelled, paused or replaced THE SYSTEM SHALL stop the audio within 100 ms and report the characters already spoken.
- **LV-9** WHEN a line is longer than 300 characters THE SYSTEM SHALL synthesize it sentence by sentence and start playing the first sentence before the rest are ready.
- **LV-10** WHEN the same text, voice and emotion are requested again THE SYSTEM SHALL serve it from an in-memory cache of the last 64 results.
- **SEC-401 (CWE-400)** WHEN a synthesize request is over 2000 characters or 8 KB THE SYSTEM SHALL answer 413.
- **SEC-402 (CWE-668)** WHEN the service starts THE SYSTEM SHALL bind to 127.0.0.1 only and accept only requests whose Origin is absent or `http://localhost:5173`, `http://localhost:5174`.
- **SEC-403 (CWE-532)** WHEN the service logs THE SYSTEM SHALL log lengths and timings, never the text.
