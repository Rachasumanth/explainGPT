---
inclusion: fileMatch
fileMatchPattern: ["**/*.ts", "**/*.mjs", "**/*.md"]
---
# Coding and git style

- TypeScript strict, ES modules, small files, named exports. Prefer plain functions over class hierarchies.
- Comments explain why, not what. No banner comments, no emoji, no "this function does X" noise.
- Validate every external input (HTTP body, AI JSON output) with zod at the boundary.
- Never log secrets or full prompts containing user text.
- Commits: short imperative subject, lower case, optional scope, e.g. `board: render comparison tables`. One logical change per commit. Do not add co-author or tool trailers.
- Write README and docs like a developer talking to another developer. No marketing language.
