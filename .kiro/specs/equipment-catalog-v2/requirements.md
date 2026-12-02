# Equipment catalog v2: distinct, detailed, controllable objects

Replaces the variant-based catalog. The old catalog made 1500 entries from 67 families, so most entries are the same object in another size or colour ("pine cake", "strawberry cake", "big battery", "small battery"). v2 has one entry per distinct thing, built with real detail, split into named parts, and driven by a small action API the director can call.

## Scope
- **EC2-1** WHEN the catalog is built THE SYSTEM SHALL contain at least 500 distinct concepts (one entry per real-world thing: cake, battery, rocket, volcano, heart, microscope...) and no two entries that differ only in size, colour, fill level or label text. Colour and size are runtime parameters, not entries.
- **EC2-2** WHEN concepts are chosen THE SYSTEM SHALL cover the lesson topics a school student asks about across physics, chemistry, biology, earth and space, engineering and machines, electronics, everyday objects, food, animals, human body, geography and math, and SHALL include every object named in the built-in template lessons. The concept list lives in `tools/equipment/concepts.json` with `{ id, name, aliases[], subjects[], tier }`.
- **EC2-3** WHEN a concept is a tier 1 hero object (at least 120: rocket, volcano, heart, eye, cell, atom, solar system, water cycle, engine, circuit, microscope, telescope, plant, tooth, ear, lungs, DNA, battery, motor, generator, bridge, plane...) THE SYSTEM SHALL model it with interior parts that a cutaway or explode can reveal, at least 6 named parts, and at least 3 actions beyond the common ones.
- **EC2-4** WHEN a concept is tier 2 THE SYSTEM SHALL model it with at least 3 named parts and at least 1 action beyond the common ones.

## Detail and look
- **EC2-5** WHEN an object is built THE SYSTEM SHALL use bevelled edges, curved surfaces from lathe and extrude profiles rather than plain boxes and cylinders, PBR materials with roughness and metalness set per material (glass, metal, plastic, rubber, fabric, organic, liquid), and vertex colour or small procedural textures for wear, labels and markings.
- **EC2-6** WHEN a glb is written THE SYSTEM SHALL keep tier 1 under 400 KB and tier 2 under 200 KB, put the origin at the centre of the base with Y up in metres, at a real-world scale with a `displayScale` hint so tiny things (cell, atom) and huge things (rocket, planet) show at a readable size on the table.
- **EC2-7** WHEN an object has text (labels, scales, numbers) THE SYSTEM SHALL draw it as geometry or texture, not leave it out.

## Parts and actions (the controllable API)
- **EC2-8** WHEN an object is built THE SYSTEM SHALL name every part node `part_<name>` with a human-readable `extras.label`, and give moving parts a pivot node so rotations happen about the real hinge or axle.
- **EC2-9** WHEN an object is written THE SYSTEM SHALL write `actions` into its catalog entry, each `{ id, label, description, parts[], params{}, durationSec, loop, reversible }`. Every object supports the common actions `highlight(part)`, `isolate(part)`, `explode`, `assemble`, `rotate`, `reset`, `label(part)`. Hero objects add their own, for example rocket `ignite`, `liftoff`, `separate_stage`, `deploy_fairing`; heart `beat`, `blood_flow`, `cutaway`; volcano `erupt`, `cutaway`; battery `charge`, `discharge`, `cutaway`; engine `run`, `cutaway`.
- **EC2-10** WHEN an action runs THE SYSTEM SHALL implement it in the web runtime from data in the glb (named animation clips for authored motion, plus parametric runtime effects for flames, smoke, liquid, particles, glow, field lines), so the same action works in the classroom and the viewer.
- **EC2-11** WHEN the web runtime exposes objects THE SYSTEM SHALL provide `equipment.act(slot, actionId, { part?, params? }): Promise<void>` and `equipment.parts(slot)` and `equipment.actions(slot)`, reject unknown actions without throwing past the caller, and keep running the lesson.

## Catalog entry
- **EC2-12** WHEN `catalog.json` is written THE SYSTEM SHALL write per entry: `id`, `name`, `aliases[]`, `description` (one sentence, what it is and what is interesting inside), `category`, `subjects[]`, `gradeBand`, `tier`, `displayScale`, `parts[{ id, label, description }]`, `actions[...]`, `file`, `bytes`. The schema in `tools/equipment/catalog-schema.mjs` is updated to this shape and stays strict.

## Search and choice
- **EC2-13** WHEN the backend needs candidates for a beat THE SYSTEM SHALL search names, aliases, description and part labels with a token index and return at most 8 candidates with their score, and WHEN no candidate shares a stem with the query's head noun THE SYSTEM SHALL return none.
- **EC2-14** WHEN the classroom shows an object THE SYSTEM SHALL only show an id that the director chose from the catalog. The web app SHALL NOT pick objects by its own fuzzy search any more.

## Viewer
- **EC2-15** WHEN the viewer opens an object THE SYSTEM SHALL list its parts and actions with a button per action and run them, and the grid SHALL show one card per concept.
- **EC2-16** WHEN the validator runs THE SYSTEM SHALL check every rule above it can check (unique concepts, part and action counts per tier, sizes, every action's parts exist, every part has a label).
