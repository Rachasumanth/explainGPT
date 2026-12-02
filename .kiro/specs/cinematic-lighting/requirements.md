# Cinematic lighting and rendering

- **CL-1** WHEN the scene renders THE SYSTEM SHALL use image based lighting from a CC0 HDRI (Poly Haven, interior daylight) prefiltered with PMREM, physically based light units, and AgX or ACES tone mapping with exposure set per preset.
- **CL-2** WHEN a lighting preset is active THE SYSTEM SHALL light the teacher and the demo table with a three-point setup (key, fill, rim) placed relative to the current camera, so faces and objects keep shape and separation from the background in every shot.
- **CL-3** WHEN shadows are drawn THE SYSTEM SHALL use soft shadows (PCF soft or VSM) from the key light with a tight frustum around the stage, plus contact shadows under the teacher's feet and under objects on the table.
- **CL-4** WHEN quality allows THE SYSTEM SHALL add screen-space ambient occlusion (GTAO or SAO), a subtle bloom for emissive parts (flames, LEDs, screens), and SMAA or FXAA, through one post-processing chain.
- **CL-5** WHEN a lighting preset changes THE SYSTEM SHALL blend all light colours, intensities and exposure over 1 s. Presets: `classroom_day`, `warm_welcome`, `presentation`, `focus_spot`, `dramatic_reveal`, `lab_cool`, `cozy_evening` (names from `backend/src/lib/direction.ts`).
- **CL-6** WHEN materials load THE SYSTEM SHALL use the environment for reflections on glass and metal, and the teacher's skin SHALL read soft and warm (subsurface approximation through sheen or a warm fill), hair SHALL have alpha-to-coverage or alpha hash without sorting artefacts.
- **CL-7** WHEN the frame rate drops THE SYSTEM SHALL step down in this order: SSAO, bloom, shadow resolution, pixel ratio, and step back up after sustained headroom. The quality tier is shown in the settings status.
- **CL-8** WHEN the scene starts THE SYSTEM SHALL keep added assets under 3 MB (HDRI at 1k or 2k, compressed).
