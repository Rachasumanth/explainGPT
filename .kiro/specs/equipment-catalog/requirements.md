# Equipment catalog requirements

Notation: EARS. Implementation notes are in `docs/equipment-catalog.md`.

- **EC-1** WHEN the generator runs THE SYSTEM SHALL write 1500 distinct equipment glb files and one `catalog.json`, all produced by code from parametric families and no downloaded mesh.
- **EC-2** WHEN a family is defined THE SYSTEM SHALL expand it into variants by its axes (size, proportions, colors, labels, part counts) so that no two variants have the same geometry and material fingerprint.
- **EC-3** WHEN a glb is written THE SYSTEM SHALL keep it under 150 KB, put the origin at the centre of the base with Y up in metres, and name interactive parts `part_*` with unique names inside the file.
- **EC-4** WHEN a catalog entry is written THE SYSTEM SHALL include `id`, `name`, `family`, `tags` (at least 3), `subjects`, `gradeBand` (`K-2`, `3-5`, `6-8` or `9-12`), `nodes` and `effects`, and SHALL accept no other field.
- **EC-5** WHEN the validator runs THE SYSTEM SHALL fail on any glb that does not load, is over the size cap, repeats an id, or lists a node that is missing from the file.
- **EC-6** WHEN an entry lists effects THE SYSTEM SHALL use only ids from the effect registry: `liquid_wave`, `vapor_plume`, `rain_streaks`, `flame_flicker`, `spark_arc`, `glow_pulse`, `rotate_orbit`, `explode_parts`, `bubble_rise`, `magnet_field_lines`, `light_ray`, `wave_ripple`, `electron_flow`, `grow_scale`, `highlight_outline`, `label_pop`.
- **EC-7** WHEN the web app searches the catalog THE SYSTEM SHALL match query tokens against names, tags and subjects in a client-side index, weight tags above names, and return results ordered by score then id.
- **EC-8** WHEN the lesson asks for an effect on a node THE SYSTEM SHALL run it through the registry and WHEN the effect or node does not exist THE SYSTEM SHALL do nothing and keep the lesson running.
- **EC-9** WHEN the water cycle showcase loads THE SYSTEM SHALL provide sun, ocean, clouds and rain with Sun, Rain, All and Reset controls.
- **EC-10** WHEN the generator is run twice with the same inputs THE SYSTEM SHALL produce identical files and the same catalog.
- **EC-11** WHEN a label part is built THE SYSTEM SHALL carry its text in node `extras.label` so the viewer can draw it.
