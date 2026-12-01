# Security checklist (applies to every feature)
See steering/security.md. Additional: add a `tools/scan-secrets.mjs` that fails on likely key patterns (gsk_, nvapi-, sk-or-, AQ., cfut_, mstrl_, AKIA) in tracked files, run it from a pre-commit script.
