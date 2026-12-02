# Lesson engine requirements

Notation: EARS, `WHEN <event/condition> THE SYSTEM SHALL <behavior>`. `SEC-` clauses carry a CWE, `SEM-` clauses are semantic authorization, `INV-` clauses are universal invariants backed by property-based tests.

## Functional

- **LE-1** WHEN a student submits a topic THE SYSTEM SHALL show an opening beat within 3 seconds using a built-in opener while the plan loads.
- **LE-2** WHEN the backend returns a lesson THE SYSTEM SHALL provide 4 to 8 beats, each with narration of 2 to 4 sentences, a board slide and a teacher action.
- **LE-3** WHEN a beat starts playing THE SYSTEM SHALL move the teacher to the beat's zone, speak the narration with word-timed lip sync, animate the slide in, and start any equipment effect.
- **LE-4** WHEN the student presses Pause THE SYSTEM SHALL stop speech and animation and record the current beat and the number of characters already spoken.
- **LE-5** WHEN the student submits a doubt while paused, by text, voice or a click on a 3D object, THE SYSTEM SHALL request an in-context answer of at most 120 words and play it.
- **LE-6** WHEN the student presses Continue after an answer THE SYSTEM SHALL replay the interrupted beat from its start and then move on to the next beat.
- **LE-7** WHEN the student submits a doubt while a doubt is already being answered THE SYSTEM SHALL queue it behind the first and answer in order.
- **LE-8** WHEN the last beat finishes THE SYSTEM SHALL move to `finished` and offer a new topic.
- **LE-9** WHEN a provider call fails or runs longer than 12 seconds THE SYSTEM SHALL try the next provider, and WHEN all providers fail THE SYSTEM SHALL play a built-in template lesson matched on topic keywords and label it "offline template".
- **LE-10** WHILE a lesson is active THE SYSTEM SHALL show a status strip with provider, model, latency, token count when known, and whether a fallback happened.
- **LE-11** WHEN a lesson or turn completes THE SYSTEM SHALL save the session through the API, and WHEN the API is unreachable THE SYSTEM SHALL keep it in memory only.
- **LE-12** WHEN model output is not valid JSON THE SYSTEM SHALL attempt repair, then one retry with the parse error attached, before counting the provider as failed.

## Security (CWE mapped)

- **SEC-005 (CWE-79)** WHEN model text is shown in the HUD, board or status strip THE SYSTEM SHALL insert it as text, never as HTML.
- **SEC-101 (CWE-1321)** WHEN model JSON contains keys such as `__proto__`, `constructor` or `prototype` THE SYSTEM SHALL ignore them and SHALL NOT change any object prototype.
- **SEC-102 (CWE-1333)** WHEN the repair code processes model output THE SYSTEM SHALL finish in time linear in the output length and use no backtracking regular expression on unbounded input.
- **SEC-103 (CWE-20)** WHEN a model answer names an emotion, gesture, zone, effect id or equipment action outside the allowed lists THE SYSTEM SHALL replace it with the default for that field instead of passing it to the scene.
- **SEC-104 (CWE-400)** WHEN model output is longer than the field limits THE SYSTEM SHALL truncate it to the limits in the schema.
- **SEC-105 (CWE-1427)** WHEN the student's question, topic or clicked object name is placed in a prompt THE SYSTEM SHALL treat it as data and SHALL keep the instruction text fixed.
- **SEC-106 (CWE-532)** WHEN the system logs a lesson event THE SYSTEM SHALL log only the event name, provider, model, latency and counts.

## Semantic authorization

- **SEM-101** WHEN a paused lesson is saved or restored THE SYSTEM SHALL use only the caller's own session record, keyed by the verified identity.
- **SEM-102** WHEN the browser sends beat text and spoken position with a doubt THE SYSTEM SHALL use them only to build the prompt and SHALL NOT trust them to select data, quotas or providers.
- **SEM-103** WHEN a doubt targets a clicked equipment node THE SYSTEM SHALL use the node name only as quoted text in the prompt, with a length cap of 100 characters.
- **SEM-104** WHEN an unauthenticated visitor starts a lesson THE SYSTEM SHALL use guest credentials with the guest rate limit, and SHALL NOT grant any signed-in privilege.

## Security Baseline (Cross-Cutting)

1. All model output is untrusted. It passes `parseModelJson` and then a zod schema before anything uses it (SEC-103, SEC-104).
2. Anything that reaches the DOM goes through `textContent` or a canvas draw call (SEC-005).
3. The browser never holds a provider key and never calls a provider (see aws-backend SEC-007).
4. Student text is data in prompts (SEC-105). Prompts are never logged (SEC-106).
5. The same authorization rules as the aws-backend baseline apply to every route this feature uses.

## Property-based invariants

- **INV-JR-1** WHEN `parseModelJson` receives the text of any JSON object v THE SYSTEM SHALL return a value equal to v, including when strings contain braces, brackets, code fences, `<think>` text or backslashes.
- **INV-JR-2** WHEN valid JSON is wrapped in prose, a code fence, or a leading reasoning block THE SYSTEM SHALL return the same object as the bare JSON.
- **INV-JR-3** WHEN `parseModelJson` receives any string THE SYSTEM SHALL either return a value or throw `JsonRepairError`, and no other error type.
- **INV-JR-4** WHEN `parseModelJson` receives any prefix of a JSON object THE SYSTEM SHALL either return an object or throw `JsonRepairError`.
- **INV-JR-5** WHEN `repairJson` produces parseable text and receives that text again THE SYSTEM SHALL return the same text (idempotence).
- **INV-SC-1** WHEN a lesson with any number n of beats is validated THE SYSTEM SHALL reject it if n is under 4, keep at most 8 beats, and number the kept beats `b1..bN` in order.
- **INV-SC-2** WHEN `stripHtml` receives any text THE SYSTEM SHALL leave no complete tag, return the same result when applied again, and never make the text longer.
- **INV-SC-3** WHEN a request carries a question of any length n THE SYSTEM SHALL accept it if and only if n is between 1 and 4000, and WHEN it carries a topic THE SYSTEM SHALL accept it if and only if it is 1 to 500 characters after trimming.
- **INV-SC-4** WHEN a doubt request carries any beat index THE SYSTEM SHALL accept it if and only if it is an integer from 0 to 8.
- **INV-SC-5** WHEN the schema receives any model narration THE SYSTEM SHALL output at most 1200 characters with no tag and no markdown marker.

Tests: `backend/src/lib/json-repair.property.test.ts`, `backend/src/lib/schema.property.test.ts`, plus the example tests next to them.
