# Bugfix: json repair rewrites literal markup inside string values

Component: `backend/src/lib/json-repair.ts` (`parseModelJson`, `repairJson`). Spec context: lesson-engine, clauses LE-12, INV-JR-1, INV-JR-2.

## Current Behavior (Defect)

1. WHEN a model returns well-formed JSON whose string value contains `<think>...</think>` (for example a lesson about HTML tags or about reasoning prompts) THE SYSTEM silently deletes that text, because `stripNoise` ran a global regex over the whole reply before the strict parse. `{"note":"wrap it in <think>tags</think> like so"}` came back as `"wrap it in  like so"`.
2. WHEN a string value contains an unclosed `<think>` THE SYSTEM deletes everything from that point to the end of the reply, and the parse fails or returns a truncated object.
3. WHEN a string value contains a code fence (three backticks) and the reply needs repair (for example a trailing comma) THE SYSTEM starts parsing after that fence inside the string instead of at the real opening brace, and the repair fails with "no JSON object found" or returns the wrong object.

Reproduction (before the fix):
```ts
parseModelJson(JSON.stringify({ note: 'wrap it in <think>tags</think> like so' }))
// -> { note: 'wrap it in  like so' }
parseModelJson('{"code":"```js\nlet a = {};```",}')
// -> throws JsonRepairError
```
Found by the round-trip property in `json-repair.property.test.ts` (INV-JR-1) after a deliberate probe.

Impact: no crash, but wrong lesson text reaches students without any error. Only replies with those literal substrings are affected.

## Expected Behavior (Correct)

1. WHEN a reply is well-formed JSON THE SYSTEM SHALL return exactly what `JSON.parse` returns for it, whatever the string values contain.
2. WHEN a reasoning block `<think>...</think>` or `<thinking>...</thinking>` appears before the first top-level brace THE SYSTEM SHALL drop it, including braces inside it, and WHEN the block is never closed THE SYSTEM SHALL drop everything from its opening tag.
3. WHEN a code fence opens the JSON object THE SYSTEM SHALL start after that fence, and WHEN three backticks appear elsewhere THE SYSTEM SHALL treat them as ordinary text.
4. WHEN a reply needs repair and its strings contain literal `<think>` text or code fences THE SYSTEM SHALL keep those strings unchanged.

## Unchanged Behavior (Regression Prevention)

- THE SYSTEM SHALL CONTINUE TO parse clean JSON without modifying it.
- THE SYSTEM SHALL CONTINUE TO unwrap JSON from prose and from a ```json fence.
- THE SYSTEM SHALL CONTINUE TO remove a leading reasoning block, including one that contains braces.
- THE SYSTEM SHALL CONTINUE TO repair trailing commas, raw newlines in strings, stray escapes and truncated output.
- THE SYSTEM SHALL CONTINUE TO throw only `JsonRepairError` for input it cannot recover.
- THE SYSTEM SHALL CONTINUE TO leave the cascade interface unchanged: `parseModelJson(raw: string): unknown`.
