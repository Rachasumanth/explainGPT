# Voice

The teacher speaks through a local neural TTS service (Piper). Browser speech is the fallback and timed captions are the last resort. Spec: `.kiro/specs/local-voice/`.

## Run it

```
npm run voice
```

The first run creates `voice/.venv`, installs `voice/requirements.txt` (needs Python 3.10+), downloads the voice model into `voice/models/` (about 63 MB, gitignored) and checks its SHA-256. Later runs start in about a second. The service listens on `127.0.0.1:8765` only. Vite proxies `/tts/*` to it (`web/vite.config.ts`), so the browser never talks to port 8765 directly.

`VOICE_PORT` changes the port, for tests. There is no setting for the bind address on purpose.

The voice is `en_GB-jenny_dioco-medium`. Its license requires crediting the voice as "Jenny (Dioco)" wherever it speaks, so show that credit in the settings status block when the local engine is active (`GET /voices` returns the name). Licenses are in `docs/asset-licenses.md`.

## HTTP API

| Route | Answer |
| --- | --- |
| `GET /health` | `{ ok, engine, voice, sampleRate, alignments }` |
| `GET /voices` | installed voices with name, language, sample rate and license |
| `GET /presets` | presets with their parameters and aliases |
| `POST /synthesize` | `{ text, emotion?, voice?, speed? }` returns `audio/wav`, 22.05 kHz mono, 16 bit |

Response headers on `/synthesize`: `x-word-times` (JSON `[[charIndex, startMs], ...]`, offsets into the text exactly as sent), `x-preset` (the preset that was used), `x-audio-ms`.

Limits and checks:

- Body over 8 KB or text over 2000 characters: 413. Not JSON or wrong types: 400. Unknown voice: 400. `speed` is clamped to 0.5..2.
- An `Origin` header must be absent or `http://localhost:5173` or `http://localhost:5174`, else 403.
- The last 64 results are cached in memory by voice, preset, speed and text.
- Logs carry route, status, durations, character counts and preset. Never the text.

## Presets

An emotion maps to a preset by name or alias. Unknown names use `warm`. Piper gets a different `length_scale`, `noise_scale` and `noise_w` per preset, then a pitch pass (`voice_service/dsp.py`, TD-PSOLA in numpy) shifts the pitch, widens or narrows the contour around the median, and ramps F0 at the end of each sentence. The pass keeps the duration, so the word times stay valid.

| Preset | Aliases | length | pitch (semitones) | range | end rise / question rise |
| --- | --- | --- | --- | --- | --- |
| warm (default) | empathetic, warm_welcome | 1.04 | 0 | 1.10 | 0 / 0.08 |
| excited | happy, enthusiastic, amazed | 0.88 | +2.2 | 1.40 | 0.05 / 0.14 |
| curious | question, wonder | 1.00 | +1.0 | 1.25 | 0.10 / 0.20 |
| calm | soothing, reassuring | 1.14 | -1.2 | 0.75 | -0.04 / 0.04 |
| storytelling | pondering | 1.08 | -0.4 | 1.45 | -0.02 / 0.10 |
| emphasizing | serious, focused, skeptical | 1.06 | -1.6 | 1.30 | -0.05 / 0.06 |
| neutral | | 1.00 | 0 | 1.00 | 0 / 0 |

`neutral` skips the pitch pass. The aliases after the spec's list (`reassuring`, `warm_welcome`, `skeptical`, `pondering`) cover the other teacher emotions.

Word times come from Piper's phoneme alignments (needs the `onnx` package). When the number of words Piper speaks differs from the words in the text (numbers, abbreviations), the times are interpolated over the word index.

## In the cloud

The same service runs as a Python Lambda behind `/tts/*` in production, built by `npm run voice:build`. The handler is `voice_service/lambda_handler.py`, the request rules shared with the local server are in `voice_service/core.py`. `GET /health` also returns `voiceName` ("Jenny (Dioco)"), which the settings status block shows as the voice credit. See [deploy.md](deploy.md) for size, limits and cold starts. `bash voice/start.sh --setup` only prepares `voice/.venv`.

## Web side

`web/src/audio/`:

- `speech.ts` `createSpeech()` returns the `Speech` the director already uses, plus `status()`, `subscribe()`, `setVoice('local' | 'browser')`, `setMuted()`, `recheck()` and `unlock()` for the settings UI. It tries the local engine, then browser speech, then the timer. If an engine fails part way, the next one continues from the word where it stopped.
- `local-engine.ts` fetches `/tts/synthesize`, decodes it, plays it through Web Audio and an `AnalyserNode`, and fires word events from the audio clock. Lines over 300 characters go sentence by sentence (`chunk.ts`), and the first sentence plays while the rest are fetched. Cancel stops the sources immediately.
- `browser-engine.ts` is `speechSynthesis`. It waits for `voiceschanged` before the first line (up to 1.5 s). A voice that has not started after 1.5 s gets timed captions but is not cancelled, so a slow Chrome voice still speaks and the captions resync to it. With no voices listed the captions start after 0.5 s.
- `timer-engine.ts` fires word events from the estimate in `timing.ts`.
- The service is checked at load and every 30 s. A failed line marks it down until the next check succeeds.
- The AudioContext is created and resumed on the first pointer or key event. A line waits up to 3 s for that, then goes to the next engine.
- `amplitude.ts` holds the loudness of the playing audio. `teacher/lipsync.ts` reads it: the mouth opens by loudness and closes when the audio is silent. With browser speech or the timer there is no amplitude and lip sync is unchanged.

`SpeakOptions.emotion` selects the preset. The director passes the beat's emotion.

## Tests

```
npm run voice:test        # python, needs voice/.venv
npm test -w web           # src/audio/*.test.ts
```

The Python tests use a fake Piper voice, so they run without the model. Real synthesis was checked by hand: start the service and `POST /synthesize` for each preset, then compare duration and pitch (median F0 from `voice_service.dsp.f0_stats`).

## Troubleshooting

- No voice, captions only: check `curl localhost:8765/health` and `curl localhost:5173/tts/health`. If the first works and the second does not, restart the Vite dev server.
- Silent in Chrome until you click: Chrome keeps Web Audio suspended until the first gesture. Click anywhere in the page.
- Slow first line: Piper runs about 3x faster than real time on two CPUs when the machine is idle. A busy machine makes the first sentence of a long line slower.
