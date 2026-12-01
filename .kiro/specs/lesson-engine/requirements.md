# Lesson engine requirements

1. Student enters a topic. Within 3 s the first beat is on screen (use a canned opener while the plan loads).
2. The backend returns a lesson plan: 4 to 8 beats. Each beat has narration (2-4 sentences), a board slide, teacher action (emotion, gesture, stage zone, optional equipment to point at) and optional equipment actions.
3. Playing a beat: teacher walks to zone, speaks the narration (browser speech synthesis, with word-timed lip sync), board slide animates in, equipment effect starts.
4. The student can press Pause, then type or speak a doubt, or click a 3D object. The engine snapshots the current beat and spoken position, asks the backend for a short in-context answer, plays it, then offers Continue. Continue replays the interrupted beat from its start and moves on.
5. If the AI call fails or times out (12 s), fall back to the next provider; if all fail, use a built-in template lesson for the topic keywords and label it "offline template".
6. A status strip always shows: provider name, model, latency, token count when known, and whether a fallback happened.
7. Lessons and chat turns are stored per session in DynamoDB when signed in or anonymous identity exists. Local memory only if the API is unreachable.
