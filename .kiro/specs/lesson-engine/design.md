# Lesson engine design

States: `idle -> planning -> playing(beat i) -> paused -> answering -> answered -> playing(beat i) ... -> finished`. Implemented as a pure reducer in `web/src/lesson/machine.ts` so it can be unit tested without WebGL.

## Plan JSON (validated with zod on both ends)
```
Lesson { title, summary, beats: Beat[] }
Beat {
  id, title, narration,
  slide: { layout: "bullets"|"formula"|"diagram"|"compare"|"table"|"chart"|"image",
           title, subtitle?, bullets[], formula?, diagramNodes[], diagramEdges[], leftColumn?, rightColumn?,
           tableHeaders[], tableRows[][], chartType?, chartData[{label,value}], imageKeyword? , highlightIndex? },
  teacher: { emotion, gesture, zone, facing, pointTarget?, intensity 0..1 },
  equipment?: { query, actions[{ action, effectId?, params? }] },
  audio?: { speakingRate, mood }
}
emotion  = neutral|happy|curious|focused|amazed|empathetic|enthusiastic|skeptical|pondering|reassuring|warm_welcome|serious
gesture  = explain|point_equipment|point_board|demonstrate|idle|frame_two_hands|compare_hands|lean_inspect|open_welcome|count_steps|reassure|wave_greet
zone     = home|board_left|board_center|board_right|table_left|table_center|table_right|present_close
```
Doubt answer: `{ answer, emotion, gesture, followUpSlide? }`, max 120 words.

## Prompting
The backend builds the prompt. The model is told to output only JSON matching the schema, to pick equipment by keyword query (the catalog search resolves ids), and to keep the narration speakable (no markdown). One repair pass: if JSON parse fails, try bracket repair, then one retry with the parse error attached.

## Provider cascade (backend)
Order configurable. Round robin keys within a provider, cooldown 2 min on 429/5xx and 5 min on 401/403. Each attempt has a 12 s timeout. Response carries `{provider, model, latencyMs, usage, fallbackFrom[]}`.
