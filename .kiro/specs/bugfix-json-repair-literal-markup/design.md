# Bugfix design

## Root cause

`stripNoise` removed `<think>` blocks from the entire reply with a global regex, and `parseModelJson` called it before the strict `JSON.parse`. The regex has no idea about string boundaries, so data inside a string was treated as noise. `startOfJson` took the first code fence anywhere in the text, again without regard for strings.

## Fix

- `parseModelJson` tries `JSON.parse` on the trimmed reply (and on the fence contents) before any cleanup. Valid JSON is never rewritten.
- `stripNoise` only removes a reasoning block that starts before the first `{` outside earlier blocks. After the first brace the text is data. An unclosed block drops the text from its opening tag.
- `startOfJson` accepts a fence only if it is followed by `{`, so a fence in the middle of a string is ignored.

Alternatives considered: tracking string state while stripping (a second parser, more code, more room for bugs), or removing the think handling (breaks reasoning-model providers that emit it before the JSON).

## Risk

Low. A reasoning block that appears after the JSON starts is no longer removed, which was never needed because the repair loop stops at the first complete object. The cascade calls `parseModelJson` only.

## Verification

- Example tests in `json-repair.test.ts` for each of the three defects and for the leading-block case.
- Property tests INV-JR-1 to INV-JR-5 in `json-repair.property.test.ts`. Run against the old code, four of them fail (confirmed), against the new code all pass.
