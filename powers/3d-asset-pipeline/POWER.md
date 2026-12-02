---
name: 3d-asset-pipeline
displayName: 3D Asset Pipeline
description: Generate, validate and convert web-ready 3D assets (glb equipment, character, classroom, retargeted body clips, face expression clips) with the scripts in tools/.
keywords: ["3d", "glb", "gltf", "three.js", "retarget", "animation", "equipment", "blendshape", "asset pipeline"]
author: Rachasumanth
---
# 3D Asset Pipeline

Activates on requests about glb or gltf files, generating equipment models, converting FBX or Unity packages, retargeting animation clips, blendshape or face clips, and catalog validation.

The scripts live in `tools/` at the repo root and are plain node (`.mjs`), so this power adds instructions, not new code. It needs the explainGPT repo layout: `tools/`, `web/public/`, `docs/asset-licenses.md`.

## What it does
- **Equipment:** `npm run equipment -w tools` builds one glb per concept in `tools/equipment/concepts.json` plus `catalog.json`, from the object files in `tools/equipment/objects/`. `npm run equipment:validate -w tools` checks the concept list, sizes, parts, actions and schema.
- **Models:** `npm run convert:character -w tools`, `npm run convert:classroom -w tools`.
- **Animation:** `npm run anim:download -w tools`, `npm run anim:retarget -w tools`, `node tools/face/generate.mjs`.
- **Checks:** `npm test -w tools`, `npm run equipment:sheet -w tools`, `npm run anim:sheet -w tools`.

## Steps
See `skills/asset-pipeline/SKILL.md` for the ordered steps and rules. The same skill is mirrored into `.kiro/skills/asset-pipeline/` so it loads without installing the power.

## MCP
No MCP server is needed. Everything runs through the shell. `mcp.json` is present and empty on purpose, so a team can add servers (for example an asset store API) without changing the layout.

## Install
`kiro-cli powers install ./powers/3d-asset-pipeline`
